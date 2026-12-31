// English or Hindi: decides which questions every list on the site is made from. Shown only where an exam has both.
import { hasBoth, listLang, type Lang } from '../data';
import { writeStore } from '../lib/store';
export function LangSelect({ examId, onChange }: { examId: string; onChange?: () => void }) {
  if (!hasBoth(examId)) return null;
  const now = listLang(examId); const set = (l: Lang) => { if (l === now) return; onChange?.(); writeStore('lang', l); writeStore('qlang', l); };
  return <div className="lang-select" role="group" aria-label="Question language">{([['english', 'English'], ['hindi', 'हिन्दी']] as const).map(([l, t]) => <button key={l} lang={l === 'hindi' ? 'hi' : 'en'} className={l === now ? 'on' : ''} aria-pressed={l === now} onClick={() => set(l)}>{t}</button>)}</div>;
}
