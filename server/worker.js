// Small API for the site (Cloudflare Worker + D1). Nothing on the site calls it until API_URL is set in src/config.ts.
//   POST /login     { credential }                       Google ID token -> our own 30-day session
//   POST /ping      { visitor }                          marks a visitor as here now; returns the real count
//   POST /paper     { visitor }                          a paper was printed
//   GET  /stats                                          { online, papersToday, playersToday }
//   POST /score     { round, day, marks, maxMarks, time, photo }   first try of each round counts
//   GET  /board?round=&day=                              top 50
//   GET  /price?visitor=&place=                          this visitor's price for the pass at this place (price test)
//   POST /order     { visitor, place }                   Razorpay order at that price
//   POST /paid      { order, payment, signature }        checks Razorpay's signature, returns the pass
//   POST /restore   { payment }     GET /pass     POST /hook (from Razorpay)     GET /report (owner)
// Settings: GOOGLE_CLIENT_ID, SITE, PRICES, PASS_DAYS. Secrets: SESSION_KEY, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_HOOK_SECRET, ADMIN_KEY.
import { serveSite } from './site.js';
const enc = new TextEncoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
const hmac = async (key, text) => crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode(text));
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
class Bad extends Error { constructor(status, message) { super(message); this.status = status; } }
const need = (ok, message, status = 400) => { if (!ok) throw new Bad(status, message); };
const now = () => Math.floor(Date.now() / 1000);
const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);   // the day in India
const visitorOk = (v) => typeof v === 'string' && /^[a-zA-Z0-9-]{16,64}$/.test(v);

async function googleUser(jwt, env) {
  const [h, p, s] = String(jwt ?? '').split('.'); need(h && p && s, 'bad token', 401);
  let head, body; try { head = JSON.parse(new TextDecoder().decode(unb64(h))); body = JSON.parse(new TextDecoder().decode(unb64(p))); } catch { throw new Bad(401, 'bad token'); }
  const { keys } = await (await fetch('https://www.googleapis.com/oauth2/v3/certs')).json();
  const jwk = keys.find((k) => k.kid === head.kid); need(jwk && head.alg === 'RS256', 'unknown key', 401);
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  need(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, unb64(s), enc.encode(`${h}.${p}`)), 'bad signature', 401);
  need(body.aud === env.GOOGLE_CLIENT_ID && ['accounts.google.com', 'https://accounts.google.com'].includes(body.iss) && body.exp > now(), 'token not for this site', 401);
  return body;
}
const session = async (id, env) => { const p = `${id}.${now() + 30 * 86400}`; return `${p}.${b64(await hmac(env.SESSION_KEY, p))}`; };
async function me(req, env) {
  const [id, exp, sig] = (req.headers.get('authorization') ?? '').replace('Bearer ', '').split('.');
  need(id && exp && sig && Number(exp) > now() && same(sig, b64(await hmac(env.SESSION_KEY, `${id}.${exp}`))), 'sign in first', 401);
  return id;
}
/** Only a first name and one initial ever leave the server. */
const publicName = (n) => { const [a, ...r] = String(n ?? 'Student').trim().split(/\s+/); return (a.slice(0, 20) + (r.length ? ` ${r[r.length - 1][0]}.` : '')) || 'Student'; };
/** PRICES is JSON: rupees to try at each place, e.g. {"visit":[49,99],"print":[29,49]}. "default" covers any place not listed. */
const listFor = (place, env) => { let p; try { p = JSON.parse(env.PRICES || '{}'); } catch { p = {}; } return (Object.hasOwn(p, place) ? p[place] : p.default ?? []).filter((x) => Number.isInteger(x) && x > 0); };
const placeOk = (p) => typeof p === 'string' && /^[a-z]{2,20}$/.test(p);
/** One visitor always gets the same price at the same place, and is charged exactly what was shown. */
async function priceFor(visitor, place, env) {
  const list = listFor(place, env); need(list.length, 'no price set', 503);
  const d = new DataView(await crypto.subtle.digest('SHA-256', enc.encode(`price:${place}:${visitor}`))); return list[d.getUint32(0) % list.length];
}
const passDays = (env) => Number(env.PASS_DAYS) || 365;
const passFor = async (order, paid, env) => { const p = `pass-${order}.${paid + passDays(env) * 86400}`; return { pass: `${p}.${b64(await hmac(env.SESSION_KEY, p))}`, until: paid + passDays(env) * 86400 }; };
const markPaid = (order, payment, env) => env.DB.prepare('UPDATE orders SET payment = ?, paid = ? WHERE id = ? AND paid IS NULL').bind(payment, now(), order).run();

