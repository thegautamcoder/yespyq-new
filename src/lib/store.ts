import { useCallback, useEffect, useState } from 'react';

const PREFIX = 'yespyq:';
export function readStore<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(PREFIX + key); return raw == null ? fallback : (JSON.parse(raw) as T); } catch { return fallback; }
}
export function writeStore<T>(key: string, value: T) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
  window.dispatchEvent(new CustomEvent('yespyq:store', { detail: key }));
}
export function removeStore(key: string) {
  try { localStorage.removeItem(PREFIX + key); } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent('yespyq:store', { detail: key }));
}
/** useState that persists to localStorage and stays in sync across components. */
export function useStore<T>(key: string, fallback: T): [T, (v: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => readStore(key, fallback));
  useEffect(() => {
    setValue(readStore(key, fallback));
    const on = (e: Event) => { if ((e as CustomEvent).detail === key) setValue(readStore(key, fallback)); };
    window.addEventListener('yespyq:store', on);
    return () => window.removeEventListener('yespyq:store', on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = useCallback((v: T | ((prev: T) => T)) => {
    const next = typeof v === 'function' ? (v as (p: T) => T)(readStore(key, fallback)) : v;
    writeStore(key, next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return [value, set];
}

export type ThemeMode = 'auto' | 'light' | 'dark';
const MODE_KEY = 'yespyq:themeMode';
/** Visitor's local clock: light from 6 am to 7 pm, dark otherwise. The same rule runs in index.html before first paint. */
export const themeByClock = (h = new Date().getHours()): 'light' | 'dark' => (h >= 6 && h < 19 ? 'light' : 'dark');
function readMode(): ThemeMode { try { const m = localStorage.getItem(MODE_KEY); return m === 'light' || m === 'dark' ? m : 'auto'; } catch { return 'auto'; } }
function applyTheme() {
  const m = readMode(); const t = m === 'auto' ? themeByClock() : m;
  if (document.documentElement.dataset.theme !== t) document.documentElement.dataset.theme = t;
  window.dispatchEvent(new Event('yespyq:theme'));
}
if (typeof window !== 'undefined') {
  setInterval(applyTheme, 60_000); // follows the clock while the page stays open
  document.addEventListener('visibilitychange', () => { if (!document.hidden) applyTheme(); });
}
export function useTheme(): ['light' | 'dark', () => void, ThemeMode, (m: ThemeMode) => void] {
  const read = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light') as 'light' | 'dark';
  const [theme, setTheme] = useState(read);
  const [mode, setModeState] = useState<ThemeMode>(readMode);
  useEffect(() => {
    const on = () => { setTheme(read()); setModeState(readMode()); };
    window.addEventListener('yespyq:theme', on); on();
    return () => window.removeEventListener('yespyq:theme', on);
  }, []);
  const setMode = (m: ThemeMode) => { try { localStorage.setItem(MODE_KEY, m); } catch { /* ignore */ } applyTheme(); };
  const toggle = () => setMode(theme === 'dark' ? 'light' : 'dark');
  return [theme, toggle, mode, setMode];
}

export function toast(message: string) { window.dispatchEvent(new CustomEvent('yespyq:toast', { detail: message })); }
