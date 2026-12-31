import './examchapter.css';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import { blogIndex, siteSummary, getSubject, getChapter, examLogo, chapterUrl, examHasContent, examUrl, examsOfGroup, getGroups, hasPapers, liveExams, papersUrl, subjectUrl, isPracticeSet } from '../data';
import { examProgress, useProgress } from '../lib/progress';
import { SearchBox } from '../components/Layout';
import { Icon } from '../components/ui';
import { ExamLogo, photoStyle } from '../components/ExamLogo';
import { QuickFire, Ring } from '../components/Momentum';
import { useStore } from '../lib/store';
import { CountUp, Marquee, Reveal } from '../components/motion';
import { BlogCard } from './Blog';
import { PartyLogo } from '../components/PartyLogo';

export default function Home() {
  const groups = getGroups();
  const [last] = useStore<{ title: string; sub: string; url: string } | null>('last', null);
  const total = groups.reduce((n, g) => n + g.exams.length, 0);
  const [tab, setTab] = useState('all');
  useProgress(); const site = siteSummary();
  const n = (id: string) => site.exams[id]?.total ?? 0;
  const [myExam] = useStore<string>('room:exam', '');
  const [find, setFind] = useState(''); const [showAll, setShowAll] = useState(false);
  // one finder: the visitor's own exam first, then the biggest banks; goal chips and the search box narrow it
  const live = liveExams().sort((a, b) => Number(b.id === myExam) - Number(a.id === myExam) || n(b.id) - n(a.id));
  const q = find.trim().toLowerCase();
  const matches = live.filter((e) => (tab === 'all' || e.group === tab) && (!q || e.name.toLowerCase().includes(q)));
  const shown = showAll || tab !== 'all' ? matches : matches.slice(0, 12);
  const soon = groups.filter((g) => tab === 'all' || g.id === tab).flatMap(examsOfGroup).filter((e) => !examHasContent(e));
  const posts = blogIndex(); const reads = ['how-to-analyse-a-wrong-pyq', 'chapter-wise-vs-paper-wise-pyqs', 'pyq-daily-routine-30-minutes'].map((x) => posts.find((p) => p.slug === x)).filter((p): p is NonNullable<typeof p> => !!p);
  return (
    <div className="home">
      <section className="hero" style={photoStyle('home')}>
        <div className="hero-in">
          <div className="hero-copy">
            <h1>Previous year questions, <em>sorted the way you study.</em></h1>
            <p className="lead">Chapter-wise and paper-wise PYQs with answers and solutions. Check an answer, read the explanation, or take a timed chapter test.</p>
            <SearchBox big />
            <div className="hero-popular"><span>Popular</span><Link to="/past-years/jee/jee-main">JEE Main</Link><Link to="/past-years/medical/neet">NEET</Link><Link to="/past-years/year-wise/jee/jee-main">JEE Main papers</Link><Link to="/past-years/jee/jee-main/physics/laws-of-motion/test?n=10">Try a free test</Link></div>
          </div>
          <QuickFire />
        </div>
        <Marquee speed={48}>
          {live.slice(0, 18).map((e) => <Link key={e.id} to={examUrl(e)} className="exam-pill"><ExamLogo exam={e} size={34} />{e.name}</Link>)}
        </Marquee>
      </section>
      <div className="page">
      <section className="feature-strip">
        {[['list', 'Chapter-wise', 'Every chapter, the most-asked ones first'], ['doc', 'Paper-wise', 'Each paper and shift, in order'], ['clock', 'Timed tests', '10, 15 or 25 questions at exam pace'], ['check', 'Solutions', 'Worked steps, right after you answer']].map(([ic, t, d], i) => (
          <Reveal key={t} delay={i * 70}><div className="feature"><span className="feature-ico"><Icon name={ic} size={20} /></span><b>{t}</b><span>{d}</span></div></Reveal>
        ))}
      </section>
      {last && <Link to={last.url} className="resume"><span className="resume-ico"><Icon name="play" size={18} /></span><span><i>Pick up where you left off</i><b>{last.title}</b><span className="muted small">{last.sub}</span></span><span className="btn small">Continue</span></Link>}

      <section className="home-sec sec-white finder" id="all-exams">
        <div className="sec-head"><div><span className="kicker">{live.length} exams live</span><h2>Find your exam</h2><p>Tap your goal, pick your exam, and solve your first question in under a minute.</p></div></div>
        <div className="finder-bar">
          <label className="finder-search"><Icon name="search" size={18} /><input value={find} onChange={(e) => { setFind(e.target.value); setShowAll(true); }} placeholder="Type your exam: SSC CGL, CTET, NDA…" aria-label="Find your exam" /></label>
        </div>
        <div className="tabs" role="tablist" aria-label="Goals">
          <button role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>All<span>{live.length}</span></button>
          {groups.filter((g) => examsOfGroup(g).some(examHasContent)).map((g) => <button key={g.id} id={g.id} role="tab" aria-selected={tab === g.id} className={tab === g.id ? 'on' : ''} onClick={() => { setTab(g.id); setShowAll(false); }}>{g.name}<span>{examsOfGroup(g).filter(examHasContent).length}</span></button>)}
        </div>
        <div className="finder-grid" key={tab}>
          {shown.map((e) => {
            const cp = examProgress(e.id, n(e.id)); const x = site.exams[e.id] ?? { chapters: 0, minYear: null, maxYear: null };
            return (
              <article key={e.id} className={`finder-card doors ${e.id === myExam ? 'mine' : ''}`} style={photoStyle(e, true)}>
                <Link to={examUrl(e)} className="finder-top"><ExamLogo exam={e} size={48} className="ready" /><span className="finder-text"><b>{e.name}</b><i>{isPracticeSet(e) ? 'Practice set' : groups.find((g) => g.id === e.group)?.name}</i></span>{e.id === myExam && <em>Your exam</em>}</Link>
                <p className="finder-line"><b>{n(e.id).toLocaleString('en-IN')}</b> questions with answers{x.minYear && x.maxYear ? `, ${x.minYear === x.maxYear ? x.maxYear : `${x.minYear} to ${x.maxYear}`}` : ''}{cp.done > 0 && <span> · {cp.right} mastered</span>}</p>
                <div className="finder-doors">
                  {([
                    [examUrl(e), 'list', 'Chapter-wise', `${x.chapters} chapter${x.chapters === 1 ? '' : 's'}`],
                    hasPapers(e) ? [papersUrl(e), 'doc', 'Paper-wise', `${x.papers} papers`] : [`/pyq-book/${e.id}`, 'bookmark', 'PYQ Book', 'Must-do sets'],
                    [`/tests/${e.id}`, 'clock', 'Tests', 'Timed, scored'],
                    [`${examUrl(e)}/pdfs`, 'pdf', 'PDFs', 'Print or save'],
                  ] as const).map(([to, icon, label, sub]) => <Link key={label} to={to}><Icon name={icon} size={18} /><span><b>{label}</b><i>{sub}</i></span></Link>)}
                </div>
              </article>
            );
          })}
        </div>
        {matches.length === 0 && <p className="muted finder-none">No exam matches “{find}”. Try a shorter name.</p>}
        {matches.length > shown.length && <div className="tile-more"><button className="btn" onClick={() => setShowAll(true)}>Show all {matches.length} exams</button></div>}
        {soon.length > 0 && (tab !== 'all' || showAll) && !find && <p className="muted small finder-soon">Coming soon: {soon.map((e) => e.name).join(', ')}.</p>}
      </section>

      <section className="home-sec sec-soft trio-sec">
        <div className="sec-head"><div><span className="kicker">More than a question bank</span><h2>Three ways to use your PYQs</h2><p>Test yourself, play a daily round, or take the questions to paper.</p></div></div>
        <div className="trio">
          <Link to="/tests" className="trio-card t-tests"><span className="trio-ico"><Icon name="clock" size={24} /></span><b>Tests</b><p>Timed chapter tests and past papers at real exam pace. See your marks, your time per question and every worked solution.</p><span className="trio-go">Start a test<Icon name="chevron" size={14} /></span></Link>
          <Link to="/pyq-party" className="trio-card t-party"><PartyLogo small className="trio-logo" /><b className="sr-only">PYQ Party</b><p>Ten previous-year questions a round, new every day, the same round for everyone. Beat your own best and keep a streak.</p><span className="trio-go">Play today’s round<Icon name="chevron" size={14} /></span></Link>
          <Link to="/print-pyq" className="trio-card t-print">
            <span className="trio-sheet" aria-hidden="true"><span className="ts-h"><b>YesPYQ</b><i>Your chapter · 25 questions</i></span><span className="ts-n"><i>Name</i><i>Date</i><i>Score __ / 25</i></span><span className="ts-q"><b>1.</b><u /><u /></span><span className="ts-o"><i>A</i><i>B</i><i>C</i><i>D</i></span><span className="ts-q"><b>2.</b><u /><u /></span><span className="ts-o"><i>A</i><i>B</i><i>C</i><i>D</i></span><em>PDF</em></span>
            <b>Your own question paper in 30 seconds</b><p>Tick the chapters, choose how many questions and which years, and print it or save a PDF. With worked solutions, or just an answer key for a real self-test.</p><span className="trio-go">Print PYQ<Icon name="chevron" size={14} /></span></Link>
        </div>
      </section>

      {reads.length > 0 && (
        <section className="home-sec sec-white home-blog">
          <div className="sec-head"><div><span className="kicker">Study smarter</span><h2>Short guides on using PYQs well</h2><p>What to solve, in what order, and what to do after you get one wrong. Three to five minutes each.</p></div><Link to="/blog" className="btn small">All {posts.length} guides</Link></div>
          <div className="blog-grid">{reads.map((p) => <BlogCard key={p.slug} p={p} />)}</div>
        </section>
      )}

      <section className="home-sec sec-soft steps-sec">
        <div className="sec-head"><div><span className="kicker">How a session goes</span><h2>Ten minutes here is worth it</h2><p>What actually happens when you sit down with YesPYQ.</p></div></div>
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