const routes = {
  'POST /login': async (req, env, q, b) => {
    const g = await googleUser(b.credential, env); const id = hex(await crypto.subtle.digest('SHA-256', enc.encode(`google:${g.sub}`))).slice(0, 32);
    await env.DB.prepare('INSERT INTO users (id, name, picture, created) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(id) DO UPDATE SET name = ?2, picture = ?3').bind(id, publicName(g.name), g.picture ?? null, now()).run();
    return { session: await session(id, env), name: publicName(g.name) };
  },
  'POST /ping': async (req, env, q, b) => {
    need(visitorOk(b.visitor), 'bad visitor');
    await env.DB.prepare('INSERT INTO here (visitor, seen) VALUES (?1, ?2) ON CONFLICT(visitor) DO UPDATE SET seen = ?2').bind(b.visitor, now()).run();
    return routes['GET /stats'](req, env);
  },
  'POST /paper': async (req, env, q, b) => { need(visitorOk(b.visitor), 'bad visitor'); await env.DB.prepare('INSERT INTO papers (visitor, day, at) VALUES (?, ?, ?)').bind(b.visitor, today(), now()).run(); return { ok: true }; },
  'GET /stats': async (req, env) => {
    const one = async (sql, ...a) => (await env.DB.prepare(sql).bind(...a).first()).n;
    return { online: await one('SELECT COUNT(*) n FROM here WHERE seen > ?', now() - 300), papersToday: await one('SELECT COUNT(*) n FROM papers WHERE day = ?', today()), playersToday: await one('SELECT COUNT(DISTINCT user) n FROM scores WHERE day = ?', today()) };
  },
  'POST /score': async (req, env, q, b) => {
    const user = await me(req, env); need(!user.startsWith('pass-'), 'sign in first', 401);
    need(typeof b.round === 'string' && b.round.length > 0 && b.round.length <= 80, 'bad round'); need(b.day === today(), 'only today’s rounds count');
    need(Number.isFinite(b.marks) && Number.isFinite(b.maxMarks) && b.maxMarks > 0 && b.maxMarks <= 100 && b.marks <= b.maxMarks && b.marks >= -b.maxMarks, 'bad marks'); need(Number.isInteger(b.time) && b.time >= 10 && b.time <= 7200, 'bad time');
    await env.DB.prepare('INSERT OR IGNORE INTO scores (user, round, day, marks, max, time, photo, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(user, b.round, b.day, b.marks, b.maxMarks, b.time, b.photo === true ? 1 : 0, now()).run();
    return { ok: true };
  },
  'GET /board': async (req, env, q) => {
    const { results } = await env.DB.prepare('SELECT u.name, CASE WHEN s.photo = 1 THEN u.picture END picture, s.marks, s.max maxMarks, s.time FROM scores s JOIN users u ON u.id = s.user WHERE s.round = ? AND s.day = ? ORDER BY s.marks DESC, s.time ASC, s.at ASC LIMIT 50').bind(q.get('round') ?? '', q.get('day') ?? today()).all();
    return { board: results };
  },
  'GET /price': async (req, env, q) => {
    const [v, place] = [q.get('visitor'), q.get('place')]; need(visitorOk(v) && placeOk(place), 'bad request'); const rupees = await priceFor(v, place, env);
    await env.DB.prepare('INSERT OR IGNORE INTO offers (visitor, place, rupees, at) VALUES (?, ?, ?, ?)').bind(v, place, rupees, now()).run();
    return { rupees, days: passDays(env) };
  },
  'POST /order': async (req, env, q, b) => {
    need(visitorOk(b.visitor) && placeOk(b.place), 'bad request'); const rupees = await priceFor(b.visitor, b.place, env);     // the price is decided here, never by the page
    const r = await fetch('https://api.razorpay.com/v1/orders', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Basic ' + btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`) }, body: JSON.stringify({ amount: rupees * 100, currency: 'INR' }) });
    need(r.ok, 'payment service did not answer', 502); const o = await r.json();
    await env.DB.prepare('INSERT INTO orders (id, visitor, place, rupees, created) VALUES (?, ?, ?, ?, ?)').bind(o.id, b.visitor, b.place, rupees, now()).run();
    return { order: o.id, rupees, key: env.RAZORPAY_KEY_ID };
  },
  'POST /paid': async (req, env, q, b) => {
    need(b.order && b.payment && b.signature, 'missing details'); need(same(hex(await hmac(env.RAZORPAY_KEY_SECRET, `${b.order}|${b.payment}`)), String(b.signature)), 'signature does not match', 403);
    await markPaid(b.order, b.payment, env); const o = await env.DB.prepare('SELECT id, paid FROM orders WHERE id = ? AND payment = ?').bind(b.order, b.payment).first(); need(o, 'unknown order', 404);
    return passFor(o.id, o.paid, env);
  },
  // New phone or cleared browser: the payment id from the receipt brings the pass back.
  'POST /restore': async (req, env, q, b) => { const o = await env.DB.prepare('SELECT id, paid FROM orders WHERE payment = ? AND paid IS NOT NULL').bind(String(b.payment ?? '').trim()).first(); need(o && o.paid + passDays(env) * 86400 > now(), 'No active pass with that payment ID', 404); return passFor(o.id, o.paid, env); },
  'GET /pass': async (req, env) => ({ active: (await me(req, env)).startsWith('pass-') }),
  // Razorpay calls this itself, so a pass is kept even when the student closes the page right after paying.
  'POST /hook': async (req, env, q, b, raw) => {
    need(env.RAZORPAY_HOOK_SECRET && same(hex(await hmac(env.RAZORPAY_HOOK_SECRET, raw)), req.headers.get('x-razorpay-signature') ?? ''), 'signature does not match', 403);
    const p = b.payload?.payment?.entity; if (b.event === 'payment.captured' && p?.order_id) await markPaid(p.order_id, p.id, env); return { ok: true };
  },
  // Which price works where: visitors shown, passes sold, money, per place and price.
  'GET /report': async (req, env) => {
    need(env.ADMIN_KEY && same(req.headers.get('authorization') ?? '', `Bearer ${env.ADMIN_KEY}`), 'not allowed', 403);
    return { rows: (await env.DB.prepare('SELECT f.place, f.rupees, COUNT(*) shown, COUNT(o.visitor) sold, COUNT(o.visitor) * f.rupees earned FROM offers f LEFT JOIN (SELECT DISTINCT visitor, place FROM orders WHERE paid IS NOT NULL) o ON o.visitor = f.visitor AND o.place = f.place GROUP BY f.place, f.rupees ORDER BY f.place, f.rupees').all()).results };
  },
};

export default {
  async fetch(req, env) {
    const headers = { 'access-control-allow-origin': env.SITE, 'access-control-allow-headers': 'content-type, authorization', 'access-control-allow-methods': 'GET, POST', vary: 'origin', 'content-type': 'application/json', 'cache-control': 'no-store' };
    if (req.method === 'OPTIONS') return new Response(null, { headers });
    const url = new URL(req.url); if (env.SITE_FILES && !url.pathname.startsWith('/api/')) return serveSite(req, env);     // one worker: the site, and the API under /api
    url.pathname = url.pathname.replace(/^\/api(?=\/)/, ''); const run = routes[`${req.method} ${url.pathname}`];
    try {
      need(run, 'not found', 404); let body = {}, raw = '';
      if (req.method === 'POST') { need(url.pathname === '/hook' || req.headers.get('origin') === env.SITE, 'wrong site', 403); raw = await req.text(); need(raw.length < 20000, 'too big', 413); try { body = JSON.parse(raw); } catch { throw new Bad(400, 'bad request'); } }
      return new Response(JSON.stringify(await run(req, env, url.searchParams, body, raw)), { headers });
    } catch (e) { return new Response(JSON.stringify({ error: e instanceof Bad ? e.message : 'something went wrong' }), { status: e instanceof Bad ? e.status : 500, headers }); }
  },
  async scheduled(event, env) { await env.DB.prepare('DELETE FROM here WHERE seen < ?').bind(now() - 86400).run(); },
};
