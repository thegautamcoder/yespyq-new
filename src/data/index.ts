// Single data module. Every screen reads content through these functions only.
// Questions are NOT bundled. scripts/build-data.mjs splits the bank into small files under /data and these functions fetch the one
// they need, once, and remember it. A function that needs a file not yet loaded pauses the screen (React Suspense) until it arrives.
import catalogJson from './catalog.json';
import { readStore } from '../lib/store';
import logosJson from './logos.json';
import type { ChapterStats, Chapter, Exam, Group, Paper, QType, Question, Subject, YearStat } from './types';
export * from './types';

const catalog = catalogJson as unknown as { groups: Group[]; exams: Exam[] };

/* ── copy-bots ── */
/** True when the page is being driven by an automation tool on the live site. Real visitors never have this flag; a scripted browser sent to copy the bank does. */
export const automated = typeof navigator !== 'undefined' && navigator.webdriver === true && /(^|\.)yespyq\.com$/.test(location.hostname);

/* ── loading ── */
type Entry = { v?: unknown; p: Promise<void>; done: boolean };
const cache = new Map<string, Entry>();
const known = new Map<string, Question>(); // every question downloaded so far, by id
// The big data folders are stored compressed and lightly scrambled (see scripts/build-data.mjs): smaller downloads, and not plain text for a copy-bot.
const PACKED = /^(ch|paper|search|exam|loc|cat|book|year)\//;
const KEY = [0x59, 0x50, 0x71, 0x21, 0xa7, 0x3c, 0x11, 0xe4, 0x6b, 0x92, 0x0d, 0xf5, 0x38, 0xc1, 0x7e, 0x84];
async function fetchData(path: string): Promise<unknown> {
  if (automated) return null;
  const packed = PACKED.test(path);
  const r = await fetch(`${import.meta.env.BASE_URL}data/${packed ? path.replace(/\.json$/, '.bin') : path}`);
  if (!r.ok) return null;
  if (!packed) return r.json();
  const b = new Uint8Array(await r.arrayBuffer());
  for (let i = 0; i < b.length; i++) b[i] ^= KEY[i % KEY.length];
  if (b[0] !== 0x1f || b[1] !== 0x8b) return null;   // not one of our files (a host answering a missing file with a web page)
  if (typeof DecompressionStream === 'function') return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  const { gunzipSync, strFromU8 } = await import('fflate');   // older phones: unpack in script
  return JSON.parse(strFromU8(gunzipSync(b)));
}
function start(path: string): Entry {
  let e = cache.get(path);
  if (!e) {
    e = { done: false, p: Promise.resolve() };
    const ent = e;
    ent.p = fetchData(path).catch(() => null).then((v) => { ent.v = v; ent.done = true; if (Array.isArray(v) && path !== 'featured.json') for (const q of v) if (q && typeof q === 'object' && 'content' in q) known.set((q as Question).id, q as Question); });
    cache.set(path, e);
  }
  return e;
}
/** Read a data file. Loaded: returns it (null if the file does not exist). Not loaded yet: starts the download and pauses the screen until it is. */
function load<T>(path: string): T | null { const e = start(path); if (e.done) return e.v as T | null; throw e.p; }
/** Same, for several files at once, so they download side by side and not one after another. */
function loadAll<T>(paths: string[]): (T | null)[] {
  const es = paths.map(start); const waiting = es.filter((e) => !e.done);
  if (waiting.length) throw Promise.all(waiting.map((e) => e.p));
  return es.map((e) => e.v as T | null);
}
/** For click handlers and effects: run a data function, waiting for any download it needs. */
export async function ready<T>(fn: () => T): Promise<T> {
  for (;;) { try { return fn(); } catch (x) { if (x instanceof Promise) await x; else throw x; } }
}

/** Longest test built from one paper. Year-wide sets (no shift data) are sampled down to this. */
export const PAPER_TEST_MAX = 75;
export const TYPE_LABEL: Record<QType, string> = {
  'mcq-single': 'MCQ (Single Correct)', 'mcq-multi': 'MCQ (Multiple Correct)', numerical: 'Numerical', other: 'Subjective / Other',
};
export const TYPE_SHORT: Record<QType, string> = { 'mcq-single': 'Single correct', 'mcq-multi': 'Multi correct', numerical: 'Numerical', other: 'Other' };
export const TYPE_ORDER: QType[] = ['mcq-single', 'mcq-multi', 'numerical', 'other'];
export const LANG_LABEL: Record<string, string> = { english: 'English', hindi: 'हिन्दी' };

