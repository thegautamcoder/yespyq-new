// Turns the question bank (content/questions.json, QC-passed questions only) into small static files under public/data,
// so the site never downloads the whole bank: a visitor fetches one chapter, one paper or one exam summary at a time.
//   site.json                     per-exam totals for the home page          exam/{exam}.json            chapter stats, question ids, paper list
//   ch/{exam}/{subject}/{ch}.json  full questions of one chapter              paper/{paperId}.json        full questions of one paper
//   loc/{n}.json                   question id -> where it lives + address    search/{exam}.json          one text line per question
//   cat/{exam}.json                subjects and chapters of a "lazy" exam     featured.json               a few quick questions for the home page
//   blog/index.json, blog/{slug}   articles written in content/blog/*.md (plain files: they are meant to be read)
//   routes.txt, routes-q.txt       every page / every question address (used by static-routes.mjs, then removed from the build)
// The big folders (ch, paper, search, exam, loc, cat) are written compressed and lightly scrambled as .bin files: a fifth of the size on the
// host, and not readable as plain text by a copy-bot. src/data/index.ts unpacks them in the browser.
// Also the single place a question's address (slug) is built. Run: npm run build:data
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { HOME, T } from '../src/lib/titles.ts';
import { gzipSync } from 'node:zlib';
import { marked } from 'marked';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = process.env.DATA_OUT ?? join(ROOT, 'public/data');           // overrides are for the scale test only
const CONTENT = process.env.CONTENT_DIR ?? join(ROOT, 'content');
const catalog = JSON.parse(readFileSync(ROOT + 'src/data/catalog.json', 'utf8'));
// Exams marked "lazy" keep their subjects and chapters out of the app bundle: the list lives in content/catalog-more.json.
const moreCat = existsSync(join(CONTENT, 'catalog-more.json')) ? JSON.parse(readFileSync(join(CONTENT, 'catalog-more.json'), 'utf8')) : {};
for (const e of catalog.exams) e.subjects ??= moreCat[e.id] ?? [];
const qc = JSON.parse(readFileSync(join(CONTENT, 'qc.json'), 'utf8'));
const everything = JSON.parse(readFileSync(join(CONTENT, 'questions.json'), 'utf8'));
// Every other exam arrives as one file (content/more/{exam}.json): checked in bulk, only passing questions inside. Read one exam at a time so memory stays flat.
const moreFile = (examId) => join(CONTENT, 'more', examId + '.json');
// 'pass' = automatic checks plus a person's read-through; 'auto' = automatic checks only. Both are published; 'fail' never is.
const questions = everything.filter((q) => ['pass', 'auto'].includes(qc[q.id]?.status));

/* ── addresses ── */
export const RESERVED = ['past-years', 'room', 'pyq-party', 'blog', 'print', 'print-pyq', 'pyq-book', 'search', 'login', 'credits', 'about', 'privacy', 'terms', 'test-series', 'tests', 'test-analysis', 'qc', 'assets', 'photos', 'exam-logos', 'sample-images', 'data', 'pyq', 'practice'];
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
  // too few English words (a formula, or a question written in Hindi): name it after its topic, or its chapter when the topic is not in Latin letters
  if (words.filter((w) => /[a-z]{3}/.test(w)).length < 2) words = (slugify(q.topic || '') || q.chapter).split('-').filter((w) => w && !BRANDS.includes(w)).concat('question');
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
const yearsOf = (q) => [...(q.year ? [q.year] : []), ...(q.alsoYears ?? [])];   // the same question asked again keeps every year
const paperIdOf = (q) => slugify([q.exam, q.year ?? 'undated', q.paperDate ? formatDate(q.paperDate, false) : '', q.shift].join(' '));
const paperShort = (q) => [q.paperDate ? formatDate(q.paperDate) : q.year ? String(q.year) : q.kind === 'practice' ? 'Practice question' : 'Year not tagged', q.shift].filter(Boolean).join(' · ');
const paperName = (q) => { const exam = examOf(q.exam)?.name ?? q.exam; return q.year ? [`${exam} ${yearsOf(q).join(', ')}`, q.paperDate ? formatDate(q.paperDate, false) : '', q.shift].filter(Boolean).join(' · ') : `${exam} · Year not tagged`; };
const sortKey = (q) => `${q.year ?? '0000'}|${q.paperDate ?? ''}|${q.shift}`;
const newestFirst = (a, b) => (sortKey(a) < sortKey(b) ? 1 : sortKey(a) > sortKey(b) ? -1 : 0);
const TYPE_ORDER = ['mcq-single', 'mcq-multi', 'numerical', 'other'];
const gradable = (q) => q.answer != null && q.type !== 'other';
const shard = (id) => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 256; };

