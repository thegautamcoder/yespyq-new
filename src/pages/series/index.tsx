// Test catalogue. Everything here is derived from the question data and from the visitor's own attempts: no invented tests, dates or numbers.
import { Meta } from '../../components/Meta';
import { T } from '../../lib/titles';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getQuestions, ready, yearChoices, yearIds, PAPER_TEST_MAX, chapterGradable, examHasContent, examsOfGroup, getExam, getGroup, getGroups, getPapers, hasPapers, liveExams, paperUrl, siteSummary, testUrl, type Exam } from '../../data';
import { createCustomTest, describeAttempt, savedAttempts } from '../../lib/room';
import { ExamSelect } from '../../components/ExamSelect';
import { toast, useStore } from '../../lib/store';
import { PassStrip } from '../../components/Pass';
import { LangSelect } from '../../components/LangSelect';
import { YearSelect } from '../../components/YearSelect';
import { fmtDur, loadAttempt, loadBest, remainingSec, summarise } from '../../lib/test';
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

const GAINS: [string, string, string][] = [
  ['target', 'Your marks, the real way', 'Scored with the exam’s own marking wherever we know it, so the number means something.'],
  ['clock', 'Where the time went', 'Time on every question against exam pace: you see which ones ate your minutes.'],
  ['check', 'See where you went wrong', 'Every question opens with its answer, and its solution where we have one, right after you submit.'],
  ['chart', 'A best score to beat', 'Take the test again and it is measured against your own last best.'],
];

