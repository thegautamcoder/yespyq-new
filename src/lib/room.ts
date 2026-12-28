// Practice Room state. Everything is localStorage in this preview; each helper is the seam where an API call goes later.
import { allQuestions, chapterUrl, getExam, getPaper, getQuestion, getSubject, getChapter, paperUrl, testUrl, type Difficulty, type Question } from '../data';
import { grade, isGradable, summarise, type Attempt, type TestDef } from './test';
import { readStore, writeStore } from './store';

export interface User { name: string; email: string; guest?: boolean }
export interface BuilderConfig {
  id: string; name: string; examId: string; chapters: string[]; // "subject/chapter"
  topics: string[]; pool: 'all' | 'bookmarks' | 'mistakes' | 'unseen';
  difficulty: Record<Difficulty, boolean>; yearFrom: number; yearTo: number; count: number; savedAt: number;
}
export interface BookmarkGroup { id: string; name: string; ids: string[] }
export interface HistoryRow { key: string; title: string; subtitle: string; date: number; marks: number; maxMarks: number; accuracy: number; timeTaken: number; url: string; sample?: boolean; inProgress?: boolean }

export const todayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/* ── attempts saved by the test engine ── */
export function savedAttempts(): Attempt[] {
  const out: Attempt[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (!k.startsWith('yespyq:test:')) continue;
      const a = JSON.parse(localStorage.getItem(k)!) as Attempt | null;
      if (a?.questionIds) out.push(a);
    }
  } catch { /* storage blocked */ }
  return out.sort((a, b) => (b.submittedAt ?? b.startedAt) - (a.submittedAt ?? a.startedAt));
}
export const customDef = (id: string) => readStore<TestDef | null>(`customdef:${id}`, null);
export function describeAttempt(a: Attempt): { title: string; subtitle: string; url: string } {
  const [kind, ...rest] = a.key.split(':');
  if (kind === 'chapter') {
    const [examId, subjectId, chapterId, n] = rest;
    const exam = getExam(examId); const subject = getSubject(exam, subjectId); const chapter = getChapter(subject, chapterId);
    if (exam && subject && chapter) return { title: `${chapter.name} test`, subtitle: `${exam.name} · ${subject.name} · chapter test`, url: testUrl(exam, subjectId, chapterId, Number(n) || 10) };
  }
  if (kind === 'paper') {
    const p = getPaper(rest.join(':')); const exam = getExam(p?.exam);
    if (p && exam) return { title: p.name, subtitle: 'Past paper as a test', url: `${paperUrl(exam, p.id)}/test` };
  }
  if (kind === 'custom') {
    const def = customDef(rest[0]);
    return { title: def?.title ?? 'Custom test', subtitle: def?.subtitle ?? 'Custom test', url: `/room/test/${rest[0]}` };
  }
  return { title: 'Test', subtitle: a.key, url: '/room/history' };
}
const DAY = 86400_000;
const SAMPLE_HISTORY: Omit<HistoryRow, 'date'>[] = [
  { key: 's1', title: 'Full Mock 1', subtitle: 'JEE Main 2027 Ranker Series · full mock', marks: 172, maxMarks: 300, accuracy: 71, timeTaken: 10380, url: '/test-analysis/sample/overview', sample: true },
  { key: 's2', title: 'Part Test 1 · Mechanics + Physical Chemistry + Algebra', subtitle: 'JEE Main 2027 Ranker Series · part test', marks: 104, maxMarks: 180, accuracy: 68, timeTaken: 5210, url: '/test-analysis/sample/overview', sample: true },
  { key: 's3', title: 'JEE Main 2025 · 22 Jan · Morning Shift', subtitle: 'PYQ paper as a test', marks: 148, maxMarks: 300, accuracy: 64, timeTaken: 10800, url: '/test-analysis/sample/overview', sample: true },
];
export function history(): HistoryRow[] {
  const real = savedAttempts().map((a): HistoryRow => {
    const d = describeAttempt(a); const s = summarise(a);
    return { key: a.key, ...d, date: a.submittedAt ?? a.startedAt, marks: s.marks, maxMarks: s.maxMarks, accuracy: s.accuracy, timeTaken: s.timeTaken, inProgress: !a.submittedAt };
  });
  return [...real, ...SAMPLE_HISTORY.map((r, i) => ({ ...r, date: Date.now() - (i * 4 + 2) * DAY }))];
}
/** Question ids answered wrongly / seen at all, from every saved attempt on this device. */
export function attemptFacts() {
  const wrong = new Set<string>(); const seen = new Set<string>(); const byChapter = new Map<string, { right: number; total: number; q: Question }>();
  for (const a of savedAttempts()) {
    if (!a.submittedAt) continue;
    for (const id of a.questionIds) {
      const q = getQuestion(id); if (!q) continue;
      const o = grade(q, a.answers[id]);
      if (a.visited.includes(id)) seen.add(id);
      if (o === 'wrong') wrong.add(id);
      if (o === 'wrong' || o === 'correct') {
        const k = `${q.exam}/${q.subject}/${q.chapter}`; const c = byChapter.get(k) ?? { right: 0, total: 0, q };
        c.total++; if (o === 'correct') c.right++; byChapter.set(k, c);
      }
    }
  }
  return { wrong, seen, byChapter };
}
export function weakChapters(examId: string) {
  const exam = getExam(examId); if (!exam) return [];
  const real = [...attemptFacts().byChapter.values()].filter((c) => c.q.exam === examId).map((c) => {
    const s = getSubject(exam, c.q.subject); const ch = getChapter(s, c.q.chapter);
    return { name: ch?.name ?? c.q.chapter, subject: s?.name ?? '', accuracy: Math.round((c.right / c.total) * 100), attempted: c.total, url: chapterUrl(exam, c.q.subject, c.q.chapter), key: `${c.q.subject}/${c.q.chapter}`, sample: false };
  }).sort((a, b) => a.accuracy - b.accuracy);
  if (real.length >= 2) return real.slice(0, 4);
  // not enough real attempts yet: show sample rows so the block is never empty in the preview
  const sample = exam.subjects.flatMap((s) => s.units.flatMap((u) => u.chapters.map((c) => ({ s, c })))).slice(0, 3)
    .map(({ s, c }, i) => ({ name: c.name, subject: s.name, accuracy: [38, 52, 61][i], attempted: [8, 12, 10][i], url: chapterUrl(exam, s.id, c.id), key: `${s.id}/${c.id}`, sample: true }));
  return [...real, ...sample].slice(0, 4);
}

