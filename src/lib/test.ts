// Test engine: attempt state lives in localStorage so a reload never loses progress.
import { getQuestion, type Question } from '../data';
import { readStore, removeStore, writeStore } from './store';

export type Answer = number | number[] | string;
export interface TestDef {
  key: string; title: string; subtitle: string; examId: string;
  questionIds: string[]; durationSec: number; paceSec: number;
  yearRange: string; backUrl: string; backLabel: string;
}
export interface Attempt {
  key: string; questionIds: string[]; startedAt: number; durationSec: number; current: number;
  answers: Record<string, Answer>; marked: string[]; visited: string[];
  timeSpent: Record<string, number>; submittedAt?: number; autoSubmitted?: boolean;
  /** set once the result has been counted into XP / streak / best score, so a reload never double counts */
  recorded?: boolean; prevBest?: { marks: number; maxMarks: number } | null;
}
export type Outcome = 'correct' | 'wrong' | 'skipped' | 'ungraded';
export type PaletteState = 'answered' | 'marked' | 'not-answered' | 'not-visited';

const k = (key: string) => `test:${key}`;
export const loadAttempt = (key: string) => readStore<Attempt | null>(k(key), null);
export const saveAttempt = (a: Attempt) => writeStore(k(a.key), a);
export const clearAttempt = (key: string) => removeStore(k(key));
export function startAttempt(def: TestDef): Attempt {
  const a: Attempt = {
    key: def.key, questionIds: def.questionIds, startedAt: Date.now(), durationSec: def.durationSec, current: 0,
    answers: {}, marked: [], visited: [def.questionIds[0]], timeSpent: {},
  };
  saveAttempt(a);
  return a;
}
export const remainingSec = (a: Attempt) => Math.max(0, Math.round(a.durationSec - (Date.now() - a.startedAt) / 1000));
export function hasAnswer(v: Answer | undefined) {
  return v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0);
}
export function paletteState(a: Attempt, id: string): PaletteState {
  if (a.marked.includes(id)) return 'marked';
  if (hasAnswer(a.answers[id])) return 'answered';
  return a.visited.includes(id) ? 'not-answered' : 'not-visited';
}
export function isGradable(q: Question) {
  if (q.type === 'other') return false;
  if (q.type === 'numerical') return q.answer != null;
  return (q.options.english ?? Object.values(q.options)[0] ?? []).some((o) => o.isCorrect);
}
export function correctIndexes(q: Question) {
  return (q.options.english ?? Object.values(q.options)[0] ?? []).map((o, i) => (o.isCorrect ? i : -1)).filter((i) => i >= 0);
}
export function grade(q: Question, v: Answer | undefined): Outcome {
  if (!isGradable(q)) return 'ungraded';
  if (!hasAnswer(v)) return 'skipped';
  if (q.type === 'numerical') {
    const x = parseFloat(String(v)); const [lo, hi = lo] = String(q.answer).split(' to ').map(parseFloat);     // "74.1 to 74.3" accepts anything in between
    return x >= lo - 1e-6 && x <= hi + 1e-6 ? 'correct' : 'wrong';
  }
  const right = correctIndexes(q);
  const given = (Array.isArray(v) ? v : [v as number]).slice().sort();
  return given.length === right.length && given.every((x, i) => x === right[i]) ? 'correct' : 'wrong';
}
export function marksFor(q: Question, o: Outcome) {
  const m = q.marking ?? { correct: 4, wrong: -1 };
  return o === 'correct' ? m.correct : o === 'wrong' ? m.wrong : 0;
}
export interface ResultRow { q: Question; outcome: Outcome; marks: number; time: number; answer: Answer | undefined }
export function summarise(a: Attempt) {
  const rows: ResultRow[] = a.questionIds.map((id) => {
    const q = getQuestion(id)!; const outcome = grade(q, a.answers[id]);
    return { q, outcome, marks: marksFor(q, outcome), time: a.timeSpent[id] ?? 0, answer: a.answers[id] };
  });
  const count = (o: Outcome) => rows.filter((r) => r.outcome === o).length;
  const correct = count('correct'), wrong = count('wrong'), skipped = count('skipped');
  const maxMarks = rows.reduce((s, r) => s + (r.outcome === 'ungraded' ? 0 : (r.q.marking?.correct ?? 4)), 0);
  const timeTaken = Math.min(a.durationSec, Math.round(((a.submittedAt ?? Date.now()) - a.startedAt) / 1000));
  return {
    rows, correct, wrong, skipped, marks: rows.reduce((s, r) => s + r.marks, 0), maxMarks,
    accuracy: correct + wrong ? Math.round((correct / (correct + wrong)) * 100) : 0, timeTaken,
    avgTime: rows.length ? Math.round(timeTaken / rows.length) : 0,
  };
}
export function fmtClock(sec: number) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
export function fmtDur(sec: number) {
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60), s = sec % 60;
  return s ? `${m}m ${s}s` : `${m} min`;
}

/* best score per test (used by the intro "beat your best" line and the result comparison) */
export interface Best { marks: number; maxMarks: number; accuracy: number; at: number }
export const loadBest = (key: string) => readStore<Best | null>(`best:${key}`, null);
export const saveBest = (key: string, b: Best) => writeStore(`best:${key}`, b);
