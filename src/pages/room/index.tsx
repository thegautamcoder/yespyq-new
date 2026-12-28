import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { LANG_LABEL, allQuestions, chapterUrl, examHasContent, examUrl, getExam, getGroups, examsOfGroup, getQuestion, paperName, questionUrl, stripHtml, type Difficulty, type Exam } from '../../data';
import { Empty, Icon } from '../../components/ui';
import { QuestionCard } from '../../components/QuestionCard';
import { TestRunner } from '../Test';
import { CountUp, Reveal } from '../../components/motion';
import { fmtDur } from '../../lib/test';
import { toast, useStore, useTheme } from '../../lib/store';
import { builderPool, createCustomTest, customDef, history, last7, loadGoals, quickTest, solvedToday, streak, todayKey, weakChapters, type BookmarkGroup, type BuilderConfig, type Goals, type User } from '../../lib/room';
import './room.css';

const contentExams = () => getGroups().flatMap(examsOfGroup).filter(examHasContent);
function useRoomExam(): [Exam, (id: string) => void] {
  const [id, setId] = useStore<string>('room:exam', 'jee-main');
  return [getExam(id) ?? contentExams()[0], setId];
}
function useGoals(): [Goals, (g: Goals) => void] {
  const [g, setG] = useStore<Goals>('goals', loadGoals());
  return [g, setG];
}
const fmtDay = (t: number) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || 'S';

/* ───────── login (mocked) ───────── */
export function Login() {
  const [user, setUser] = useStore<User | null>('user', null);
  const [name, setName] = useState(''); const [email, setEmail] = useState('');
  const nav = useNavigate();
  if (user) return <Navigate to="/room" replace />;
  const enter = (u: User) => { setUser(u); toast(`Welcome, ${u.name.split(' ')[0]}!`); nav('/room'); };
  const submit = (e: FormEvent) => { e.preventDefault(); enter({ name: name.trim() || 'Student', email: email.trim() }); };
  return (
    <div className="page rm-login">
      <div className="rm-login-pitch">
        <span className="rm-eyebrow"><Icon name="bolt" size={14} />Practice Room</span>
        <h1>Your own corner for PYQ practice</h1>
        <p className="lead">Build tests from the chapters you choose, keep bookmarks and notes, and hold a daily streak.</p>
        <ul className="rm-pitch-list">
          <li><Icon name="bolt" />Custom tests from bookmarks, mistakes or unseen questions</li>
          <li><Icon name="bookmark" />Bookmarks in groups, with your own notes</li>
          <li><Icon name="fire" />Daily goal, streak and a 7-day view</li>
          <li><Icon name="chart" />Every test you take, in one history</li>
        </ul>
      </div>
      <form className="card rm-login-card" onSubmit={submit}>
        <h2>Log in</h2>
        <p className="muted small">Preview build: any name and email will work. Nothing leaves this device.</p>
        <label className="rm-field">Name<input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aarav Sharma" autoComplete="name" /></label>
        <label className="rm-field">Email<input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" /></label>
        <button className="btn primary big block" type="submit">Log in</button>
        <div className="rm-or"><span>or</span></div>
        <button className="btn block" type="button" onClick={() => enter({ name: 'Guest Student', email: '', guest: true })}>Continue as guest student</button>
      </form>
    </div>
  );
}

