import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { CONTACT_EMAIL } from '../config';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { automated, examHasContent, examUrl, examsOfGroup, getGroups, papersUrl, subjectUrl } from '../data';
import { useTheme } from '../lib/store';
import { Icon, Logo, Toaster } from './ui';
import { UserLink } from '../pages/room/widgets';
import { ScrollProgress } from './motion';
import { ExamLogo } from './ExamLogo';
import { PrintSheet } from './PrintSheet';
import { MomentumPill, XpLayer } from './Momentum';

export function SearchBox({ big, autoFocus, initial = '' }: { big?: boolean; autoFocus?: boolean; initial?: string }) {
  const [q, setQ] = useState(initial);
  const nav = useNavigate();
  const submit = (e: FormEvent) => { e.preventDefault(); if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`); };
  return (
    <form className={`search ${big ? 'search-big' : ''}`} onSubmit={submit} role="search">
      <Icon name="search" />
      <input value={q} onChange={(e) => setQ(e.target.value)} autoFocus={autoFocus} placeholder={big ? 'Search an exam, chapter or question — try “projectile” or “NEET”' : 'Search exams, chapters, questions'} aria-label="Search" />
      {big && <button className="btn primary" type="submit">Search</button>}
    </form>
  );
}

function MegaMenu({ onClose }: { onClose: () => void }) {
  const groups = getGroups();
  const [active, setActive] = useState(groups[0].id);
  const g = groups.find((x) => x.id === active)!;
  return (
    <div className="mega" onMouseLeave={onClose}>
      <div className="mega-groups">
        {groups.map((x) => (
          <button key={x.id} className={x.id === active ? 'on' : ''} onMouseEnter={() => setActive(x.id)} onClick={() => setActive(x.id)}>
            {x.name}<span className="count">{x.exams.length}</span>
          </button>
        ))}
      </div>
      <div className="mega-exams">
        {examsOfGroup(g).map((e) => (
          <div key={e.id} className="mega-exam">
            <Link to={examUrl(e)} onClick={onClose} className="mega-exam-name"><ExamLogo exam={e} size={26} />{e.name}</Link>
            {!examHasContent(e) ? <div className="mega-subjects muted">Being added</div> : e.lazy ? (
              <div className="mega-subjects">
                <Link to={examUrl(e)} onClick={onClose}>{(e.count ?? 0).toLocaleString('en-IN')} questions</Link>
                <Link to={`/tests/${e.id}`} onClick={onClose}>Tests</Link>
              </div>
            ) : (
              <div className="mega-subjects">
                {e.subjects.map((s) => <Link key={s.id} to={subjectUrl(e, s.id)} onClick={onClose}>{s.name}</Link>)}
                <Link to={papersUrl(e)} onClick={onClose}>Paper-wise</Link>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Header() {
  const [theme, toggle] = useTheme();
  const [mega, setMega] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const loc = useLocation();
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => { setMega(false); setDrawer(false); }, [loc.pathname, loc.search]);
  useEffect(() => {
    if (!mega) return;
    const on = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setMega(false); };
    document.addEventListener('mousedown', on);
    return () => document.removeEventListener('mousedown', on);
  }, [mega]);
  return (
    <header className="header">
      <div className="header-in" ref={wrap}>
        <button className="icon-btn only-mobile" onClick={() => setDrawer(true)} aria-label="Open menu"><Icon name="menu" size={22} /></button>
        <Logo />
        <nav className="nav only-desktop">
          <button className={`nav-link ${mega ? 'on' : ''}`} onClick={() => setMega((v) => !v)} aria-expanded={mega}>Exams <Icon name="down" size={14} /></button>
          <NavLink className="nav-link" to="/tests">Tests</NavLink>
          <NavLink className="nav-link" to="/pyq-party">PYQ Party</NavLink>
          <NavLink className="nav-link" to="/pyq-book">PYQ Book</NavLink>
          <NavLink className="nav-link" to="/print-pyq">Print PYQ</NavLink>
        </nav>
        <div className="header-search only-desktop"><SearchBox key={loc.search} /></div>
        <div className="header-right">
          <Link className="icon-btn only-mobile" to="/search" aria-label="Search"><Icon name="search" size={20} /></Link>
          <button className="icon-btn" onClick={toggle} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} title="Toggle theme"><Icon name={theme === 'dark' ? 'sun' : 'moon'} size={20} /></button>
          <MomentumPill />
          <UserLink />
        </div>
        {mega && <MegaMenu onClose={() => setMega(false)} />}
      </div>
      <ScrollProgress />
      {drawer && (
        <div className="drawer-back" onClick={(e) => e.target === e.currentTarget && setDrawer(false)}>
          <aside className="drawer">
            <div className="drawer-head"><Logo /><button className="icon-btn" onClick={() => setDrawer(false)} aria-label="Close menu"><Icon name="close" /></button></div>
            <Link className="drawer-link" to="/tests">Tests</Link>
            <Link className="drawer-link" to="/pyq-party">PYQ Party</Link>
            <Link className="drawer-link" to="/pyq-book">PYQ Book</Link>
            <Link className="drawer-link" to="/print-pyq">Print PYQ</Link>
            <UserLink className="drawer-link" />
            <div className="drawer-label">Exams</div>
            {getGroups().map((g) => (
              <details key={g.id} className="drawer-group">
                <summary>{g.name}<span className="count">{g.exams.length}</span></summary>
                {examsOfGroup(g).map((e) => <Link key={e.id} to={examUrl(e)} className="drawer-exam"><ExamLogo exam={e} size={24} />{e.name}</Link>)}
              </details>
            ))}
          </aside>
        </div>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-in">
        <div><Logo /><p className="muted">Previous-year questions with answers, organised chapter by chapter and paper by paper.</p></div>
        <div><h4>Practice</h4><Link to="/">All exams</Link><Link to="/tests">Tests</Link><Link to="/pyq-party">PYQ Party</Link><Link to="/print-pyq">Print PYQ</Link></div>
        <div><h4>Popular</h4><Link to="/past-years/jee/jee-main">JEE Main PYQs</Link><Link to="/past-years/medical/neet">NEET PYQs</Link><Link to="/past-years/year-wise/jee/jee-main">JEE Main papers</Link></div>
        <div><h4>YesPYQ</h4><Link to="/about">About</Link><Link to="/blog">Blog</Link><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link>{CONTACT_EMAIL && <Link to="/contact">Contact</Link>}<Link to="/credits">Photo credits</Link></div>
      </div>
    </footer>
  );
}

const TABS = [{ to: '/', label: 'Home', icon: 'home', end: true }, { to: '/search', label: 'Search', icon: 'search' }, { to: '/tests', label: 'Tests', icon: 'clock' }, { to: '/pyq-party', label: 'Party', icon: 'user' }];
/** Phone-only bottom bar: the four places students go most, within thumb reach. */
function TabBar() {
  return <nav className="tabbar" aria-label="Main">{TABS.map((t) => <NavLink key={t.to} to={t.to} end={t.end}><Icon name={t.icon} size={21} /><span>{t.label}</span></NavLink>)}</nav>;
}

export function Layout({ children }: { children: ReactNode }) {
  const loc = useLocation();
  useEffect(() => { if (!loc.hash) window.scrollTo(0, 0); }, [loc.pathname, loc.search, loc.hash]);
  // A scripted browser sent to copy the question bank gets no questions, only this note.
  if (automated) return <main className="main"><div className="page nf"><h1>Automated browsing is switched off</h1><p className="muted">YesPYQ is for students practising in a normal browser. If that is you, open this page in your usual browser window.</p></div></main>;
  return (
    <>
      <Header />
      <main className="main" key={loc.pathname}>{children}</main>
      <Footer />
      <TabBar />
      <Toaster />
      <XpLayer />
      <PrintSheet />
    </>
  );
}