rmSync(OUT, { recursive: true, force: true });
const PACKED = /^(ch|paper|search|exam|loc|cat|book|year)\//;
const KEY = [0x59, 0x50, 0x71, 0x21, 0xa7, 0x3c, 0x11, 0xe4, 0x6b, 0x92, 0x0d, 0xf5, 0x38, 0xc1, 0x7e, 0x84];   // same bytes in src/data/index.ts
const pack = (text) => { const b = gzipSync(Buffer.from(text), { level: 9 }); for (let i = 0; i < b.length; i++) b[i] ^= KEY[i % KEY.length]; return b; };
let bytes = 0, files = 0;
const write = (path, data) => { const f = join(OUT, path); mkdirSync(dirname(f), { recursive: true }); const text = typeof data === 'string' ? data : JSON.stringify(data); const out = PACKED.test(path) ? pack(text) : text; writeFileSync(PACKED.test(path) ? f.replace(/\.json$/, '.bin') : f, out); bytes += out.length; files++; };
// Images: point every <img> at our own copy (made by scripts/fetch-images.py). Anything not yet copied keeps its original address and is counted.
const imgMap = existsSync(join(CONTENT, 'image-map.json')) ? JSON.parse(readFileSync(join(CONTENT, 'image-map.json'), 'utf8')) : {};
// Images that carry another company's logo or watermark: any question using one stays off the site.
const blocked = new Set(existsSync(join(CONTENT, 'image-blocked.json')) ? JSON.parse(readFileSync(join(CONTENT, 'image-blocked.json'), 'utf8')) : []);
// Solutions written for questions that came without one; each was solved blind and matched the answer key.
const written = existsSync(join(CONTENT, 'written-solutions.json')) ? JSON.parse(readFileSync(join(CONTENT, 'written-solutions.json'), 'utf8')) : {};
const usedImg = new Set();
let ownImg = 0, outsideImg = 0;
const selfHostLinks = (html) => html.replace(/(<a[^>]+href=")([^"]+\.(?:png|jpe?g|gif|webp|svg))(")/gi, (m, a, u, b) => { const to = imgMap[u.replace(/&amp;/g, '&')]; if (to) { ownImg++; return a + to + b; } outsideImg++; return m; });
const selfHost = (html) => (typeof html !== 'string' || (!html.includes('<img') && !html.includes('<a ')) ? html : selfHostLinks(html).replace(/(<img[^>]+src=")([^"]+)(")/g, (m, a, u, b) => { const to = imgMap[u.replace(/&amp;/g, '&')]; if (to) { ownImg++; return a + to + b; } outsideImg++; return m; }));
// A question that would still pull an image from someone else's server, or still shows a web address, is held back.
const OUTSIDE = /<(?:img[^>]+src|a[^>]+href)="https?:\/\/[^"]+\.(?:png|jpe?g|gif|webp|svg)|<img[^>]+src="(?:https?:|data:)/i;
const visible = (q) => [...Object.values(q.content ?? {}), ...Object.values(q.solution ?? {}), ...Object.values(q.options ?? {}).flat().map((o) => o.html)].join(' ').replace(/<[^>]+>/g, ' ');
let heldForImages = 0;
const TAIL_TAG = /(?:<br\s*\/?>|&nbsp;|\s)*\[\s*(?:JEE\s*Mains?|JEE\s*Advanced|JEE\s*Adv\.?|NEET(?:\s*\(?UG\)?)?|AIEEE|IIT[- ]?JEE|AIPMT)[\s,-]*(?:19|20)\d\d[^\]<]{0,50}\]/gi;
/** Point images at our own copies, hold back anything that still leans on another site, and give every question its address and paper id. */
function prepare(list) {
  const out = [];
  for (const q of list) {
    if (q.noSolution && written[q.id]) { q.solution = { english: written[q.id] }; delete q.noSolution; }
    // the paper name typed at the end of the question ("[JEE Main 2019, 9 Jan (Shift 1)]") is already shown as a tag: drop the repeat
    for (const l of Object.keys(q.content ?? {})) q.content[l] = selfHost(q.content[l]).replace(TAIL_TAG, '');
    for (const l of Object.keys(q.solution ?? {})) q.solution[l] = selfHost(q.solution[l]);
    for (const l of Object.keys(q.options ?? {})) for (const o of q.options[l]) o.html = selfHost(o.html);
    for (const l of Object.keys(q.passage ?? {})) q.passage[l] = selfHost(q.passage[l]);
    const flat = JSON.stringify(q).replace(/\\"/g, '"');
    const pics = flat.match(/\/qimg\/[a-f0-9]+\.webp/g) ?? [];
    if ((flat.match(/\/qimg\/[a-f0-9]+\.webp/g) ?? []).some((x) => blocked.has(x)) || OUTSIDE.test(flat) || /(https?:\/\/|www\.)[^\s<"]+/.test(visible(q)) || /<a\b[^>]*href="https?:/i.test(flat)) { heldForImages++; continue; }
    for (const x of pics) usedImg.add(x);
    q.url = questionUrl(q); q.paper = paperIdOf(q); out.push(q);
  }
  return out;
}
const mainSet = prepare(questions); const baseByExam = new Map();
for (const q of mainSet) { const l = baseByExam.get(q.exam); if (l) l.push(q); else baseByExam.set(q.exam, [q]); }

/** A question can be read in English, in Hindi, or in both. Lists follow the language the student picks. */
const inEn = (q) => !!q.content.english, inHi = (q) => !!q.content.hindi;
const metaCount = {};
const metaOf = {}; const setMeta = (route, m) => { metaOf[route] = [m.title, m.desc]; };   // written into each page's own file by static-routes.mjs
const site = { total: 0, exams: {} }; const loc = {}; const qRoutes = []; let offered = everything.length; const routes = new Set(['/', '/search', '/login', '/credits', '/about', '/privacy', '/terms', '/tests', '/pyq-party', ...['party', 'dashboard', 'builder', 'history', 'bookmarks', 'notes', 'goals', 'settings'].map((p) => `/pyq-party/${p}`), '/print-pyq', '/pyq-book']);
for (const exam of catalog.exams) {
  const base = `/past-years/${exam.group}/${exam.id}`, papersBase = `/past-years/year-wise/${exam.group}/${exam.id}`;
  routes.add(base); routes.add(papersBase); routes.add(base + '/pdfs');
  if (!exam.subjects.length) continue;
  let all = baseByExam.get(exam.id) ?? [];
  if (existsSync(moreFile(exam.id))) { const raw = JSON.parse(readFileSync(moreFile(exam.id), 'utf8')); offered += raw.length; all = prepare(raw); }
  site.total += all.length; for (const q of all) qRoutes.push(q.url);
  if (exam.lazy) write(`cat/${exam.id}.json`, exam.subjects);
  routes.add(`/tests/${exam.id}`);
  const byChapter = new Map(); for (const q of all) { const k = `${q.subject}/${q.chapter}`; const l = byChapter.get(k); if (l) l.push(q); else byChapter.set(k, [q]); }
  const examYears = [...new Set(all.flatMap(yearsOf))].sort((a, b) => b - a);
  const perYear = new Map(examYears.map((y) => { const inYear = all.filter((q) => yearsOf(q).includes(y)); return [y, { n: inYear.length, papers: new Set(inYear.map((q) => q.paper)).size }]; }));
  const index = { total: all.length, years: examYears, subjectLatest: {}, chapters: {}, papers: [] };
  for (const s of exam.subjects) {
    routes.add(`${base}/${s.id}`);
    index.subjectLatest[s.id] = all.filter((q) => q.subject === s.id && q.year === examYears[0]).length;
    for (const c of s.units.flatMap((u) => u.chapters)) {
      routes.add(`${base}/${s.id}/${c.id}`); routes.add(`${base}/${s.id}/${c.id}/test`);
      const raw = byChapter.get(`${s.id}/${c.id}`) ?? [];
      const list = TYPE_ORDER.flatMap((t) => raw.filter((q) => q.type === t).sort(newestFirst));
      const years = examYears.map((year) => { const n = list.filter((q) => yearsOf(q).includes(year)).length; const y = perYear.get(year); return { year, questions: n, papers: y.papers, avgPerPaper: y.papers ? n / y.papers : 0, weightage: y.n ? (n / y.n) * 100 : 0, change: null }; });
      years.forEach((y, i) => { const prev = years[i + 1]; y.change = prev ? y.weightage - prev.weightage : null; });
      const withData = years.filter((y) => y.questions > 0).map((y) => y.year); const byType = {};
      for (const q of list) byType[q.type] = (byType[q.type] ?? 0) + 1;
      index.chapters[`${s.id}/${c.id}`] = { ids: list.map((q) => q.id), gradable: list.filter(gradable).length, ...(list.some((q) => inHi(q)) ? { langs: list.map((q) => (inEn(q) ? (inHi(q) ? 'b' : 'e') : 'h')).join(''), gradableIn: [list.filter((q) => inEn(q) && gradable(q)).length, list.filter((q) => inHi(q) && gradable(q)).length] } : {}),
        stats: { total: list.length, papers: new Set(list.map((q) => q.paper)).size, years, yearsCovered: withData.length, latest: years[0] ?? null, byType, minYear: withData.length ? Math.min(...withData) : null, maxYear: withData.length ? Math.max(...withData) : null } };
      if (list.length) write(`ch/${exam.id}/${s.id}/${c.id}.json`, list);
      for (const q of list) (loc[shard(q.id)] ??= {})[q.id] = [q.exam, q.subject, q.chapter, q.url];
    }
  }
  index.inLang = [all.filter(inEn).length, all.filter(inHi).length];
  // Year filter (Tests, PYQ Party): how many answerable questions each year has, and their ids by chapter in a file of its own, loaded only when a year is picked.
  { const by = {}; index.yearCounts = {};
    for (const q of all) if (gradable(q)) for (const y of yearsOf(q)) { ((by[y] ??= {})[`${q.subject}/${q.chapter}`] ??= []).push(q.id); const n = (index.yearCounts[y] ??= [0, 0]); if (inEn(q)) n[0]++; if (inHi(q)) n[1]++; }
    const only = { h: all.filter((q) => q.year && !inEn(q)).map((q) => q.id), e: index.inLang[1] ? all.filter((q) => q.year && !inHi(q)).map((q) => q.id) : [] };
    if (Object.keys(by).length) write(`year/${exam.id}.json`, { by, only }); }
  const papers = new Map();
  // Exams without paper dates (paperwise: false) are offered chapter-wise only: no paper files, nothing stored twice.
  if (exam.paperwise !== false) for (const q of all) { let p = papers.get(q.paper); if (!p) papers.set(q.paper, p = { id: q.paper, exam: q.exam, year: q.year, paperDate: q.paperDate, shift: q.shift, name: paperName(q), short: paperShort(q), languages: [], count: 0, key: sortKey(q), qs: [] }); p.qs.push(q); p.count++; for (const l of Object.keys(q.content)) if (!p.languages.includes(l)) p.languages.push(l); }
  for (const p of [...papers.values()].sort((a, b) => (a.key < b.key ? 1 : -1))) {
    // A year-wide set with hundreds of questions is not a paper: listing it would store every question twice. Real dated papers and small sets stay.
    if (!p.paperDate && p.count > 300) continue;
    const { qs, key, ...meta } = p; void key;
    index.papers.push({ ...meta, ids: qs.map((q) => q.id), gradable: qs.filter(gradable).length, bySubject: Object.fromEntries(exam.subjects.map((s) => [s.id, qs.filter((q) => q.subject === s.id).length]).filter(([, n]) => n)) });
    write(`paper/${p.id}.json`, qs); routes.add(`${papersBase}/${p.id}`); routes.add(`${papersBase}/${p.id}/test`);
  }
  /* PYQ Books: ready-made sets of question ids for this exam. Every book is built from facts in the bank (year, type, chapter size), newest questions first. */
  // One shelf per language: the English shelf never holds a Hindi-only question, and the other way round.
  for (const [suffix, can] of index.inLang[1] >= 10 ? [['', inEn], ['-hi', inHi]] : [['', () => true]]) {
    const mineAll = all.filter(can); const byChapterAll = byChapter; { const byChapter = new Map([...byChapterAll].map(([k, l]) => [k, l.filter(can)]));
    const all = mineAll; const examYears = [...new Set(all.flatMap(yearsOf))].sort((a, b) => b - a);
    const fresh = [...all].sort(newestFirst); const ok = fresh.filter((q) => gradable(q) && !q.noSolution); /* books promise a solution on every page */ const books = [];
    // Every book has an index: its questions are grouped into sections (years, chapters or topics, whichever tells the reader most) and kept in that order.
    const nameOf = new Map(exam.subjects.flatMap((x) => x.units.flatMap((u) => u.chapters.map((c) => [`${x.id}/${c.id}`, [x.name, c.name]]))));
    const sections = (id, list) => {
      const by = (key) => { const m = new Map(); for (const q of list) { const k = key(q); const l = m.get(k); if (l) l.push(q); else m.set(k, [q]); } return m; };
      const years = by((q) => q.year ?? 0), chaps = by((q) => `${q.subject}/${q.chapter}`), subs = by((q) => q.subject);
      const out = (m, title, group = () => '') => [...m].map(([k, l]) => ({ t: title(k), g: group(k), l }));
      const yearly = () => out(new Map([...years].sort((x, y) => y[0] - x[0])), (y) => (y ? String(y) : 'Year not recorded'));
      const dated = (years.size > 1 || !years.has(0)) && years.size > 1;
      if ((id === 'last-5-years' || id === 'classics') && dated) return yearly();
      if (chaps.size > 1) {
        // small chapters of a subject share one line, so the index stays readable
        const big = [], small = new Map();
        for (const [k, l] of [...chaps].sort((x, y) => y[1].length - x[1].length)) if (l.length >= 4 && big.length < 40) big.push([k, l]); else { const sid = k.split('/')[0]; const m = small.get(sid); if (m) m.push(...l); else small.set(sid, [...l]); }
        const res = [...big.map(([k, l]) => ({ t: nameOf.get(k)?.[1] ?? k, g: nameOf.get(k)?.[0] ?? '', l })), ...[...small].map(([sid, l]) => { const g = exam.subjects.find((x) => x.id === sid)?.name ?? ''; return { t: big.some(([k]) => k.startsWith(sid + '/')) ? 'More chapters' : 'All chapters', g, l }; })];
        const weight = new Map(); for (const r of res) weight.set(r.g, (weight.get(r.g) ?? 0) + r.l.length);
        const sorted = res.sort((x, y) => weight.get(y.g) - weight.get(x.g) || (x.g < y.g ? -1 : x.g > y.g ? 1 : 0) || (x.t === 'More chapters') - (y.t === 'More chapters') || y.l.length - x.l.length);
        return subs.size > 1 ? sorted : sorted.map((r) => ({ ...r, g: '' }));
      }
      const topics = by((q) => q.topic || 'More questions'); const good = [...topics].filter(([t, l]) => t !== 'More questions' && l.length >= 4);
      if (!id.startsWith('topic-') && good.length >= 3) { const rest = list.filter((q) => !good.some(([t]) => t === q.topic)); return [...good.sort((x, y) => y[1].length - x[1].length).slice(0, 30), ...(rest.length ? [['More questions', rest]] : [])].map(([t, l]) => ({ t, g: '', l })).concat(good.slice(30).length ? [{ t: 'Other topics', g: '', l: good.slice(30).flatMap(([, l]) => l) }] : []); }
      if (dated) return yearly();
      return Array.from({ length: Math.ceil(list.length / 20) }, (_, i) => ({ t: `Set ${i + 1}`, g: '', l: list.slice(i * 20, i * 20 + 20) }));
    };
    const add = (id, title, sub, color, list) => { if (list.length < 10) return; const secs = sections(id, list).filter((x) => x.l.length); const ids = secs.flatMap((x) => x.l.map((q) => q.id)); if (new Set(ids).size !== list.length) throw new Error(`book ${exam.id}/${id}: index lost questions`); books.push({ id, title, sub, color, ids, secs: secs.map((x) => [x.t, x.l.length, x.g]) }); };
    const bySize = [...byChapter].sort((a, b) => b[1].length - a[1].length).map(([k]) => k);
    const spread = (keys, per, cap) => { const out = []; for (let r = 0; r < per && out.length < cap; r++) for (const k of keys) { const q = (byChapter.get(k) ?? []).filter((q) => gradable(q) && !q.noSolution).sort(newestFirst)[r]; if (q && out.length < cap) out.push(q); } return out; };
    add('must-do', 'Must Do 100', 'Ten from each of the ten biggest chapters', 'amber', spread(bySize.slice(0, 10), 10, 100));
    add('top-500', 'Top 500', 'The newest questions from every chapter, biggest chapters first', 'blue', spread(bySize, 12, 500));
    if (examYears[0]) add(`pyqs-${examYears[0]}`, `${examYears[0]} PYQs`, `Every ${examYears[0]} question we have, up to 300`, 'green', ok.filter((q) => yearsOf(q).includes(examYears[0])).slice(0, 300));
    if (examYears.length > 2) add('last-5-years', 'Last 5 Years', `${examYears[Math.min(4, examYears.length - 1)]} to ${examYears[0]}, up to 100 from each year`, 'violet', examYears.slice(0, 5).flatMap((y) => ok.filter((q) => q.year === y).slice(0, 100)));
    add('numerical-only', 'Numerical Only', 'Type-in-the-answer questions, no options to lean on', 'red', ok.filter((q) => q.type === 'numerical').slice(0, 300));
    add('multi-correct', 'Multi-Correct', 'More than one option is right', 'teal', ok.filter((q) => q.type === 'mcq-multi').slice(0, 300));
    add('hard-ones', 'Hard Ones', 'Questions tagged hard in the bank', 'ink', ok.filter((q) => q.difficulty === 'hard').slice(0, 300));
    for (const s of exam.subjects.filter((x) => x.id !== 'mixed').map((x) => ({ x, n: all.filter((q) => q.subject === x.id).length })).sort((a, b) => b.n - a.n).slice(0, 4)) add(`best-of-${s.x.id}`.slice(0, 60), `${s.x.name} 100`, `The newest 100 from ${s.x.name}`, 'sky', ok.filter((q) => q.subject === s.x.id).slice(0, 100));
    // more shelves: one book per recent year, per class, per subject, per big chapter and per big topic, plus quick sets by length and level
    for (const y of examYears.slice(1, 8)) add(`pyqs-${y}`, `${y} PYQs`, `Questions from ${y}, up to 300`, 'green', ok.filter((q) => yearsOf(q).includes(y)).slice(0, 300));
    for (const cls of [11, 12, 10, 9]) add(`class-${cls}`, `Class ${cls} Collection`, `From Class ${cls} chapters, newest first`, 'violet', ok.filter((q) => (exam.class ?? chapterOf(exam, q.subject, q.chapter)?.class) === cls).slice(0, 300));
    for (const s of exam.subjects.filter((x) => x.id !== 'mixed').map((x) => ({ x, n: all.filter((q) => q.subject === x.id).length })).sort((a, b) => b.n - a.n).slice(4, 14)) add(`best-of-${s.x.id}`.slice(0, 60), `${s.x.name} 100`, `The newest 100 from ${s.x.name}`, 'sky', ok.filter((q) => q.subject === s.x.id).slice(0, 100));
    for (const k of bySize.slice(0, 20)) { const [sid, cid] = k.split('/'); const c = chapterOf(exam, sid, cid); if (c && cid !== 'mixed-questions' && !cid.startsWith('papers-')) add(`chapter-${cid}`.slice(0, 60), c.name.slice(0, 40), 'One big chapter, newest 150 questions', 'blue', (byChapter.get(k) ?? []).filter(gradable).sort(newestFirst).slice(0, 150)); }
    const topics = new Map(); for (const q of ok) if (q.topic) { const l = topics.get(q.topic); if (l) l.push(q); else topics.set(q.topic, [q]); }
    for (const [t, l] of [...topics].sort((a, b) => b[1].length - a[1].length).slice(0, 16)) if (/^[\x20-\x7e]+$/.test(t)) add(`topic-${slugify(t)}`.slice(0, 60), t.slice(0, 40), 'A most-asked topic, newest first', 'teal', l.slice(0, 120));
    const len = (q) => stripHtml((suffix ? q.content.hindi : q.content.english) ?? Object.values(q.content)[0] ?? '').length;
    add('quick-ones', 'Quick Ones', 'Short questions you can clear fast: low effort, steady gain', 'amber', ok.filter((q) => len(q) > 15 && len(q) < 110 && !q.passage).slice(0, 200));
    add('long-ones', 'Long Ones', 'Wordy questions that eat time: learn to read them fast', 'ink', ok.filter((q) => len(q) > 420).slice(0, 150));
    add('easy-ones', 'Easy Starters', 'Questions tagged easy in the bank', 'green', ok.filter((q) => q.difficulty === 'easy').slice(0, 300));
    add('single-correct', 'Single-Correct 200', 'Plain one-answer MCQs, newest first', 'sky', ok.filter((q) => q.type === 'mcq-single').slice(0, 200));
    const olds = examYears.length > 6 ? ok.filter((q) => q.year && q.year <= examYears[Math.min(examYears.length - 1, 8)]) : []; add('classics', 'Classics', 'Older papers that still teach', 'red', olds.slice(0, 200));
    if (!exam.id.endsWith('-practice')) add('year-not-tagged', 'Untagged Extras', 'Exam questions whose year is not recorded', 'ink', ok.filter((q) => !q.year).slice(0, 200));
    { const seen = new Set(); for (let i = books.length - 1; i >= 0; i--) { if (seen.has(books[i].id)) books.splice(i, 1); else seen.add(books[i].id); } }
    if (books.length) { write(`book/${exam.id}${suffix}.json`, books); routes.add(`/pyq-book/${exam.id}`); site.books = (site.books ?? 0) + books.length; }
  } }
  for (const [k, c] of Object.entries(index.chapters)) metaCount[`${exam.id}/${k}`] = [c.ids.length, c.langs ? c.gradableIn[0] : c.ids.length];
  write(`exam/${exam.id}.json`, index);
  { const ys = all.map((q) => q.year).filter(Boolean); const lo = ys.length ? ys.reduce((a, b) => Math.min(a, b)) : null, hi = ys.length ? ys.reduce((a, b) => Math.max(a, b)) : null;
    setMeta(base, T.exam(exam, all.length, lo, hi)); setMeta(papersBase, T.papers(exam)); setMeta(`/tests/${exam.id}`, T.tests(exam)); setMeta(`/pyq-book/${exam.id}`, T.books(exam));
    for (const s of exam.subjects) { setMeta(`${base}/${s.id}`, T.subject(exam, s.name)); for (const u of s.units) for (const c of u.chapters) { const x = index.chapters[`${s.id}/${c.id}`]; if (x) setMeta(`${base}/${s.id}/${c.id}`, T.chapter(exam, s.name, c.name, x.stats.total, x.stats.minYear, x.stats.maxYear)); } }
    for (const p of index.papers) setMeta(`${papersBase}/${p.id}`, T.paper(p.name, p.count)); }
  // one line per question: text, topic, paper (a bare year where there is no paper name, to keep the file small), address
  write(`search/${exam.id}.json`, all.map((q) => [stripHtml(q.content.english ?? Object.values(q.content)[0] ?? '').slice(0, exam.lazy ? 160 : 220), q.topic ?? '', exam.paperwise === false ? q.year ?? 0 : paperName(q), q.url]));
  // "hot" chapters: biggest share of the latest paper; for exams without dated papers, simply the chapters holding the most questions (share of the whole bank)
  const hot = exam.paperwise === false
    ? Object.entries(index.chapters).sort((a, b) => b[1].ids.length - a[1].ids.length).slice(0, 3).map(([k, c]) => ({ key: k, weightage: all.length ? (c.ids.length / all.length) * 100 : 0 }))
    : Object.entries(index.chapters).filter(([, c]) => c.stats.latest).sort((a, b) => b[1].stats.latest.weightage - a[1].stats.latest.weightage).slice(0, 3).map(([k, c]) => ({ key: k, weightage: c.stats.latest.weightage }));
  const ys = all.map((q) => q.year).filter(Boolean);
  site.exams[exam.id] = { total: all.length, papers: index.papers.length, tests: Object.values(index.chapters).filter((c) => c.gradable >= 5).length, chapters: Object.values(index.chapters).filter((c) => c.ids.length).length, minYear: ys.length ? Math.min(...ys) : null, maxYear: ys.length ? Math.max(...ys) : null, hot };
}
for (const [n, m] of Object.entries(loc)) write(`loc/${n}.json`, m);
write('site.json', site);
write('featured.json', mainSet.filter((q) => q.year >= 2019 && q.type === 'mcq-single' && gradable(q) && !q.passage && !q.images?.length && q.options.english?.length === 4 && !/<img/.test(q.content.english ?? '')).slice(0, 400).filter((_, i, a) => i % Math.max(1, Math.floor(a.length / 24)) === 0).slice(0, 24));
/* ── blog: content/blog/*.md (front matter + Markdown) -> blog/index.json + blog/{slug}.json ── */
const blogDir = join(CONTENT, 'blog'); const posts = [];
if (existsSync(blogDir)) for (const f of readdirSync(blogDir).filter((x) => x.endsWith('.md')).sort()) {
  const m = readFileSync(join(blogDir, f), 'utf8').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/); if (!m) continue;
  const fm = Object.fromEntries(m[1].split('\n').filter((l) => l.includes(': ')).map((l) => { const i = l.indexOf(': '); return [l.slice(0, i).trim(), l.slice(i + 2).trim().replace(/^"(.*)"$/, '$1')]; }));
  if (!fm.slug || !fm.title) continue;
  // only exams that are live get a "practise now" button
  const exams = (fm.exams ?? '').replace(/[\[\]]/g, '').split(',').map((x) => x.trim()).filter((id) => catalog.exams.some((e) => e.id === id && e.subjects.length));
  const meta = { slug: fm.slug, title: fm.title, description: fm.description ?? '', category: fm.category ?? 'PYQ method', exams, minutes: Number(fm.minutes) || 4 };
  posts.push(meta); write(`blog/${fm.slug}.json`, { ...meta, html: marked.parse(m[2]) }); routes.add(`/blog/${fm.slug}`); setMeta(`/blog/${fm.slug}`, T.post(meta.title, meta.description));
}
if (posts.length) { write('blog/index.json', posts); routes.add('/blog'); }
write('routes.txt', [...routes].join('\n') + '\n'); write('routes-q.txt', qRoutes.join('\n') + '\n');
console.log(`images: ${ownImg} served from our own copies; ${heldForImages} questions held back (an image could not be copied, or an outside link is still in the text)`);
console.log(`blog: ${posts.length} articles`);
console.log(`data: ${site.total} of ${offered} questions live, ${Object.keys(site.exams).length} exams, ${routes.size} pages + ${qRoutes.length} question addresses, ${files} files, ${(bytes / 1e6).toFixed(0)} MB`);
writeFileSync(join(CONTENT, 'image-used.json'), JSON.stringify([...usedImg]));   // static-routes.mjs publishes only these
setMeta('/', HOME); setMeta('/tests', T.tests()); setMeta('/blog', T.page.blog); setMeta('/print-pyq', T.page.print); setMeta('/pyq-party', T.page.party); setMeta('/pyq-party/party', T.page.party);
for (const k of ['about', 'privacy', 'terms']) setMeta(`/${k}`, T.page[k]);
writeFileSync(join(CONTENT, 'page-meta.json'), JSON.stringify(metaOf));
// For the Cloudflare worker (server/site.js): chapter lists and wave-1 sitemaps. Kept outside the build, so nothing here is public until the worker serves it.
{ const S = new URL('../server/seo/', import.meta.url).pathname; rmSync(S, { recursive: true, force: true }); mkdirSync(S + 'exam', { recursive: true }); const SITE = 'https://yespyq.com'; const exams = [], chapters = [];
  for (const e of catalog.exams) { const x = site.exams[e.id]; if (!x?.total) continue; const base = `/past-years/${e.group}/${e.id}`; exams.push(base);
    const subs = e.subjects.map((s) => [s.id, s.name, s.units.flatMap((u) => u.chapters).map((c) => { const m = metaCount[`${e.id}/${s.id}/${c.id}`]; if (m?.[0] >= 10) chapters.push(`${base}/${s.id}/${c.id}`); return [c.id, c.name, m?.[0] ?? 0, m?.[1] ?? 0]; }).filter((c) => c[2] > 0)]).filter((s) => s[2].length);
    writeFileSync(`${S}exam/${e.id}.json`, JSON.stringify({ name: e.name, group: e.group, practice: e.id.endsWith('-practice'), subs })); }
  const maps = { main: ['/', '/tests', '/pyq-party', '/pyq-book', '/print-pyq', '/blog', '/about'], exams, chapters, articles: posts.map((p) => `/blog/${p.slug}`) };
  const xml = (tag, item, l) => `<?xml version="1.0" encoding="UTF-8"?>\n<${tag} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${l.map((u) => `<${item}><loc>${SITE}${u}</loc></${item}>`).join('')}</${tag}>\n`;
  for (const [k, l] of Object.entries(maps)) writeFileSync(`${S}sitemap-${k}.xml`, xml('urlset', 'url', l)); writeFileSync(`${S}sitemap.xml`, xml('sitemapindex', 'sitemap', Object.keys(maps).map((k) => `/sitemap-${k}.xml`)));
  console.log('sitemaps:', Object.entries(maps).map(([k, l]) => `${k} ${l.length}`).join(', ')); }
