// "Sign in with Google" (Google Identity Services). Shown only when a client ID is set in src/config.ts.
// The profile (name, email, photo) is read from Google's signed token and kept on this device; there is no server yet to verify it.
import { useEffect, useRef } from 'react';
import { GOOGLE_CLIENT_ID } from '../config';
import { apiLogin } from '../lib/live';

export interface GoogleProfile { name: string; email: string; picture?: string }
declare global { interface Window { google?: { accounts: { id: { initialize: (o: object) => void; renderButton: (el: HTMLElement, o: object) => void } } } } }
const decode = (jwt: string): GoogleProfile | null => { try { const p = JSON.parse(decodeURIComponent(escape(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))))); return p.email ? { name: p.name || p.email.split('@')[0], email: p.email, picture: p.picture } : null; } catch { return null; } };

export const googleReady = !!GOOGLE_CLIENT_ID;
export function GoogleButton({ onProfile }: { onProfile: (p: GoogleProfile) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    const start = () => { if (!window.google || !box.current) return; window.google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: (r: { credential: string }) => { const p = decode(r.credential); if (p) { apiLogin(r.credential).catch(() => {}); onProfile(p); } } }); window.google.accounts.id.renderButton(box.current, { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', width: 320 }); };
    if (window.google) { start(); return; }
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = start; document.head.appendChild(s);
  }, [onProfile]);
  if (!GOOGLE_CLIENT_ID) return null;
  return <div ref={box} className="g-btn" />;
}
