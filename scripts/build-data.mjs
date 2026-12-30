// Turns the question bank (content/questions.json, QC-passed questions only) into small static files under public/data,
// so the site never downloads the whole bank: a visitor fetches one chapter, one paper or one exam summary at a time.
//   site.json                     per-exam totals for the home page          exam/{exam}.json            chapter stats, question ids, paper list
//   ch/{exam}/{subject}/{ch}.json  full questions of one chapter              paper/{paperId}.json        full questions of one paper
//   loc/{n}.json                   question id -> where it lives + address    search/{exam}.json          one text line per question
//   featured.json                  a few quick questions for the home page    routes.txt                  every address the site serves
// Also the single place a question's address (slug) is built. Run: npm run build:data
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = process.env.DATA_OUT ?? join(ROOT, 'public/data');           // overrides are for the scale test only
const CONTENT = process.env.CONTENT_DIR ?? join(ROOT, 'content');
const catalog = JSON.parse(readFileSync(ROOT + 'src/data/catalog.json', 'utf8'));
const qc = JSON.parse(readFileSync(join(CONTENT, 'qc.json'), 'utf8'));
const everything = JSON.parse(readFileSync(join(CONTENT, 'questions.json'), 'utf8'));
// 'pass' = automatic checks plus a person's read-through; 'auto' = automatic checks only. Both are published; 'fail' never is.
const questions = everything.filter((q) => ['pass', 'auto'].includes(qc[q.id]?.status));

/* ── addresses ── */
export const RESERVED = ['past-years', 'room', 'search', 'login', 'credits', 'test-series', 'test-analysis', 'qc', 'assets', 'photos', 'exam-logos', 'sample-images', 'data', 'pyq', 'practice'];
export const BRANDS = ['allen', 'pw', 'physicswallah', 'wallah', 'aakash', 'fiitjee', 'unacademy', 'byju', 'byjus', 'vedantu', 'examside', 'examgoal', 'narayana', 'chaitanya', 'embibe', 'testbook', 'doubtnut', 'toppr', 'careers360', 'mathongo', 'vidyamandir', 'bansal', 'etoos'];
const SKIP = new Set(['a', 'an', 'the', 'of', 'is', 'are', 'in', 'on', 'to', 'and', 'that', 'its', 'which', 'following', 'such', 'as', 'with', 'for', 'by', 'at', 'if', 'then']);
const NAME_MAX = 60;
const stripHtml = (html) => html.replace(/<math[\s\S]*?<\/math>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\\[()[\]]|\$\$/g, ' ').replace(/\\[a-zA-Z]+/g, ' ').replace(/[{}^_&]/g, ' ').replace(/\s+/g, ' ').trim();
const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const examOf = (id) => catalog.exams.find((e) => e.id === id);
const chapterOf = (exam, s, c) => exam?.subjects.find((x) => x.id === s)?.units.flatMap((u) => u.chapters).find((x) => x.id === c);
/** Readable part of the address: first meaningful English words (max 7 words, 60 characters), never maths or brand names; topic or chapter if too few words. */
function questionName(q) {
  const plain = (q.content.english ?? '').replace(/\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|<math[\s\S]*?<\/math>/g, ' ');
  let words = slugify(stripHtml(plain)).split('-').filter((w) => w && !SKIP.has(w) && !BRANDS.includes(w));
  if (words.filter((w) => /[a-z]{3}/.test(w)).length < 2) words = slugify(q.topic || q.chapter).split('-').filter((w) => !BRANDS.includes(w)).concat('question');
  const out = [];
  for (const w of words.slice(0, 7)) { if ([...out, w].join('-').length > NAME_MAX) break; out.push(w); }
  return out.join('-') || 'question';
}
/** [class] / subject / chapter / exam / pyq|practice / [year-]name-id. Only the id finds the question; the rest can change and old links redirect. */
export function questionUrl(q) {
  const exam = examOf(q.exam); const cls = exam?.class ?? chapterOf(exam, q.subject, q.chapter)?.class; const pyq = q.kind !== 'practice';
  return `${cls ? `/class-${cls}` : ''}/${q.subject}/${q.chapter}/${q.exam}/${pyq ? 'pyq' : 'practice'}/${pyq && q.year ? q.year + '-' : ''}${questionName(q)}-${q.id}`;
}

