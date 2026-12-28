import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { toast } from '../lib/store';

const PATHS: Record<string, string> = {
  search: 'M11 4a7 7 0 1 0 4.4 12.5l4 4 1.4-1.4-4-4A7 7 0 0 0 11 4zm0 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10z',
  sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM11 1h2v3h-2zM11 20h2v3h-2zM1 11h3v2H1zM20 11h3v2h-3zM4.2 5.6l1.4-1.4 2.1 2.1-1.4 1.4zM16.3 17.7l1.4-1.4 2.1 2.1-1.4 1.4zM4.2 18.4l2.1-2.1 1.4 1.4-2.1 2.1zM16.3 6.3l2.1-2.1 1.4 1.4-2.1 2.1z',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
  menu: 'M3 6h18v2H3zM3 11h18v2H3zM3 16h18v2H3z',
  close: 'M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6L19 6.4 17.6 5 12 10.6z',
  chevron: 'M9 5l7 7-7 7-1.4-1.4L13.2 12 7.6 6.4z',
  down: 'M5 9l1.4-1.4 5.6 5.6 5.6-5.6L19 9l-7 7z',
  up: 'M12 5l7 7h-4v7H9v-7H5z',
  dn: 'M12 19l-7-7h4V5h6v7h4z',
  flag: 'M5 3h2v1h11l-2 4 2 4H7v9H5z',
  pdf: 'M6 2h8l5 5v15H6zm7 1.5V8h4.5zM8 13h8v1.5H8zm0 3h8v1.5H8z',
  play: 'M8 5v14l11-7z',
  clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16zm-1 3h2v5.4l3.3 2-1 1.7-4.3-2.6z',
  check: 'M9.5 16.2 5.3 12l-1.4 1.4 5.6 5.6 11-11-1.4-1.4z',
  lock: 'M12 2a5 5 0 0 0-5 5v3H5v12h14V10h-2V7a5 5 0 0 0-5-5zm-3 5a3 3 0 0 1 6 0v3H9z',
  bookmark: 'M6 3h12v18l-6-4-6 4z',
  video: 'M3 6h13v12H3zm14 4 4-3v10l-4-3z',
  list: 'M4 5h3v3H4zm5 0h11v3H9zM4 10.5h3v3H4zm5 0h11v3H9zM4 16h3v3H4zm5 0h11v3H9z',
  bolt: 'M13 2 4 14h6l-1 8 9-12h-6z',
  doc: 'M6 2h9l4 4v16H6zm2 8h9v1.5H8zm0 3.5h9V15H8zm0 3.5h6V19H8z',
  target: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3a7 7 0 1 1 0 14 7 7 0 0 1 0-14zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 2.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z',
  user: 'M12 3a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM4 21c0-4 3.6-7 8-7s8 3 8 7z',
  home: 'M12 3 2 12h3v9h5v-6h4v6h5v-9h3z',
  chart: 'M4 20V10h3v10zm6.5 0V4h3v16zm6.5 0v-7h3v7z',
  gear: 'M10.3 2h3.4l.5 2.6 1.7.7 2.2-1.5 2.4 2.4-1.5 2.2.7 1.7 2.6.5v3.4l-2.6.5-.7 1.7 1.5 2.2-2.4 2.4-2.2-1.5-1.7.7-.5 2.6h-3.4l-.5-2.6-1.7-.7-2.2 1.5-2.4-2.4 1.5-2.2-.7-1.7L2 13.7v-3.4l2.6-.5.7-1.7-1.5-2.2 2.4-2.4 2.2 1.5 1.7-.7zM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',
  fire: 'M12 2c1 4 5 5.500 5 10.500A5 5 0 0 1 7 13c0-1.500.5-2.500 1.500-3.500C8.500 11 9.500 12 10.500 12 10 8.500 10.500 5 12 2z',
  note: 'M4 4h16v11l-5 5H4zm11 14.500 3.500-3.500H15z',
  plus: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z',
  trash: 'M9 3h6l1 2h4v2H4V5h4zM6 9h12l-1 12H7z',
};
export function Icon({ name, size = 18 }: { name: keyof typeof PATHS | string; size?: number }) {
  return <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={PATHS[name] ?? ''} /></svg>;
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

/** PDF export is mocked in this build: the button exists everywhere the real one will. */
export function PdfButton({ label = 'Download PDF', what, className = 'btn' }: { label?: string; what: string; className?: string }) {
  return <button className={className} onClick={() => toast(`PDF for “${what}” will be generated from the real question bank. Mocked in this preview.`)}><Icon name="pdf" />{label}</button>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><div className="empty-mark"><Icon name="doc" size={26} /></div><h3>{title}</h3><div className="muted">{children}</div></div>;
}
