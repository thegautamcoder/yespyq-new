// Question QC. Every question is checked the way a student meets it: data, maths, then a real browser render on a phone-width screen in each language.
// Result goes to content/qc.json; the site only publishes questions whose status is "pass" (scripts/build-data.mjs reads this file). Run: npm run qc   (add --all to re-check unchanged questions)
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import katex from 'katex';
import 'katex/contrib/mhchem';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = new URL('..', import.meta.url).pathname;
const CONTENT = process.env.QC_CONTENT ?? ROOT + 'content';   // another folder = a bulk pass/fail run
const lenient = !!process.env.QC_CONTENT;                      // bulk runs judge the question itself, not where it sits in the catalogue
const questions = JSON.parse(readFileSync(CONTENT + '/questions.json', 'utf8'));
const catalog = JSON.parse(readFileSync(ROOT + 'src/data/catalog.json', 'utf8'));
for (const e of catalog.exams) e.subjects ??= [];   // lazy exams keep their chapter list outside the bundled catalogue
const qcPath = CONTENT + '/qc.json';
const old = JSON.parse(readFileSync(qcPath, 'utf8'));
const reviewPath = CONTENT + '/qc-review.json';
const review = JSON.parse(readFileSync(reviewPath, 'utf8'));   // human read-through: { id: { ok: true } | { ok: false, note } }
const all = process.argv.includes('--all');
const refail = process.argv.includes('--recheck-failed'); // re-run questions that failed for a reason other than a missing solution
const hash = (q) => createHash('sha1').update(JSON.stringify(q)).digest('hex').slice(0, 12);
const text = (h = '') => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const LETTERS = 'ABCDEFGH';
const RESERVED = ['past-years', 'room', 'pyq-party', 'blog', 'print', 'search', 'login', 'credits', 'test-series', 'test-analysis', 'qc', 'assets', 'photos', 'exam-logos', 'sample-images', 'pyq', 'practice'];
// Science papers: any coaching name is a leak. General-knowledge papers (bulk runs) also use Narayana, Chaitanya, Bansal, Aakash as people's names, so only real brand names count there.
const BRANDS = lenient ? ['allen', 'pw', 'physicswallah', 'wallah', 'fiitjee', 'unacademy', 'byju', 'byjus', 'vedantu', 'examside', 'examgoal', 'embibe', 'testbook', 'doubtnut', 'toppr', 'careers360', 'mathongo', 'gradeup', 'oliveboard', 'adda247']
  : ['allen', 'pw', 'physicswallah', 'wallah', 'aakash', 'fiitjee', 'unacademy', 'byju', 'byjus', 'vedantu', 'examside', 'examgoal', 'narayana', 'chaitanya', 'embibe', 'testbook', 'doubtnut', 'toppr', 'careers360', 'mathongo', 'vidyamandir', 'bansal', 'etoos'];
const idCount = new Map(); for (const q of questions) idCount.set(q.id, (idCount.get(q.id) ?? 0) + 1);