/* ── catalogue ── */
export const getGroups = () => catalog.groups;
export const getGroup = (id?: string) => catalog.groups.find((g) => g.id === id);
// Exams marked "lazy" do not carry their subjects and chapters in the app: the list is a small data file, fetched the first time a screen reads exam.subjects.
for (const e of catalog.exams) if (e.lazy) Object.defineProperty(e, 'subjects', { enumerable: true, get: () => load<Subject[]>(`cat/${e.id}.json`) ?? [] });
const examById = new Map(catalog.exams.map((e) => [e.id, e]));
export const getExam = (id?: string) => (id ? examById.get(id) : undefined);
export const examsOfGroup = (g: Group) => g.exams.map((id) => getExam(id)!).filter(Boolean);
export const getSubject = (exam?: Exam, id?: string) => exam?.subjects.find((s) => s.id === id);
export function getChapter(subject?: Subject, id?: string): Chapter | undefined {
  for (const u of subject?.units ?? []) for (const c of u.chapters) if (c.id === id) return c;
}
/** Real exam logo if one has been added to public/exam-logos and listed in logos.json; otherwise undefined (UI shows a monogram). */
export const examLogo = (examId: string): string | undefined => (logosJson as Record<string, string>)[examId];
/** Has questions to practise. Never reads the chapter list of a lazy exam, so it is safe to call for every exam at once. */
export const examHasContent = (e: Exam) => !!e.lazy || e.subjects.length > 0;
/** Every exam with questions, biggest first inside each group (catalogue order). */
export const liveExams = (): Exam[] => catalog.groups.flatMap(examsOfGroup).filter(examHasContent);
/** Exams with dated papers (paper-wise practice and paper tests). The rest are chapter-wise only. */
export const hasPapers = (e: Exam) => e.paperwise !== false;

/* ── urls ── */
export const examUrl = (e: Exam) => `/past-years/${e.group}/${e.id}`;
export const subjectUrl = (e: Exam, s: string) => `${examUrl(e)}/${s}`;
export const chapterUrl = (e: Exam, s: string, c: string) => `${examUrl(e)}/${s}/${c}`;
export const testUrl = (e: Exam, s: string, c: string, n = 10) => `${chapterUrl(e, s, c)}/test?n=${n}`;
export const papersUrl = (e: Exam) => `/past-years/year-wise/${e.group}/${e.id}`;
export const paperUrl = (e: Exam, paperId: string) => `${papersUrl(e)}/${paperId}`;
export const stripHtml = (html: string) =>
  html.replace(/<math[\s\S]*?<\/math>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\\[()[\]]|\$\$/g, ' ').replace(/\\[a-zA-Z]+/g, ' ').replace(/[{}^_&]/g, ' ').replace(/\s+/g, ' ').trim();
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const questionUrl = (q: Question) => q.url;
export const isPyq = (q: Question) => q.kind !== 'practice';
export const questionIdFromSlug = (slug = '') => slug.replace(/\/$/, '').slice(slug.lastIndexOf('-') + 1);