/* ── papers ── */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const formatDate = (iso, withYear = true) => { if (!iso) return ''; const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]}${withYear ? ' ' + y : ''}`; };
const paperIdOf = (q) => slugify([q.exam, q.year ?? 'undated', q.paperDate ? formatDate(q.paperDate, false) : '', q.shift].join(' '));
const paperShort = (q) => [q.paperDate ? formatDate(q.paperDate) : q.year ? String(q.year) : 'Year not tagged', q.shift].filter(Boolean).join(' · ');
const paperName = (q) => { const exam = examOf(q.exam)?.name ?? q.exam; return q.year ? [`${exam} ${q.year}`, q.paperDate ? formatDate(q.paperDate, false) : '', q.shift].filter(Boolean).join(' · ') : `${exam} · Year not tagged`; };
const sortKey = (q) => `${q.year ?? '0000'}|${q.paperDate ?? ''}|${q.shift}`;
const newestFirst = (a, b) => (sortKey(a) < sortKey(b) ? 1 : sortKey(a) > sortKey(b) ? -1 : 0);
const TYPE_ORDER = ['mcq-single', 'mcq-multi', 'numerical', 'other'];
const gradable = (q) => q.answer != null && q.type !== 'other';
const shard = (id) => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 64; };

rmSync(OUT, { recursive: true, force: true });
const write = (path, data) => { const f = join(OUT, path); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, typeof data === 'string' ? data : JSON.stringify(data)); };
// Images: point every <img> at our own copy (made by scripts/fetch-images.py). Anything not yet copied keeps its original address and is counted.
const imgMap = existsSync(join(CONTENT, 'image-map.json')) ? JSON.parse(readFileSync(join(CONTENT, 'image-map.json'), 'utf8')) : {};
let ownImg = 0, outsideImg = 0;
const selfHostLinks = (html) => html.replace(/(<a[^>]+href=")([^"]+\.(?:png|jpe?g|gif|webp|svg))(")/gi, (m, a, u, b) => { const to = imgMap[u.replace(/&amp;/g, '&')]; if (to) { ownImg++; return a + to + b; } outsideImg++; return m; });
const selfHost = (html) => (typeof html !== 'string' || (!html.includes('<img') && !html.includes('<a ')) ? html : selfHostLinks(html).replace(/(<img[^>]+src=")([^"]+)(")/g, (m, a, u, b) => { const to = imgMap[u.replace(/&amp;/g, '&')]; if (to) { ownImg++; return a + to + b; } outsideImg++; return m; }));
for (const q of questions) {
  for (const l of Object.keys(q.content ?? {})) q.content[l] = selfHost(q.content[l]);
  for (const l of Object.keys(q.solution ?? {})) q.solution[l] = selfHost(q.solution[l]);
  for (const l of Object.keys(q.options ?? {})) for (const o of q.options[l]) o.html = selfHost(o.html);
  for (const l of Object.keys(q.passage ?? {})) q.passage[l] = selfHost(q.passage[l]);
}
// A question that would still pull an image from someone else's server is held back until that image is copied.
const OUTSIDE = /<(?:img[^>]+src|a[^>]+href)="https?:\/\/[^"]+\.(?:png|jpe?g|gif|webp|svg)|<img[^>]+src="(?:https?:|data:)/i;
const before = questions.length;
const visible = (q) => [...Object.values(q.content ?? {}), ...Object.values(q.solution ?? {}), ...Object.values(q.options ?? {}).flat().map((o) => o.html)].join(' ').replace(/<[^>]+>/g, ' ');
for (let i = questions.length - 1; i >= 0; i--) { const q = questions[i]; if (OUTSIDE.test(JSON.stringify(q).replace(/\\"/g, '"')) || /(https?:\/\/|www\.)[^\s<"]+/.test(visible(q)) || /<a\b[^>]*href="https?:/i.test(JSON.stringify(q).replace(/\\"/g, '"'))) questions.splice(i, 1); }
const heldForImages = before - questions.length;
for (const q of questions) { q.url = questionUrl(q); q.paper = paperIdOf(q); }

const site = { total: questions.length, exams: {} }; const loc = {}; const routes = new Set(['/', '/search', '/login', '/credits', '/test-series', '/test-analysis/sample', ...['overview', 'performance', 'score-booster', 'attempt', 'difficulty', 'question-type', 'time', 'movement', 'rankers'].map((v) => `/test-analysis/sample/${v}`), '/room', ...['party', 'builder', 'history', 'bookmarks', 'notes', 'goals', 'settings'].map((p) => `/room/${p}`)]);
for (const exam of catalog.exams) {
  const base = `/past-years/${exam.group}/${exam.id}`, papersBase = `/past-years/year-wise/${exam.group}/${exam.id}`;
  routes.add(base); routes.add(papersBase); routes.add(base + '/pdfs');
  const all = questions.filter((q) => q.exam === exam.id);
  if (!exam.subjects.length) continue;
  routes.add(`/test-series/${exam.id}`);
  const examYears = [...new Set(all.map((q) => q.year).filter(Boolean))].sort((a, b) => b - a);
  const perYear = new Map(examYears.map((y) => { const inYear = all.filter((q) => q.year === y); return [y, { n: inYear.length, papers: new Set(inYear.map((q) => q.paper)).size }]; }));
  const index = { total: all.length, years: examYears, subjectLatest: {}, chapters: {}, papers: [] };
  for (const s of exam.subjects) {
    routes.add(`${base}/${s.id}`);
    index.subjectLatest[s.id] = all.filter((q) => q.subject === s.id && q.year === examYears[0]).length;
    for (const c of s.units.flatMap((u) => u.chapters)) {
      routes.add(`${base}/${s.id}/${c.id}`); routes.add(`${base}/${s.id}/${c.id}/test`);
      const raw = all.filter((q) => q.subject === s.id && q.chapter === c.id);
      const list = TYPE_ORDER.flatMap((t) => raw.filter((q) => q.type === t).sort(newestFirst));
      const years = examYears.map((year) => { const n = list.filter((q) => q.year === year).length; const y = perYear.get(year); return { year, questions: n, papers: y.papers, avgPerPaper: y.papers ? n / y.papers : 0, weightage: y.n ? (n / y.n) * 100 : 0, change: null }; });
      years.forEach((y, i) => { const prev = years[i + 1]; y.change = prev ? y.weightage - prev.weightage : null; });
      const withData = years.filter((y) => y.questions > 0).map((y) => y.year); const byType = {};
      for (const q of list) byType[q.type] = (byType[q.type] ?? 0) + 1;
      index.chapters[`${s.id}/${c.id}`] = { ids: list.map((q) => q.id), gradable: list.filter(gradable).length,
        stats: { total: list.length, papers: new Set(list.map((q) => q.paper)).size, years, yearsCovered: withData.length, latest: years[0] ?? null, byType, minYear: withData.length ? Math.min(...withData) : null, maxYear: withData.length ? Math.max(...withData) : null } };
      if (list.length) write(`ch/${exam.id}/${s.id}/${c.id}.json`, list);
      for (const q of list) (loc[shard(q.id)] ??= {})[q.id] = [q.exam, q.subject, q.chapter, q.url];
    }
  }
  const papers = new Map();
  for (const q of all) { let p = papers.get(q.paper); if (!p) papers.set(q.paper, p = { id: q.paper, exam: q.exam, year: q.year, paperDate: q.paperDate, shift: q.shift, name: paperName(q), short: paperShort(q), languages: [], count: 0, key: sortKey(q), qs: [] }); p.qs.push(q); p.count++; for (const l of Object.keys(q.content)) if (!p.languages.includes(l)) p.languages.push(l); }
  for (const p of [...papers.values()].sort((a, b) => (a.key < b.key ? 1 : -1))) {
    const { qs, key, ...meta } = p; void key;
    index.papers.push({ ...meta, ids: qs.map((q) => q.id), gradable: qs.filter(gradable).length, bySubject: Object.fromEntries(exam.subjects.map((s) => [s.id, qs.filter((q) => q.subject === s.id).length]).filter(([, n]) => n)) });
    write(`paper/${p.id}.json`, qs); routes.add(`${papersBase}/${p.id}`); routes.add(`${papersBase}/${p.id}/test`);
  }
  write(`exam/${exam.id}.json`, index);
  write(`search/${exam.id}.json`, all.map((q) => [q.id, stripHtml(q.content.english ?? Object.values(q.content)[0] ?? '').slice(0, 220), q.topic ?? '', paperName(q), q.url]));
  const hot = Object.entries(index.chapters).filter(([, c]) => c.stats.latest).sort((a, b) => b[1].stats.latest.weightage - a[1].stats.latest.weightage).slice(0, 3).map(([k, c]) => ({ key: k, weightage: c.stats.latest.weightage }));
  const ys = all.map((q) => q.year).filter(Boolean);
  site.exams[exam.id] = { total: all.length, papers: index.papers.length, chapters: Object.values(index.chapters).filter((c) => c.ids.length).length, minYear: ys.length ? Math.min(...ys) : null, maxYear: ys.length ? Math.max(...ys) : null, hot };
}
for (const [n, m] of Object.entries(loc)) write(`loc/${n}.json`, m);
write('site.json', site);
write('featured.json', questions.filter((q) => q.year >= 2019 && q.type === 'mcq-single' && gradable(q) && !q.passage && !q.images?.length && q.options.english?.length === 4 && !/<img/.test(q.content.english ?? '')).slice(0, 400).filter((_, i, a) => i % Math.max(1, Math.floor(a.length / 24)) === 0).slice(0, 24));
for (const q of questions) routes.add(q.url);
write('routes.txt', [...routes].join('\n') + '\n');
console.log(`images: ${ownImg} served from our own copies; ${heldForImages} questions held back (an image could not be copied, or an outside link is still in the text)`);
console.log(`data: ${questions.length} of ${everything.length} questions live, ${Object.keys(site.exams).length} exams, ${routes.size} addresses`);
