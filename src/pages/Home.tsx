import { Link } from 'react-router-dom';
import { useState } from 'react';
import { allQuestions, chapterStats, chapterUrl, examHasContent, examUrl, examsOfGroup, getGroups, getPapers, papersUrl, subjectUrl } from '../data';
import { chapterProgress, useProgress } from '../lib/progress';
import { SearchBox } from '../components/Layout';
import { Icon } from '../components/ui';
import { ExamLogo } from '../components/ExamLogo';
import { QuickFire, Ring } from '../components/Momentum';
import { useStore } from '../lib/store';
import { CountUp, Marquee, Reveal } from '../components/motion';

export default function Home() {
  const groups = getGroups();
  const [last] = useStore<{ title: string; sub: string; url: string } | null>('last', null);
  const total = groups.reduce((n, g) => n + g.exams.length, 0);
  const [tab, setTab] = useState('all');
  const prog = useProgress();
  const ready = groups.flatMap((g) => examsOfGroup(g)).filter(examHasContent);
  return (
    <div className="home">
      <section className="hero">
        <div className="hero-in">
          <div className="hero-copy">
            <span className="eyebrow"><i className="live-dot" />Free PYQ practice · no sign-up</span>
            <h1>Previous year questions, <em>sorted the way you study.</em></h1>
            <p className="lead">Chapter-wise and paper-wise PYQs with worked solutions for {total} exams. Check an answer, read the explanation, or take a timed chapter test.</p>
            <SearchBox big />
            <div className="hero-popular"><span>Popular</span><Link to="/past-years/jee/jee-main">JEE Main</Link><Link to="/past-years/medical/neet">NEET</Link><Link to="/past-years/year-wise/jee/jee-main">JEE Main papers</Link><Link to="/past-years/jee/jee-main/physics/kinematics/test?n=10">Try a free test</Link></div>
          </div>
          <QuickFire />
        </div>
        <Marquee speed={48}>
          {groups.flatMap((g) => examsOfGroup(g)).map((e) => <Link key={e.id} to={examUrl(e)} className="exam-pill"><ExamLogo exam={e} size={34} />{e.name}</Link>)}
        </Marquee>
      </section>
      <div className="page">
      <section className="feature-strip">
        {[['list', 'Chapter-wise', 'Every chapter with its weightage and trend'], ['doc', 'Paper-wise', 'Each paper and shift, in order'], ['clock', 'Timed tests', '10, 15 or 25 questions at exam pace'], ['video', 'Solutions', 'Worked steps and video walkthroughs']].map(([ic, t, d], i) => (
          <Reveal key={t} delay={i * 70}><div className="feature"><span className="feature-ico"><Icon name={ic} size={20} /></span><b>{t}</b><span>{d}</span></div></Reveal>
        ))}
      </section>
      {last && <Link to={last.url} className="resume"><span className="resume-ico"><Icon name="play" size={18} /></span><span><i>Pick up where you left off</i><b>{last.title}</b><span className="muted small">{last.sub}</span></span><span className="btn small">Continue</span></Link>}

      <section className="home-sec">
        <div className="sec-head"><div><span className="kicker">Ready to practise</span><h2>Start with these exams</h2></div></div>
        <div className="feat-grid">
          {ready.map((e, k) => {
            const qs = allQuestions().filter((q) => q.exam === e.id);
            const chapters = e.subjects.flatMap((s) => s.units.flatMap((u) => u.chapters.map((c) => ({ s, c, st: chapterStats(e.id, s.id, c.id) }))));
            const hot = chapters.filter((x) => x.st.latest).sort((x, y) => y.st.latest!.weightage - x.st.latest!.weightage).slice(0, 3);
            const maxW = Math.max(...hot.map((h) => h.st.latest!.weightage), 1);
            const cp = chapterProgress(prog.solved, qs.map((q) => q.id));
            const years = qs.map((q) => q.year).filter((y): y is number => !!y);
            return (
              <article key={e.id} className={`feat feat-${k % 2}`}>
                <div className="feat-top">
                  <ExamLogo exam={e} size={58} className="ready" />
                  <div className="feat-title"><span className="feat-group">{groups.find((g) => g.id === e.group)?.name}</span><h3>{e.name}</h3></div>
                  <Ring value={cp.right} max={cp.total} size={58} stroke={6}><b>{cp.pct}%</b></Ring>
                </div>
                <div className="feat-stats">
                  <div><b><CountUp value={qs.length} /></b><i>questions</i></div>
                  <div><b><CountUp value={chapters.length} /></b><i>chapters</i></div>
                  <div><b><CountUp value={getPapers(e.id).length} /></b><i>papers</i></div>
                  <div><b>{years.length ? `${Math.min(...years)}–${String(Math.max(...years)).slice(2)}` : '—'}</b><i>years</i></div>
                </div>
                <div className="feat-subjects">{e.subjects.map((s) => <Link key={s.id} to={subjectUrl(e, s.id)} className={`subj-pill subj-${s.id}`}><i />{s.name}</Link>)}</div>
                <div className="feat-hot">
                  <span className="feat-label"><Icon name="fire" size={14} />Highest weightage right now</span>
                  {hot.map((h) => (
                    <Link key={h.s.id + h.c.id} to={chapterUrl(e, h.s.id, h.c.id)} className={`hot-row subj-${h.s.id}`}>
                      <span className="hot-name">{h.c.name}</span>
                      <span className="hot-bar"><span style={{ width: `${(h.st.latest!.weightage / maxW) * 100}%` }} /></span>
                      <b>{h.st.latest!.weightage.toFixed(1)}%</b>
                    </Link>
                  ))}
                </div>
                <div className="feat-actions">
                  <Link to={examUrl(e)} className="btn feat-main">{cp.done ? 'Continue chapter-wise' : 'Start chapter-wise'} →</Link>
                  <Link to={papersUrl(e)} className="feat-link"><Icon name="doc" />Papers</Link>
                  <Link to={`/test-series?exam=${e.id}`} className="feat-link"><Icon name="clock" />Mock tests</Link>
                  <Link to={`${examUrl(e)}/pdfs`} className="feat-link"><Icon name="pdf" />PDFs</Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="home-sec" id="all-exams">
        <div className="sec-head">
          <div><span className="kicker">{total} exams</span><h2>Every exam, one tap away</h2></div>
        </div>
        <div className="tabs" role="tablist" aria-label="Exam groups">
          <button role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>All<span>{total}</span></button>
          {groups.map((g) => <button key={g.id} id={g.id} role="tab" aria-selected={tab === g.id} className={tab === g.id ? 'on' : ''} onClick={() => setTab(g.id)}>{g.name}<span>{g.exams.length}</span></button>)}
        </div>
        <div className="tile-grid" key={tab}>
          {groups.filter((g) => tab === 'all' || g.id === tab).flatMap((g) => examsOfGroup(g).map((e) => ({ g, e }))).map(({ g, e }, i) => {
            const on = examHasContent(e);
            return (
              <div key={e.id} className={`tile-exam ${on ? 'on' : ''}`} style={{ animationDelay: `${Math.min(i, 14) * 25}ms` }}>
                <Link to={examUrl(e)} className="tile-main">
                  <ExamLogo exam={e} size={44} className={on ? 'ready' : ''} />
                  <span><b>{e.name}</b><i>{on ? `${allQuestions().filter((q) => q.exam === e.id).length} questions live` : `${g.name} · coming soon`}</i></span>
                </Link>
                <div className="tile-quick">
                  <Link to={examUrl(e)} title="Chapter-wise" aria-label={`${e.name} chapter-wise`}><Icon name="list" size={16} /></Link>
                  <Link to={papersUrl(e)} title="Paper-wise" aria-label={`${e.name} paper-wise`}><Icon name="doc" size={16} /></Link>
                  <Link to={`/test-series?exam=${e.id}`} title="Mock tests and practice" aria-label={`${e.name} mock tests and practice`}><Icon name="clock" size={16} /></Link>
                  <Link to={`${examUrl(e)}/pdfs`} title="PYQ PDFs" aria-label={`${e.name} PYQ PDFs`}><Icon name="pdf" size={16} /></Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="home-sec steps-sec">
        <div className="sec-head"><div><span className="kicker">How a session goes</span><h2>Ten minutes here is worth it</h2></div></div>
        <div className="steps">
          {[['1', 'Pick what matters', 'Chapters are ranked by how often they were asked, so you start where the marks are.', 'target'], ['2', 'Solve and see why', 'One tap to answer. The worked solution opens right there, no login wall.', 'check'], ['3', 'Race the clock', 'A free chapter test at real exam pace tells you where time slips away.', 'clock'], ['4', 'Keep the streak', 'XP, a daily goal and chapter mastery show you are moving, every day.', 'fire']].map(([n, t, d, ic], i) => (
            <Reveal key={n} delay={i * 80}><div className={`step step-${i}`}><span className="step-n">{n}</span><span className="step-ico"><Icon name={ic} size={22} /></span><b>{t}</b><p>{d}</p></div></Reveal>
          ))}
        </div>
      </section>
      </div>
    </div>
  );
}
