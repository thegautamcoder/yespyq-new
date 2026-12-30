import './examchapter.css';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import { blogIndex, siteSummary, getSubject, getChapter, examLogo, chapterUrl, examHasContent, examUrl, examsOfGroup, getGroups, hasPapers, liveExams, papersUrl, subjectUrl } from '../data';
import { examProgress, useProgress } from '../lib/progress';
import { SearchBox } from '../components/Layout';
import { Icon } from '../components/ui';
import { ExamLogo, photoStyle } from '../components/ExamLogo';
import { QuickFire, Ring } from '../components/Momentum';
import { useStore } from '../lib/store';
import { CountUp, Marquee, Reveal } from '../components/motion';
import { BlogCard } from './Blog';

export default function Home() {
  const groups = getGroups();
  const [last] = useStore<{ title: string; sub: string; url: string } | null>('last', null);
  const total = groups.reduce((n, g) => n + g.exams.length, 0);
  const [tab, setTab] = useState('all');
  useProgress(); const site = siteSummary();
  const n = (id: string) => site.exams[id]?.total ?? 0;
  const live = liveExams().sort((a, b) => n(b.id) - n(a.id));
  const ready = live.filter((e) => !e.lazy);                        // full cards: exams with papers, weightage and hot chapters
  const more = live.filter((e) => e.lazy).slice(0, 12);            // the biggest of the rest, as compact cards
  const [showAll, setShowAll] = useState(false);
  const posts = blogIndex(); const reads = ['how-to-analyse-a-wrong-pyq', 'chapter-wise-vs-paper-wise-pyqs', 'pyq-daily-routine-30-minutes'].map((x) => posts.find((p) => p.slug === x)).filter((p): p is NonNullable<typeof p> => !!p);
  const tiles = groups.filter((g) => tab === 'all' || g.id === tab).flatMap((g) => examsOfGroup(g).map((e) => ({ g, e }))).sort((a, b) => (tab === 'all' ? n(b.e.id) - n(a.e.id) : 0));
  const shown = tab === 'all' && !showAll ? tiles.slice(0, 24) : tiles;
  return (
    <div className="home">
      <section className="hero" style={photoStyle('home')}>
        <div className="hero-in">
          <div className="hero-copy">
            <span className="eyebrow"><i className="live-dot" />Free PYQ practice · no sign-up</span>
            <h1>Previous year questions, <em>sorted the way you study.</em></h1>
            <p className="lead">Chapter-wise and paper-wise PYQs with worked solutions. Check an answer, read the explanation, or take a timed chapter test.</p>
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
        {[['list', 'Chapter-wise', 'Every chapter with its weightage and trend'], ['doc', 'Paper-wise', 'Each paper and shift, in order'], ['clock', 'Timed tests', '10, 15 or 25 questions at exam pace'], ['check', 'Solutions', 'Worked steps, right after you answer']].map(([ic, t, d], i) => (
          <Reveal key={t} delay={i * 70}><div className="feature"><span className="feature-ico"><Icon name={ic} size={20} /></span><b>{t}</b><span>{d}</span></div></Reveal>
        ))}
      </section>
      {last && <Link to={last.url} className="resume"><span className="resume-ico"><Icon name="play" size={18} /></span><span><i>Pick up where you left off</i><b>{last.title}</b><span className="muted small">{last.sub}</span></span><span className="btn small">Continue</span></Link>}

      <section className="home-sec sec-white">
        <div className="sec-head"><div><span className="kicker">Ready to practise</span><h2>Start with these exams</h2><p>Open to practise today, with worked solutions. Pick one and solve your first question in under a minute.</p></div></div>
        <div className="feat-grid">
          {ready.map((e, k) => {
            const sum = site.exams[e.id] ?? { total: 0, papers: 0, chapters: 0, minYear: null, maxYear: null, hot: [] };
            const chapters = e.subjects.flatMap((s) => s.units.flatMap((u) => u.chapters));
            const hot = sum.hot.map((h) => { const [sid, cid] = h.key.split('/'); const s = getSubject(e, sid)!; return { s, c: getChapter(s, cid)!, w: h.weightage }; }).filter((h) => h.s && h.c);
            const maxW = Math.max(...hot.map((h) => h.w), 1);
            const cp = examProgress(e.id, sum.total);
            const years = [sum.minYear, sum.maxYear].filter((y): y is number => !!y);
            return (
              <article key={e.id} className={`feat feat-${k % 3}`} style={photoStyle(e, true)}>
                <Link to={examUrl(e)} className="feat-photo" aria-hidden="true" tabIndex={-1} />
                <div className="feat-top">
                  <ExamLogo exam={e} size={58} className="ready" />
                  <div className="feat-title"><span className="feat-group">{groups.find((g) => g.id === e.group)?.name}</span><h3>{e.name}</h3></div>
                  <Ring value={cp.right} max={cp.total} size={58} stroke={6}><b>{cp.pct}%</b></Ring>
                </div>
                <div className="feat-stats">
                  <div><b><CountUp value={sum.total} /></b><i>questions</i></div>
                  <div><b><CountUp value={chapters.length} /></b><i>chapters</i></div>
                  <div><b><CountUp value={sum.papers} /></b><i>papers</i></div>
                  <div><b>{years.length ? `${Math.min(...years)}–${String(Math.max(...years)).slice(2)}` : '—'}</b><i>years</i></div>
                </div>
                <div className="feat-subjects">{e.subjects.map((s) => <Link key={s.id} to={subjectUrl(e, s.id)} className={`subj-pill subj-${s.id}`}><i />{s.name}</Link>)}</div>
                <div className="feat-hot">
                  <span className="feat-label"><Icon name="fire" size={14} />Highest weightage right now</span>
                  {hot.map((h) => (
                    <Link key={h.s.id + h.c.id} to={chapterUrl(e, h.s.id, h.c.id)} className={`hot-row subj-${h.s.id}`}>
                      <span className="hot-name">{h.c.name}</span>
                      <span className="hot-bar"><span style={{ width: `${(h.w / maxW) * 100}%` }} /></span>
                      <b>{h.w.toFixed(1)}%</b>
                    </Link>
                  ))}
                </div>
                <div className="feat-actions">
                  <Link to={examUrl(e)} className="btn feat-main">{cp.done ? 'Continue chapter-wise' : 'Start chapter-wise'} →</Link>
                  <Link to={papersUrl(e)} className="feat-link"><Icon name="doc" />Papers</Link>
                  <Link to={`/test-series?exam=${e.id}`} className="feat-link"><Icon name="clock" />Tests</Link>
                  <Link to={`${examUrl(e)}/pdfs`} className="feat-link"><Icon name="pdf" />PDFs</Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {more.length > 0 && (
        <section className="home-sec sec-soft">
          <div className="sec-head"><div><span className="kicker">{live.length} exams live</span><h2>Many more exams, ready now</h2><p>SSC, teaching, defence, banking, state exams, boards and more. Chapter-wise PYQs with worked solutions, in English and Hindi where the paper had both.</p></div><a href="#all-exams" className="btn small" onClick={() => { setTab('all'); setShowAll(true); }}>See all {live.length} exams</a></div>
          <div className="more-grid">
            {more.map((e, i) => (
              <Reveal key={e.id} delay={Math.min(i, 8) * 40}>
                <Link to={examUrl(e)} className="more-card">
                  <ExamLogo exam={e} size={46} className="ready" />
                  <span className="more-text"><b>{e.name}</b><i>{groups.find((g) => g.id === e.group)?.name}</i></span>
                  <span className="more-n"><b>{n(e.id).toLocaleString('en-IN')}</b><i>questions</i></span>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      <section className="home-sec sec-white">
        <div className="sec-head"><div><span className="kicker">Where are you headed?</span><h2>Pick your goal</h2><p>Engineering, medicine, a government job, a bank job, teaching. Tap a goal to see every exam for it.</p></div></div>
        <div className="goal-grid">
          {groups.map((g) => {
            const exams = examsOfGroup(g); const logos = exams.filter((e, i) => exams.findIndex((x) => examLogo(x.id) === examLogo(e.id)) === i).slice(0, 3);
            return (
              <a key={g.id} href="#all-exams" onClick={() => setTab(g.id)} className="goal" style={photoStyle(g.id, true)}>
                <span className="goal-logos">{logos.map((e) => <ExamLogo key={e.id} exam={e} size={38} />)}</span>
                <span className="goal-text"><b>{g.name}</b><i>{exams.map((e) => e.name).slice(0, 3).join(', ')}{exams.length > 3 ? ` +${exams.length - 3} more` : ''}</i></span>
                <span className="goal-go" aria-hidden="true"><Icon name="chevron" size={16} /></span>
              </a>
            );
          })}
        </div>
      </section>

      <section className="home-sec sec-soft" id="all-exams">
        <div className="sec-head"><div><span className="kicker">{total} exams</span><h2>Every exam, one tap away</h2><p>Filter by group. Each exam opens chapter-wise, paper-wise, timed tests and PDFs.</p></div></div>
        <div className="tabs" role="tablist" aria-label="Exam groups">
          <button role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>All<span>{total}</span></button>
          {groups.map((g) => <button key={g.id} id={g.id} role="tab" aria-selected={tab === g.id} className={tab === g.id ? 'on' : ''} onClick={() => setTab(g.id)}>{g.name}<span>{g.exams.length}</span></button>)}
        </div>
        {tab !== 'all' && <div className="group-banner" style={photoStyle(tab)}><b>{groups.find((g) => g.id === tab)?.name}</b><span>{groups.find((g) => g.id === tab)?.exams.length} exams · chapter-wise, paper-wise, timed tests and PDFs</span></div>}
        <div className="tile-grid" key={tab}>
          {shown.map(({ g, e }, i) => {
            const on = examHasContent(e);
            return (
              <div key={e.id} className={`tile-exam ${on ? 'on' : ''}`} style={{ animationDelay: `${Math.min(i, 14) * 25}ms` }}>
                <Link to={examUrl(e)} className="tile-main">
                  <ExamLogo exam={e} size={44} className={on ? 'ready' : ''} />
                  <span><b>{e.name}</b><i>{on ? `${n(e.id).toLocaleString('en-IN')} questions live` : `${g.name} · coming soon`}</i></span>
                </Link>
                <div className="tile-quick">
                  <Link to={examUrl(e)} title="Chapter-wise" aria-label={`${e.name} chapter-wise`}><Icon name="list" size={16} /></Link>
                  {hasPapers(e) && <Link to={papersUrl(e)} title="Paper-wise" aria-label={`${e.name} paper-wise`}><Icon name="doc" size={16} /></Link>}
                  <Link to={`/test-series?exam=${e.id}`} title="Mock tests and practice" aria-label={`${e.name} mock tests and practice`}><Icon name="clock" size={16} /></Link>
                  <Link to={`${examUrl(e)}/pdfs`} title="PYQ PDFs" aria-label={`${e.name} PYQ PDFs`}><Icon name="pdf" size={16} /></Link>
                </div>
              </div>
            );
          })}
        </div>
        {tab === 'all' && tiles.length > shown.length && <div className="tile-more"><button className="btn" onClick={() => setShowAll(true)}>Show all {tiles.length} exams</button></div>}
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
