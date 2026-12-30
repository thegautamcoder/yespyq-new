// Single data module. Every screen reads content through these functions only.
// To plug in real data: replace catalog.json and questions.json (or make these functions fetch from an API).
import catalogJson from './catalog.json';
import questionsJson from './questions.json';
import logosJson from './logos.json';
import qcJson from './qc.json';
import type { ChapterStats, Chapter, Exam, Group, Paper, QType, Question, Subject, YearStat } from './types';
export * from './types';

const catalog = catalogJson as unknown as { groups: Group[]; exams: Exam[] };
/** Only questions that passed QC (see scripts/qc.mjs and qc.json) are shown on the site. */
const qc = qcJson as Record<string, { status: string }>;
const everyQuestion = questionsJson as unknown as Question[];
const questions = everyQuestion.filter((q) => qc[q.id]?.status === 'pass');
/** QC preview only: fetch any question, passed or not. */
export const anyQuestion = (id?: string) => everyQuestion.find((q) => q.id === id);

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
/** School class for a question: the board exam's class, else the class its chapter is taught in. Undefined for exams with no class (UPSC, SSC, GATE). */
export function questionClass(q: Question): number | undefined {
  const exam = getExam(q.exam);
  return exam?.class ?? getChapter(getSubject(exam, q.subject), q.chapter)?.class;
}
export const isPyq = (q: Question) => q.kind !== 'practice';
/** Top-level words that already mean something in an address. A subject or exam may not use them as its id (QC enforces this). */
export const RESERVED = ['past-years', 'room', 'search', 'login', 'credits', 'test-series', 'test-analysis', 'qc', 'assets', 'photos', 'exam-logos', 'sample-images', 'pyq', 'practice'];
const SKIP = new Set(['a', 'an', 'the', 'of', 'is', 'are', 'in', 'on', 'to', 'and', 'that', 'its', 'which', 'following', 'such', 'as', 'with', 'for', 'by', 'at', 'if', 'then']);
const NAME_MAX = 60;
/** Coaching and competitor names never appear in an address: it should describe the question, nothing else. Keep in step with scripts/qc.mjs. */
export const BRANDS = new Set(['allen', 'pw', 'physicswallah', 'wallah', 'aakash', 'fiitjee', 'unacademy', 'byju', 'byjus', 'vedantu', 'examside', 'examgoal', 'narayana', 'chaitanya', 'embibe', 'testbook', 'doubtnut', 'toppr', 'careers360', 'mathongo', 'vidyamandir', 'bansal', 'etoos']);
/** Readable part of a question's address: first meaningful words of the English text, at most 7 words and 60 characters, cut at a word.
 *  Questions with too few usable words (they open with a formula or a picture, or have no English text) use their topic or chapter instead. */
export function questionName(q: Question) {
  const plain = (q.content.english ?? '').replace(/\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|<math[\s\S]*?<\/math>/g, ' '); // maths never goes into an address
  let words = slugify(stripHtml(plain)).split('-').filter((w) => w && !SKIP.has(w) && !BRANDS.has(w));
  if (words.filter((w) => /[a-z]{3}/.test(w)).length < 2) words = slugify(q.topic || q.chapter).split('-').filter((w) => !BRANDS.has(w)).concat('question');
  const out: string[] = [];
  for (const w of words.slice(0, 7)) { if ([...out, w].join('-').length > NAME_MAX) break; out.push(w); }
  return out.join('-') || 'question';
}
/** One address per question, built only from fixed lists plus the id:
 *    /class-11/physics/kinematics/jee-main/pyq/2025-particle-moves-along-x-axis-q1001
 *    [class] / subject / chapter / exam / pyq|practice / [year-]name-id
 *  Class is dropped for exams that have none; year is dropped for practice questions and untagged papers.
 *  Only the id (after the last hyphen) finds the question, so every other part can change and old links still land on the right page. */
export function questionUrl(q: Question) {
  const cls = questionClass(q); const pyq = isPyq(q);
  return `${cls ? `/class-${cls}` : ''}/${q.subject}/${q.chapter}/${q.exam}/${pyq ? 'pyq' : 'practice'}/${pyq && q.year ? q.year + '-' : ''}${questionName(q)}-${q.id}`;
}
export const questionIdFromSlug = (slug = '') => slug.slice(slug.lastIndexOf('-') + 1);

