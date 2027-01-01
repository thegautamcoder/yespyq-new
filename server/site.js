// Serves the built site from an R2 bucket and, once SEO_WAVE is above 0, adds readable text, a main address and markup for search engines.
// SEO_WAVE: 0 = hidden from every search engine (default). 1 = main pages, exams, chapters with 10+ questions, articles. 2 = also JEE and NEET questions. 3 = also every other past question with a full solution.
const KEY = [0x59, 0x50, 0x71, 0x21, 0xa7, 0x3c, 0x11, 0xe4, 0x6b, 0x92, 0x0d, 0xf5, 0x38, 0xc1, 0x7e, 0x84];   // same bytes as scripts/build-data.mjs
const SEARCH = ['Googlebot', 'Bingbot', 'DuckDuckBot', 'OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot'];
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', bin: 'application/octet-stream', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', txt: 'text/plain; charset=utf-8', xml: 'application/xml' };
const MAIN = ['/', '/tests', '/pyq-party', '/pyq-book', '/print-pyq', '/blog', '/about'];
const wave = (env) => Number(env.SEO_WAVE) || 0;
const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plain = (h) => String(h ?? '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const first = (o) => o?.english ?? Object.values(o ?? {})[0] ?? '';
async function packed(env, path) {
  const o = await env.SITE_FILES.get(`data/${path}.bin`); if (!o) return null;
  const b = new Uint8Array(await o.arrayBuffer()); for (let i = 0; i < b.length; i++) b[i] ^= KEY[i % KEY.length];
  return JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
}
const seo = async (env, id) => { const o = /^[a-z0-9-]+$/.test(id) ? await env.SITE_FILES.get(`_seo/exam/${id}.json`) : null; return o ? JSON.parse(await o.text()) : null; };
const crumbs = (site, list) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: site + url })) });
const text = (q) => { const t = plain(first(q.content)); return t.length > 20 ? t : ''; };
export const strong = (q) => q.kind !== 'practice' && !q.noSolution && plain(first(q.solution)).length >= 200 && plain(first(q.content)).length >= 40;

/** What a search engine should read at this address, or null when the page stays hidden. */
async function readable(path, env) {
  const w = wave(env), site = env.SITE; if (!w) return null;
  const s = path.split('/').filter(Boolean);
  if (MAIN.includes(path)) return { body: '', ld: path === '/' ? [{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'YesPYQ', url: site + '/' }] : [] };
  if (s[0] === 'blog' && s.length === 2) {
    const o = /^[a-z0-9-]+$/.test(s[1]) && await env.SITE_FILES.get(`data/blog/${s[1]}.json`); if (!o) return null; const p = JSON.parse(await o.text());
    return { body: `<article><h1>${esc(p.title)}</h1>${p.html}</article>`, ld: [{ '@context': 'https://schema.org', '@type': 'Article', headline: p.title, description: p.description, mainEntityOfPage: site + path }] };
  }
  if (s[0] === 'past-years' && s[1] !== 'year-wise' && (s.length === 3 || s.length === 5)) {
    const e = await seo(env, s[2]); if (!e || e.group !== s[1]) return null; const base = `/past-years/${e.group}/${s[2]}`;
    if (s.length === 3) return { body: `<h1>${esc(e.name)} ${e.practice ? 'questions' : 'previous year questions'}</h1>${e.subs.map(([sid, name, cs]) => `<h2>${esc(name)}</h2><ul>${cs.map(([cid, c, n]) => `<li><a href="${base}/${sid}/${cid}">${esc(c)}</a> (${n} questions)</li>`).join('')}</ul>`).join('')}`, ld: [crumbs(site, [['Home', '/'], [e.name, base]])] };
    const sub = e.subs.find((x) => x[0] === s[3]), ch = sub?.[2].find((x) => x[0] === s[4]); if (!ch || ch[2] < 10) return null;
    const qs = (await packed(env, `ch/${s[2]}/${s[3]}/${s[4]}`) ?? []).filter((q) => q.content.english || !ch[3]).slice(0, 40);
    return { body: `<h1>${esc(ch[1])}: ${esc(e.name)} ${e.practice ? 'questions' : 'previous year questions'}</h1><p>${ch[2]} questions from ${esc(sub[1])}.</p><ol>${qs.map((q) => { const t = text(q); return t ? `<li><a href="${esc(q.url)}">${esc(t.slice(0, 300))}</a>${q.year ? ` (${q.year})` : ''}</li>` : ''; }).join('')}</ol>`, ld: [crumbs(site, [['Home', '/'], [e.name, base], [ch[1], path]])] };
  }
  const k = s.findIndex((x) => x === 'pyq' || x === 'practice');
  if (w >= 2 && k >= 3 && k === s.length - 2) {
    const [sub, ch, exam] = s.slice(k - 3, k); if (w < 3 && !['jee-main', 'jee-advanced', 'neet'].includes(exam)) return null;
    const id = s[k + 1].split('-').pop(); const q = (/^[a-z0-9-]+$/.test(sub + ch + exam) ? await packed(env, `ch/${exam}/${sub}/${ch}`) : null)?.find((x) => x.id === id); if (!q || !strong(q)) return null;
    const e = await seo(env, exam), l = Object.keys(q.content).includes('english') ? 'english' : Object.keys(q.content)[0], o = q.options?.[l] ?? first(q.options) ?? [];
    return { canonical: q.url, title: `${plain(q.content[l]).slice(0, 70)} | ${e?.name ?? ''} ${q.year ?? ''}`.trim(), body: `<h1>${esc(e?.name)} ${q.year ?? ''}: question and answer</h1><div>${q.content[l]}</div>${Array.isArray(o) && o.length ? `<ol type="A">${o.map((x) => `<li>${x.html}</li>`).join('')}</ol>` : ''}<p><strong>Answer: ${esc(q.answer)}</strong></p><h2>Solution</h2><div>${q.solution[l] ?? first(q.solution)}</div>`, ld: [crumbs(site, [['Home', '/'], [e?.name ?? exam, `/past-years/${e?.group}/${exam}`], ['Question', q.url]])] };
  }
  return null;
}
const robots = (env) => (wave(env) ? `${SEARCH.map((b) => `User-agent: ${b}`).join('\n')}\nDisallow: /pyq-party/\nDisallow: /search\nDisallow: /qc\n\nUser-agent: *\nDisallow: /\n\nSitemap: ${env.SITE}/sitemap.xml\n` : null);