/* ───────── shell ───────── */
const NAV = [
  { to: '/room', label: 'Dashboard', short: 'Home', icon: 'home', end: true },
  { to: '/room/builder', label: 'Create a test', short: 'Create', icon: 'plus' },
  { to: '/room/history', label: 'My tests', short: 'Tests', icon: 'chart' },
  { to: '/room/bookmarks', label: 'Bookmarks', short: 'Saved', icon: 'bookmark' },
  { to: '/room/notes', label: 'Notes', short: 'Notes', icon: 'note' },
  { to: '/room/goals', label: 'Daily goals', short: 'Goals', icon: 'target' },
  { to: '/room/settings', label: 'Settings', short: 'Settings', icon: 'gear' },
];
function Shell({ user, children }: { user: User; children: ReactNode }) {
  const [exam, setExam] = useRoomExam();
  return (
    <div className="rm-shell">
      <nav className="rm-nav" aria-label="Practice Room">
        <div className="rm-nav-title">Practice Room</div>
        {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.end} className="rm-nav-link"><Icon name={n.icon} /><span className="rm-nav-full">{n.label}</span><span className="rm-nav-short">{n.short}</span></NavLink>)}
      </nav>
      <div className="rm-main">
        <div className="rm-top">
          <label className="rm-exam-pick"><span className="muted small">Preparing for</span>
            <select className="input" value={exam.id} onChange={(e) => { setExam(e.target.value); toast(`Room switched to ${getExam(e.target.value)?.name}`); }} aria-label="Exam">
              {contentExams().map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </label>
          <Link to="/room/settings" className="rm-user"><span className="rm-avatar">{initials(user.name)}</span><span><b>{user.name}</b><span className="muted small">{user.guest ? 'Guest' : user.email || 'Student'}</span></span></Link>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Room() {
  const [user] = useStore<User | null>('user', null);
  if (!user) return <Navigate to="/login" replace />;
  return (
    <Routes>
      <Route path="test/:id" element={<CustomTest />} />
      <Route path="*" element={
        <Shell user={user}>
          <Routes>
            <Route index element={<Dashboard user={user} />} />
            <Route path="builder" element={<Builder />} />
            <Route path="history" element={<History />} />
            <Route path="bookmarks" element={<Bookmarks />} />
            <Route path="notes" element={<Notes />} />
            <Route path="goals" element={<GoalsPage />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Empty title="That Room page does not exist"><Link to="/room">Back to dashboard</Link></Empty>} />
          </Routes>
        </Shell>} />
    </Routes>
  );
}

function CustomTest() {
  const { id } = useParams();
  const def = customDef(id ?? '');
  if (!def) return <div className="page narrow"><Empty title="This custom test is no longer saved on this device"><Link to="/room/builder">Create a new test</Link></Empty></div>;
  return <TestRunner def={def} key={def.key} />;
}

/* ───────── dashboard ───────── */
function GoalRing({ done, goal }: { done: number; goal: number }) {
  const pct = Math.min(1, done / Math.max(1, goal)); const r = 34; const c = 2 * Math.PI * r;
  return (
    <svg className="rm-ring" viewBox="0 0 84 84" width="84" height="84" role="img" aria-label={`${done} of ${goal} questions done today`}>
      <circle cx="42" cy="42" r={r} className="rm-ring-bg" /><circle cx="42" cy="42" r={r} className="rm-ring-fg" strokeDasharray={`${c * pct} ${c}`} transform="rotate(-90 42 42)" />
      <text x="42" y="47" textAnchor="middle">{Math.round(pct * 100)}%</text>
    </svg>
  );
}
function WeekStrip({ g }: { g: Goals }) {
  const today = solvedToday(g);
  return (
    <div className="rm-week">
      {last7(g).map((d) => {
        const done = d.today ? today : d.done; const hit = done >= g.daily;
        return <div key={d.key} className={`rm-day ${hit ? 'hit' : done ? 'part' : ''} ${d.today ? 'today' : ''}`} title={`${done} questions`}><span>{d.label}</span><b>{hit ? <Icon name="check" size={16} /> : done || '·'}</b><i>{d.date}</i></div>;
      })}
    </div>
  );
}
function Dashboard({ user }: { user: User }) {
  const [exam] = useRoomExam();
  const [g] = useGoals();
  const [bookmarks] = useStore<string[]>('bookmarks', []);
  const rows = history(); const done = solvedToday(g);
  const open = rows.find((r) => r.inProgress);
  const lastQ = getQuestion(bookmarks[bookmarks.length - 1]);
  const firstChapter = exam.subjects[0]?.units[0]?.chapters[0];
  const nav = useNavigate();
  const weak = weakChapters(exam.id);
  const pace = exam.secondsPerQuestion ?? 120;
  const left = Math.max(0, g.daily - done);
  const days = streak({ ...g, log: { ...g.log, [todayKey()]: done } });
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const fix = () => { const id = quickTest(exam.id, `${weak[0].name} · 5-question fix`, [weak[0].key], 'all', 5); if (id) nav(`/room/test/${id}`); else toast('No questions available for that chapter yet.'); };
  // the single most useful thing to do right now
  const next = open ? { kicker: 'Unfinished test', title: `Resume “${open.title}”`, sub: 'The clock is still running — finish it before it submits itself.', btn: 'Resume test', go: () => nav(open.url) }
    : left > 0 && weak[0] ? { kicker: 'Your next best step', title: `${left} question${left === 1 ? '' : 's'} keep${left === 1 ? 's' : ''} your ${days}-day streak alive`, sub: `Spend 5 of them on ${weak[0].name}, your weakest chapter at ${weak[0].accuracy}% — about ${fmtDur(5 * pace)}.`, btn: 'Start 5-question fix', go: fix }
    : weak[0] ? { kicker: 'Goal met today', title: `Nice. Now turn ${weak[0].name} from ${weak[0].accuracy}% into a strength`, sub: `A 5-question set takes about ${fmtDur(5 * pace)}.`, btn: 'Start 5-question fix', go: fix }
    : null;
  return (
    <>
      <div className="page-head"><div><h1>{hello}, {user.name.split(' ')[0]}</h1><p className="lead">Here is where you stand for {exam.name} today.</p></div><Link className="btn" to="/room/builder"><Icon name="plus" />Create a test</Link></div>
      {next && <div className="rm-next"><span className="rm-next-ico"><Icon name="target" size={24} /></span><div className="rm-next-body"><i>{next.kicker}</i><b>{next.title}</b><span>{next.sub}</span></div><button className="btn" onClick={next.go}>{next.btn} →</button></div>}
      <div className="rm-dash-top">
        <div className="card rm-goal-card">
          <GoalRing done={done} goal={g.daily} />
          <div><i className="rm-kicker">Today’s goal</i><b className="rm-big"><CountUp value={done} /> / {g.daily}</b><span className="muted small">questions solved{done >= g.daily ? ' — goal met' : `, ${g.daily - done} to go`}</span><Link to="/room/goals" className="small">Change goal</Link></div>
        </div>
        <div className="card rm-streak-card"><span className="rm-flame"><Icon name="fire" size={26} /></span><div><i className="rm-kicker">Streak</i><b className="rm-big"><CountUp value={days} /> days</b><span className="muted small">{left > 0 ? `${left} more today keeps it going` : 'Safe for today'}</span></div></div>
        <div className="card rm-week-card"><i className="rm-kicker">Last 7 days</i><WeekStrip g={g} /></div>
      </div>
      <div className="rm-two">
        <section>
          <h2>Continue where you left off</h2>
          <div className="card list">
            {open && <Link to={open.url} className="list-row"><span><b>{open.title}</b><span className="muted small rm-block">Test in progress · the clock is still running</span></span><span className="btn small primary">Resume</span></Link>}
            {lastQ && <Link to={questionUrl(lastQ)} className="list-row"><span><b>Last bookmarked question</b><span className="muted small rm-block">{stripHtml(lastQ.content.english ?? '').slice(0, 70)}…</span></span><Icon name="chevron" /></Link>}
            {firstChapter && <Link to={chapterUrl(exam, exam.subjects[0].id, firstChapter.id)} className="list-row"><span><b>{firstChapter.name}</b><span className="muted small rm-block">{exam.name} · {exam.subjects[0].name} · chapter practice</span></span><Icon name="chevron" /></Link>}
            <Link to={examUrl(exam)} className="list-row"><span><b>All {exam.name} chapters</b></span><Icon name="chevron" /></Link>
          </div>
          <h2>Weak chapters</h2>
          <div className="card list">
            {weak.map((c) => (
              <Link key={c.name + c.subject} to={c.url} className="list-row rm-weak">
                <span><b>{c.name}</b><span className="muted small rm-block">{c.subject} · {c.attempted} attempted{c.sample ? ' · sample figure' : ''}</span></span>
                <span className="rm-acc"><span className="meter"><span style={{ width: `${c.accuracy}%` }} /></span><b>{c.accuracy}%</b></span>
              </Link>
            ))}
          </div>
        </section>
        <section>
          <h2>Recent tests</h2>
          <div className="card list">
            {rows.slice(0, 5).map((r) => (
              <Link key={r.key} to={r.url} className="list-row">
                <span><b>{r.title}</b><span className="muted small rm-block">{fmtDay(r.date)} · {r.subtitle}</span></span>
                {r.inProgress ? <span className="chip warn">In progress</span> : <span className="rm-score"><b>{r.marks}</b>/{r.maxMarks}</span>}
              </Link>
            ))}
          </div>
          <Link to="/room/history" className="small rm-more">See all tests →</Link>
          <div className="stat-tiles rm-mini">
            <Link to="/room/bookmarks" className="tile"><i>Bookmarks</i><b><CountUp value={bookmarks.length} /></b></Link>
            <Link to="/room/history" className="tile"><i>Tests taken</i><b><CountUp value={rows.filter((r) => !r.inProgress).length} /></b></Link>
          </div>
        </section>
      </div>
    </>
  );
}

/* ───────── custom test builder ───────── */
const DIFFS: Difficulty[] = ['easy', 'moderate', 'hard'];
const POOLS: { id: BuilderConfig['pool']; label: string; hint: string }[] = [
  { id: 'all', label: 'All questions', hint: 'Everything in the chosen chapters' },
  { id: 'bookmarks', label: 'My bookmarks', hint: 'Only questions you saved' },
  { id: 'mistakes', label: 'My mistakes', hint: 'Answered wrong in an earlier test' },
  { id: 'unseen', label: 'Unseen', hint: 'Never shown to you in a test' },
];
function blankConfig(exam: Exam, years: number[]): BuilderConfig {
  return { id: '', name: '', examId: exam.id, chapters: [], topics: [], pool: 'all', difficulty: { easy: true, moderate: true, hard: true }, yearFrom: Math.min(...years), yearTo: Math.max(...years), count: 10, savedAt: 0 };
}
function Builder() {
  const [exam] = useRoomExam();
  const nav = useNavigate();
  const examQs = useMemo(() => allQuestions().filter((q) => q.exam === exam.id), [exam.id]);
  const years = useMemo(() => [...new Set(examQs.map((q) => q.year).filter((y): y is number => !!y))].sort(), [examQs]);
  const [cfg, setCfg] = useState<BuilderConfig>(() => blankConfig(exam, years));
  const [saved, setSaved] = useStore<BuilderConfig[]>('builder:configs', []);
  if (cfg.examId !== exam.id) setCfg(blankConfig(exam, years));
  const set = (p: Partial<BuilderConfig>) => setCfg((c) => ({ ...c, ...p }));
  const toggle = (key: string) => set({ chapters: cfg.chapters.includes(key) ? cfg.chapters.filter((x) => x !== key) : [...cfg.chapters, key], topics: [] });
  const topics = [...new Set(examQs.filter((q) => cfg.chapters.includes(`${q.subject}/${q.chapter}`)).map((q) => q.topic))].sort();
  const pool = useMemo(() => builderPool(cfg), [cfg]);
  const poolCount = (p: BuilderConfig['pool']) => (cfg.chapters.length ? builderPool({ ...cfg, pool: p }).length : 0);
  const inChapters = examQs.filter((q) => cfg.chapters.includes(`${q.subject}/${q.chapter}`)).length;
  const n = Math.min(cfg.count, pool.length);
  const pace = exam.secondsPerQuestion ?? 120;
  const start = (c = cfg, p = pool) => {
    if (!p.length) return toast('No questions match this selection. Widen the chapters or the pool.');
    nav(`/room/test/${createCustomTest({ ...c, name: c.name || 'Custom test' }, p)}`);
  };
  const save = () => {
    if (!cfg.chapters.length) return toast('Choose at least one chapter first.');
    const item = { ...cfg, id: cfg.id || Date.now().toString(36), name: cfg.name || `Custom test ${saved.filter((s) => s.examId === exam.id).length + 1}`, savedAt: Date.now() };
    setSaved([item, ...saved.filter((s) => s.id !== item.id)]); setCfg(item); toast('Configuration saved');
  };
  const mine = saved.filter((s) => s.examId === exam.id);
  return (
    <>
      <div className="page-head"><div><h1>Create a test</h1><p className="lead">Pick chapters, choose which questions to draw from, and take it on the real test screen.</p></div></div>
      <div className="rm-builder">
        <div className="rm-builder-form">
          <section className="card rm-step">
            <h3><span className="rm-step-n">1</span>Chapters <span className="muted small">{cfg.chapters.length} selected</span></h3>
            {exam.subjects.map((s) => {
              const keys = s.units.flatMap((u) => u.chapters.map((c) => `${s.id}/${c.id}`)); const allOn = keys.every((k) => cfg.chapters.includes(k));
              return (
                <div key={s.id} className="rm-subject">
                  <div className="rm-subject-head"><b>{s.name}</b><button className="rm-linkbtn" onClick={() => set({ chapters: allOn ? cfg.chapters.filter((k) => !keys.includes(k)) : [...new Set([...cfg.chapters, ...keys])], topics: [] })}>{allOn ? 'Clear' : 'Select all'}</button></div>
                  <div className="rm-checks">
                    {s.units.flatMap((u) => u.chapters.map((c) => {
                      const key = `${s.id}/${c.id}`; const on = cfg.chapters.includes(key);
                      return <label key={key} className={`rm-check ${on ? 'on' : ''}`}><input type="checkbox" checked={on} onChange={() => toggle(key)} /><span>{c.name}</span><span className="count">{examQs.filter((q) => q.subject === s.id && q.chapter === c.id).length}</span></label>;
                    }))}
                  </div>
                </div>
              );
            })}
            {topics.length > 0 && (
              <div className="rm-topics">
                <div className="muted small">Narrow to topics (optional)</div>
                <div className="chip-row">{topics.map((t) => <button key={t} className={`chip-link rm-chip ${cfg.topics.includes(t) ? 'on' : ''}`} aria-pressed={cfg.topics.includes(t)} onClick={() => set({ topics: cfg.topics.includes(t) ? cfg.topics.filter((x) => x !== t) : [...cfg.topics, t] })}>{t}</button>)}</div>
              </div>
            )}
          </section>
          <section className="card rm-step">
            <h3><span className="rm-step-n">2</span>Question pool</h3>
            <div className="rm-pools">{POOLS.map((p) => <label key={p.id} className={`rm-pool ${cfg.pool === p.id ? 'on' : ''}`}><input type="radio" name="pool" checked={cfg.pool === p.id} onChange={() => set({ pool: p.id })} /><b>{p.label}</b><span className="muted small">{p.hint}</span>{cfg.chapters.length > 0 && <span className="rm-pool-n">{poolCount(p.id)} available</span>}</label>)}</div>
          </section>
          <section className="card rm-step">
            <h3><span className="rm-step-n">3</span>Difficulty, years and length</h3>
            <div className="rm-row">
              <div><div className="rm-label">Difficulty mix</div><div className="rm-inline">{DIFFS.map((d) => <label key={d} className={`rm-check ${cfg.difficulty[d] ? 'on' : ''}`}><input type="checkbox" checked={cfg.difficulty[d]} onChange={() => set({ difficulty: { ...cfg.difficulty, [d]: !cfg.difficulty[d] } })} /><span>{d[0].toUpperCase() + d.slice(1)}</span></label>)}</div></div>
              <div><div className="rm-label">Year range</div><div className="rm-inline">
                <select className="input" aria-label="From year" value={cfg.yearFrom} onChange={(e) => set({ yearFrom: Number(e.target.value), yearTo: Math.max(cfg.yearTo, Number(e.target.value)) })}>{years.map((y) => <option key={y}>{y}</option>)}</select><span className="muted">to</span>
                <select className="input" aria-label="To year" value={cfg.yearTo} onChange={(e) => set({ yearTo: Number(e.target.value), yearFrom: Math.min(cfg.yearFrom, Number(e.target.value)) })}>{years.map((y) => <option key={y}>{y}</option>)}</select></div></div>
              <div><div className="rm-label">Questions</div><div className="seg">{[5, 10, 15, 25].map((k) => <button key={k} className={cfg.count === k ? 'on' : ''} onClick={() => set({ count: k })}>{k}</button>)}</div></div>
            </div>
          </section>
        </div>
        <aside className="card rm-summary">
          <div className="rm-live" aria-live="polite">
            <i><span className="rm-live-dot" />Live match</i>
            <span className="rm-live-n"><CountUp value={pool.length} duration={350} /> <small>question{pool.length === 1 ? '' : 's'} match{n ? ` · ~${fmtDur(n * pace)}` : ''}</small></span>
            <div className="rm-live-bar"><span style={{ width: `${inChapters ? (pool.length / inChapters) * 100 : 0}%` }} /></div>
            <span className="rm-live-hint">{cfg.chapters.length === 0 ? 'Tick a chapter and watch this update.' : pool.length === 0 ? 'Nothing matches — widen the pool, difficulty or years.' : pool.length < cfg.count ? `Your test will have ${pool.length} of the ${cfg.count} you asked for (the sample bank is small).` : `Your test: ${n} questions, spread across ${new Set(pool.map((q) => q.chapter)).size} chapter${new Set(pool.map((q) => q.chapter)).size === 1 ? '' : 's'}, timed at ${exam.name} pace.`}</span>
          </div>
          <div className="rm-summary-body">
            <label className="rm-field">Name<input className="input" value={cfg.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Mechanics revision" /></label>
            <button className="btn primary big block" disabled={!n} onClick={() => start()}><Icon name="play" />Start test</button>
            <button className="btn block" onClick={save}><Icon name="bookmark" />Save configuration</button>
          </div>
        </aside>
      </div>
      <h2>Saved configurations</h2>
      {mine.length === 0 ? <div className="empty small"><div className="muted">Nothing saved yet for {exam.name}. Save a set-up you like and start it again in one tap.</div></div> : (
        <div className="card list">
          {mine.map((s) => (
            <div key={s.id} className="list-row rm-cfg">
              <span><b>{s.name}</b><span className="muted small rm-block">{s.chapters.length} chapters · {POOLS.find((p) => p.id === s.pool)?.label} · {s.count} questions · {s.yearFrom}–{s.yearTo} · saved {fmtDay(s.savedAt)}</span></span>
              <span className="actions"><button className="btn small" onClick={() => { setCfg(s); window.scrollTo(0, 0); }}>Edit</button><button className="btn small primary" onClick={() => start(s, builderPool(s))}>Start</button><button className="icon-btn" aria-label="Delete configuration" onClick={() => setSaved(saved.filter((x) => x.id !== s.id))}><Icon name="trash" /></button></span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/* ───────── history ───────── */
function History() {
  const rows = history();
  const [f, setF] = useState<'all' | 'mine' | 'series'>('all');
  const shown = rows.filter((r) => f === 'all' || (f === 'series') === !!r.sample);
  const doneRows = rows.filter((r) => !r.inProgress);
  return (
    <>
      <div className="page-head"><div><h1>My tests</h1><p className="lead">Every test taken on this device, newest first.</p></div><Link className="btn primary" to="/room/builder"><Icon name="plus" />Create a test</Link></div>
      <div className="stat-tiles">
        <div className="tile"><i>Tests taken</i><b>{doneRows.length}</b></div>
        <div className="tile"><i>Score trend</i><div className="rm-spark" role="img" aria-label="Score percentage of recent tests, oldest to newest">{[...doneRows].reverse().slice(-8).map((r, i) => <span key={r.key} style={{ height: `${Math.max(8, (r.marks / (r.maxMarks || 1)) * 100)}%`, animationDelay: `${i * 60}ms` }} title={`${r.title}: ${r.marks}/${r.maxMarks}`} />)}</div><span className="muted small">last {Math.min(8, doneRows.length)} tests</span></div>
        <div className="tile"><i>Average score</i><b>{doneRows.length ? Math.round(doneRows.reduce((n, r) => n + (r.marks / (r.maxMarks || 1)) * 100, 0) / doneRows.length) : 0}%</b></div>
        <div className="tile"><i>Average accuracy</i><b>{doneRows.length ? Math.round(doneRows.reduce((n, r) => n + r.accuracy, 0) / doneRows.length) : 0}%</b></div>
      </div>
      <div className="seg rm-seg">{([['all', 'All'], ['mine', 'Chapter, paper and custom'], ['series', 'Test series']] as const).map(([k, l]) => <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{l}</button>)}</div>
      <div className="card table-wrap rm-table">
        <table className="table">
          <thead><tr><th>Test</th><th>Date</th><th>Score</th><th>Accuracy</th><th>Time</th><th></th></tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.key}>
                <td><b>{r.title}</b><span className="muted small rm-block">{r.subtitle}{r.sample ? ' · sample row' : ''}</span></td>
                <td>{fmtDay(r.date)}</td>
                <td>{r.inProgress ? <span className="chip warn">In progress</span> : <><b>{r.marks}</b> / {r.maxMarks}</>}</td>
                <td>{r.inProgress ? '—' : `${r.accuracy}%`}</td>
                <td>{r.inProgress ? '—' : fmtDur(r.timeTaken)}</td>
                <td><Link className="btn small" to={r.url}>{r.inProgress ? 'Resume' : r.sample ? 'Analysis' : 'Result'}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ───────── bookmarks ───────── */
function Bookmarks() {
  const [exam] = useRoomExam();
  const [bookmarks, setBookmarks] = useStore<string[]>('bookmarks', []);
  const [groups, setGroups] = useStore<BookmarkGroup[]>('bookmarkGroups', []);
  const [active, setActive] = useState('all');
  const [newName, setNewName] = useState('');
  const nav = useNavigate();
  const mine = bookmarks.map((id) => getQuestion(id)).filter((q) => q && q.exam === exam.id).map((q) => q!);
  const groupOf = (id: string) => groups.find((g) => g.ids.includes(id));
  const shown = mine.filter((q) => active === 'all' || (active === 'none' ? !groupOf(q.id) : groupOf(q.id)?.id === active));
  const move = (qid: string, gid: string) => { setGroups(groups.map((g) => ({ ...g, ids: g.id === gid ? [...new Set([...g.ids, qid])] : g.ids.filter((x) => x !== qid) }))); toast(gid ? `Moved to “${groups.find((g) => g.id === gid)?.name}”` : 'Moved out of its group'); };
  const add = (e: FormEvent) => { e.preventDefault(); const name = newName.trim(); if (!name) return; const g = { id: Date.now().toString(36), name, ids: [] }; setGroups([...groups, g]); setNewName(''); setActive(g.id); };
  const count = (gid: string) => mine.filter((q) => groupOf(q.id)?.id === gid).length;
  const other = bookmarks.length - mine.length;
  return (
    <>
      <div className="page-head"><div><h1>Bookmarks</h1><p className="lead">Questions you saved for {exam.name}, sorted into your own groups.</p></div></div>
      <div className="rm-groups">
        <div className="chip-row">
          <button className={`chip-link rm-chip ${active === 'all' ? 'on' : ''}`} onClick={() => setActive('all')}>All<span className="count">{mine.length}</span></button>
          <button className={`chip-link rm-chip ${active === 'none' ? 'on' : ''}`} onClick={() => setActive('none')}>Ungrouped<span className="count">{mine.filter((q) => !groupOf(q.id)).length}</span></button>
          {groups.map((g) => <button key={g.id} className={`chip-link rm-chip ${active === g.id ? 'on' : ''}`} onClick={() => setActive(g.id)}>{g.name}<span className="count">{count(g.id)}</span></button>)}
        </div>
        <form className="rm-newgroup" onSubmit={add}><input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New group name, e.g. Revise before exam" aria-label="New group name" /><button className="btn" type="submit"><Icon name="plus" />Add group</button></form>
      </div>
      {mine.length > 0 && (
        <div className="rm-next">
          <span className="rm-next-ico"><Icon name="bookmark" size={22} /></span>
          <div className="rm-next-body"><i>Before your next test</i><b>Revise {mine.length === 1 ? 'this 1 saved question' : `these ${Math.min(3, mine.length)} saved questions`} as a quick timed set</b><span>You saved them for a reason. About {fmtDur(Math.min(3, mine.length) * (exam.secondsPerQuestion ?? 120))}, drawn only from your bookmarks.</span></div>
          <button className="btn" onClick={() => { const id = quickTest(exam.id, 'Bookmark revision', [], 'bookmarks', 3); if (id) nav(`/room/test/${id}`); else toast('These bookmarks have no answer key yet, so they cannot be timed.'); }}>Revise now →</button>
        </div>
      )}
      {groups.some((g) => g.id === active) && <p className="small"><button className="rm-linkbtn" onClick={() => { setGroups(groups.filter((g) => g.id !== active)); setActive('all'); }}>Delete this group</button> <span className="muted">(questions stay bookmarked)</span></p>}
      {mine.length === 0 ? (
        <Empty title="No bookmarks yet">Tap the bookmark icon on any question to save it here. <Link to={examUrl(exam)}>Browse {exam.name} chapters</Link>{other > 0 && <> · you have {other} bookmark{other === 1 ? '' : 's'} under another exam.</>}</Empty>
      ) : shown.length === 0 ? <div className="empty small"><div className="muted">No questions in this group yet. Use “Move to” on a bookmarked question.</div></div> : (
        <div className="qstack">
          {shown.map((q, i) => (
            <div key={q.id} className="rm-bm">
              <div className="rm-bm-bar">
                <label className="small">Group <select className="input rm-select" value={groupOf(q.id)?.id ?? ''} onChange={(e) => move(q.id, e.target.value)} aria-label="Move to group"><option value="">Ungrouped</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
                <button className="btn small" onClick={() => { setBookmarks(bookmarks.filter((x) => x !== q.id)); toast('Bookmark removed'); }}><Icon name="trash" size={14} />Remove</button>
              </div>
              <QuestionCard q={q} number={i + 1} />
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/* ───────── notes ───────── */
function Notes() {
  const [notes, setNotes] = useStore<Record<string, string>>('notes', {});
  const [edit, setEdit] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const ids = Object.keys(notes).filter((id) => getQuestion(id));
  return (
    <>
      <div className="page-head"><div><h1>Notes</h1><p className="lead">Your own notes, each attached to the question it is about.</p></div></div>
      {ids.length === 0 ? <Empty title="No notes yet">Open any question and tap the note icon next to the bookmark to write one.</Empty> : (
        <div className="rm-notes">
          {ids.map((id) => {
            const q = getQuestion(id)!;
            return (
              <div key={id} className="card rm-note">
                <Link to={questionUrl(q)} className="rm-note-q"><span className="paper-tag">{paperName(q)}</span><span>{stripHtml(q.content.english ?? '').slice(0, 110)}…</span></Link>
                {edit === id ? (
                  <><textarea className="input" rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus aria-label="Note" />
                    <div className="actions"><button className="btn small primary" onClick={() => { const next = { ...notes }; if (draft.trim()) next[id] = draft.trim(); else delete next[id]; setNotes(next); setEdit(null); toast('Note saved'); }}>Save</button><button className="btn small" onClick={() => setEdit(null)}>Cancel</button></div></>
                ) : (
                  <><p className="rm-note-text">{notes[id]}</p>
                    <div className="actions"><button className="btn small" onClick={() => { setEdit(id); setDraft(notes[id]); }}>Edit</button><button className="btn small" onClick={() => { const next = { ...notes }; delete next[id]; setNotes(next); toast('Note deleted'); }}><Icon name="trash" size={14} />Delete</button></div></>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

/* ───────── daily goals ───────── */
function GoalsPage() {
  const [g, setG] = useGoals();
  const done = solvedToday(g);
  const week = last7(g).map((d) => (d.today ? { ...d, done } : d));
  const total = week.reduce((n, d) => n + d.done, 0);
  const log = (n: number) => { setG({ ...g, log: { ...g.log, [todayKey()]: (g.log[todayKey()] ?? 0) + n } }); toast(`Logged ${n} question${n === 1 ? '' : 's'}`); };
  const max = Math.max(g.daily, ...week.map((d) => d.done));
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const midnight = new Date(now); midnight.setHours(24, 0, 0, 0);
  const secs = Math.max(0, Math.floor((midnight.getTime() - now) / 1000));
  const clock = `${String(Math.floor(secs / 3600)).padStart(2, '0')}:${String(Math.floor((secs % 3600) / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
  const left = Math.max(0, g.daily - done);
  const days = streak({ ...g, log: { ...g.log, [todayKey()]: done } });
  return (
    <>
      <div className="page-head"><div><h1>Daily goals</h1><p className="lead">A small target every day beats a big one once a week.</p></div></div>
      <div className="rm-next">
        <span className="rm-next-ico"><Icon name="fire" size={24} /></span>
        <div className="rm-next-body"><i>{left > 0 ? 'What keeps your streak alive today' : 'Streak safe'}</i>
          <b>{left > 0 ? <>{left} more question{left === 1 ? '' : 's'} in the next <span className="rm-clock">{clock}</span></> : <>Done for today — {days} days and counting</>}</b>
          <span>{left > 0 ? `That is one ${left <= 5 ? '5' : left <= 10 ? '10' : '15'}-question chapter test. Submitted tests count automatically.` : `Tomorrow’s goal opens in ${clock}.`}</span></div>
        {left > 0 && <Link className="btn" to="/room/builder">Build a quick test →</Link>}
      </div>
      <div className="rm-dash-top">
        <div className="card rm-goal-card"><GoalRing done={done} goal={g.daily} /><div><i className="rm-kicker">Today</i><b className="rm-big"><CountUp value={done} /> / {g.daily}</b><span className="muted small">questions solved</span></div></div>
        <div className="card rm-streak-card"><span className="rm-flame"><Icon name="fire" size={26} /></span><div><i className="rm-kicker">Current streak</i><b className="rm-big"><CountUp value={days} /> days</b><span className="muted small">{week.filter((d) => d.done >= g.daily).length} of the last 7 days on target</span></div></div>
        <div className="card rm-week-card"><i className="rm-kicker">Last 7 days</i><WeekStrip g={g} /></div>
      </div>
      <Reveal><div className="rm-two">
        <section className="card rm-pad">
          <h3>Set your daily goal</h3>
          <p className="muted small">Questions to solve each day. Tests you submit count automatically.</p>
          <div className="seg">{[10, 15, 20, 30, 50].map((n) => <button key={n} className={g.daily === n ? 'on' : ''} onClick={() => setG({ ...g, daily: n })}>{n}</button>)}</div>
          <h3 className="rm-gap">Log practice done elsewhere</h3>
          <div className="actions"><button className="btn" onClick={() => log(1)}>+1 question</button><button className="btn" onClick={() => log(5)}>+5 questions</button></div>
        </section>
        <section className="card rm-pad">
          <h3>This week <span className="muted small">{total} questions</span></h3>
          <div className="rm-bars" role="img" aria-label="Questions solved on each of the last 7 days">
            <div className="rm-goal-line" style={{ bottom: `calc(22px + ${(g.daily / max) * 100}% * 0.82)` }}><span>goal {g.daily}</span></div>
            {week.map((d) => <div key={d.key} className="rm-bar-col"><span className="rm-bar-val">{d.done}</span><div className={`rm-bar ${d.done >= g.daily ? 'hit' : ''}`} style={{ height: `${Math.max(2, (d.done / max) * 82)}%` }} /><span className="rm-bar-label">{d.label}</span></div>)}
          </div>
        </section>
      </div></Reveal>
    </>
  );
}

/* ───────── settings ───────── */
function Settings() {
  const [user, setUser] = useStore<User | null>('user', null);
  const [exam, setExam] = useRoomExam();
  const [lang, setLang] = useStore<string>('lang', 'english');
  const [theme, toggleTheme] = useTheme();
  const [g, setG] = useGoals();
  const nav = useNavigate();
  if (!user) return null;
  return (
    <>
      <div className="page-head"><div><h1>Settings</h1><p className="lead">Saved on this device in the preview build.</p></div></div>
      <div className="card rm-settings">
        <label className="rm-set-row"><span><b>Name</b><span className="muted small rm-block">Shown in the Room and on rank lists</span></span><input className="input" value={user.name} onChange={(e) => setUser({ ...user, name: e.target.value })} /></label>
        <label className="rm-set-row"><span><b>Target exam</b><span className="muted small rm-block">Sets what the Room shows</span></span><select className="input" value={exam.id} onChange={(e) => setExam(e.target.value)}>{contentExams().map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
        <div className="rm-set-row"><span><b>Default language</b><span className="muted small rm-block">Used when a question has both versions</span></span><div className="seg">{Object.keys(LANG_LABEL).map((l) => <button key={l} className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>{LANG_LABEL[l]}</button>)}</div></div>
        <div className="rm-set-row"><span><b>Theme</b></span><div className="seg"><button className={theme === 'light' ? 'on' : ''} onClick={() => theme !== 'light' && toggleTheme()}>Light</button><button className={theme === 'dark' ? 'on' : ''} onClick={() => theme !== 'dark' && toggleTheme()}>Dark</button></div></div>
        <div className="rm-set-row"><span><b>Daily goal</b><span className="muted small rm-block">Questions per day</span></span><div className="seg">{[10, 15, 20, 30, 50].map((n) => <button key={n} className={g.daily === n ? 'on' : ''} onClick={() => setG({ ...g, daily: n })}>{n}</button>)}</div></div>
        <div className="rm-set-row"><span><b>Log out</b><span className="muted small rm-block">Your bookmarks, notes and tests stay on this device</span></span><button className="btn" onClick={() => { setUser(null); toast('Logged out'); nav('/login'); }}>Log out</button></div>
      </div>
    </>
  );
}
