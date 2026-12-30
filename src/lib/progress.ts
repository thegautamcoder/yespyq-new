// Momentum layer: every answered question earns XP, counts toward today's goal and feeds the streak.
// Shares the 'goals' store with the Practice Room so the numbers agree everywhere.
import { useEffect, useState } from 'react';
import { readStore, writeStore } from './store';
import { loadGoals, solvedToday, streak, todayKey, type Goals } from './room';

export type Solved = Record<string, 'correct' | 'wrong'>;
export const XP_CORRECT = 10, XP_TRY = 3;
export const LEVELS = ['Starter', 'Climber', 'Solver', 'Sharp', 'Ranker', 'Topper'];
export const levelOf = (xp: number) => { const n = Math.min(LEVELS.length - 1, Math.floor(xp / 100)); return { n: n + 1, name: LEVELS[n], into: xp % 100, next: 100 }; };

export function recordAnswer(qid: string, outcome: string, examId?: string) {
  if (outcome !== 'correct' && outcome !== 'wrong') return;
  const solved = readStore<Solved>('solved', {});
  const first = !(qid in solved);
  const improved = solved[qid] === 'wrong' && outcome === 'correct';
  if (examId && (first || improved)) { const by = readStore<Record<string, { done: number; right: number }>>('examDone', {}); const e = by[examId] ?? { done: 0, right: 0 }; if (first) e.done++; if (outcome === 'correct') e.right++; by[examId] = e; writeStore('examDone', by); }
  solved[qid] = solved[qid] === 'correct' ? 'correct' : outcome;
  writeStore('solved', solved);
  const gain = first ? (outcome === 'correct' ? XP_CORRECT : XP_TRY) : improved ? XP_CORRECT - XP_TRY : 0;
  let goalHit = false;
  const day = readStore<{ d: string; ids: string[] }>('today', { d: '', ids: [] }); const ids = day.d === todayKey() ? day.ids : [];
  if (!ids.includes(qid)) {
    writeStore('today', { d: todayKey(), ids: [...ids, qid] });
    const g = loadGoals(); const t = todayKey(); const before = solvedToday(g);
    g.log[t] = (g.log[t] ?? 0) + 1; writeStore<Goals>('goals', g);
    goalHit = before < g.daily && before + 1 >= g.daily;
  }
  if (gain) writeStore('xp', readStore<number>('xp', 0) + gain);
  window.dispatchEvent(new CustomEvent('yespyq:xp', { detail: { gain, correct: outcome === 'correct', goalHit } }));
}

export function useProgress() {
  const [, tick] = useState(0);
  useEffect(() => {
    const on = () => tick((n) => n + 1);
    window.addEventListener('yespyq:store', on); window.addEventListener('yespyq:xp', on);
    return () => { window.removeEventListener('yespyq:store', on); window.removeEventListener('yespyq:xp', on); };
  }, []);
  const g = loadGoals(); const today = solvedToday(g);
  const st = streak(g);
  return { solved: readStore<Solved>('solved', {}), xp: readStore<number>('xp', 0), today, goal: g.daily, streak: st };
}
export function chapterProgress(solved: Solved, ids: string[]) {
  const done = ids.filter((id) => id in solved).length, right = ids.filter((id) => solved[id] === 'correct').length;
  return { done, right, total: ids.length, pct: ids.length ? Math.round((right / ids.length) * 100) : 0 };
}

/** Solved and mastered counts for one exam, kept as a running tally so no question list is needed. */
export function examProgress(examId: string, total: number) {
  const e = readStore<Record<string, { done: number; right: number }>>('examDone', {})[examId] ?? { done: 0, right: 0 };
  return { done: e.done, right: e.right, total, pct: total ? Math.round((e.right / total) * 100) : 0 };
}