/* ── papers (derived from questions: exam + date + shift) ── */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function formatDate(iso: string | null, withYear = true) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}${withYear ? ' ' + y : ''}`;
}
export const paperIdOf = (q: Question) => q.paper;
export function paperShort(q: Pick<Question, 'year' | 'paperDate' | 'shift' | 'kind'>) {
  const parts = [q.paperDate ? formatDate(q.paperDate) : q.year ? String(q.year) : q.kind === 'practice' ? 'Practice question' : 'Year not tagged', q.shift].filter(Boolean);
  return parts.join(' · ');
}
/** Every year this question was asked, newest first. */
export const yearsOf = (q: Pick<Question, 'year' | 'alsoYears'>) => [...(q.year ? [q.year] : []), ...(q.alsoYears ?? [])];
export function paperName(q: Pick<Question, 'exam' | 'alsoYears' | 'year' | 'paperDate' | 'shift' | 'kind'>) {
  const exam = getExam(q.exam)?.name ?? q.exam;
  if (!q.year) return q.kind === 'practice' ? exam : `${exam} · Year not tagged`;
  return [`${exam} ${yearsOf(q).join(', ')}`, q.paperDate ? formatDate(q.paperDate, false) : '', q.shift].filter(Boolean).join(' · ');
}

/* ── per-exam summary: chapter statistics, question ids, paper list (no question text) ── */
export interface PaperInfo extends Paper { ids: string[]; gradable: number; bySubject: Record<string, number> }
interface ExamIndex { total: number; years: number[]; yearCounts?: Record<string, [en: number, hi: number]>; inLang?: [en: number, hi: number]; subjectLatest: Record<string, number>; chapters: Record<string, { ids: string[]; gradable: number; langs?: string; gradableIn?: [number, number]; stats: ChapterStats }>; papers: PaperInfo[] }
const EMPTY_STATS: ChapterStats = { total: 0, papers: 0, years: [], yearsCovered: 0, latest: null, byType: {}, minYear: null, maxYear: null };
export const examIndex = (examId: string): ExamIndex => load<ExamIndex>(`exam/${examId}.json`) ?? { total: 0, years: [], subjectLatest: {}, chapters: {}, papers: [] };
/* ── language of the lists ── */
export type Lang = 'english' | 'hindi';
/** Both languages worth offering for this exam? */
export const hasBoth = (examId: string) => { const n = examIndex(examId).inLang; return !!n && n[0] >= 10 && n[1] >= 10; };
/** The student's choice where the exam has it, else whichever language the exam does have. */
export const listLang = (examId: string): Lang => { const n = examIndex(examId).inLang; if (!n) return 'english'; const want = readStore<Lang>('qlang', 'english'); return want === 'hindi' ? (n[1] >= 10 ? 'hindi' : 'english') : n[0] >= 10 || !n[1] ? 'english' : 'hindi'; };
const skip = (examId: string) => (listLang(examId) === 'hindi' ? 'e' : 'h');
const readable = (examId: string) => { const l = listLang(examId); return (q: Question) => !!q.content[l]; };
/** Years with at least `min` answerable questions, newest first. */
export const yearChoices = (examId: string, min: number) => Object.entries(examIndex(examId).yearCounts ?? {}).map(([y, n]) => ({ year: Number(y), n: n[listLang(examId) === 'hindi' ? 1 : 0] })).filter((x) => x.n >= min).sort((a, b) => b.year - a.year);
/** Answerable question ids of one year, by "subject/chapter". */
export function yearIds(examId: string, year: number): Record<string, string[]> {
  const f = load<{ by: Record<string, Record<string, string[]>>; only: { h: string[]; e: string[] } }>(`year/${examId}.json`); if (!f?.by[year]) return {};
  const out = new Set(f.only[skip(examId) as 'h' | 'e']); return Object.fromEntries(Object.entries(f.by[year]).map(([k, l]) => [k, l.filter((id) => !out.has(id))]));
}
export const examTotal = (examId: string) => examIndex(examId).total;
export const chapterStats = (examId: string, subjectId: string, chapterId: string): ChapterStats => examIndex(examId).chapters[`${subjectId}/${chapterId}`]?.stats ?? EMPTY_STATS;
/** Question ids of a chapter in display order, without downloading the questions. Enough for counts and progress rings. */
export const chapterIds = (examId: string, subjectId: string, chapterId: string): string[] => { const c = examIndex(examId).chapters[`${subjectId}/${chapterId}`]; if (!c) return []; if (!c.langs) return listLang(examId) === 'hindi' ? [] : c.ids; const no = skip(examId); return c.ids.filter((_, i) => c.langs![i] !== no); };
export const chapterGradable = (examId: string, subjectId: string, chapterId: string) => { const c = examIndex(examId).chapters[`${subjectId}/${chapterId}`]; const hi = listLang(examId) === 'hindi'; return !c ? 0 : c.gradableIn ? c.gradableIn[hi ? 1 : 0] : hi ? 0 : c.gradable; };
export const getPapers = (examId: string): PaperInfo[] => examIndex(examId).papers;
/** A paper id starts with its exam id, which is how we know which exam summary holds it. */
const examOfPaper = (paperId = '') => catalog.exams.filter((e) => paperId.startsWith(e.id + '-')).sort((a, b) => b.id.length - a.id.length)[0];
export const getPaper = (paperId?: string): PaperInfo | undefined => { const e = examOfPaper(paperId); return e ? getPapers(e.id).find((p) => p.id === paperId) : undefined; };

/* ── questions: fetched one chapter or one paper at a time ── */
/** Chapter questions in display order: grouped by type, newest paper first. */
export const chapterQuestions = (examId: string, subjectId: string, chapterId: string, everyLang = false): Question[] => {
  const c = examIndex(examId).chapters[`${subjectId}/${chapterId}`]; const l = c?.ids.length ? load<Question[]>(`ch/${examId}/${subjectId}/${chapterId}.json`) ?? [] : [];
  return everyLang ? l : l.filter(readable(examId));
};
/** Several chapters at once ("subject/chapter" keys). */
export function chaptersQuestions(examId: string, keys: string[]): Question[] {
  const have = keys.filter((k) => examIndex(examId).chapters[k]?.ids.length);
  return loadAll<Question[]>(have.map((k) => `ch/${examId}/${k}.json`)).flatMap((x) => x ?? []).filter(readable(examId));
}
export const paperQuestions = (paperId: string): Question[] => (getPaper(paperId) ? load<Question[]>(`paper/${paperId}.json`) ?? [] : []);
const shard = (id: string) => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 256; };
type Loc = Record<string, [exam: string, subject: string, chapter: string, url: string]>;
/** Questions by id (bookmarks, notes, saved tests, old links). Unknown ids are left out. */
export function getQuestions(ids: string[]): Question[] {
  const uniq = [...new Set(ids.filter(Boolean))];
  if (uniq.every((id) => known.has(id))) return uniq.map((id) => known.get(id)!);
  const locs = loadAll<Loc>([...new Set(uniq.map((id) => `loc/${shard(id)}.json`))]);
  const where = Object.assign({}, ...locs.map((l) => l ?? {})) as Loc;
  const files = [...new Set(uniq.filter((id) => where[id]).map((id) => `ch/${where[id][0]}/${where[id][1]}/${where[id][2]}.json`))];
  const byId = new Map(loadAll<Question[]>(files).flatMap((x) => x ?? []).map((q) => [q.id, q]));
  return uniq.map((id) => byId.get(id)).filter((q): q is Question => !!q);
}
export const getQuestion = (id?: string): Question | undefined => (id ? getQuestions([id])[0] : undefined);
/** A handful of quick single-answer questions for the home page. */
export const featuredQuestions = (): Question[] => load<Question[]>('featured.json') ?? [];
/** Totals for the home page, one small file for the whole site. */
export interface SiteSummary { total: number; exams: Record<string, { total: number; papers: number; tests?: number; chapters: number; minYear: number | null; maxYear: number | null; hot: { key: string; weightage: number }[] }> }
export const siteSummary = (): SiteSummary => load<SiteSummary>('site.json') ?? { total: 0, exams: {} };

/* ── PYQ Books: ready-made sets per exam (ids only; the questions are fetched a page at a time) ── */
export interface Book { id: string; title: string; sub: string; color: string; ids: string[]; /** index lines: name, number of questions, heading above */ secs: [string, number, string][] }
export const examBooks = (examId: string): Book[] => load<Book[]>(`book/${examId}${hasBoth(examId) && listLang(examId) === 'hindi' ? '-hi' : ''}.json`) ?? [];

/* ── blog ── */
export interface BlogMeta { slug: string; title: string; description: string; category: string; exams: string[]; minutes: number }
export interface BlogPost extends BlogMeta { html: string }
export const blogIndex = (): BlogMeta[] => load<BlogMeta[]>('blog/index.json') ?? [];
export const blogPost = (slug?: string): BlogPost | null => (slug && /^[a-z0-9-]+$/.test(slug) ? load<BlogPost>(`blog/${slug}.json`) : null);

/* ── search ── */
export interface SearchHit { kind: 'exam' | 'chapter' | 'question'; title: string; sub: string; url: string; text?: string; examId: string }
type SearchLine = [text: string, topic: string, paper: string | number, url: string];
/** Exam names are matched across the whole site. Chapters and question text are matched inside `scope` (exam ids), so a search never downloads every exam. */
export function search(query: string, limit = 30, scope: string[] = []): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const hits: SearchHit[] = [];
  for (const e of catalog.exams) if (e.name.toLowerCase().includes(q)) hits.push({ kind: 'exam', title: e.name, sub: `${getGroup(e.group)?.name} · ${examHasContent(e) ? 'Exam' : 'Coming soon'}`, url: examUrl(e), examId: e.id });
  hits.splice(8);
  const exams = scope.map((id) => getExam(id)).filter((e): e is Exam => !!e && examHasContent(e));
  for (const e of exams) for (const s of e.subjects) for (const u of s.units) for (const c of u.chapters)
    if (c.name.toLowerCase().includes(q) && hits.length < limit) hits.push({ kind: 'chapter', title: c.name, sub: `${e.name} · ${s.name} · Chapter`, url: chapterUrl(e, s.id, c.id), examId: e.id });
  const lines = loadAll<SearchLine[]>(exams.map((e) => `search/${e.id}.json`));
  lines.forEach((list, i) => { for (const [text, topic, paper, url] of list ?? []) { if (hits.length >= limit) return; if ((text + ' ' + topic).toLowerCase().includes(q)) hits.push({ kind: 'question', title: topic || exams[i].name, sub: typeof paper === 'number' ? (paper ? `${exams[i].name} ${paper}` : exams[i].name) : paper, url, text, examId: exams[i].id }); } });
  return hits.slice(0, limit);
}

/** Practice sets: checked questions with no past paper named, so they are never described as previous-year questions. */
export const isPracticeSet = (e: { id: string }) => e.id.endsWith('-practice');