export function SeriesLanding() {
  const [sp] = useSearchParams();
  const pre = getExam(sp.get('exam') ?? undefined);
  const [open, setOpen] = useState(0);
  const [tab, setTab] = useState('all');
  const [showAll, setShowAll] = useState(false);
  const [roomExam, setRoomExam] = useStore<string>('room:exam', 'jee-main'); const nav = useNavigate();
  if (pre && examHasContent(pre)) return <Navigate to={`/tests/${pre.id}`} replace />;
  // Counts come from the one-file site summary and from this device's saved attempts; only the visitor's own exam is opened in full.
  const site = siteSummary(); const sum = (id: string) => { const x = site.exams[id] ?? { total: 0, papers: 0, chapters: 0 }; return { ...x, chapters: x.tests ?? x.chapters }; };
  const all = liveExams().sort((a, b) => sum(b.id).total - sum(a.id).total);
  const mine = (getExam(roomExam) && examHasContent(getExam(roomExam)!) ? getExam(roomExam) : getExam('jee-main'))!;
  const tests = testsOf(mine); const pace = mine.secondsPerQuestion ?? 120;
  const chapterTests = tests.filter((t) => t.kind === 'chapter');
  const hot = (site.exams[mine.id]?.hot ?? []).map((h) => chapterTests.find((t) => t.key === `chapter:${mine.id}:${h.key.replace('/', ':')}:10`)).filter((t): t is RealTest => !!t && t.count >= 10);
  const picks = [...new Set([...hot, ...chapterTests.filter((t) => t.count >= 10), ...chapterTests])].slice(0, 3);
  const first = picks[0]; const paper = tests.find((t) => t.kind === 'paper' && t.name.includes('·'));   // a real dated paper, not a year-wide set
  const marking = mine.practiceMarking ? '+1 / 0' : `+${mine.marking?.correct ?? 4} / ${mine.marking?.wrong ?? -1}`;
  const attempts = savedAttempts();
  const resume = attempts.filter((a) => !a.submittedAt && remainingSec(a) > 0).slice(0, 2).map((a) => ({ a, d: describeAttempt(a) }));
  const recent = attempts.filter((a) => a.submittedAt).slice(0, 3).map((a) => ({ a, d: describeAttempt(a), best: loadBest(a.key) }));
  const doneBy = new Map<string, number>();
  for (const a of attempts) { if (!a.submittedAt) continue; const [kind, rest = ''] = [a.key.split(':')[0], a.key.split(':').slice(1).join(':')]; const e = kind === 'chapter' ? rest.split(':')[0] : kind === 'paper' ? all.filter((x) => rest.startsWith(x.id + '-')).sort((x, y) => y.id.length - x.id.length)[0]?.id : undefined; if (e) doneBy.set(e, (doneBy.get(e) ?? 0) + 1); }
  const groups = getGroups().filter((g) => examsOfGroup(g).some(examHasContent));
  const list = all.filter((e) => tab === 'all' || e.group === tab); const shown = tab === 'all' && !showAll ? list.slice(0, 9) : list;
  const total = (k: 'chapters' | 'papers') => all.reduce((n, e) => n + sum(e.id)[k], 0);
  return (
    <div className="ts-page ts3">
      <section className="ts3-hero">
        <div className="ts3-in">
          <div className="ts3-copy">
            <span className="eyebrow"><i className="live-dot" />Free · no sign-up · result in seconds</span>
            <Meta {...T.tests()} /><h1>Real exam pressure, <em>ten questions at a time.</em></h1>
            <p>Timed tests from previous-year and practice questions. Pick one, race the clock, and see exactly where your marks went.</p>
            <div className="ts3-for"><span>Show tests for</span><ExamSelect value={mine.id} onChange={setRoomExam} label="Show tests for" /><LangSelect examId={mine.id} /><YearSelect examId={mine.id} value={0} min={10} onChange={(y) => nav(`/tests/${mine.id}?year=${y}`)} /></div>
            <div className="ts3-cta">
              {first && <Link className="btn ts3-go" to={first.url}><Icon name="play" />Start a {first.count}-question test</Link>}
              <Link className="btn ts3-ghost" to={`/tests/${mine.id}`}>All {mine.name} tests<Icon name="chevron" size={14} /></Link>
            </div>
            <div className="ts2-facts"><span><b><CountUp value={total('chapters')} /></b>chapter tests</span><span><b><CountUp value={total('papers')} /></b>past papers</span><span><b><CountUp value={all.length} /></b>exams</span></div>
          </div>
          {first && (
            <Link to={first.url} className="ts3-ticket" aria-label={`Start ${first.name} test`}>
              <span className="ts3-ticket-top"><ExamLogo exam={mine} size={40} className="ready" /><span><i>Up next for you</i><b>{mine.name}</b></span><em>Free</em></span>
              <span className="ts3-ticket-name">{first.name}</span>
              <span className="ts3-ticket-sub">{first.sub} · chapter test</span>
              <span className="ts3-ticket-stats"><span><b>{first.count}</b>questions</span><span><b>{fmtDur(first.count * pace)}</b>on the clock</span><span><b>{marking}</b>marking</span></span>
              <span className="ts3-ticket-cut" aria-hidden="true" />
              <span className="ts3-ticket-go"><span>Answers saved on this device</span><strong>Start now <Icon name="chevron" size={14} /></strong></span>
            </Link>
          )}
        </div>
      </section>
      <div className="page">
        {pre && <p className="note">{pre.name} tests are being added. These exams are ready now.</p>}
        {resume.length > 0 && (
          <section className="ts3-sec">
            <div className="ts3-head"><h2>Pick up where you left off</h2></div>
            <div className="ts3-quick">{resume.map(({ a, d }) => <Link key={a.key} to={d.url} className="ts3-q resume"><span className="ts3-q-ico"><Icon name="clock" size={20} /></span><span className="ts3-q-main"><b>{d.title}</b><i>{d.subtitle} · {fmtDur(remainingSec(a))} left</i></span><strong>Resume</strong></Link>)}</div>
          </section>
        )}
        <section className="ts3-sec">
          <div className="ts3-head"><h2>Start in one tap</h2><p>Ready-made for {mine.name}. No setup, no account.</p></div>
          <div className="ts3-quick">
            {picks.slice(1).map((t) => <Link key={t.key} to={t.url} className="ts3-q"><span className="ts3-q-ico"><Icon name="target" size={20} /></span><span className="ts3-q-main"><b>{t.name}</b><i>{t.sub} · {t.count} questions · {fmtDur(t.count * pace)}</i></span><strong>Start</strong></Link>)}
            {paper && <Link to={paper.url} className="ts3-q"><span className="ts3-q-ico"><Icon name="doc" size={20} /></span><span className="ts3-q-main"><b>{paper.name}</b><i>Past paper as a test · {paper.count} questions · {fmtDur(paper.count * pace)}</i></span><strong>Start</strong></Link>}
            <Link to="/pyq-party" className="ts3-q party"><span className="ts3-q-ico"><Icon name="bolt" size={20} /></span><span className="ts3-q-main"><b>Today’s PYQ Party round</b><i>10 questions, new every day, same for everyone</i></span><strong>Play</strong></Link>
            <Link to="/pyq-party/builder" className="ts3-q"><span className="ts3-q-ico"><Icon name="plus" size={20} /></span><span className="ts3-q-main"><b>Build your own test</b><i>Choose the chapters, the years and the length</i></span><strong>Create</strong></Link>
          </div>
        </section>
        <section className="ts3-sec">
          <div className="ts3-head"><h2>What you get after every test</h2></div>
          <div className="ts3-gains">{GAINS.map(([ic, t, d], i) => <Reveal key={t} delay={i * 60}><div className="ts3-gain"><span className="ts3-gain-ico"><Icon name={ic} size={20} /></span><b>{t}</b><p>{d}</p></div></Reveal>)}</div>
        </section>
        <section className="ts3-sec">
          <div className="ts3-head"><h2>Choose your exam</h2><p>{all.length} exams have tests today.</p></div>
          <div className="tabs ts2-groups" role="tablist" aria-label="Exam groups">
            <button role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>All<span>{all.length}</span></button>
            {groups.map((g) => <button key={g.id} role="tab" aria-selected={tab === g.id} className={tab === g.id ? 'on' : ''} onClick={() => setTab(g.id)}>{g.name}<span>{examsOfGroup(g).filter(examHasContent).length}</span></button>)}
          </div>
          <div className="finder-grid" key={tab}>
            {shown.map((e) => {
              const x = sum(e.id); const n = x.chapters + x.papers; const done = Math.min(doneBy.get(e.id) ?? 0, n);
              return (
                <Link key={e.id} to={`/tests/${e.id}`} className={`finder-card ${e.id === mine.id ? 'mine' : ''}`} style={photoStyle(e, true)}>
                  <span className="finder-top"><ExamLogo exam={e} size={48} className="ready" /><span className="finder-text"><b>{e.name}</b><i>{getGroup(e.group)?.name}</i></span>{e.id === mine.id && <em>Your exam</em>}</span>
                  <span className="finder-stats two"><span><b>{x.chapters.toLocaleString('en-IN')}</b>chapter tests</span>{x.papers ? <span><b>{x.papers}</b>past papers</span> : <span><b>{fmtDur(10 * (e.secondsPerQuestion ?? 120))}</b>for 10 questions</span>}</span>
                  <span className="finder-foot wide"><strong>{done ? `Continue · ${done} done` : 'Start a test'}<Icon name="chevron" size={14} /></strong></span>
                </Link>
              );
            })}
          </div>
          {list.length > shown.length && <div className="tile-more"><button className="btn" onClick={() => setShowAll(true)}>Show all {list.length} exams</button></div>}
        </section>
        {recent.length > 0 && (
          <section className="ts3-sec">
            <div className="ts3-head"><h2>Your recent results</h2><Link className="pr-link" to="/pyq-party/history">All my tests</Link></div>
            <div className="ts3-quick">{recent.map(({ a, d, best }) => <Link key={a.key} to={d.url} className="ts3-q done"><span className="ts3-q-ico"><Icon name="check" size={20} /></span><span className="ts3-q-main"><b>{d.title}</b><i>{d.subtitle}</i></span><strong>{best ? `Best ${best.marks}/${best.maxMarks}` : 'See result'}</strong></Link>)}</div>
          </section>
        )}
        <Reveal><section className="ts3-sec"><div className="ts3-head"><h2>Good to know</h2></div><div className="card list ts2-faq">{FAQ.map(([q, a], i) => <div key={q}><button onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}><b>{q}</b><Icon name={open === i ? 'close' : 'plus'} size={16} /></button>{open === i && <p>{a}</p>}</div>)}</div></section></Reveal>
      </div>
    </div>
  );
}

