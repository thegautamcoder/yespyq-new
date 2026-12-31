import { Party } from './Party';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode, startTransition } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { LANG_LABEL, ready, chapterIds, chaptersQuestions, examIndex, getQuestions, chapterUrl, examHasContent, examUrl, getExam, getGroups, examsOfGroup, getQuestion, paperName, questionUrl, stripHtml, type Difficulty, type Exam } from '../../data';
import { Empty, Icon } from '../../components/ui';
import { QuestionCard } from '../../components/QuestionCard';
import { TestRunner } from '../Test';
import { CountUp, Reveal } from '../../components/motion';
import { ExamLogo, photoStyle } from '../../components/ExamLogo';
import { Ring } from '../../components/Momentum';
import { LEVELS, levelOf, useProgress } from '../../lib/progress';
import { fmtDur } from '../../lib/test';
import { toast, useStore, useTheme } from '../../lib/store';
import { builderPool, createCustomTest, customDef, history, last7, loadGoals, quickTest, solvedToday, streak, todayKey, weakChapters, type BookmarkGroup, type BuilderConfig, type Goals, type User } from '../../lib/room';
import { ExamSelect } from '../../components/ExamSelect';
import { PartyLogo } from '../../components/PartyLogo';
import { GoogleButton, googleReady } from '../../components/GoogleButton';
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
/** Nobody has to sign in to use PYQ Party: a visitor is a guest, on the same device storage a signed-in student uses. */
const GUEST: User = { name: 'Guest', email: '', guest: true };
const isGuest = (u: User | null) => !u || !!u.guest;
/** Link to the optional login page that brings the student back to where they were. */
function useLoginUrl() { const loc = useLocation(); return `/login?next=${encodeURIComponent(loc.pathname + loc.search)}`; }
/** Asked later, where it helps: a slim prompt to sign in and keep progress. */
function SavePrompt({ id, title, sub, dismissible = true }: { id: string; title: string; sub: string; dismissible?: boolean }) {
  const [user] = useStore<User | null>('user', null);
  const [hidden, setHidden] = useStore<boolean>(`room:hide:${id}`, false);
  const url = useLoginUrl();
  if (!isGuest(user) || (dismissible && hidden)) return null;
  return <div className="rm-save" role="note"><span className="rm-save-ico"><Icon name="user" size={18} /></span><span className="rm-save-body"><b>{title}</b><i>{sub}</i></span><Link className="btn small primary" to={url}>Sign in</Link>{dismissible && <button className="icon-btn" aria-label="Dismiss" title="Not now" onClick={() => setHidden(true)}><Icon name="close" size={16} /></button>}</div>;
}
/** Logo of the exam PYQ Party is set to; sits beside every Room page title. */
function RoomExamLogo({ size = 40 }: { size?: number }) { const [exam] = useRoomExam(); return <ExamLogo exam={exam} size={size} className="ready rm-h-logo" />; }
/** Best guess at which exam a saved test row belongs to, from its title; falls back to PYQ Party exam. */
function examOfText(text: string, fallback: Exam): Exam { const all = getGroups().flatMap(examsOfGroup).sort((a, b) => b.name.length - a.name.length); return all.find((e) => text.toLowerCase().includes(e.name.toLowerCase())) ?? fallback; }
const fmtDay = (t: number) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || 'S';

