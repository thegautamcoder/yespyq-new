import { photoStyle } from '../components/ExamLogo';
import { useEffect, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { chapterUrl, examHasContent, getChapter, getExam, getSubject, hasPapers, liveExams, search, siteSummary, type SearchHit } from '../data';
import { ExamSelect } from '../components/ExamSelect';
import { useStore } from '../lib/store';
import { SearchBox } from '../components/Layout';
import { RichHtml } from '../components/RichHtml';
import { Icon } from '../components/ui';
import './library2.css';

function Mark({ text, q }: { text: string; q: string }): ReactNode {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return text;
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>;
}
const KINDS: { kind: SearchHit['kind']; label: string; icon: string }[] = [
  { kind: 'exam', label: 'Exams', icon: 'home' }, { kind: 'chapter', label: 'Chapters', icon: 'list' }, { kind: 'question', label: 'Questions', icon: 'doc' },
];

export default function SearchPage() {
  const [sp] = useSearchParams();
  const q = (sp.get('q') ?? '').trim();
  // Exam names are searched across the whole site; chapters and question text inside one exam at a time, so a search stays a small download.
  const [roomExam] = useStore<string>('room:exam', 'jee-main');
  const [picked, setPicked] = useStore<string>('search:exam', '');
  const scope = getExam(picked) && examHasContent(getExam(picked)!) ? picked : getExam(roomExam) && examHasContent(getExam(roomExam)!) ? roomExam : 'jee-main';
  const scopeExam = getExam(scope)!;
  const hits = search(q, 60, [scope]);
  const [recent, setRecent] = useStore<string[]>('searches', []);
  useEffect(() => { if (q.length >= 2) setRecent((r) => [q, ...r.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 6)); }, [q, setRecent]);
  // suggestions: the highest-weightage chapters of the chosen exam, and the biggest exams
  const site = siteSummary();
  const topChapters = (site.exams[scope]?.hot ?? []).map((h) => { const [sid, cid] = h.key.split('/'); const s = getSubject(scopeExam, sid); const c = getChapter(s, cid); return s && c ? { e: scopeExam, s, c, w: h.weightage } : null; }).filter((x): x is NonNullable<typeof x> => !!x);
  const ready = liveExams().sort((a, b) => (site.exams[b.id]?.total ?? 0) - (site.exams[a.id]?.total ?? 0)).slice(0, 12);
  const tries = ['Kinematics', 'projectile', 'NEET', 'bond order', 'SSC CGL', 'CTET'];
  return (
    <div className="page narrow l2-search">
      <header className="l2-band l2-search-band" style={photoStyle('cbse')}>
        <h1>{q ? <>Results for <em>“{q}”</em></> : 'Search YesPYQ'}</h1>
        <span className="l2-search-sub">{q ? `${hits.length} match${hits.length === 1 ? '' : 'es'}: exams across the site, chapters and questions in ${scopeExam.name}` : 'Find an exam, a chapter or the exact question you half remember.'}</span>
        <SearchBox big autoFocus initial={q} key={q} />
        <div className="l2-scope"><span>Chapters and questions from</span><ExamSelect value={scope} onChange={setPicked} label="Search inside this exam" /></div>
        <div className="l2-search-tries">
          <span>{recent.length ? 'Recent' : 'Try'}</span>
          {(recent.length ? recent : tries).map((t) => <Link key={t} to={`/search?q=${encodeURIComponent(t)}`}>{t}</Link>)}
          {recent.length > 0 && <button onClick={() => setRecent([])}>Clear</button>}
        </div>
      </header>

      {q && hits.length > 0 && (
        <>
          <nav className="l2-tabs" aria-label="Result groups">
            {KINDS.map((k) => { const n = hits.filter((h) => h.kind === k.kind).length; return n ? <a key={k.kind} href={`#res-${k.kind}`}><Icon name={k.icon} size={14} />{k.label}<span>{n}</span></a> : null; })}
          </nav>
          {KINDS.map((k) => {
            const list = hits.filter((h) => h.kind === k.kind);
            if (!list.length) return null;
            return (
              <section key={k.kind} id={`res-${k.kind}`} className={`l2-res l2-res-${k.kind}`}>
                <h2>{k.label} <span className="muted h-count">{list.length}</span></h2>
                <div className={k.kind === 'question' ? 'l2-res-list' : 'l2-res-grid'}>
                  {list.map((h, i) => k.kind === 'question' ? (
                    <Link key={i} to={h.url} className="l2-hit-q">
                      <span className="l2-hit-n">{i + 1}</span>
                      <span className="l2-hit-body"><span className="qrow-text"><Mark text={h.text ?? ''} q={q} /></span><span className="l2-hit-meta"><span className="paper-tag">{h.sub}</span><span className="l2-topic"><Icon name="target" size={12} /><Mark text={h.title} q={q} /></span></span></span>
                      <Icon name="chevron" />
                    </Link>
                  ) : (
                    <Link key={i} to={h.url} className={`l2-hit ${k.kind}`}>
                      <span className="l2-hit-ico"><Icon name={k.icon} size={18} /></span>
                      <span><b><Mark text={h.title} q={q} /></b><i>{h.sub.replace(/ · (Exam|Chapter)$/, '')}</i></span>
                      <Icon name="chevron" size={14} />
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </>
      )}

      {(!q || hits.length < 4) && (
        <section className="l2-res l2-empty">
          {q && hits.length === 0 && <div className="l2-nohit"><span className="l2-hit-ico"><Icon name="search" size={20} /></span><div><b>Nothing matched “{q}”</b><p className="muted">Check the spelling, or search a shorter word such as a chapter name. Questions are matched on their text and topic.</p></div></div>}
          {topChapters.length > 0 && <h2>{q && hits.length ? `While you are here: top ${scopeExam.name} chapters` : q ? 'Students usually start here' : hasPapers(scopeExam) ? `Highest-weightage ${scopeExam.name} chapters right now` : `Biggest ${scopeExam.name} chapters`}</h2>}
          <div className="l2-res-grid">
            {topChapters.map(({ e, s, c, w }) => (
              <Link key={e.id + s.id + c.id} to={chapterUrl(e, s.id, c.id)} className={`l2-hit chapter subj-${s.id}`}>
                <span className="l2-hit-ico"><Icon name="fire" size={18} /></span>
                <span><b>{c.name}</b><i>{e.name} · {s.name} · {hasPapers(e) ? `${w.toFixed(1)}% weightage` : `${w.toFixed(1)}% of its questions`}</i></span>
                <Icon name="chevron" size={14} />
              </Link>
            ))}
          </div>
          <h2>Biggest question banks</h2>
          <div className="l2-res-grid">{ready.map((e) => <Link key={e.id} to={`/past-years/${e.group}/${e.id}`} className="l2-hit exam"><span className="l2-hit-ico"><Icon name="home" size={18} /></span><span><b>{e.name}</b><i>{(site.exams[e.id]?.total ?? 0).toLocaleString('en-IN')} questions</i></span><Icon name="chevron" size={14} /></Link>)}</div>
        </section>
      )}
    </div>
  );
}
