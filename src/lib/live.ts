// Real numbers and the board across students, from the API in /server. Until API_URL is set, nothing here runs or shows.
import { useEffect, useState } from 'react';
import { API_URL } from '../config';
export const apiReady = !!API_URL;
export interface Stats { online: number; papersToday: number; playersToday: number }
export interface BoardRow { name: string; picture: string | null; marks: number; maxMarks: number; time: number }
const visitor = () => { let v = localStorage.getItem('yespyq:visitor'); if (!v) { v = crypto.randomUUID(); localStorage.setItem('yespyq:visitor', v); } return v; };
export const session = () => localStorage.getItem('yespyq:session');
async function call<T>(path: string, body?: object): Promise<T> {
  const s = session();
  const r = await fetch(API_URL + path, body ? { method: 'POST', headers: { 'content-type': 'application/json', ...(s ? { authorization: `Bearer ${s}` } : {}) }, body: JSON.stringify(body) } : undefined);
  if (r.status === 401) localStorage.removeItem('yespyq:session');
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? 'Could not reach the server'); return r.json();
}
export async function apiLogin(credential: string) { if (apiReady) localStorage.setItem('yespyq:session', (await call<{ session: string }>('/login', { credential })).session); }
export const countPaper = () => { if (apiReady) call('/paper', { visitor: visitor() }).catch(() => {}); };
export const postScore = (s: { round: string; day: string; marks: number; maxMarks: number; time: number; photo: boolean }) => call('/score', s);
export const loadBoard = (round: string, day: string) => call<{ board: BoardRow[] }>(`/board?round=${encodeURIComponent(round)}&day=${day}`).then((r) => r.board);
export function useStats(): Stats | null {
  const [stats, set] = useState<Stats | null>(null);
  useEffect(() => { if (!apiReady) return; let on = true; const go = () => { if (!document.hidden) call<Stats>('/ping', { visitor: visitor() }).then((s) => on && set(s)).catch(() => {}); }; go(); const t = setInterval(go, 120000); return () => { on = false; clearInterval(t); }; }, []);
  return stats;
}
