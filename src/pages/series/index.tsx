// Test catalogue. Everything here is derived from the question data and from the visitor's own attempts: no invented tests, dates or numbers.
import { useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { PAPER_TEST_MAX, chapterGradable, examHasContent, examsOfGroup, getExam, getGroup, getGroups, getPapers, hasPapers, liveExams, paperUrl, siteSummary, testUrl, type Exam } from '../../data';
import { savedAttempts } from '../../lib/room';
import { fmtDur, loadAttempt, summarise } from '../../lib/test';
import { Breadcrumb, Icon } from '../../components/ui';
import { CountUp, Reveal } from '../../components/motion';
import { ExamLogo, photoStyle } from '../../components/ExamLogo';
import { Ring } from '../../components/Momentum';
import './series.css';

interface RealTest { key: string; kind: 'chapter' | 'paper'; name: string; sub: string; count: number; url: string }
function testsOf(e: Exam): RealTest[] {
  // a chapter needs at least 5 answerable questions to be worth a timed test; big banks list their largest chapters first
  const sized = e.subjects.flatMap((s) => s.units.flatMap((u) => u.chapters.map((c) => ({ s, c, g: chapterGradable(e.id, s.id, c.id) })))).filter((x) => x.g >= 5);
  if (e.lazy) sized.sort((a, b) => b.g - a.g);
  const chapters = sized.map(({ s, c, g }): RealTest => ({ key: `chapter:${e.id}:${s.id}:${c.id}:10`, kind: 'chapter', name: c.name, sub: s.name, count: Math.min(10, g), url: testUrl(e, s.id, c.id, 10) }));
  const papers = !hasPapers(e) ? [] : getPapers(e.id).filter((p) => p.year).map((p): RealTest => ({ key: `paper:${p.id}`, kind: 'paper', name: p.short, sub: 'Past paper', count: Math.min(p.gradable, PAPER_TEST_MAX), url: `${paperUrl(e, p.id)}/test` }));
  return [...chapters, ...papers].filter((t) => t.count > 0);
}
function stateOf(t: RealTest) {
  const a = loadAttempt(t.key);
  if (!a) return { s: 'new' as const, pct: 0, label: '' };
  if (!a.submittedAt) return { s: 'open' as const, pct: 0, label: 'In progress' };
  const r = summarise(a);
  return { s: 'done' as const, pct: r.maxMarks ? Math.max(0, Math.round((r.marks / r.maxMarks) * 100)) : 0, label: `${r.marks}/${r.maxMarks}` };
}
const FAQ = [
  ['Are these tests free?', 'Yes. Every chapter test and past paper is free, with no sign-up and no payment.'],
  ['What happens if I close the tab?', 'Your answers are saved on this device and the clock keeps running, so you can come back and carry on until time is up.'],
  ['Can I take a test again?', 'Yes, as often as you like. The result page shows how you did against your last best score.'],
  ['When do full mock tests arrive?', 'They open once the full question bank is in. Chapter tests and past papers work today.'],
];

export function SeriesLanding() {
  const [sp] = useSearchParams();
  const pre = getExam(sp.get('exam') ?? undefined);
  const [open, setOpen] = useState(0);
  const [tab, setTab] = useState('all');
  const [showAll, setShowAll] = useState(false);
  if (pre && examHasContent(pre)) return <Navigate to={`/test-series/${pre.id}`} replace />;
  // Counts come from the one-file site summary and from this device's saved attempts: the page never downloads every exam.
  const site = siteSummary(); const sum = (id: string) => { const x = site.exams[id] ?? { total: 0, papers: 0, chapters: 0 }; return { ...x, chapters: x.tests ?? x.chapters }; };
  const all = liveExams().sort((a, b) => sum(b.id).total - sum(a.id).total);
  const doneBy = new Map<string, number>();
  for (const a of savedAttempts()) { if (!a.submittedAt) continue; const [kind, rest = ''] = [a.key.split(':')[0], a.key.split(':').slice(1).join(':')]; const e = kind === 'chapter' ? rest.split(':')[0] : kind === 'paper' ? all.filter((x) => rest.startsWith(x.id + '-')).sort((x, y) => y.id.length - x.id.length)[0]?.id : undefined; if (e) doneBy.set(e, (doneBy.get(e) ?? 0) + 1); }
  const groups = getGroups().filter((g) => examsOfGroup(g).some(examHasContent));
  const list = all.filter((e) => tab === 'all' || e.group === tab); const shown = tab === 'all' && !showAll ? list.slice(0, 12) : list;
  const total = (k: 'chapters' | 'papers') => all.reduce((n, e) => n + sum(e.id)[k], 0);
  return (
    <div className="ts-page">
      <section className="ts2-hero" style={photoStyle('jee')}>
        <div className="ts2-in">
          <span className="eyebrow"><i className="live-dot" />Free, no sign-up</span>
          <h1>Practise under real exam time</h1>
          <p>Pick your exam, take a chapter test or a past paper, and see exactly where your marks went.</p>
          <div className="ts2-facts"><span><b><CountUp value={total('chapters')} /></b>chapter tests</span><span><b><CountUp value={total('papers')} /></b>past papers</span><span><b><CountUp value={all.length} /></b>exams</span></div>
        </div>
      </section>
      <div className="page">
        {pre && <p className="note">{pre.name} tests are being added. These exams are ready now.</p>}
        <h2>Choose your exam</h2>
        <div className="tabs ts2-groups" role="tablist" aria-label="Exam groups">
          <button role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>All<span>{all.length}</span></button>
          {groups.map((g) => <button key={g.id} role="tab" aria-selected={tab === g.id} className={tab === g.id ? 'on' : ''} onClick={() => setTab(g.id)}>{g.name}<span>{examsOfGroup(g).filter(examHasContent).length}</span></button>)}
        </div>
        <div className="ts2-grid" key={tab}>
          {shown.map((e) => {
            const x = sum(e.id); const tests = x.chapters + x.papers; const done = Math.min(doneBy.get(e.id) ?? 0, tests);
            return (
              <Link key={e.id} to={`/test-series/${e.id}`} className="ts2-card">
                <span className="ts2-photo" style={photoStyle(e, true)}><ExamLogo exam={e} size={54} /></span>
                <span className="ts2-body"><b>{e.name}</b><i>{x.chapters.toLocaleString('en-IN')} chapter tests{x.papers ? `, ${x.papers} past papers` : ''}</i>
                  <span className="ts2-prog"><span style={{ width: `${tests ? (done / tests) * 100 : 0}%` }} /></span>
                  <span className="ts2-foot"><em>{done ? `${done} of ${tests} done` : 'Not started'}</em><strong>View tests <Icon name="chevron" size={13} /></strong></span></span>
              </Link>
            );
          })}
        </div>
        {list.length > shown.length && <div className="tile-more"><button className="btn" onClick={() => setShowAll(true)}>Show all {list.length} exams</button></div>}
        <Reveal><h2>Good to know</h2><div className="card list ts2-faq">{FAQ.map(([q, a], i) => <div key={q}><button onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}><b>{q}</b><Icon name={open === i ? 'close' : 'plus'} size={16} /></button>{open === i && <p>{a}</p>}</div>)}</div></Reveal>
      </div>
    </div>
  );
}