function mathErrors(html = '') {
  const errs = [];
  const re = /\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]|\$\$([\s\S]*?)\$\$/g; let m;
  const dec = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'); // the browser decodes these before the maths is drawn
  while ((m = re.exec(html))) { try { katex.renderToString(dec(m[1] ?? m[2] ?? m[3]), { throwOnError: true, strict: false }); } catch (e) { errs.push(String(e.message).slice(0, 90)); } }
  const rest = html.replace(re, '');
  if (/\\\(|\\\)|\\\[|\\\]|\$\$/.test(rest)) errs.push('unbalanced maths delimiters');
  if (/\\(frac|sqrt|text|ce|times|dfrac)\b/.test(rest)) errs.push('LaTeX command outside maths delimiters');
  return errs;
}
function dataChecks(q, ids, warn) {
  const p = [];
  if (q.preFail) return [q.preFail];
  const exam = catalog.exams.find((e) => e.id === q.exam);
  if (lenient) { /* no catalogue checks */ } else if (!exam) p.push('unknown exam'); else {
    const subj = exam.subjects.find((s) => s.id === q.subject);
    if (!subj) p.push('subject not in exam'); else if (!subj.units.some((u) => u.chapters.some((c) => c.id === q.chapter))) p.push('chapter not in subject');
    if (exam.group !== q.category) p.push('category does not match exam group');
  }
  if (idCount.get(q.id) > 1) p.push('duplicate id');
  for (const [what, v] of [['exam', q.exam], ['subject', q.subject], ['chapter', q.chapter]]) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v ?? '')) p.push(`${what} id "${v}" is not address-safe (lowercase letters, digits, hyphens)`);
    if (!lenient && RESERVED.includes(v) || /^class-\d+$/.test(v ?? '')) p.push(`${what} id "${v}" clashes with a reserved address word`);
  }
  const seen = text([q.content?.english, q.solution?.english, q.topic, ...(q.options?.english ?? []).map((o) => o.html)].join(' ')).toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const plainAll = seen.join(' ');
  const brand = seen.find((w) => BRANDS.includes(w) && !(w === 'allen' && /allen s (rule|law)/.test(plainAll))); // Allen's rule is biology, not a coaching name
  if (brand) p.push(`coaching or competitor name "${brand}" appears in the question`);
  const en = q.content?.english ?? q.content?.hindi ?? ''; const hasPic = /<img|<svg/.test(en + (q.passage?.english ?? '')) || (q.images?.length ?? 0) > 0;
  if (!hasPic && /\b(as shown|shown in the (figure|diagram|graph|circuit)|figure (below|above|shown)|in the (figure|diagram|circuit) (below|above|shown)|graph is shown|following (figure|diagram|graph))\b/i.test(text(en))) p.push('question refers to a figure but has no image');
  if ((q.images ?? []).some((src) => !en.includes(src) && !(q.passage?.english ?? '').includes(src))) p.push('image listed but not placed in the question');
  for (const [where, h] of [['question', en], ['solution', q.solution?.english ?? '']]) { if (/<[a-zA-Z=0-9\\-]/.test(h.replace(/<\/?(p|b|i|u|s|a|br|hr|sub|sup|img|span|div|ul|ol|li|table|tr|td|th|tbody|thead|tfoot|caption|blockquote|pre|code|small|h[1-6]|strong|em|math|m[a-z]+|none|semantics|annotation|svg|path|g|line|rect|circle|text|polyline|polygon)\b[^>]*>/gi, ''))) p.push(`${where}: a "<" sign may be read as code and hide the text after it (write "< " with a space or \\lt)`); }
  if (/(https?:\/\/|www\.)[^\s<"]+/.test(text([en, q.solution?.english ?? '', ...(q.options?.english ?? []).map((o) => o.html)].join(' ')))) p.push('web address visible in the text');
  if (/\b(lorem ipsum|todo|tbd|xxx)\b/i.test(text(en + ' ' + (q.solution?.english ?? '')))) p.push('placeholder text left in');
  if (/[\uFFFD]|â€|Ã©|Ã /.test(en + (q.solution?.english ?? ''))) p.push('broken characters (bad encoding)');
  if (q.kind && !['pyq', 'practice'].includes(q.kind)) p.push('kind must be pyq or practice');
  if (q.kind === 'practice' && (q.year || q.paperDate)) p.push('practice question carries a paper year');
  if (exam && ['jee', 'medical', 'cbse'].includes(exam.group) && !exam.class && !exam.subjects.flatMap((s) => s.units.flatMap((u) => u.chapters)).find((c) => c.id === q.chapter)?.class) warn.push('chapter has no class set, so the address has no class part');
  if (q.year && (q.year < 1950 || q.year > new Date().getFullYear() + 1)) p.push('year out of range');
  if (!/^[a-z0-9]{2,16}$/.test(q.id)) p.push('id must be 2 to 16 lowercase letters or digits, no hyphen (it ends the page address)');
  if (text(q.content?.english ?? q.content?.hindi).length < 15 && !/<img|<math|\\\(/.test(q.content?.english ?? q.content?.hindi ?? '')) p.push('question text missing or too short');
  // noSolution: the site says so on the question. Otherwise there must be something to read, however short.
  if (!q.noSolution && !text(q.solution?.english ?? q.solution?.hindi) && !/<img|<math|\\\(/.test(q.solution?.english ?? q.solution?.hindi ?? '')) p.push('text solution missing');
  if (q.videoSolutionUrl) p.push('video solution present (text solutions only)');
  if (q.paperDate && !/^\d{4}-\d{2}-\d{2}$/.test(q.paperDate)) p.push('bad paper date');
  if (q.paperDate && q.year && +q.paperDate.slice(0, 4) !== q.year) p.push('year and paper date disagree');
  const langs = Object.keys(q.content ?? {});
  for (const l of langs) {
    const o = q.options?.[l] ?? (l === 'english' ? null : q.options?.english);
    if (q.type.startsWith('mcq')) {
      if (!o || o.length < 2) { p.push(`${l}: options missing`); continue; }
      if (o.some((x) => !text(x.html) && !/<img|\\\(/.test(x.html))) p.push(`${l}: empty option`);
      if (new Set(o.map((x) => x.html.trim())).size !== o.length) p.push(`${l}: two options are identical`);
      const right = o.map((x, i) => (x.isCorrect ? LETTERS[i] : '')).filter(Boolean);
      if (!right.length) p.push(`${l}: no option marked correct`);
      if (q.type === 'mcq-single' && right.length !== 1) p.push(`${l}: single-correct must have exactly one right option`);
      if (q.type === 'mcq-multi' && right.length < 2) p.push(`${l}: multi-correct needs two or more right options`);
      if (right.join(',') !== String(q.answer ?? '').replace(/\s/g, '')) p.push(`${l}: answer key "${q.answer}" does not match marked options ${right.join(',')}`);
    }
    for (const [where, h] of [['question', q.content[l]], ['solution', q.solution?.[l]], ...(o ?? []).map((x, i) => [`option ${LETTERS[i]}`, x.html])]) for (const e of mathErrors(h ?? '')) p.push(`${l} ${where}: ${e}`);
    if (l !== 'english' && q.solution && !q.solution[l]) warn.push(`${l}: solution not translated, English shown`);
  }
  if (q.type === 'numerical' && !/^-?\d+(\.\d+)?( to -?\d+(\.\d+)?)?$/.test(String(q.answer ?? ''))) p.push('numerical answer must be a number');
  if (!q.marking && q.type !== 'other') p.push('marking scheme missing');
  return p;
}

// ── real render ──
// QC_BASE = an already running copy of the site (a static build is steadier than a dev server when several checks run at once)
const PORT = process.env.QC_PORT ?? '5199';
const server = process.env.QC_BASE ? null : spawn('npx', ['vite', '--host', '127.0.0.1', '--port', PORT, '--strictPort', ...(process.env.QC_PORT ? ['--bypass-lock'] : [])], { cwd: ROOT, stdio: 'ignore', detached: true });
const base = process.env.QC_BASE ?? `http://127.0.0.1:${PORT}`;
for (let i = 0; i < 60; i++) { try { if ((await fetch(base)).ok) break; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 250)); }
const browser = await chromium.launch();
async function renderChecks(page, q, lang, warn) {
  const p = [];
  const n = await page.evaluate(([q, lang]) => { window.__qcRender(q, lang); return Number(document.getElementById('qc')?.dataset.n ?? 0) + 1; }, [q, lang]);
  await page.waitForSelector(`#qc[data-n="${n}"]`);
  await page.waitForTimeout(60);
  const r = await page.evaluate(async () => {
    const root = document.getElementById('qc'); if (!root) return { missing: true };
    const imgs = [...root.querySelectorAll('img')]; imgs.forEach((i) => { i.loading = 'eager'; });
    await Promise.all(imgs.map((i) => (i.complete ? 0 : new Promise((res) => { i.onload = i.onerror = res; setTimeout(res, 3000); }))));
    const W = innerWidth; const raw = root.innerText;
    const wide = [...root.querySelectorAll('.rich .katex-html .base, .rich img, .rich table, .rich pre, .rich p, .rich li')].filter((e) => { const b = e.getBoundingClientRect(); if (b.right <= W + 1) return false; for (let a = e; a && a !== root; a = a.parentElement) if (/auto|scroll/.test(getComputedStyle(a).overflowX)) return false; return true; }).length;
    const cut = [...root.querySelectorAll('.katex-display')].filter((d) => d.scrollWidth > d.clientWidth + 2).length;
    return { cut, katexErr: root.querySelectorAll('.katex-error').length, broken: imgs.filter((i) => !i.naturalWidth).length, noAlt: imgs.filter((i) => !i.alt).length, wide, sw: document.documentElement.scrollWidth - W,
      rawTex: /\\\(|\\\)|\\\[|\\frac|\\text|\$\$/.test(raw), entity: /&(amp|lt|gt|nbsp);/.test(raw), boxes: /[\uFFFD\u25A1]/.test(raw),
      empty: ['qc-content'].filter((id) => document.getElementById(id).innerText.trim().length < 5) };
  });
  if (r.missing) return ['page did not render'];
  if (r.katexErr) p.push(`${lang}: ${r.katexErr} maths expression(s) show as an error`);
  if (r.broken) p.push(`${lang}: ${r.broken} image(s) do not load`);
  if (r.sw > 1) p.push(`${lang}: the page itself runs off a phone screen`);
  if (r.wide) warn.push(`${lang}: wide content, scrolls sideways on a phone`);
  if (r.cut) warn.push(`${lang}: ${r.cut} wide equation(s), scroll sideways on a phone`);
  if (r.rawTex) p.push(`${lang}: raw LaTeX visible to the student`);
  if (r.entity) p.push(`${lang}: raw HTML entity visible`);
  if (r.boxes) p.push(`${lang}: missing-character boxes visible`);
  for (const e of r.empty) p.push(`${lang}: ${e.slice(3)} renders empty`);
  return p;
}
const ids = questions.map((q) => q.id); const out = {}; const todo = [];
for (const q of questions) { const h = hash(q); if (!all && old[q.id]?.hash === h && (old[q.id].status === 'pass') === (review[q.id]?.ok === true)) out[q.id] = old[q.id]; else todo.push([q, h]); }
if (refail) for (const q of questions) { const o = out[q.id]; if (o?.status === 'fail' && !o.issues.some((i) => i.includes('solution missing')) && (!process.argv.includes('--only-unchecked') || o.issues.some((i) => i.includes('could not be checked')))) { delete out[q.id]; todo.push([q, hash(q)]); } }
const WORKERS = Number(process.env.QC_WORKERS ?? 6); let next = 0; let doneCount = 0; const today = new Date().toISOString().slice(0, 10);
await Promise.all(Array.from({ length: WORKERS }, async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${base}/qc`); await page.waitForFunction(() => typeof window.__qcRender === 'function');
  while (next < todo.length) {
    const [q, h] = todo[next++]; errs.length = 0;
    const warn = []; const issues = dataChecks(q, ids, warn);
    if (!issues.length) for (const lang of Object.keys(q.content ?? {})) {
      // one slow or stuck question must not stop a run of thousands: reload the preview and try once more, then record it
      try { issues.push(...await renderChecks(page, q, lang, warn)); }
      catch { try { await page.goto(`${base}/qc`); await page.waitForFunction(() => typeof window.__qcRender === 'function'); issues.push(...await renderChecks(page, q, lang, warn)); } catch { issues.push(`${lang}: could not be checked (the page did not finish drawing)`); await page.goto(`${base}/qc`).catch(() => {}); } }
    } // no point drawing a question that already failed
    if (++doneCount % 1000 === 0) console.log(`  ${doneCount} of ${todo.length} checked`);
    if (errs.length) issues.push('page error: ' + errs[0].slice(0, 80));
    const rv = review[q.id];
    if (rv && rv.ok === false) issues.push('reviewer: ' + rv.note);
    out[q.id] = { status: issues.length ? 'fail' : rv?.ok ? 'pass' : 'auto', hash: h, checked: today, ...(issues.length ? { issues } : {}), ...(warn.length ? { warnings: warn } : {}) };
  }
  await ctx.close();
}));
await browser.close(); if (server) try { process.kill(-server.pid); } catch { /* already gone */ }
const ordered = Object.fromEntries(ids.map((i) => [i, out[i]]));
writeFileSync(qcPath, JSON.stringify(ordered) + '\n');
const n = (s) => Object.values(ordered).filter((x) => x.status === s).length;
console.log(`checked ${todo.length} of ${ids.length} | pass (automatic checks + read by a person) ${n('pass')} | auto (automatic checks only) ${n('auto')} | fail ${n('fail')}`);
const why = new Map(); for (const v of Object.values(ordered)) for (const i of v.issues ?? []) { const k = i.replace(/^(english|hindi)( (question|solution|option [A-H]))?: /, '').replace(/"[^"]*"/g, '"…"').replace(/\d+ /g, 'N ').slice(0, 70); why.set(k, (why.get(k) ?? 0) + 1); }
for (const [k, c] of [...why].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`  ${String(c).padStart(6)}  ${k}`);
process.exit(0);
