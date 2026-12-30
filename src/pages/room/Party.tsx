// PYQ Party: one 10-question round a day for every class x exam. The same round for everyone that day (picked by date),
// so scores are comparable. Scores shown are this student's own, kept on this device; a board across students needs sign-in on a server.
import { useNavigate } from 'react-router-dom';
import { chapterIds, examHasContent, examsOfGroup, getGroups, getQuestions, ready, type Exam } from '../../data';
import { ExamLogo } from '../../components/ExamLogo';
import { Icon } from '../../components/ui';
import { fmtDur, isGradable } from '../../lib/test';
import { createCustomTest, history, todayKey } from '../../lib/room';
import { toast } from '../../lib/store';

const ROUND = 10;
const TAG = 'PYQ Party';
function seeded(seed: string) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return () => ((h = (Math.imul(h, 1664525) + 1013904223) >>> 0) / 4294967296); }
interface Round { exam: Exam; cls: number | null; label: string; keys: string[]; ids: string[] }
function rounds(): Round[] {
  const out: Round[] = [];
  for (const exam of getGroups().flatMap(examsOfGroup).filter(examHasContent)) {
    const chapters = exam.subjects.flatMap((s) => s.units.flatMap((u) => u.chapters.map((c) => ({ key: `${s.id}/${c.id}`, s: s.id, c: c.id, cls: exam.class ?? c.class ?? null }))));
    const classes = [...new Set(chapters.map((c) => c.cls))].filter((c): c is number => c != null).sort();
    for (const cls of classes.length ? classes : [null]) {
      const mine = chapters.filter((c) => cls == null || c.cls === cls);
      const pool = mine.flatMap((c) => chapterIds(exam.id, c.s, c.c));
      if (pool.length < ROUND) continue;
      const rnd = seeded(`${todayKey()}|${exam.id}|${cls}`); const pick = new Set<string>();
      for (let i = 0; i < 400 && pick.size < ROUND * 3; i++) pick.add(pool[Math.floor(rnd() * pool.length)]);
      out.push({ exam, cls, label: cls ? `Class ${cls} × ${exam.name}` : exam.name, keys: mine.map((c) => c.key), ids: [...pick] });
    }
  }
  return out;
}

export function Party() {
  const nav = useNavigate(); const today = todayKey();
  const all = rounds();
  const mine = history().filter((r) => r.title.startsWith(TAG) && !r.inProgress);
  const best = (label: string) => mine.filter((r) => r.title.includes(label)).sort((a, b) => b.marks - a.marks || a.timeTaken - b.timeTaken)[0];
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
      <header className="party-hero"><span className="eyebrow"><i className="live-dot" />New round every day</span><h1 className="party-logo" aria-label="PYQ Party"><b>PYQ</b><i>Party</i></h1><h2 className="party-sub">Daily rounds</h2><p>Ten previous-year questions, one round a day for each class and exam. Same round for everyone, so beat your own best and bring a friend.</p></header>
      <div className="party-grid">
        {all.map((r) => { const b = best(r.label); const done = playedToday(r.label); return (
          <article key={r.exam.id + r.cls} className={`party-card ${done ? 'done' : ''}`}>
            <div className="party-top"><ExamLogo exam={r.exam} size={44} className="ready" /><div><b>{r.cls ? `Class ${r.cls}` : 'All classes'}</b><span>{r.exam.name}</span></div></div>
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
