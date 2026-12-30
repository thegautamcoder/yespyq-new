// Small API for the site (Cloudflare Worker + D1). Nothing on the site calls it until API_URL is set in src/config.ts.
//   POST /login     { credential }                       Google ID token -> our own 30-day session
//   POST /ping      { visitor }                          marks a visitor as here now; returns the real count
//   POST /paper     { visitor }                          a paper was printed
//   GET  /stats                                          { online, papersToday, playersToday }
//   POST /score     { round, day, marks, maxMarks, time, photo }   first try of each round counts
//   GET  /board?round=&day=                              top 50
//   GET  /price?visitor=                                 the price this visitor always sees (price test)
//   POST /order     { visitor }                          Razorpay order at that price
//   POST /paid      { order, payment, signature }        checks Razorpay's signature, then records the sale
// Settings: GOOGLE_CLIENT_ID, SITE, PRICES ("49,99,149" in rupees). Secrets: SESSION_KEY, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET.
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
const prices = (env) => String(env.PRICES ?? '').split(',').map(Number).filter((x) => Number.isInteger(x) && x > 0);
async function priceFor(visitor, env) {
  const list = prices(env); need(list.length, 'no price set', 503);
  const d = new DataView(await crypto.subtle.digest('SHA-256', enc.encode(`price:${visitor}`))); return list[d.getUint32(0) % list.length];
}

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
    const user = await me(req, env);
    need(typeof b.round === 'string' && b.round.length > 0 && b.round.length <= 80, 'bad round'); need(b.day === today(), 'only today’s rounds count');
    need(Number.isFinite(b.marks) && Number.isFinite(b.maxMarks) && b.maxMarks > 0 && b.maxMarks <= 100 && b.marks <= b.maxMarks && b.marks >= -b.maxMarks, 'bad marks'); need(Number.isInteger(b.time) && b.time >= 10 && b.time <= 7200, 'bad time');
    await env.DB.prepare('INSERT OR IGNORE INTO scores (user, round, day, marks, max, time, photo, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(user, b.round, b.day, b.marks, b.maxMarks, b.time, b.photo === true ? 1 : 0, now()).run();
    return { ok: true };
  },
  'GET /board': async (req, env, q) => {
    const { results } = await env.DB.prepare('SELECT u.name, CASE WHEN s.photo = 1 THEN u.picture END picture, s.marks, s.max maxMarks, s.time FROM scores s JOIN users u ON u.id = s.user WHERE s.round = ? AND s.day = ? ORDER BY s.marks DESC, s.time ASC, s.at ASC LIMIT 50').bind(q.get('round') ?? '', q.get('day') ?? today()).all();
    return { board: results };
  },
  'GET /price': async (req, env, q) => { need(visitorOk(q.get('visitor')), 'bad visitor'); return { rupees: await priceFor(q.get('visitor'), env) }; },
  'POST /order': async (req, env, q, b) => {
    need(visitorOk(b.visitor), 'bad visitor'); const rupees = await priceFor(b.visitor, env);     // the price is decided here, never by the page
    const r = await fetch('https://api.razorpay.com/v1/orders', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Basic ' + btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`) }, body: JSON.stringify({ amount: rupees * 100, currency: 'INR' }) });
    need(r.ok, 'payment service did not answer', 502); const o = await r.json();
    await env.DB.prepare('INSERT INTO orders (id, visitor, rupees, created) VALUES (?, ?, ?, ?)').bind(o.id, b.visitor, rupees, now()).run();
    return { order: o.id, rupees, key: env.RAZORPAY_KEY_ID };
  },
  'POST /paid': async (req, env, q, b) => {
    need(b.order && b.payment && b.signature, 'missing details'); need(same(hex(await hmac(env.RAZORPAY_KEY_SECRET, `${b.order}|${b.payment}`)), String(b.signature)), 'signature does not match', 403);
    const r = await env.DB.prepare('UPDATE orders SET payment = ?, paid = ? WHERE id = ? AND paid IS NULL').bind(b.payment, now(), b.order).run();
    need(r.meta.changes === 1 || (await env.DB.prepare('SELECT 1 n FROM orders WHERE id = ? AND payment = ?').bind(b.order, b.payment).first()), 'unknown order', 404); return { ok: true };
  },
};

export default {
  async fetch(req, env) {
    const headers = { 'access-control-allow-origin': env.SITE, 'access-control-allow-headers': 'content-type, authorization', 'access-control-allow-methods': 'GET, POST', vary: 'origin', 'content-type': 'application/json', 'cache-control': 'no-store' };
    if (req.method === 'OPTIONS') return new Response(null, { headers });
    const url = new URL(req.url); const run = routes[`${req.method} ${url.pathname}`];
    try {
      need(run, 'not found', 404); let body = {};
      if (req.method === 'POST') { need(req.headers.get('origin') === env.SITE, 'wrong site', 403); const t = await req.text(); need(t.length < 5000, 'too big', 413); try { body = JSON.parse(t); } catch { throw new Bad(400, 'bad request'); } }
      return new Response(JSON.stringify(await run(req, env, url.searchParams, body)), { headers });
    } catch (e) { return new Response(JSON.stringify({ error: e instanceof Bad ? e.message : 'something went wrong' }), { status: e instanceof Bad ? e.status : 500, headers }); }
  },
  async scheduled(event, env) { await env.DB.prepare('DELETE FROM here WHERE seen < ?').bind(now() - 86400).run(); },
};