export async function serveSite(req, env) {
  const url = new URL(req.url); if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('', { status: 405 });
  let path; try { path = decodeURIComponent(url.pathname); } catch { return new Response('', { status: 400 }); }
  if (path.startsWith('/_seo')) return new Response('', { status: 404 });
  const clean = path.length > 1 ? path.replace(/\/+$/, '') : '/'; if (clean !== path) return Response.redirect(env.SITE + clean + url.search, 301);
  if (path === '/robots.txt' && wave(env)) return new Response(robots(env), { headers: { 'content-type': TYPES.txt } });
  if (/^\/sitemap[a-z-]*\.xml$/.test(path)) { const o = wave(env) ? await env.SITE_FILES.get('_seo' + path) : null; return o ? new Response(o.body, { headers: { 'content-type': TYPES.xml } }) : new Response('', { status: 404 }); }
  const ext = /\.([a-z0-9]+)$/.exec(path)?.[1];
  if (ext && TYPES[ext]) {
    const o = await env.SITE_FILES.get(path.slice(1)); if (!o) return new Response('', { status: 404 });
    const tag = o.httpEtag; const headers = { 'content-type': TYPES[ext], etag: tag, 'cache-control': /^\/(assets|qimg)\//.test(path) ? 'public, max-age=31536000, immutable' : 'public, max-age=600' };
    return req.headers.get('if-none-match') === tag ? new Response(null, { status: 304, headers }) : new Response(o.body, { headers });
  }
  const own = await env.SITE_FILES.get(path === '/' ? 'index.html' : `${path.slice(1)}/index.html`); const o = own ?? await env.SITE_FILES.get('404.html'); let html = await o.text();
  const r = await readable(path, env).catch(() => null);
  if (r) {
    const at = env.SITE + (r.canonical ?? path); html = html.replace(/<meta name="(?:robots|googlebot|bingbot)"[^>]*>\s*/g, '').replace('</head>', () => `<link rel="canonical" href="${esc(at)}" />${r.ld.map((x) => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`).join('')}</head>`);
    if (r.title) html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${esc(r.title)}</title>`);
    if (r.body) html = html.replace('<div id="root"></div>', () => `<div id="root"><main class="page">${r.body}</main></div>`);
  }
  const isQuestion = /\/(pyq|practice)\/[^/]+$/.test(path);
  return new Response(html, { status: own || r || isQuestion || /^\/(pyq-book|pyq-party|login|search|past-years|tests)\b/.test(path) ? 200 : 404, headers: { 'content-type': TYPES.html, 'cache-control': 'public, max-age=300', ...(r ? {} : { 'x-robots-tag': 'noindex, nofollow' }) } });
}
