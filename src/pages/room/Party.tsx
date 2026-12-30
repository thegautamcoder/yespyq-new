// PYQ Party: 10-question rounds, new every day, for the exam picked at the top of the room: one per class (JEE, NEET) or one per subject
// (every other exam). The same round for everyone that day (picked by date), so scores are comparable. Scores shown are this student's own,
// kept on this device; a board across students needs sign-in on a server.
import { useNavigate } from 'react-router-dom';
import { chapterIds, examHasContent, getExam, getQuestions, liveExams, ready, siteSummary, type Exam } from '../../data';
import { ExamLogo } from '../../components/ExamLogo';
import { Icon } from '../../components/ui';
import { fmtDur, isGradable } from '../../lib/test';
import { createCustomTest, history, todayKey } from '../../lib/room';
import { toast, useStore } from '../../lib/store';

const ROUND = 10;
const TAG = 'PYQ Party';
function seeded(seed: string) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return () => ((h = (Math.imul(h, 1664525) + 1013904223) >>> 0) / 4294967296); }
interface Round { exam: Exam; who: string; label: string; keys: string[]; ids: string[] }
function rounds(exam: Exam): Round[] {
  const out: Round[] = [];
  const chapters = exam.subjects.flatMap((s) => s.units.flatMap((u) => u.chapters.map((c) => ({ key: `${s.id}/${c.id}`, s: s.id, c: c.id, cls: exam.class ?? c.class ?? null }))));
  const make = (who: string, label: string, mine: typeof chapters, seed: string) => {
    const pool = mine.flatMap((c) => chapterIds(exam.id, c.s, c.c));
    if (pool.length < ROUND * 2) return;
    const rnd = seeded(`${todayKey()}|${exam.id}|${seed}`); const pick = new Set<string>();
    for (let i = 0; i < 400 && pick.size < ROUND + 6; i++) pick.add(pool[Math.floor(rnd() * pool.length)]);   // a few spare, in case one has no answer key
    out.push({ exam, who, label, keys: mine.map((c) => c.key), ids: [...pick] });
  };
  const classes = [...new Set(chapters.map((c) => c.cls))].filter((c): c is number => c != null).sort();
  if (classes.length) for (const cls of classes) make(`Class ${cls}`, `Class ${cls} × ${exam.name}`, chapters.filter((c) => c.cls === cls), String(cls));
  else {
    make('All subjects', exam.name, chapters, 'all');
    const size = (sid: string) => chapters.filter((c) => c.s === sid).reduce((n, c) => n + chapterIds(exam.id, c.s, c.c).length, 0);
    for (const s of exam.subjects.filter((x) => x.id !== 'mixed').sort((a, b) => size(b.id) - size(a.id)).slice(0, 7)) make(s.name, `${s.name} × ${exam.name}`, chapters.filter((c) => c.s === s.id), s.id);
  }
  return out;
}

export function Party() {
  const nav = useNavigate(); const today = todayKey();
  const [examId, setExamId] = useStore<string>('room:exam', 'jee-main');
  const exam = getExam(examId) && examHasContent(getExam(examId)!) ? getExam(examId)! : getExam('jee-main')!;
  const all = rounds(exam);
  const site = siteSummary();
  const popular = liveExams().sort((a, b) => (site.exams[b.id]?.total ?? 0) - (site.exams[a.id]?.total ?? 0)).slice(0, 10);
  const mine = history().filter((r) => r.title.startsWith(TAG) && !r.inProgress);
  const best = (label: string) => mine.filter((r) => r.title.startsWith(`${TAG} · ${label} · `)).sort((a, b) => b.marks - a.marks || a.timeTaken - b.timeTaken)[0];
  const playedToday = (label: string) => mine.some((r) => r.title === `${TAG} · ${label} · ${today}`);
  const start = async (r: Round) => {
    const qs = (await ready(() => getQuestions(r.ids))).filter(isGradable).slice(0, ROUND);
    if (qs.length < ROUND) { toast('Not enough questions for this round yet.'); return; }
    const id = createCustomTest({ id: '', name: `${TAG} · ${r.label} · ${today}`, examId: r.exam.id, chapters: r.keys, topics: [], pool: 'all', difficulty: { easy: true, moderate: true, hard: true }, yearFrom: 0, yearTo: 9999, count: ROUND, savedAt: 0 }, qs);
    nav(`/room/test/${id}`);
  };
  const board = [...mine].sort((a, b) => b.marks / (b.maxMarks || 1) - a.marks / (a.maxMarks || 1) || a.timeTaken - b.timeTaken).slice(0, 10);
  return (
    <div className="party">
      <header className="party-hero"><span className="eyebrow"><i className="live-dot" />New round every day</span><h1 className="party-logo" aria-label="PYQ Party"><b>PYQ</b><i>Party</i></h1><h2 className="party-sub">Daily rounds</h2><p>Ten previous-year questions a round, new every day. Same round for everyone, so beat your own best and bring a friend.</p></header>
      <div className="party-pick" role="group" aria-label="Rounds for"><span>Rounds for</span>{popular.map((e) => <button key={e.id} className={e.id === exam.id ? 'on' : ''} aria-pressed={e.id === exam.id} onClick={() => setExamId(e.id)}>{e.name}</button>)}{!popular.some((e) => e.id === exam.id) && <button className="on" aria-pressed="true">{exam.name}</button>}<i>More exams in the picker at the top</i></div>
      {all.length === 0 && <p className="muted party-none">{exam.name} does not have enough questions for a daily round yet. Pick another exam above.</p>}
      <div className="party-grid">
        {all.map((r) => { const b = best(r.label); const done = playedToday(r.label); return (
          <article key={r.label} className={`party-card ${done ? 'done' : ''}`}>
            <div className="party-top"><ExamLogo exam={r.exam} size={44} className="ready" /><div><b>{r.who}</b><span>{r.exam.name}</span></div></div>
            <div className="party-meta"><span><Icon name="list" size={14} />{ROUND} questions</span><span><Icon name="clock" size={14} />{fmtDur(ROUND * (r.exam.secondsPerQuestion ?? 120))}</span></div>
            <div className="party-best">{b ? <>Your best <b>{b.marks}/{b.maxMarks}</b></> : 'No score yet'}</div>
            <button className={`btn ${done ? '' : 'primary'}`} onClick={() => start(r)}><Icon name="play" />{done ? 'Play again' : "Play today's round"}</button>
          </article>
        ); })}
      </div>
      <section className="card party-board">
        <div className="party-board-head"><h2>Your leaderboard</h2><span className="muted small">Your own rounds on this device. A board across all students opens with sign-in.</span></div>
        {board.length ? <ol>{board.map((r, i) => <li key={r.key}><b className="rank">{i + 1}</b><span className="who">{r.title.replace(`${TAG} · `, '')}</span><span className="score">{r.marks}/{r.maxMarks}</span><span className="muted small">{fmtDur(r.timeTaken)}</span></li>)}</ol>
          : <p className="muted">Play a round and your score lands here.</p>}
      </section>
    </div>
  );
}
