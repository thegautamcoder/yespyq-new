import { Link } from 'react-router-dom';
import { allQuestions, examHasContent, examUrl, examsOfGroup, getGroups, papersUrl } from '../data';
import { SearchBox } from '../components/Layout';
import { Icon } from '../components/ui';
import { ExamLogo } from '../components/ExamLogo';
import { QuickFire } from '../components/Momentum';
import { useStore } from '../lib/store';
import { Marquee, Reveal } from '../components/motion';

export default function Home() {
  const groups = getGroups();
  const [last] = useStore<{ title: string; sub: string; url: string } | null>('last', null);
  const total = groups.reduce((n, g) => n + g.exams.length, 0);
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
      <nav className="chip-row" aria-label="Exam groups">
        {groups.map((g) => <a key={g.id} href={`#${g.id}`} className="chip-link">{g.name}<span className="count">{g.exams.length}</span></a>)}
      </nav>
      {groups.map((g) => (
        <section key={g.id} id={g.id} className="group-section">
          <h2>{g.name} <span className="muted h-count">{g.exams.length} {g.exams.length === 1 ? 'exam' : 'exams'}</span></h2>
          <div className="grid exam-grid">
            {examsOfGroup(g).map((e) => {
              const ready = examHasContent(e);
              return (
                <div key={e.id} className={`card exam-card ${ready ? 'ready' : ''}`}>
                  <div className="exam-card-head">
                    <ExamLogo exam={e} className={ready ? 'ready' : ''} />
                    <Link to={examUrl(e)} className="exam-name">{e.name}</Link>
                    {ready ? <span className="chip good">{allQuestions().filter((q) => q.exam === e.id).length} sample Qs</span> : <span className="chip">Coming soon</span>}
                  </div>
                  <div className="exam-links">
                    <Link to={examUrl(e)}><Icon name="list" />Chapter-wise</Link>
                    <Link to={papersUrl(e)}><Icon name="doc" />Paper-wise</Link>
                    <Link to={`/test-series?exam=${e.id}`}><Icon name="clock" />Mock tests &amp; practice</Link>
                    <Link to={`${examUrl(e)}/pdfs`}><Icon name="pdf" />PYQ PDFs</Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
      </div>
    </div>
  );
}