/* ───────── login (mocked) ───────── */
export function Login() {
  const [user, setUser] = useStore<User | null>('user', null);
  const [name, setName] = useState(''); const [email, setEmail] = useState('');
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const next = sp.get('next') && sp.get('next')!.startsWith('/') ? sp.get('next')! : '/pyq-party';
  if (user && !user.guest) return <Navigate to={next} replace />;
  const enter = (u: User) => { setUser(u); toast(`Welcome, ${u.name.split(' ')[0]}! Your progress on this device is now yours.`); nav(next); };
  const submit = (e: FormEvent) => { e.preventDefault(); enter({ name: name.trim() || 'Student', email: email.trim() }); };
  return (
    <div className="rm-login">
      <div className="rm-login-pitch" style={photoStyle('jee')}>
        <span className="rm-eyebrow"><Icon name="bolt" size={14} />PYQ Party</span>
        <h1>Your own corner for <em>PYQ practice.</em></h1>
        <p className="lead">Build tests from the chapters you choose, keep bookmarks and notes, and hold a daily streak.</p>
        <div className="rm-pitch-cards">
          <div className="rm-pc p0"><Ring value={11} max={15} size={54} stroke={6}><b>11</b></Ring><span><b>Today’s goal</b><i>4 more to go</i></span></div>
          <div className="rm-pc p1"><span className="rm-pc-flame"><Icon name="fire" size={22} /></span><span><b>Daily streak</b><i>one goal a day</i></span></div>
          <div className="rm-pc p2"><span className="rm-pc-lv">Lv 3</span><span><b>Level up</b><i>+10 XP per right answer</i></span></div>
        </div>
        <div className="rm-login-logos"><span>Practise for</span>{getGroups().flatMap(examsOfGroup).filter((e, i, a) => a.findIndex((x) => x.name.split(' ')[0] === e.name.split(' ')[0]) === i).slice(0, 12).map((e) => <ExamLogo key={e.id} exam={e} size={38} className="ready" />)}</div>
        <ul className="rm-pitch-list">
          <li><Icon name="bolt" />Custom tests from bookmarks, mistakes or unseen questions</li>
          <li><Icon name="bookmark" />Bookmarks in groups, with your own notes</li>
          <li><Icon name="chart" />Every test you take, in one history</li>
        </ul>
      </div>
      <div className="rm-login-side">
        {googleReady && <><GoogleButton onProfile={(p) => enter({ name: p.name, email: p.email, picture: p.picture })} /><div className="rm-or"><span>or</span></div></>}<form className="rm-login-card" onSubmit={submit}>
          <h2>Log in</h2>
          <p className="muted small">This sets up a profile on this device only. Nothing is sent anywhere.</p>
          <label className="rm-field">Name<input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aarav Sharma" autoComplete="name" /></label>
          <label className="rm-field">Email<input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" /></label>
          <button className="btn primary big block" type="submit">Log in{name.trim() ? ` as ${name.trim().split(' ')[0]}` : ''}</button>
          <div className="rm-or"><span>or</span></div>
          <button className="btn block" type="button" onClick={() => nav(next)}>Not now, keep practising as a guest</button>
          <p className="muted small rm-login-note">The XP and streak you have already earned on this device come with you.</p>
        </form>
      </div>
    </div>
  );
}

// The daily party is the front door. Everything a student keeps comes after it, their numbers near the end.
const NAV = [
  { to: '/pyq-party', label: 'Daily PYQ Party', short: 'Party', icon: 'bolt', end: true },
  { to: '/pyq-party/builder', label: 'Create a test', short: 'Create', icon: 'plus' },
  { to: '/pyq-party/history', label: 'My tests', short: 'Tests', icon: 'doc' },
  { to: '/pyq-party/bookmarks', label: 'Bookmarks', short: 'Saved', icon: 'bookmark' },
  { to: '/pyq-party/notes', label: 'Notes', short: 'Notes', icon: 'note' },
  { to: '/pyq-party/dashboard', label: 'My progress', short: 'Progress', icon: 'chart' },
  { to: '/pyq-party/settings', label: 'Settings', short: 'Settings', icon: 'gear' },
];
function Shell({ user, children }: { user: User; children: ReactNode }) {
  const [exam, setExam] = useRoomExam();
  const loginUrl = useLoginUrl(); const at = useLocation().pathname.replace(/\/$/, '');     // the host may add a slash at the end
  return (
    <div className="rm-shell">
      <nav className="rm-nav" aria-label="PYQ Party">
        <div className="rm-nav-title"><PartyLogo small /></div>
        {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `rm-nav-link${isActive || (n.end && at === n.to) ? ' active' : ''}`}><Icon name={n.icon} /><span className="rm-nav-full">{n.label}</span><span className="rm-nav-short">{n.short}</span></NavLink>)}
      </nav>
      <div className="rm-main">
        <div className="rm-top">
          <div className="rm-exam-pick" role="group" aria-label="Preparing for">
            <span className="muted small">Preparing for</span>
            <ExamSelect value={exam.id} onChange={(id) => { if (id !== exam.id) { setExam(id); toast(`Switched to ${getExam(id)?.name}`); } }} label="Preparing for" />
          </div>
          {user.guest ? <Link to={loginUrl} className="rm-user guest"><span className="rm-avatar"><Icon name="user" size={16} /></span><span><b>Guest</b><span className="muted small">Sign in to save progress</span></span></Link>
            : <Link to="/pyq-party/settings" className="rm-user"><span className="rm-avatar">{user.picture ? <img src={user.picture} alt="" referrerPolicy="no-referrer" /> : initials(user.name)}</span><span><b>{user.name}</b><span className="muted small">{user.email || 'Student'}</span></span></Link>}
        </div>
        {children}
      </div>
    </div>
  );
}