export function SeriesPage() {
  const { series } = useParams();
  const exam = getExam(series);
  const [tab, setTab] = useState<'chapter' | 'paper' | 'full'>('chapter'); const [sp, setSp] = useSearchParams(); const nav = useNavigate();
  if (!exam || !examHasContent(exam)) return <Navigate to="/tests" replace />;
  const asked = Number(sp.get('year')) || 0; const year = yearChoices(exam.id, 10).some((y) => y.year === asked) ? asked : 0;
  const tests = testsOf(exam); const pace = exam.secondsPerQuestion ?? 120;
  const n = (k: string) => tests.filter((t) => t.kind === k).length;
  const states = tests.map((t) => ({ t, st: stateOf(t) }));
  const done = states.filter((x) => x.st.s === 'done');
  const next = states.find((x) => x.st.s === 'open') ?? states.find((x) => x.st.s === 'new');
  return (
    <div className="page">
      <section className="cp-hero ts2-head" style={photoStyle(exam)}>
        <Breadcrumb items={[{ label: 'Tests', to: '/tests' }, { label: exam.name }]} />
        <div className="ts2-head-row"><ExamLogo exam={exam} size={60} /><div><Meta {...T.tests(exam)} /><h1>{exam.name} tests</h1><p>{getGroup(exam.group)?.name} · {exam.practiceMarking ? 'practice marking +1, no negative marks' : `marked +${exam.marking?.correct ?? 4} / ${exam.marking?.wrong ?? -1}`} · {fmtDur(pace)} per question</p></div></div>
        <div className="ts2-facts"><span><b>{done.length}/{tests.length}</b>tests done</span><span><b>{done.length ? `${Math.round(done.reduce((m, x) => m + x.st.pct, 0) / done.length)}%` : '–'}</b>average score</span></div>
        {next && <Link className="btn cp-white" to={next.t.url}><Icon name="play" />{next.st.s === 'open' ? 'Resume' : done.length ? 'Next' : 'Start with'} {next.t.name}</Link>}
      </section>
      <PassStrip place="tests" text="Every test for every exam" />
      <div className="ts2-bar"><div className="seg ts2-tabs"><button className={tab === 'chapter' ? 'on' : ''} onClick={() => setTab('chapter')}>Chapter tests <span className="count">{n('chapter')}</span></button>{hasPapers(exam) && <button className={tab === 'paper' ? 'on' : ''} onClick={() => setTab('paper')}>Past papers <span className="count">{n('paper')}</span></button>}<button className={tab === 'full' ? 'on' : ''} onClick={() => setTab('full')}>Full mocks</button></div>{tab !== 'full' && <span className="ts2-tools"><LangSelect examId={exam.id} /><YearSelect examId={exam.id} value={year} min={10} onChange={(y) => setSp(y ? { year: String(y) } : {}, { replace: true })} /></span>}</div>
      {year > 0 && tab === 'chapter' ? <YearTests key={year} exam={exam} year={year} start={async (name, ids, count) => {
        const pick = ids.map((id) => ({ id, r: Math.random() })).sort((a, b) => a.r - b.r).slice(0, count).map((x) => x.id);     // choose first, then load only those
        const mixed = await ready(() => getQuestions(pick)); if (!mixed.length) return toast('No questions to test here yet.');
        nav(`/pyq-party/test/${createCustomTest({ id: '', name, examId: exam.id, chapters: [...new Set(mixed.map((q) => `${q.subject}/${q.chapter}`))], topics: [], pool: 'all', difficulty: { easy: true, moderate: true, hard: true }, yearFrom: year, yearTo: year, count, savedAt: 0 }, mixed)}`);
      }} /> : tab === 'full' ? <div className="empty"><div className="empty-mark"><Icon name="clock" size={26} /></div><h3>Full mocks are coming</h3><p className="muted">They open once the full {exam.name} question bank is in. Until then, {hasPapers(exam) ? 'a past paper is the closest thing' : 'chapter tests cover every topic'}.</p><button className="btn primary" onClick={() => setTab(hasPapers(exam) ? 'paper' : 'chapter')}>{hasPapers(exam) ? 'See past papers' : 'See chapter tests'}</button></div>
        : <div className="ts2-rows">{states.filter((x) => x.t.kind === tab && (!year || x.t.name.includes(String(year)))).map(({ t, st }) => (
          <Link key={t.key} to={t.url} className={`ts2-row ${st.s}`}>
            {st.s === 'done' ? <Ring value={st.pct} max={100} size={46} stroke={5}><b>{st.pct}</b></Ring> : <span className="ts2-ico"><Icon name={st.s === 'open' ? 'clock' : t.kind === 'paper' ? 'doc' : 'target'} size={20} /></span>}
            <span className="ts2-row-main"><b>{t.name}</b><i>{t.sub} · {t.count} questions · {fmtDur(t.count * pace)}{st.label ? ` · ${st.label}` : ''}</i></span>
            <span className={`btn small ${st.s === 'done' ? '' : 'primary'}`}>{st.s === 'open' ? 'Resume' : st.s === 'done' ? 'See result' : 'Start'}</span>
          </Link>
        ))}</div>}
    </div>
  );
}

