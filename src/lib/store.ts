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

export function useTheme(): ['light' | 'dark', () => void] {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (document.documentElement.dataset.theme as 'light' | 'dark') || 'light');
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('yespyq:theme', next); } catch { /* ignore */ }
    setTheme(next);
  };
  return [theme, toggle];
}

export function toast(message: string) { window.dispatchEvent(new CustomEvent('yespyq:toast', { detail: message })); }
