// Typed loader for a full-test attempt. Every total shown in the analysis screens is computed here
// from the per-question rows, so a real attempt export in the same shape can replace sampleAttempt.json.
import raw from './sampleAttempt.json';

export type AOutcome = 'correct' | 'wrong' | 'skipped' | 'not-attempted' | 'not-visited';
export type AType = 'mcq-single' | 'mcq-multi' | 'numerical';
export type ADifficulty = 'easy' | 'moderate' | 'hard';
export type AttemptKind = 'perfect' | 'overtime' | 'wasted' | 'confused' | 'none';
export type SpeedBand = 'very-fast' | 'fast' | 'optimal' | 'slow' | 'very-slow';

export interface AQuestion {
  n: number; subject: string; unit: string; chapter: string; type: AType; difficulty: ADifficulty;
  outcome: AOutcome; marks: number; timeSpent: number; allotted: number; visits: number;
  answerChanges: number; pctCorrect: number; questionId?: string;
}
export interface Visit { n: number; at: number; dur: number }
export interface Topper { rank: number; name: string; score: number; correct: number; wrong: number; accuracy: number; timeSec: number; subjects: Record<string, number>; attempt: number }
export interface AttemptData {
  test: { id: string; name: string; series: string; attemptedOn: string; durationSec: number; takers: number; rank: number; marking: { correct: number; wrong: number } };
  prediction: { percentile: { min: number; expected: number; max: number }; rank: { min: number; max: number }; candidates: number; source: string };
  questions: AQuestion[]; path: Visit[]; toppers: Topper[];
}

export const OUTCOMES: AOutcome[] = ['correct', 'wrong', 'skipped', 'not-attempted', 'not-visited'];
export const OUTCOME_NAME: Record<AOutcome, string> = { correct: 'Correct', wrong: 'Wrong', skipped: 'Skipped', 'not-attempted': 'Not attempted', 'not-visited': 'Not visited' };
export const TYPE_NAME: Record<AType, string> = { 'mcq-single': 'Single correct', 'mcq-multi': 'Multiple correct', numerical: 'Numerical' };
export const DIFF_NAME: Record<ADifficulty, string> = { easy: 'Easy', moderate: 'Moderate', hard: 'Hard' };
export const KIND_NAME: Record<Exclude<AttemptKind, 'none'>, string> = { perfect: 'Perfect', overtime: 'Overtime', wasted: 'Wasted', confused: 'Confused' };
export const KIND_HELP: Record<Exclude<AttemptKind, 'none'>, string> = {
  perfect: 'Correct, and inside the time the question deserved.',
  overtime: 'Correct, but it took longer than the question deserved.',
  wasted: 'Wrong in a hurry, or real time spent with nothing to show for it.',
  confused: 'Answer changed two or more times, or visited three times or more.',
};
export const BANDS: SpeedBand[] = ['very-fast', 'fast', 'optimal', 'slow', 'very-slow'];
export const BAND_NAME: Record<SpeedBand, string> = { 'very-fast': 'Very fast', fast: 'Fast', optimal: 'Optimal', slow: 'Slow', 'very-slow': 'Very slow' };
export const BAND_RULE: Record<SpeedBand, string> = { 'very-fast': 'under 40% of ideal time', fast: '40–80%', optimal: '80–120%', slow: '120–180%', 'very-slow': 'over 180%' };

export function getAttempt(_id?: string): AttemptData { return raw as unknown as AttemptData; }

export interface Agg {
  total: number; correct: number; wrong: number; skipped: number; notAttempted: number; notVisited: number;
  attempted: number; marks: number; maxMarks: number; negative: number; accuracy: number; time: number; allotted: number;
}
export function agg(rows: AQuestion[], correctMarks = 4): Agg {
  const c = (o: AOutcome) => rows.filter((r) => r.outcome === o).length;
  const correct = c('correct'), wrong = c('wrong');
  return {
    total: rows.length, correct, wrong, skipped: c('skipped'), notAttempted: c('not-attempted'), notVisited: c('not-visited'),
    attempted: correct + wrong, marks: rows.reduce((s, r) => s + r.marks, 0), maxMarks: rows.length * correctMarks,
    negative: rows.filter((r) => r.marks < 0).reduce((s, r) => s + r.marks, 0),
    accuracy: correct + wrong ? Math.round((correct / (correct + wrong)) * 100) : 0,
    time: rows.reduce((s, r) => s + r.timeSpent, 0), allotted: rows.reduce((s, r) => s + r.allotted, 0),
  };
}
export function groupBy<K extends string>(rows: AQuestion[], key: (q: AQuestion) => K): { key: K; rows: AQuestion[] }[] {
  const out: { key: K; rows: AQuestion[] }[] = [];
  for (const r of rows) { const k = key(r); let g = out.find((x) => x.key === k); if (!g) out.push((g = { key: k, rows: [] })); g.rows.push(r); }
  return out;
}

