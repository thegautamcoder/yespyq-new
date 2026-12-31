import { useEffect } from 'react';
import { HOME, type PageMeta } from '../lib/titles';
const set = (m: PageMeta) => { document.title = m.title; document.querySelector('meta[name="description"]')?.setAttribute('content', m.desc); };
/** Names the page in the browser tab, in history and in bookmarks. */
export function Meta({ title, desc }: PageMeta) { useEffect(() => { set({ title, desc }); return () => set(HOME); }, [title, desc]); return null; }