export function SeriesPage() {
  const { series } = useParams();
  const exam = getExam(series);
  const [tab, setTab] = useState<'chapter' | 'paper' | 'full'>('chapter');
  if (!exam || !examHasContent(exam)) return <Navigate to="/test-series" replace />;
  const tests = testsOf(exam); const pace = exam.secondsPerQuestion ?? 120;
  const n = (k: string) => tests.filter((t) => t.kind === k).length;
  const states = tests.map((t) => ({ t, st: stateOf(t) }));
  const done = states.filter((x) => x.st.s === 'done');
  const next = states.find((x) => x.st.s === 'open') ?? states.find((x) => x.st.s === 'new');
  return (
    <div className="page">
      <section className="cp-hero ts2-head" style={photoStyle(exam)}>
        <Breadcrumb items={[{ label: 'Tests', to: '/test-series' }, { label: exam.name }]} />
        <div className="ts2-head-row"><ExamLogo exam={exam} size={60} /><div><h1>{exam.name} tests</h1><p>{getGroup(exam.group)?.name} · {exam.practiceMarking ? 'practice marking +1, no negative marks' : `marked +${exam.marking?.correct ?? 4} / ${exam.marking?.wrong ?? -1}`} · {fmtDur(pace)} per question</p></div></div>
        <div className="ts2-facts"><span><b>{done.length}/{tests.length}</b>tests done</span><span><b>{done.length ? `${Math.round(done.reduce((m, x) => m + x.st.pct, 0) / done.length)}%` : '–'}</b>average score</span></div>
        {next && <Link className="btn cp-white" to={next.t.url}><Icon name="play" />{next.st.s === 'open' ? 'Resume' : done.length ? 'Next' : 'Start with'} {next.t.name}</Link>}
      </section>
      <div className="seg ts2-tabs"><button className={tab === 'chapter' ? 'on' : ''} onClick={() => setTab('chapter')}>Chapter tests <span className="count">{n('chapter')}</span></button>{hasPapers(exam) && <button className={tab === 'paper' ? 'on' : ''} onClick={() => setTab('paper')}>Past papers <span className="count">{n('paper')}</span></button>}<button className={tab === 'full' ? 'on' : ''} onClick={() => setTab('full')}>Full mocks</button></div>
      {tab === 'full' ? <div className="empty"><div className="empty-mark"><Icon name="clock" size={26} /></div><h3>Full mocks are coming</h3><p className="muted">They open once the full {exam.name} question bank is in. Until then, {hasPapers(exam) ? 'a past paper is the closest thing' : 'chapter tests cover every topic'}.</p><button className="btn primary" onClick={() => setTab(hasPapers(exam) ? 'paper' : 'chapter')}>{hasPapers(exam) ? 'See past papers' : 'See chapter tests'}</button></div>
        : <div className="ts2-rows">{states.filter((x) => x.t.kind === tab).map(({ t, st }) => (
          <Link key={t.key} to={t.url} className={`ts2-row ${st.s}`}>
            {st.s === 'done' ? <Ring value={st.pct} max={100} size={46} stroke={5}><b>{st.pct}</b></Ring> : <span className="ts2-ico"><Icon name={st.s === 'open' ? 'clock' : t.kind === 'paper' ? 'doc' : 'target'} size={20} /></span>}
            <span className="ts2-row-main"><b>{t.name}</b><i>{t.sub} · {t.count} questions · {fmtDur(t.count * pace)}{st.label ? ` · ${st.label}` : ''}</i></span>
            <span className={`btn small ${st.s === 'done' ? '' : 'primary'}`}>{st.s === 'open' ? 'Resume' : st.s === 'done' ? 'See result' : 'Start'}</span>
          </Link>
        ))}</div>}
    </div>
  );
}
