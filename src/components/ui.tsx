import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Bookmark, ChartColumn, Check, ChevronDown, ChevronRight, Clock, FileDown, FileText, Flag, Flame, House, List, Lock, Menu, Moon, Play, Plus, Search, Settings, StickyNote, Sun, Target, Trash2, User, X, Zap, type LucideIcon } from 'lucide-react';
import { ready, type Question } from '../data';
import { printPdf } from './PrintSheet';

const ICONS: Record<string, LucideIcon> = {
  search: Search, sun: Sun, moon: Moon, menu: Menu, close: X, chevron: ChevronRight, down: ChevronDown, up: ArrowUp, dn: ArrowDown, flag: Flag, pdf: FileDown, play: Play, clock: Clock, check: Check, lock: Lock,
  bookmark: Bookmark, list: List, bolt: Zap, doc: FileText, target: Target, user: User, home: House, chart: ChartColumn, gear: Settings, fire: Flame, note: StickyNote, plus: Plus, trash: Trash2,
};
const SOLID = new Set(['play', 'bolt', 'fire']);
export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const I = ICONS[name];
  return I ? <I className="icon" size={size} strokeWidth={size <= 14 ? 2.6 : 2.1} fill={SOLID.has(name) ? 'currentColor' : 'none'} aria-hidden="true" /> : null;
}

export function Logo() {
  return (
    <Link to="/" className="logo" aria-label="YesPYQ home">
      <span className="logo-mark"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.500l4.500 4.500L19 7" /></svg></span>
      <span className="logo-text">Yes<b>PYQ</b></span>
    </Link>
  );
}

export function Breadcrumb({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <Link to="/">Home</Link>
      {items.map((it, i) => (
        <span key={i}><Icon name="chevron" size={12} />{it.to ? <Link to={it.to}>{it.label}</Link> : <span aria-current="page">{it.label}</span>}</span>
      ))}
    </nav>
  );
}

export function Trend({ change, suffix = '%' }: { change: number | null | undefined; suffix?: string }) {
  if (change == null) return <span className="trend flat">new</span>;
  if (Math.abs(change) < 0.05) return <span className="trend flat">— same</span>;
  const up = change > 0;
  return <span className={`trend ${up ? 'up' : 'down'}`}><Icon name={up ? 'up' : 'dn'} size={12} />{Math.abs(change).toFixed(1)}{suffix}</span>;
}

export function Modal({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" /></button></div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Toaster() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    let t: number;
    const on = (e: Event) => { setMsg((e as CustomEvent).detail); clearTimeout(t); t = window.setTimeout(() => setMsg(null), 3200); };
    window.addEventListener('yespyq:toast', on);
    return () => { window.removeEventListener('yespyq:toast', on); clearTimeout(t); };
  }, []);
  return msg ? <div className="toast" role="status">{msg}</div> : null;
}

/** Opens the questions as a print-ready paper ("Save as PDF" in the browser's print dialog). */
export function PdfButton({ label = 'Download PDF', what, className = 'btn', questions, count, solutions = true }: { label?: string; what: string; className?: string; questions: () => Question[]; count?: number; solutions?: boolean }) {
  const [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); try { const qs = await ready(questions); if (qs.length) printPdf({ title: what, questions: qs, solutions }); } finally { setBusy(false); } };
  return <button className={className} disabled={busy || count === 0} onClick={go}><Icon name="pdf" />{busy ? 'Preparing…' : label}</button>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><div className="empty-mark"><Icon name="doc" size={26} /></div><h3>{title}</h3><div className="muted">{children}</div></div>;
}
