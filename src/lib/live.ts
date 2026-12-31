// Real numbers and the board across students, from the API in /server. Until API_URL is set, nothing here runs or shows.
import { useEffect, useState } from 'react';
import { API_URL, PASS_NAME, PASS_UNLOCKS } from '../config';
import { readStore, writeStore } from './store';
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
/* ── the pass ── */
export const passReady = apiReady && PASS_UNLOCKS.length > 0;
export type Place = 'visit' | 'print' | 'book' | 'tests' | 'party';
interface Pass { pass: string; until: number }
export const readPass = (): Pass | null => { const p = readStore<Pass | null>('pass', null); return p && p.until * 1000 > Date.now() ? p : null; };
export const passPrice = (place: Place) => call<{ rupees: number; days: number }>(`/price?visitor=${visitor()}&place=${place}`);
export const restorePass = async (payment: string) => { writeStore('pass', await call<Pass>('/restore', { payment })); };
declare global { interface Window { Razorpay?: new (o: object) => { open: () => void; on: (e: string, f: (r: { error?: { description?: string } }) => void) => void } } }
const checkout = () => new Promise<void>((ok, no) => { if (window.Razorpay) return ok(); const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = () => ok(); s.onerror = () => no(new Error('The payment window could not open. Please try again.')); document.head.appendChild(s); });
/** Opens Razorpay for exactly the price shown. Resolves true when paid and checked, false when the student closes it. */
export async function buyPass(place: Place, shown: number): Promise<boolean> {
  await checkout(); const o = await call<{ order: string; rupees: number; key: string }>('/order', { visitor: visitor(), place });
  if (o.rupees !== shown) throw new Error(`The price is now ₹${o.rupees}. Please open this again.`);
  return new Promise((ok, no) => {
    const r = new window.Razorpay!({ key: o.key, order_id: o.order, name: 'YesPYQ', description: PASS_NAME, theme: { color: '#1247d6' }, modal: { ondismiss: () => ok(false) },
      handler: (p: { razorpay_payment_id: string; razorpay_signature: string }) => call<Pass>('/paid', { order: o.order, payment: p.razorpay_payment_id, signature: p.razorpay_signature }).then((x) => { writeStore('pass', x); ok(true); }).catch(() => no(new Error(`Payment ${p.razorpay_payment_id} went through but is not confirmed yet. Use “I already paid” with this ID in a minute.`))) });
    r.open();
  });
}
export function useStats(): Stats | null {
  const [stats, set] = useState<Stats | null>(null);
  useEffect(() => { if (!apiReady) return; let on = true; const go = () => { if (!document.hidden) call<Stats>('/ping', { visitor: visitor() }).then((s) => on && set(s)).catch(() => {}); }; go(); const t = setInterval(go, 120000); return () => { on = false; clearInterval(t); }; }, []);
  return stats;
}
