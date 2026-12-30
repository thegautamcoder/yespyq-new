// Single data module. Every screen reads content through these functions only.
// Questions are NOT bundled. scripts/build-data.mjs splits the bank into small files under /data and these functions fetch the one
// they need, once, and remember it. A function that needs a file not yet loaded pauses the screen (React Suspense) until it arrives.
import catalogJson from './catalog.json';
import logosJson from './logos.json';
import type { ChapterStats, Chapter, Exam, Group, Paper, QType, Question, Subject, YearStat } from './types';
export * from './types';

const catalog = catalogJson as unknown as { groups: Group[]; exams: Exam[] };

/* ── loading ── */
type Entry = { v?: unknown; p: Promise<void>; done: boolean };
const cache = new Map<string, Entry>();
const known = new Map<string, Question>(); // every question downloaded so far, by id
function start(path: string): Entry {
  let e = cache.get(path);
  if (!e) {
    e = { done: false, p: Promise.resolve() };
    const ent = e;
    ent.p = fetch(`${import.meta.env.BASE_URL}data/${path}`).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((v) => { ent.v = v; ent.done = true; if (Array.isArray(v) && path !== 'featured.json') for (const q of v) if (q && typeof q === 'object' && 'content' in q) known.set((q as Question).id, q as Question); });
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
export const getExam = (id?: string) => catalog.exams.find((e) => e.id === id);
export const examsOfGroup = (g: Group) => g.exams.map((id) => getExam(id)!).filter(Boolean);
export const getSubject = (exam?: Exam, id?: string) => exam?.subjects.find((s) => s.id === id);
export function getChapter(subject?: Subject, id?: string): Chapter | undefined {
  for (const u of subject?.units ?? []) for (const c of u.chapters) if (c.id === id) return c;
}
/** Real exam logo if one has been added to public/exam-logos and listed in logos.json; otherwise undefined (UI shows a monogram). */
export const examLogo = (examId: string): string | undefined => (logosJson as Record<string, string>)[examId];
export const examHasContent = (e: Exam) => e.subjects.length > 0;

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
export function paperShort(q: Pick<Question, 'year' | 'paperDate' | 'shift'>) {
  const parts = [q.paperDate ? formatDate(q.paperDate) : q.year ? String(q.year) : 'Year not tagged', q.shift].filter(Boolean);
  return parts.join(' · ');
}
export function paperName(q: Pick<Question, 'exam' | 'year' | 'paperDate' | 'shift'>) {
  const exam = getExam(q.exam)?.name ?? q.exam;
  if (!q.year) return `${exam} · Year not tagged`;
  return [`${exam} ${q.year}`, q.paperDate ? formatDate(q.paperDate, false) : '', q.shift].filter(Boolean).join(' · ');
}

/* ── per-exam summary: chapter statistics, question ids, paper list (no question text) ── */
export interface PaperInfo extends Paper { ids: string[]; gradable: number; bySubject: Record<string, number> }
interface ExamIndex { total: number; years: number[]; subjectLatest: Record<string, number>; chapters: Record<string, { ids: string[]; gradable: number; stats: ChapterStats }>; papers: PaperInfo[] }
const EMPTY_STATS: ChapterStats = { total: 0, papers: 0, years: [], yearsCovered: 0, latest: null, byType: {}, minYear: null, maxYear: null };
export const examIndex = (examId: string): ExamIndex => load<ExamIndex>(`exam/${examId}.json`) ?? { total: 0, years: [], subjectLatest: {}, chapters: {}, papers: [] };
export const examTotal = (examId: string) => examIndex(examId).total;
export const chapterStats = (examId: string, subjectId: string, chapterId: string): ChapterStats => examIndex(examId).chapters[`${subjectId}/${chapterId}`]?.stats ?? EMPTY_STATS;
/** Question ids of a chapter in display order, without downloading the questions. Enough for counts and progress rings. */
export const chapterIds = (examId: string, subjectId: string, chapterId: string): string[] => examIndex(examId).chapters[`${subjectId}/${chapterId}`]?.ids ?? [];
export const chapterGradable = (examId: string, subjectId: string, chapterId: string) => examIndex(examId).chapters[`${subjectId}/${chapterId}`]?.gradable ?? 0;
export const getPapers = (examId: string): PaperInfo[] => examIndex(examId).papers;
/** A paper id starts with its exam id, which is how we know which exam summary holds it. */
const examOfPaper = (paperId = '') => catalog.exams.filter((e) => paperId.startsWith(e.id + '-')).sort((a, b) => b.id.length - a.id.length)[0];
export const getPaper = (paperId?: string): PaperInfo | undefined => { const e = examOfPaper(paperId); return e ? getPapers(e.id).find((p) => p.id === paperId) : undefined; };

/* ── questions: fetched one chapter or one paper at a time ── */
/** Chapter questions in display order: grouped by type, newest paper first. */
export const chapterQuestions = (examId: string, subjectId: string, chapterId: string): Question[] => (chapterIds(examId, subjectId, chapterId).length ? load<Question[]>(`ch/${examId}/${subjectId}/${chapterId}.json`) ?? [] : []);
/** Several chapters at once ("subject/chapter" keys). */
export function chaptersQuestions(examId: string, keys: string[]): Question[] {
  const have = keys.filter((k) => examIndex(examId).chapters[k]?.ids.length);
  return loadAll<Question[]>(have.map((k) => `ch/${examId}/${k}.json`)).flatMap((x) => x ?? []);
}
export const paperQuestions = (paperId: string): Question[] => (getPaper(paperId) ? load<Question[]>(`paper/${paperId}.json`) ?? [] : []);
const shard = (id: string) => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 64; };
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
export interface SiteSummary { total: number; exams: Record<string, { total: number; papers: number; chapters: number; minYear: number | null; maxYear: number | null; hot: { key: string; weightage: number }[] }> }
export const siteSummary = (): SiteSummary => load<SiteSummary>('site.json') ?? { total: 0, exams: {} };

/* ── search ── */
export interface SearchHit { kind: 'exam' | 'chapter' | 'question'; title: string; sub: string; url: string; text?: string; examId: string }
export function search(query: string, limit = 30): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const hits: SearchHit[] = [];
  for (const e of catalog.exams) {
    if (e.name.toLowerCase().includes(q)) hits.push({ kind: 'exam', title: e.name, sub: `${getGroup(e.group)?.name} · Exam`, url: examUrl(e), examId: e.id });
    for (const s of e.subjects) for (const u of s.units) for (const c of u.chapters)
      if (c.name.toLowerCase().includes(q)) hits.push({ kind: 'chapter', title: c.name, sub: `${e.name} · ${s.name} · Chapter`, url: chapterUrl(e, s.id, c.id), examId: e.id });
  }
  const exams = catalog.exams.filter(examHasContent);
  const lines = loadAll<[id: string, text: string, topic: string, paper: string, url: string][]>(exams.map((e) => `search/${e.id}.json`));
  lines.forEach((list, i) => { for (const [, text, topic, paper, url] of list ?? []) { if (hits.length >= limit) return; if ((text + ' ' + topic).toLowerCase().includes(q)) hits.push({ kind: 'question', title: topic, sub: paper, url, text, examId: exams[i].id }); } });
  return hits.slice(0, limit);
}