/* ── papers (derived from questions: exam + date + shift) ── */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function formatDate(iso: string | null, withYear = true) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}${withYear ? ' ' + y : ''}`;
}
export function paperIdOf(q: Question) {
  return slugify([q.exam, q.year ?? 'undated', q.paperDate ? formatDate(q.paperDate, false) : '', q.shift].join(' '));
}
export function paperShort(q: Pick<Question, 'year' | 'paperDate' | 'shift'>) {
  const parts = [q.paperDate ? formatDate(q.paperDate) : q.year ? String(q.year) : 'Year not tagged', q.shift].filter(Boolean);
  return parts.join(' · ');
}
export function paperName(q: Pick<Question, 'exam' | 'year' | 'paperDate' | 'shift'>) {
  const exam = getExam(q.exam)?.name ?? q.exam;
  if (!q.year) return `${exam} · Year not tagged`;
  return [`${exam} ${q.year}`, q.paperDate ? formatDate(q.paperDate, false) : '', q.shift].filter(Boolean).join(' · ');
}
const paperSortKey = (q: Pick<Question, 'year' | 'paperDate' | 'shift'>) => `${q.year ?? '0000'}|${q.paperDate ?? ''}|${q.shift}`;

let paperCache: Paper[] | null = null;
function allPapers(): Paper[] {
  if (paperCache) return paperCache;
  const map = new Map<string, Paper & { key: string }>();
  for (const q of questions) {
    const id = paperIdOf(q);
    let p = map.get(id);
    if (!p) {
      p = { id, exam: q.exam, year: q.year, paperDate: q.paperDate, shift: q.shift, name: paperName(q), short: paperShort(q), languages: [], count: 0, key: paperSortKey(q) };
      map.set(id, p);
    }
    p.count++;
    for (const l of Object.keys(q.content)) if (!p.languages.includes(l)) p.languages.push(l);
  }
  paperCache = [...map.values()].sort((a, b) => (a.key < b.key ? 1 : -1));
  return paperCache;
}
export const getPapers = (examId: string) => allPapers().filter((p) => p.exam === examId);
export const getPaper = (paperId?: string) => allPapers().find((p) => p.id === paperId);
export const paperQuestions = (paperId: string) => questions.filter((q) => paperIdOf(q) === paperId);

/* ── questions ── */
export const getQuestion = (id?: string) => questions.find((q) => q.id === id);
export const allQuestions = () => questions;
export const examQuestions = (examId: string) => questions.filter((q) => q.exam === examId);
const newestFirst = (a: Question, b: Question) => (paperSortKey(a) < paperSortKey(b) ? 1 : paperSortKey(a) > paperSortKey(b) ? -1 : 0);
/** Chapter questions in display order: grouped by type, newest paper first. */
export function chapterQuestions(examId: string, subjectId: string, chapterId: string): Question[] {
  const list = questions.filter((q) => q.exam === examId && q.subject === subjectId && q.chapter === chapterId);
  return TYPE_ORDER.flatMap((t) => list.filter((q) => q.type === t).sort(newestFirst));
}

/* ── statistics ── */
export function chapterStats(examId: string, subjectId: string, chapterId: string): ChapterStats {
  const all = examQuestions(examId);
  const list = all.filter((q) => q.subject === subjectId && q.chapter === chapterId);
  const examYears = [...new Set(all.map((q) => q.year).filter((y): y is number => !!y))].sort((a, b) => b - a);
  const years: YearStat[] = [];
  for (const year of examYears) {
    const inYear = all.filter((q) => q.year === year);
    const n = list.filter((q) => q.year === year).length;
    const papers = new Set(inYear.map(paperIdOf)).size;
    years.push({ year, questions: n, papers, avgPerPaper: papers ? n / papers : 0, weightage: inYear.length ? (n / inYear.length) * 100 : 0, change: null });
  }
  years.forEach((y, i) => { const prev = years[i + 1]; y.change = prev ? y.weightage - prev.weightage : null; });
  const withData = years.filter((y) => y.questions > 0);
  const byType: Partial<Record<QType, number>> = {};
  for (const q of list) byType[q.type] = (byType[q.type] ?? 0) + 1;
  const ys = withData.map((y) => y.year);
  return {
    total: list.length, papers: new Set(list.map(paperIdOf)).size, years, yearsCovered: withData.length,
    latest: years[0] ?? null, byType, minYear: ys.length ? Math.min(...ys) : null, maxYear: ys.length ? Math.max(...ys) : null,
  };
}

/* ── search (our addition) ── */
export interface SearchHit { kind: 'exam' | 'chapter' | 'question'; title: string; sub: string; url: string; html?: string; examId: string }
export function search(query: string, limit = 30): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const hits: SearchHit[] = [];
  for (const e of catalog.exams) {
    if (e.name.toLowerCase().includes(q)) hits.push({ kind: 'exam', title: e.name, sub: `${getGroup(e.group)?.name} · Exam`, url: examUrl(e), examId: e.id });
    for (const s of e.subjects) for (const u of s.units) for (const c of u.chapters)
      if (c.name.toLowerCase().includes(q)) hits.push({ kind: 'chapter', title: c.name, sub: `${e.name} · ${s.name} · Chapter`, url: chapterUrl(e, s.id, c.id), examId: e.id });
  }
  for (const qu of questions) {
    const text = stripHtml(Object.values(qu.content).join(' ')) + ' ' + qu.topic;
    if (text.toLowerCase().includes(q)) hits.push({ kind: 'question', title: qu.topic, sub: paperName(qu), url: questionUrl(qu), html: qu.content.english, examId: qu.exam });
  }
  return hits.slice(0, limit);
}

/** Every address the site serves. The build writes a real page file for each (scripts/static-routes.mjs), so a static host answers 200 for deep links. */
export function allRoutes(): string[] {
  const r = ['/', '/search', '/login', '/credits', '/test-series', '/test-analysis/sample', '/test-analysis/sample/overview', '/test-analysis/sample/performance', '/test-analysis/sample/score-booster', '/test-analysis/sample/attempt', '/test-analysis/sample/difficulty', '/test-analysis/sample/question-type', '/test-analysis/sample/time', '/test-analysis/sample/movement', '/test-analysis/sample/rankers', '/room', ...['builder', 'history', 'bookmarks', 'notes', 'goals', 'settings'].map((p) => `/room/${p}`)];
  for (const e of catalog.exams) {
    r.push(examUrl(e), papersUrl(e), `${examUrl(e)}/pdfs`);
    if (!examHasContent(e)) continue;
    r.push(`/test-series/${e.id}`);
    for (const s of e.subjects) { r.push(subjectUrl(e, s.id)); for (const u of s.units) for (const c of u.chapters) r.push(chapterUrl(e, s.id, c.id), `${chapterUrl(e, s.id, c.id)}/test`); }
    for (const p of getPapers(e.id)) r.push(paperUrl(e, p.id), `${paperUrl(e, p.id)}/test`);
  }
  for (const q of questions) r.push(questionUrl(q));
  return [...new Set(r)];
}