/* ── custom test builder ── */
export function builderPool(cfg: Pick<BuilderConfig, 'examId' | 'chapters' | 'topics' | 'pool' | 'difficulty' | 'yearFrom' | 'yearTo'>): Question[] {
  const facts = attemptFacts(); const bookmarks = new Set(readStore<string[]>('bookmarks', []));
  return allQuestions().filter((q) => {
    if (q.exam !== cfg.examId || !isGradable(q)) return false;
    if (!cfg.chapters.includes(`${q.subject}/${q.chapter}`)) return false;
    if (cfg.topics.length && !cfg.topics.includes(q.topic)) return false;
    if (q.difficulty && !cfg.difficulty[q.difficulty]) return false;
    if (q.year && (q.year < cfg.yearFrom || q.year > cfg.yearTo)) return false;
    if (cfg.pool === 'bookmarks') return bookmarks.has(q.id);
    if (cfg.pool === 'mistakes') return facts.wrong.has(q.id);
    if (cfg.pool === 'unseen') return !facts.seen.has(q.id);
    return true;
  });
}
export function createCustomTest(cfg: BuilderConfig, pool: Question[]): string {
  const exam = getExam(cfg.examId)!; const pace = exam.secondsPerQuestion ?? 120;
  // spread the pick across chapters instead of taking the first N
  const buckets = new Map<string, Question[]>();
  for (const q of pool) { const k = q.chapter; buckets.set(k, [...(buckets.get(k) ?? []), q]); }
  const picked: Question[] = [];
  while (picked.length < Math.min(cfg.count, pool.length)) for (const b of buckets.values()) { const q = b.shift(); if (q && picked.length < cfg.count) picked.push(q); }
  const years = picked.map((q) => q.year).filter((y): y is number => !!y);
  const id = Date.now().toString(36);
  const def: TestDef = {
    key: `custom:${id}`, title: cfg.name || 'Custom test', subtitle: `${exam.name} · custom test · ${cfg.chapters.length} chapter${cfg.chapters.length === 1 ? '' : 's'}`,
    examId: exam.id, questionIds: picked.map((q) => q.id), durationSec: picked.length * pace, paceSec: pace,
    yearRange: years.length ? `${Math.min(...years)}–${Math.max(...years)}` : 'mixed years', backUrl: '/room/history', backLabel: 'My tests',
  };
  writeStore(`customdef:${id}`, def);
  return id;
}

/** One-tap test: a short set from given chapters and pool, no builder needed. Returns the test id, or null if nothing matches. */
export function quickTest(examId: string, name: string, chapters: string[], pool: BuilderConfig['pool'], count: number): string | null {
  const exam = getExam(examId); if (!exam) return null;
  const all = exam.subjects.flatMap((s) => s.units.flatMap((u) => u.chapters.map((c) => `${s.id}/${c.id}`)));
  const cfg: BuilderConfig = { id: '', name, examId, chapters: chapters.length ? chapters : all, topics: [], pool, difficulty: { easy: true, moderate: true, hard: true }, yearFrom: 0, yearTo: 9999, count, savedAt: 0 };
  const qs = builderPool(cfg);
  return qs.length ? createCustomTest(cfg, qs) : null;
}

/* ── daily goals ── */
export interface Goals { daily: number; log: Record<string, number> }
export function loadGoals(): Goals {
  const g = readStore<Goals | null>('goals', null);
  if (g) return g;
  // first visit: seed the last week so the streak and 7-day strip have something to show (sample activity)
  const log: Record<string, number> = {};
  [12, 20, 0, 16, 22, 18].forEach((n, i) => { if (n) log[todayKey(new Date(Date.now() - (6 - i) * DAY))] = n; });
  const seeded = { daily: 15, log };
  writeStore('goals', seeded);
  return seeded;
}
export function last7(g: Goals) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - (6 - i) * DAY);
    return { key: todayKey(d), label: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()], date: d.getDate(), done: g.log[todayKey(d)] ?? 0, today: i === 6 };
  });
}
export function streak(g: Goals) {
  let n = 0;
  for (let i = 0; i < 400; i++) {
    const done = (g.log[todayKey(new Date(Date.now() - i * DAY))] ?? 0) >= g.daily;
    if (done) n++; else if (i > 0) break; // today not finished yet does not break the streak
  }
  return n;
}
/** Questions solved today = sample log + questions answered in tests submitted today. */
export function solvedToday(g: Goals) {
  const t = todayKey();
  const fromTests = savedAttempts().filter((a) => a.submittedAt && todayKey(new Date(a.submittedAt)) === t).reduce((n, a) => n + Object.keys(a.answers).length, 0);
  return (g.log[t] ?? 0) + fromTests;
}