/** One year only: a mixed test over the whole year, then every chapter with at least five answerable questions from it. */
function YearTests({ exam, year, start }: { exam: Exam; year: number; start: (name: string, ids: string[], count: number) => void }) {
  const by = yearIds(exam.id, year); const all = Object.values(by).flat(); const pace = exam.secondsPerQuestion ?? 120; const big = Math.min(25, all.length);
  const rows = exam.subjects.flatMap((s) => s.units.flatMap((u) => u.chapters.map((c) => ({ key: `${s.id}/${c.id}`, name: c.name, sub: s.name, ids: by[`${s.id}/${c.id}`] ?? [] })))).filter((r) => r.ids.length >= 5).sort((a, b) => b.ids.length - a.ids.length);
  const Row = ({ name, sub, count, ids, title }: { name: string; sub: string; count: number; ids: string[]; title: string }) => (
    <button className="ts2-row new" onClick={() => start(title, ids, count)}><span className="ts2-ico"><Icon name="target" size={20} /></span><span className="ts2-row-main"><b>{name}</b><i>{sub} · {count} questions · {fmtDur(count * pace)}</i></span><span className="btn small primary">Start</span></button>
  );
  return (
    <div className="ts2-rows">
      <Row name={`${year} mixed test`} sub={`From all ${all.length.toLocaleString('en-IN')} questions of ${year}`} count={big} ids={all} title={`${exam.name} ${year} mixed test`} />
      {rows.map((r) => <Row key={r.key} name={r.name} sub={`${r.sub} · ${year}`} count={Math.min(10, r.ids.length)} ids={r.ids} title={`${r.name} · ${year}`} />)}
    </div>
  );
}