/** How each question was handled. One label per question, most telling first. */
export function attemptKind(q: AQuestion): AttemptKind {
  if (q.outcome === 'not-visited') return 'none';
  if (q.answerChanges >= 2 || q.visits >= 3) return 'confused';
  if (q.outcome === 'correct') return q.timeSpent <= q.allotted * 1.1 ? 'perfect' : 'overtime';
  if (q.outcome === 'wrong' && q.timeSpent < q.allotted * 0.4) return 'wasted';
  if ((q.outcome === 'not-attempted' || q.outcome === 'wrong') && q.timeSpent >= q.allotted * 0.5) return 'wasted';
  return 'none';
}
export function speedBand(q: AQuestion): SpeedBand | null {
  if (q.outcome === 'not-visited' || q.outcome === 'skipped') return null;
  const r = q.timeSpent / q.allotted;
  return r < 0.4 ? 'very-fast' : r < 0.8 ? 'fast' : r <= 1.2 ? 'optimal' : r <= 1.8 ? 'slow' : 'very-slow';
}

export function verdict(pct: number) {
  if (pct >= 75) return { label: 'Excellent', tone: 'good', line: 'You are in topper territory. Protect it by cutting the last few careless errors.' };
  if (pct >= 55) return { label: 'Strong', tone: 'good', line: 'A solid paper. The quickest gains now are in the questions you left behind.' };
  if (pct >= 40) return { label: 'On track', tone: 'warn', line: 'A fair base. Easy questions you missed are worth more than the hard ones you chased.' };
  return { label: 'Needs work', tone: 'bad', line: 'Start with the easy questions you got wrong or skipped; they are the cheapest marks to win back.' };
}

/** Score Booster: marks that were realistically available. */
export function booster(d: AttemptData) {
  const { correct: plus, wrong: minus } = d.test.marking;
  const qs = d.questions;
  const silly = qs.filter((q) => q.outcome === 'wrong' && q.pctCorrect >= 55);
  const easySkips = qs.filter((q) => q.outcome !== 'correct' && q.outcome !== 'wrong' && q.pctCorrect >= 55);
  const risky = qs.filter((q) => q.outcome === 'wrong' && q.pctCorrect < 55 && q.timeSpent < q.allotted * 0.6);
  const lost = { silly: silly.length * (plus - minus), easySkips: easySkips.length * plus, risky: risky.length * -minus };
  const score = agg(qs).marks;
  const fix = [...silly, ...easySkips].sort((a, b) => b.pctCorrect - a.pctCorrect);
  return { score, silly, easySkips, risky, lost, negative: agg(qs).negative, reach: score + lost.silly + lost.easySkips + lost.risky, fix };
}

export function movement(d: AttemptData) {
  const subj = (n: number) => d.questions[n - 1].subject;
  let switches = 0;
  const seen = new Set<number>();
  let revisits = 0;
  const segments: { subject: string; at: number; dur: number }[] = [];
  d.path.forEach((v, i) => {
    if (i && subj(v.n) !== subj(d.path[i - 1].n)) switches++;
    if (seen.has(v.n)) revisits++; else seen.add(v.n);
    const last = segments[segments.length - 1];
    if (last && last.subject === subj(v.n)) last.dur += v.dur; else segments.push({ subject: subj(v.n), at: v.at, dur: v.dur });
  });
  const order = [...seen];
  const unseen = d.questions.filter((q) => !seen.has(q.n)).map((q) => q.n);
  return { switches, revisits, changed: d.questions.reduce((s, q) => s + q.answerChanges, 0), changedQs: d.questions.filter((q) => q.answerChanges > 0).length, segments, order, unseen, used: d.path.reduce((s, v) => s + v.dur, 0) };
}

export const fmtMin = (sec: number) => { const m = Math.floor(sec / 60), s = Math.round(sec % 60); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : m ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`; };
export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