export function Room() {
  const [stored] = useStore<User | null>('user', null);
  const user = stored ?? GUEST; // no login wall: everything works as a guest
  return (
    <Routes>
      <Route path="test/:id" element={<CustomTest />} />
      <Route path="*" element={
        <Shell user={user}>
          <Routes>
            <Route index element={<Party />} />
            <Route path="dashboard" element={<Dashboard user={user} />} />
            <Route path="builder" element={<Builder />} />
            <Route path="history" element={<History />} />
            <Route path="bookmarks" element={<Bookmarks />} />
            <Route path="notes" element={<Notes />} />
            <Route path="party" element={<Navigate to="/pyq-party" replace />} />
            <Route path="goals" element={<GoalsPage />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Empty title="That Room page does not exist"><Link to="/pyq-party">Back to PYQ Party</Link></Empty>} />
          </Routes>
        </Shell>} />
    </Routes>
  );
}

function CustomTest() {
  const { id } = useParams();
  const def = customDef(id ?? '');
  if (!def) return <div className="page narrow"><Empty title="This custom test is no longer saved on this device"><Link to="/pyq-party/builder">Create a new test</Link></Empty></div>;
  return <CustomTestRun def={def} />;
}
function CustomTestRun({ def }: { def: NonNullable<ReturnType<typeof customDef>> }) {
  const [attempt] = useStore<{ submittedAt?: number } | null>(`test:${def.key}`, null);
  return (
    <>
      {attempt?.submittedAt && <div className="page narrow rm-save-wrap"><SavePrompt id="result" dismissible={false} title="Sign in to keep this result and your streak across devices" sub="Right now it is saved only in this browser. Signing in takes ten seconds and loses nothing." /></div>}
      <TestRunner def={def} key={def.key} />
    </>
  );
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
  const prog = useProgress();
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
  const fix = async () => { const id = await ready(() => quickTest(exam.id, `${weak[0].name} · 5-question fix`, [weak[0].key], 'all', 5)); if (id) nav(`/pyq-party/test/${id}`); else toast('No questions available for that chapter yet.'); };
  // the single most useful thing to do right now
  const next = open ? { kicker: 'Unfinished test', title: `Resume “${open.title}”`, sub: 'The clock is still running — finish it before it submits itself.', btn: 'Resume test', go: () => nav(open.url) }
    : left > 0 && weak[0] ? { kicker: 'Your next best step', title: (days ? `${left} question${left === 1 ? '' : 's'} keep${left === 1 ? 's' : ''} your ${days}-day streak alive` : `${left} question${left === 1 ? '' : 's'} to start your streak today`), sub: `Spend 5 of them on ${weak[0].name}, your weakest chapter at ${weak[0].accuracy}% — about ${fmtDur(5 * pace)}.`, btn: 'Start 5-question fix', go: fix }
    : weak[0] ? { kicker: 'Goal met today', title: `Nice. Now turn ${weak[0].name} from ${weak[0].accuracy}% into a strength`, sub: `A 5-question set takes about ${fmtDur(5 * pace)}.`, btn: 'Start 5-question fix', go: fix }
    : firstChapter ? { kicker: 'Your first step', title: `Try 5 questions from ${firstChapter.name}`, sub: `About ${fmtDur(5 * pace)}. Your weak chapters and streak build up from here.`, btn: 'Start 5 questions', go: async () => { const id = await ready(() => quickTest(exam.id, `${firstChapter.name} · first 5`, [`${exam.subjects[0].id}/${firstChapter.id}`], 'all', 5)); if (id) nav(`/pyq-party/test/${id}`); } }
    : null;
  const lv = levelOf(prog.xp);
  const taken = rows.filter((r) => !r.inProgress);
  const tone = (p: number) => (p >= 60 ? 'good' : p >= 40 ? 'warn' : 'bad');
  return (
    <>
      <SavePrompt id="dash" title="Save your progress" sub={`You are practising as a guest. Your ${prog.xp} XP, streak and tests are saved in this browser.`} />
      <section className="rm-cockpit" style={photoStyle(exam)}>
        <div className="rm-cp-main">
          <span className="rm-cp-kicker"><ExamLogo exam={exam} size={28} className="ready" />{exam.name} · {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</span>
          <h1>{user.guest ? `${hello}. Ready when you are.` : `${hello}, ${user.name.split(' ')[0]}`}</h1>
          <div className="rm-level">
            <span className="rm-level-badge">Lv {lv.n}</span>
            <div className="rm-level-body"><div className="rm-level-top"><b>{lv.name}</b><span>{lv.n < LEVELS.length ? `${lv.next - lv.into} XP to ${LEVELS[lv.n]}` : 'Top level'}</span></div><div className="rm-level-bar"><span style={{ width: `${Math.max(3, lv.into)}%` }} /></div></div>
            <span className="rm-level-xp"><b><CountUp value={prog.xp} /></b>XP</span>
          </div>
          {next && <div className="rm-cp-next"><span className="rm-next-ico"><Icon name="target" size={22} /></span><div className="rm-next-body"><i>{next.kicker}</i><b>{next.title}</b><span>{next.sub}</span></div><button className="btn" onClick={next.go}>{next.btn} →</button></div>}
        </div>
        <div className="rm-cp-gauges">
          <Link to="/pyq-party/goals" className="rm-gauge"><Ring value={done} max={g.daily} size={108} stroke={11}><b><CountUp value={done} /></b><i>of {g.daily}</i></Ring><span>Today’s goal</span><em>{left > 0 ? `${left} to go` : 'Goal met'}</em></Link>
          <Link to="/pyq-party/goals" className="rm-gauge"><span className="rm-gauge-flame"><Icon name="fire" size={44} /><b><CountUp value={days} /></b></span><span>Day streak</span><em>{left > 0 ? (days ? `${left} more keeps it` : 'Starts with your goal') : 'Safe for today'}</em></Link>
        </div>
      </section>

      <section className="card rm-activity">
        <div className="rm-activity-head"><h2>Your last 7 days</h2><span className="muted small">Bars are questions solved. The line is your daily goal of {g.daily}.</span><Link to="/pyq-party/goals" className="small">Change goal</Link></div>
        {(() => { const week = last7(g).map((d) => ({ ...d, n: d.today ? done : d.done })); const max = Math.max(g.daily * 1.3, ...week.map((d) => d.n), 1); return (
          <div className="rm-act-bars">
            <div className="rm-act-goal" style={{ bottom: `calc(26px + ${(g.daily / max) * 100}% * 0.78)` }} />
            {week.map((d, i) => <div key={d.key} className={`rm-act-col ${d.n >= g.daily ? 'hit' : d.n ? 'part' : ''} ${d.today ? 'today' : ''}`}><b>{d.n || ''}</b><div className="rm-act-track"><span style={{ height: `${Math.max(d.n ? 6 : 0, (d.n / max) * 100)}%`, animationDelay: `${i * 70}ms` }} /></div><i>{d.today ? 'Today' : d.label}</i></div>)}
          </div>
        ); })()}
      </section>

      <div className="rm-bento">
        <section className="card rm-b-weak">
          <div className="rm-b-head"><h2>Weak chapters</h2><span className="muted small">lowest accuracy first</span></div>
          {weak.filter((c, i, a) => a.findIndex((x) => x.key === c.key) === i).map((c) => (
            <Link key={c.key + (c.sample ? ':sample' : '')} to={c.url} className={`rm-weakbar ${tone(c.accuracy)}`}>
              <div className="rm-weakbar-top"><b><ExamLogo exam={exam} size={20} className="ready" />{c.name}</b><span>{c.accuracy}%</span></div>
              <div className="rm-weakbar-track"><span style={{ width: `${Math.max(4, c.accuracy)}%` }} /></div>
              <i>{c.subject} · {c.attempted} attempted{c.sample ? ' · sample figure' : ''}</i>
            </Link>
          ))}
          {!weak.length && <p className="rm-none">Nothing here yet. Take one test and your weakest chapters show up here, lowest first.</p>}
          {weak[0] && <button className="btn primary block" onClick={fix}>Fix {weak[0].name} in 5 questions →</button>}
        </section>
        <section className="card rm-b-tests">
          <div className="rm-b-head"><h2>Recent tests</h2><Link to="/pyq-party/history" className="small">See all →</Link></div>
          {!rows.length && <p className="rm-none">No tests yet. <Link to="/pyq-party/builder">Create your first one</Link></p>}
          <div className="rm-chips">
            {rows.slice(0, 5).map((r) => { const p = r.maxMarks ? Math.round((Math.max(0, r.marks) / r.maxMarks) * 100) : 0; return (
              <Link key={r.key} to={r.url} className={`rm-tchip ${r.inProgress ? 'live' : tone(p)}`}>
                <Ring value={r.inProgress ? 0 : p} max={100} size={52} stroke={6}><b>{r.inProgress ? '…' : p}</b></Ring>
                <span><b>{r.title}</b><i><ExamLogo exam={examOfText(r.title + ' ' + r.subtitle, exam)} size={16} className="ready" />{r.inProgress ? 'In progress · clock running' : `${r.marks}/${r.maxMarks} · ${fmtDay(r.date)}`}</i></span>
              </Link>
            ); })}
          </div>
        </section>
        <section className="card rm-b-cont">
          <div className="rm-b-head"><h2>Pick up where you left off</h2></div>
          {open && <Link to={open.url} className="rm-cont"><span className="rm-cont-ico live"><Icon name="clock" /></span><span><b>{open.title}</b><i>Test in progress · the clock is still running</i></span><span className="btn small primary">Resume</span></Link>}
          {lastQ && <Link to={questionUrl(lastQ)} className="rm-cont"><span className="rm-cont-ico"><Icon name="bookmark" /></span><span><b>Last bookmarked question</b><i>{stripHtml(lastQ.content.english ?? '').slice(0, 70)}…</i></span><Icon name="chevron" /></Link>}
          {firstChapter && <Link to={chapterUrl(exam, exam.subjects[0].id, firstChapter.id)} className="rm-cont"><span className="rm-cont-ico"><Icon name="list" /></span><span><b>{firstChapter.name}</b><i>{exam.name} · {exam.subjects[0].name} · chapter practice</i></span><Icon name="chevron" /></Link>}
          <Link to={examUrl(exam)} className="rm-cont"><ExamLogo exam={exam} size={38} className="ready" /><span><b>All {exam.name} chapters</b><i>{exam.paperwise === false ? 'biggest chapters first' : 'ranked by weightage'}</i></span><Icon name="chevron" /></Link>
        </section>
        <Link to="/pyq-party/bookmarks" className="rm-b-stat s0"><Icon name="bookmark" size={22} /><b><CountUp value={bookmarks.length} /></b><span>bookmarks</span></Link>
        <Link to="/pyq-party/history" className="rm-b-stat s1"><Icon name="chart" size={22} /><b><CountUp value={taken.length} /></b><span>tests taken</span></Link>
        <Link to="/pyq-party/builder" className="rm-b-stat s2"><Icon name="plus" size={22} /><b>New</b><span>custom test</span></Link>
      </div>
    </>
  );
}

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
  const years = useMemo(() => [...examIndex(exam.id).years].sort(), [exam.id]);
  const [cfg, setCfg] = useState<BuilderConfig>(() => blankConfig(exam, years));
  const [saved, setSaved] = useStore<BuilderConfig[]>('builder:configs', []);
  if (cfg.examId !== exam.id) setCfg(blankConfig(exam, years));
  const set = (p: Partial<BuilderConfig>) => startTransition(() => setCfg((c) => ({ ...c, ...p }))); // keeps the screen up while a ticked chapter downloads
  const chosen = chaptersQuestions(exam.id, cfg.examId === exam.id ? cfg.chapters : []);
  const toggle = (key: string) => set({ chapters: cfg.chapters.includes(key) ? cfg.chapters.filter((x) => x !== key) : [...cfg.chapters, key], topics: [] });
  const topics = [...new Set(chosen.map((q) => q.topic))].sort();
  const pool = useMemo(() => builderPool(cfg), [cfg]);
  const poolCount = (p: BuilderConfig['pool']) => (cfg.chapters.length ? builderPool({ ...cfg, pool: p }).length : 0);
  const inChapters = chosen.length;
  const n = Math.min(cfg.count, pool.length);
  const pace = exam.secondsPerQuestion ?? 120;
  const start = (c = cfg, p = pool) => {
    if (!p.length) return toast('No questions match this selection. Widen the chapters or the pool.');
    nav(`/pyq-party/test/${createCustomTest({ ...c, name: c.name || 'Custom test' }, p)}`);
  };
  const save = () => {
    if (!cfg.chapters.length) return toast('Choose at least one chapter first.');
    const item = { ...cfg, id: cfg.id || Date.now().toString(36), name: cfg.name || `Custom test ${saved.filter((s) => s.examId === exam.id).length + 1}`, savedAt: Date.now() };
    setSaved([item, ...saved.filter((s) => s.id !== item.id)]); setCfg(item); toast('Configuration saved');
  };
  const mine = saved.filter((s) => s.examId === exam.id);
  return (
    <>
      <div className="page-head"><div><h1><RoomExamLogo />Create a test</h1><p className="lead">Pick chapters, choose which questions to draw from, and take it on the real test screen.</p></div></div>
      <div className="rm-builder">
        <div className="rm-builder-form">
          <section className="card rm-step rm-step-exam">
            <ExamLogo exam={exam} size={44} className="ready" />
            <span className="grow"><b>Building a test for {exam.name}</b><span className="muted small rm-block">Chapters, questions and timing below follow {exam.name}. Switch exam with the picker at the top.</span></span>
          </section>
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
                      return <label key={key} className={`rm-check ${on ? 'on' : ''}`}><input type="checkbox" checked={on} onChange={() => toggle(key)} /><span>{c.name}</span><span className="count">{chapterIds(exam.id, s.id, c.id).length}</span></label>;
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
              <ExamLogo exam={getExam(s.examId) ?? exam} size={34} className="ready" /><span className="grow"><b>{s.name}</b><span className="muted small rm-block">{(getExam(s.examId) ?? exam).name} · {s.chapters.length} chapters · {POOLS.find((p) => p.id === s.pool)?.label} · {s.count} questions · {s.yearFrom}–{s.yearTo} · saved {fmtDay(s.savedAt)}</span></span>
              <span className="actions"><button className="btn small" onClick={() => { setCfg(s); window.scrollTo(0, 0); }}>Edit</button><button className="btn small primary" onClick={async () => start(s, await ready(() => builderPool(s)))}>Start</button><button className="icon-btn" aria-label="Delete configuration" onClick={() => setSaved(saved.filter((x) => x.id !== s.id))}><Icon name="trash" /></button></span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/* ───────── history ───────── */
function History() {
  const [exam] = useRoomExam();
  const rows = history();
  const shown = rows;
  const doneRows = rows.filter((r) => !r.inProgress);
  return (
    <>
      <div className="page-head"><div><h1><RoomExamLogo />My tests</h1><p className="lead">Every test taken on this device, newest first.</p></div><Link className="btn primary" to="/pyq-party/builder"><Icon name="plus" />Create a test</Link></div>
      {!doneRows.length && <Empty title="No tests yet"><p>Take a chapter test or build your own, and your score trend starts here. <Link to="/pyq-party/builder">Create a test</Link></p></Empty>}
      {doneRows.length > 0 && (() => { const pts = [...doneRows].reverse().slice(-10).map((r) => ({ r, p: Math.max(0, Math.round((r.marks / (r.maxMarks || 1)) * 100)) })); const W = 560, H = 150; const x = (i: number) => (pts.length < 2 ? W / 2 : 16 + (i * (W - 32)) / (pts.length - 1)); const y = (v: number) => H - 16 - (v / 100) * (H - 36);
        const line = pts.map((pt, i) => `${i ? 'L' : 'M'}${x(i)} ${y(pt.p)}`).join(' '); const avg = doneRows.length ? Math.round(doneRows.reduce((n, r) => n + (r.marks / (r.maxMarks || 1)) * 100, 0) / doneRows.length) : 0;
        const delta = pts.length > 1 ? pts[pts.length - 1].p - pts[0].p : 0; const best = [...doneRows].sort((m, n) => n.marks / (n.maxMarks || 1) - m.marks / (m.maxMarks || 1))[0];
        return (
          <section className="rm-trend">
            <div className="rm-trend-chart">
              <div className="rm-trend-head"><span className="rm-cp-kicker">Score trend · last {pts.length} tests</span><b className={delta >= 0 ? 'up' : 'down'}>{delta >= 0 ? '▲' : '▼'} {Math.abs(delta)} points {delta >= 0 ? 'up' : 'down'} since the first</b></div>
              <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Score percentage of recent tests, oldest to newest">
                <line x1="0" x2={W} y1={y(avg)} y2={y(avg)} className="rm-trend-avg" />
                {pts.length > 1 && <path d={`${line} L${x(pts.length - 1)} ${H} L${x(0)} ${H} Z`} className="rm-trend-area" />}
                {pts.length > 1 && <path d={line} className="rm-trend-line" />}
                {pts.map((pt, i) => <circle key={pt.r.key} cx={x(i)} cy={y(pt.p)} r="5" className="rm-trend-dot"><title>{pt.r.title}: {pt.p}%</title></circle>)}
              </svg>
              <span className="rm-trend-note">Dashed line is your average of {avg}%.</span>
            </div>
            <div className="rm-trend-facts">
              <div><b><CountUp value={doneRows.length} /></b><span>tests taken</span></div>
              <div><b><CountUp value={avg} suffix="%" /></b><span>average score</span></div>
              <div><b><CountUp value={doneRows.length ? Math.round(doneRows.reduce((n, r) => n + r.accuracy, 0) / doneRows.length) : 0} suffix="%" /></b><span>average accuracy</span></div>
              {best && <div className="best"><b>{Math.round((best.marks / (best.maxMarks || 1)) * 100)}%</b><span>your best: {best.title}</span></div>}
            </div>
          </section>
        ); })()}
      <div className="rm-hist">
        {shown.map((r, i) => { const p = r.maxMarks ? Math.max(0, Math.round((r.marks / r.maxMarks) * 100)) : 0; return (
          <Link key={r.key} to={r.url} className={`rm-hrow ${r.inProgress ? 'live' : p >= 60 ? 'good' : p >= 40 ? 'warn' : 'bad'}`} style={{ animationDelay: `${Math.min(i, 10) * 35}ms` }}>
            <Ring value={r.inProgress ? 0 : p} max={100} size={56} stroke={6}><b>{r.inProgress ? '…' : p}</b></Ring>
            <span className="rm-hrow-main"><b>{r.title}</b><i><ExamLogo exam={examOfText(r.title + ' ' + r.subtitle, exam)} size={16} className="ready" />{r.subtitle}{r.sample ? ' · sample row' : ''}</i></span>
            <span className="rm-hrow-fact"><b>{r.inProgress ? '—' : `${r.marks}/${r.maxMarks}`}</b><i>score</i></span>
            <span className="rm-hrow-fact"><b>{r.inProgress ? '—' : `${r.accuracy}%`}</b><i>accuracy</i></span>
            <span className="rm-hrow-fact"><b>{r.inProgress ? '—' : fmtDur(r.timeTaken)}</b><i>time</i></span>
            <span className="rm-hrow-fact date"><b>{fmtDay(r.date)}</b><i>date</i></span>
            <span className="btn small">{r.inProgress ? 'Resume' : r.sample ? 'Analysis' : 'Result'} →</span>
          </Link>
        ); })}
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
  const mine = getQuestions(bookmarks).filter((q) => q.exam === exam.id);
  const groupOf = (id: string) => groups.find((g) => g.ids.includes(id));
  const shown = mine.filter((q) => active === 'all' || (active === 'none' ? !groupOf(q.id) : groupOf(q.id)?.id === active));
  const move = (qid: string, gid: string) => { setGroups(groups.map((g) => ({ ...g, ids: g.id === gid ? [...new Set([...g.ids, qid])] : g.ids.filter((x) => x !== qid) }))); toast(gid ? `Moved to “${groups.find((g) => g.id === gid)?.name}”` : 'Moved out of its group'); };
  const add = (e: FormEvent) => { e.preventDefault(); const name = newName.trim(); if (!name) return; const g = { id: Date.now().toString(36), name, ids: [] }; setGroups([...groups, g]); setNewName(''); setActive(g.id); };
  const count = (gid: string) => mine.filter((q) => groupOf(q.id)?.id === gid).length;
  const other = bookmarks.length - mine.length;
  return (
    <>
      <div className="page-head"><div><h1><RoomExamLogo />Bookmarks</h1><p className="lead">Questions you saved for {exam.name}, sorted into your own groups.</p></div></div>
      <div className="rm-boards">
        {[{ id: 'all', name: 'All saved', n: mine.length, qs: mine }, { id: 'none', name: 'Ungrouped', n: mine.filter((q) => !groupOf(q.id)).length, qs: mine.filter((q) => !groupOf(q.id)) }, ...groups.map((g) => ({ id: g.id, name: g.name, n: count(g.id), qs: mine.filter((q) => groupOf(q.id)?.id === g.id) }))].map((b, i) => (
          <button key={b.id} className={`rm-board b${i % 4} ${active === b.id ? 'on' : ''}`} onClick={() => setActive(b.id)} aria-pressed={active === b.id}>
            <span className="rm-board-stack">{b.qs.slice(0, 3).map((q) => <i key={q.id} className={`s-${q.subject}`} />)}{b.qs.length === 0 && <i className="empty" />}</span>
            <b>{b.name}</b><span>{b.n} question{b.n === 1 ? '' : 's'}</span>
          </button>
        ))}
        <form className="rm-board new" onSubmit={add}><Icon name="plus" size={20} /><input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New board, e.g. Revise before exam" aria-label="New group name" /><button className="btn small" type="submit">Add board</button></form>
      </div>
      {mine.length > 0 && (
        <div className="rm-next">
          <span className="rm-next-ico"><Icon name="bookmark" size={22} /></span>
          <div className="rm-next-body"><i>Before your next test</i><b>Revise {mine.length === 1 ? 'this 1 saved question' : `these ${Math.min(3, mine.length)} saved questions`} as a quick timed set</b><span>You saved them for a reason. About {fmtDur(Math.min(3, mine.length) * (exam.secondsPerQuestion ?? 120))}, drawn only from your bookmarks.</span></div>
          <button className="btn" onClick={async () => { const id = await ready(() => quickTest(exam.id, 'Bookmark revision', [], 'bookmarks', 3)); if (id) nav(`/pyq-party/test/${id}`); else toast('These bookmarks have no answer key yet, so they cannot be timed.'); }}>Revise now →</button>
        </div>
      )}
      {groups.some((g) => g.id === active) && <p className="small"><button className="rm-linkbtn" onClick={() => { setGroups(groups.filter((g) => g.id !== active)); setActive('all'); }}>Delete this group</button> <span className="muted">(questions stay bookmarked)</span></p>}
      {mine.length === 0 ? (
        <Empty title="No bookmarks yet">Tap the bookmark icon on any question to save it here. <Link to={examUrl(exam)}>Browse {exam.name} chapters</Link>{other > 0 && <> · you have {other} bookmark{other === 1 ? '' : 's'} under another exam.</>}</Empty>
      ) : shown.length === 0 ? <div className="empty small"><div className="muted">No questions in this group yet. Use “Move to” on a bookmarked question.</div></div> : (
        <div className="qstack">
          {shown.map((q, i) => (
            <div key={q.id} className="rm-bm">
              <div className="rm-bm-bar"><span className="rm-bm-exam"><ExamLogo exam={getExam(q.exam) ?? exam} size={24} className="ready" />{getExam(q.exam)?.name}</span>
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
  getQuestions(Object.keys(notes));
  const ids = Object.keys(notes).filter((id) => getQuestion(id));
  return (
    <>
      <div className="page-head"><div><h1><RoomExamLogo />Notes</h1><p className="lead">Your own notes, each attached to the question it is about.</p></div></div>
      {ids.length === 0 ? <Empty title="No notes yet">Open any question and tap the note icon next to the bookmark to write one.</Empty> : (
        <div className="rm-notes">
          {ids.map((id) => {
            const q = getQuestion(id)!;
            return (
              <div key={id} className="card rm-note">
                <Link to={questionUrl(q)} className="rm-note-q">{getExam(q.exam) && <ExamLogo exam={getExam(q.exam)!} size={24} className="ready" />}<span className="paper-tag">{paperName(q)}</span><span>{stripHtml(q.content.english ?? '').slice(0, 110)}…</span></Link>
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
      <div className="page-head"><div><h1><RoomExamLogo />Daily goals</h1><p className="lead">A small target every day beats a big one once a week.</p></div></div>
      <div className="rm-next">
        <span className="rm-next-ico"><Icon name="fire" size={24} /></span>
        <div className="rm-next-body"><i>{left > 0 ? (days ? 'What keeps your streak alive today' : 'Start your streak today') : 'Streak safe'}</i>
          <b>{left > 0 ? <>{left} more question{left === 1 ? '' : 's'} in the next <span className="rm-clock">{clock}</span></> : <>Done for today — {days} days and counting</>}</b>
          <span>{left > 0 ? `That is one ${left <= 5 ? '5' : left <= 10 ? '10' : '15'}-question chapter test. Submitted tests count automatically.` : `Tomorrow’s goal opens in ${clock}.`}</span></div>
        {left > 0 && <Link className="btn" to="/pyq-party/builder">Build a quick test →</Link>}
      </div>
      <div className="rm-dash-top">
        <div className="card rm-goal-card big"><Ring value={done} max={g.daily} size={132} stroke={13}><b>{Math.round(Math.min(1, done / Math.max(1, g.daily)) * 100)}%</b></Ring><div><i className="rm-kicker">Today</i><b className="rm-big"><CountUp value={done} /> / {g.daily}</b><span className="muted small">questions solved</span></div></div>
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
  const [, , mode, setMode] = useTheme();
  const [g, setG] = useGoals();
  const nav = useNavigate();
  const loginUrl = useLoginUrl();
  const guest = isGuest(user);
  return (
    <>
      <div className="page-head"><div><h1><RoomExamLogo />Settings</h1><p className="lead">Saved on this device.</p></div></div>
      <div className="card rm-settings">
        {guest ? <div className="rm-set-row rm-set-guest"><span><b>You are practising as a guest</b><span className="muted small rm-block">Everything works without an account. Your XP, streak, bookmarks and tests are saved in this browser. Add your name to make it yours.</span></span><Link className="btn primary" to={loginUrl}>Sign in</Link></div>
          : <label className="rm-set-row"><span><b>Name</b><span className="muted small rm-block">How we greet you</span></span><input className="input" value={user!.name} onChange={(e) => setUser({ ...user!, name: e.target.value })} /></label>}
        <div className="rm-set-row rm-set-exam"><span><b>Target exam</b><span className="muted small rm-block">Sets what PYQ Party shows</span></span><ExamSelect value={exam.id} onChange={setExam} label="Target exam" /></div>
        <div className="rm-set-row"><span><b>Default language</b><span className="muted small rm-block">Used when a question has both versions</span></span><div className="seg">{Object.keys(LANG_LABEL).map((l) => <button key={l} className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>{LANG_LABEL[l]}</button>)}</div></div>
        <div className="rm-set-row"><span><b>Theme</b><span className="muted small rm-block">Auto is light by day (6 am to 7 pm) and dark at night</span></span><div className="seg">{([['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']] as const).map(([m, l]) => <button key={m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>{l}</button>)}</div></div>
        <div className="rm-set-row"><span><b>Daily goal</b><span className="muted small rm-block">Questions per day</span></span><div className="seg">{[10, 15, 20, 30, 50].map((n) => <button key={n} className={g.daily === n ? 'on' : ''} onClick={() => setG({ ...g, daily: n })}>{n}</button>)}</div></div>
        {!guest && <div className="rm-set-row"><span><b>Log out</b><span className="muted small rm-block">Your bookmarks, notes and tests stay on this device</span></span><button className="btn" onClick={() => { setUser(null); toast('Logged out. You can keep practising as a guest.'); nav('/pyq-party'); }}>Log out</button></div>}
      </div>
    </>
  );
}
