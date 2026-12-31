// PYQ Party: 10-question rounds, new every day, for the exam picked at the top of the room: one per class (JEE, NEET) or one per subject
// (every other exam). The same round for everyone that day (picked by date), so scores are comparable. Scores shown are this student's own,
// kept on this device; a board across students needs sign-in on a server.
import { Meta } from '../../components/Meta';
import { T } from '../../lib/titles';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listLang, yearChoices, yearIds, chapterIds, examHasContent, getExam, getQuestions, liveExams, ready, siteSummary, isPracticeSet, type Exam } from '../../data';
import { ExamLogo } from '../../components/ExamLogo';
import { PassStrip } from '../../components/Pass';
import { LangSelect } from '../../components/LangSelect';
import { YearSelect } from '../../components/YearSelect';
import { PartyLogo } from '../../components/PartyLogo';
import { apiReady } from '../../lib/live';
import { LiveStrip, StudentBoard } from '../../components/Live';
import { Icon } from '../../components/ui';
import { fmtDur, isGradable } from '../../lib/test';
import { createCustomTest, history, todayKey } from '../../lib/room';
import { toast, useStore } from '../../lib/store';

const ROUND = 10;
const TAG = 'PYQ Party';
function seeded(seed: string) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return () => ((h = (Math.imul(h, 1664525) + 1013904223) >>> 0) / 4294967296); }
interface Round { exam: Exam; who: string; label: string; keys: string[]; ids: string[]; of: Map<string, string> }
function rounds(exam: Exam, year: number): Round[] {
  const out: Round[] = []; const ofYear = year ? yearIds(exam.id, year) : null; const tail = year ? ` · ${year}` : '';
  const idsOf = (s: string, c: string) => (ofYear ? ofYear[`${s}/${c}`] ?? [] : chapterIds(exam.id, s, c));
  const chapters = exam.subjects.flatMap((s) => s.units.flatMap((u) => u.chapters.map((c) => ({ key: `${s.id}/${c.id}`, s: s.id, c: c.id, cls: exam.class ?? c.class ?? null }))));
  const make = (who: string, label: string, mine: typeof chapters, seed: string) => {
    const of = new Map<string, string>(); const pool = mine.flatMap((c) => { const l = idsOf(c.s, c.c); for (const id of l) of.set(id, c.key); return l; });
    if (pool.length < ROUND * 2) return;
    const rnd = seeded(`${todayKey()}|${exam.id}|${listLang(exam.id) === 'hindi' ? 'hi|' : ''}${seed}${year ? `|${year}` : ''}`); const pick = new Set<string>();
    for (let i = 0; i < 400 && pick.size < ROUND + 6; i++) pick.add(pool[Math.floor(rnd() * pool.length)]);   // a few spare, in case one has no answer key
    out.push({ exam, who: who + tail, label: label + tail, keys: mine.map((c) => c.key), ids: [...pick], of });
  };
  const classes = [...new Set(chapters.map((c) => c.cls))].filter((c): c is number => c != null).sort();
  if (classes.length) for (const cls of classes) make(`Class ${cls}`, `Class ${cls} × ${exam.name}`, chapters.filter((c) => c.cls === cls), String(cls));
  else {
    make('All subjects', exam.name, chapters, 'all');
    const size = (sid: string) => chapters.filter((c) => c.s === sid).reduce((n, c) => n + idsOf(c.s, c.c).length, 0);
    for (const s of exam.subjects.filter((x) => x.id !== 'mixed').sort((a, b) => size(b.id) - size(a.id)).slice(0, 7)) make(s.name, `${s.name} × ${exam.name}`, chapters.filter((c) => c.s === s.id), s.id);
  }
  return out;
}

/** Time left until midnight, when the next round opens. */
function Countdown() {
  const left = () => { const n = new Date(); return Math.max(0, Math.floor((new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1).getTime() - n.getTime()) / 1000)); };
  const [s, set] = useState(left); useEffect(() => { const t = setInterval(() => set(left()), 1000); return () => clearInterval(t); }, []);
  const p = (x: number) => String(x).padStart(2, '0'); return <b role="timer">{p(Math.floor(s / 3600))}:{p(Math.floor(s / 60) % 60)}:{p(s % 60)}</b>;
}

export function Party() {
  const nav = useNavigate(); const today = todayKey();
  const [examId, setExamId] = useStore<string>('room:exam', 'jee-main');
  const exam = getExam(examId) && examHasContent(getExam(examId)!) ? getExam(examId)! : getExam('jee-main')!;
  const [savedYear, setYear] = useStore<number>('party:year', 0); const year = yearChoices(exam.id, ROUND * 2).some((y) => y.year === savedYear) ? savedYear : 0;
  const all = rounds(exam, year);
  const site = siteSummary();
  const popular = liveExams().sort((a, b) => (site.exams[b.id]?.total ?? 0) - (site.exams[a.id]?.total ?? 0)).slice(0, 10);
  const mine = history().filter((r) => r.title.startsWith(TAG) && !r.inProgress);
  const best = (label: string) => mine.filter((r) => r.title.startsWith(`${TAG} · ${label} · `)).sort((a, b) => b.marks - a.marks || a.timeTaken - b.timeTaken)[0];
  const playedToday = (label: string) => mine.some((r) => r.title === `${TAG} · ${label} · ${today}`);
  const start = async (r: Round) => {
    const qs = (await ready(() => getQuestions(r.ids))).filter(isGradable).slice(0, ROUND);
    if (qs.length < ROUND) { toast('Not enough questions for this round yet.'); return; }
    const id = createCustomTest({ id: '', name: `${TAG} · ${r.label} · ${today}`, examId: r.exam.id, chapters: r.keys, topics: [], pool: 'all', difficulty: { easy: true, moderate: true, hard: true }, yearFrom: 0, yearTo: 9999, count: ROUND, savedAt: 0 }, qs);
    nav(`/pyq-party/test/${id}`);
  };
  const board = [...mine].sort((a, b) => b.marks / (b.maxMarks || 1) - a.marks / (a.maxMarks || 1) || a.timeTaken - b.timeTaken).slice(0, 10);
  // Display only (no new data): today's progress for the hero, and a saved round's title split into its name and its day.
  // Everything that invites a student in is true and theirs: today's chapters, their own best, their own week.
  const names = new Map<string, string>(exam.subjects.flatMap((x) => x.units.flatMap((u) => u.chapters.map((c) => [`${x.id}/${c.id}`, c.name] as const))));
  const inside = all[0] ? [...new Set(all[0].ids.slice(0, ROUND).map((id) => names.get(all[0].of.get(id) ?? '')).filter((x): x is string => !!x))] : [];
  const toBeat = all[0] && best(all[0].label);
  const playedOn = new Set(mine.map((r) => r.title.slice(r.title.lastIndexOf(' · ') + 3)));
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(Date.now() - (6 - i) * 86400000); return { key: todayKey(d), label: 'SMTWTFS'[d.getDay()], on: playedOn.has(todayKey(d)), now: i === 6 }; });
  let run = 0; for (let i = 0; i < 400; i++) { if (playedOn.has(todayKey(new Date(Date.now() - i * 86400000)))) run++; else if (i > 0) break; }
  const dare = `${toBeat ? `I got ${toBeat.marks}/${toBeat.maxMarks} in` : 'Join me in'} the ${exam.name} PYQ Party. Ten questions, same for everyone today. Can you beat me? https://yespyq.com/pyq-party`;
  const dayLabel = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  const parts = (title: string) => { const t = title.replace(`${TAG} · `, ''); const cut = t.lastIndexOf(' · '); const day = cut > 0 ? t.slice(cut + 3) : ''; const d = /^\d{4}-\d{2}-\d{2}$/.test(day) ? new Date(`${day}T00:00:00`) : null; return { name: cut > 0 ? t.slice(0, cut) : t, day: d ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : day }; };
  return (
    <div className="party">
      <header className="party-hero">
        <div className="party-hero-main"><Meta {...T.page.party} /><h1 className="party-logo-h"><PartyLogo /></h1>
          <h2 className="party-sub">{toBeat ? `Your best is ${toBeat.marks}/${toBeat.maxMarks}. Beat it today.` : `Ten ${exam.name} questions. Can you get all ten?`}</h2>
          {inside.length > 0 && <p className="party-inside"><span>In today’s round</span>{inside.slice(0, 5).map((c) => <b key={c}>{c}</b>)}{inside.length > 5 && <b>+{inside.length - 5} more</b>}</p>}
          <div className="party-cta">{all[0] && <button className="btn party-play" onClick={() => start(all[0])}><Icon name="play" />{playedToday(all[0].label) ? 'Play again' : "Play today's round"}</button>}
            <a className="btn party-dare" href={`https://wa.me/?text=${encodeURIComponent(dare)}`} target="_blank" rel="noreferrer">Challenge a friend</a></div>
          <p className="party-fine">About {fmtDur(ROUND * (exam.secondsPerQuestion ?? 120))} · no sign-up · everyone gets the same ten</p></div>
        {all.length > 0 && (
          <div className="party-today">
            <span className="party-today-day">{dayLabel}</span>
            <span className="party-clock"><i>New round in</i><Countdown /></span>
            <span className="party-week" aria-label="Days you played this week">{week.map((d) => <i key={d.key} className={`${d.on ? 'on' : ''}${d.now ? ' now' : ''}`}>{d.on ? <Icon name="check" size={13} /> : d.label}</i>)}</span>
            <span className="party-today-label">{run > 0 ? `${run}-day streak${week[6].on ? '' : '. Play today to keep it.'}` : 'Play today to start a streak.'}</span>
          </div>
        )}
      </header>
      <LiveStrip />
      <ul className="party-trust">
        <li><b>{(site.exams[exam.id]?.total ?? 0).toLocaleString('en-IN')}</b>{exam.name} questions to draw from</li>
        {site.exams[exam.id]?.minYear && !isPracticeSet(exam) ? <li><b>{site.exams[exam.id].minYear} to {site.exams[exam.id].maxYear}</b>real past papers</li> : <li><b>{all.length}</b>rounds a day</li>}
        <li><b>Instant</b>score and answers when you finish</li>
      </ul>
      <div className="party-pick" role="group" aria-label="Rounds for"><span>Rounds for</span><div className="party-pick-list">{popular.map((e) => <button key={e.id} className={e.id === exam.id ? 'on' : ''} aria-pressed={e.id === exam.id} onClick={() => setExamId(e.id)}>{e.name}</button>)}{!popular.some((e) => e.id === exam.id) && <button className="on" aria-pressed="true">{exam.name}</button>}</div><i>More exams in the picker at the top</i></div>
      <div className="list-tools"><LangSelect examId={exam.id} /><YearSelect examId={exam.id} value={year} onChange={setYear} /></div>
      {all.length === 0 && <p className="muted party-none">{exam.name} does not have enough questions for a daily round yet. Pick another exam above.</p>}
      <PassStrip place="party" text="Play every round, any year" />
      {all[0] && <StudentBoard key={all[0].label} round={all[0].label} label={all[0].who} day={today} mine={mine.filter((r) => r.title === `${TAG} · ${all[0].label} · ${today}`).sort((a, b) => a.date - b.date)[0]} />}
      <section className="card party-board">
        <div className="party-board-head"><h2>Your leaderboard</h2><span className="muted small">Your own rounds on this device. {apiReady ? '' : 'A board across all students is coming with sign-in.'}</span></div>
        {board.length ? (
          <table className="party-table">
            <thead><tr><th scope="col" className="c-rank">Rank</th><th scope="col" className="c-round">Round</th><th scope="col" className="c-score">Score</th><th scope="col" className="c-time">Time</th></tr></thead>
            <tbody>
              {board.map((r, i) => { const t = parts(r.title); return (
                <tr key={r.key} className={i < 3 ? `top top-${i + 1}` : ''}>
                  <td className="c-rank"><b className="rank">{i + 1}</b></td>
                  <td className="c-round"><span className="who">{t.name}</span><span className="when">{t.day}<span className="t-inline">{t.day ? ' · ' : ''}{fmtDur(r.timeTaken)}</span></span></td>
                  <td className="c-score"><span className="score">{r.marks}/{r.maxMarks}</span><span className="party-bar" aria-hidden="true"><span style={{ width: `${Math.max(0, Math.min(100, Math.round((r.marks / (r.maxMarks || 1)) * 100)))}%` }} /></span></td>
                  <td className="c-time">{fmtDur(r.timeTaken)}</td>
                </tr>
              ); })}
            </tbody>
          </table>
        ) : (
          <div className="party-empty"><span className="party-podium" aria-hidden="true"><i>2</i><i>1</i><i>3</i></span><p className="muted">Play a round and your score lands here.</p></div>
        )}
      </section>
      <h2 className="party-h">Today’s rounds</h2>
      <div className="party-grid">
        {all.map((r) => { const b = best(r.label); const done = playedToday(r.label); return (
          <article key={r.label} className={`party-card ${done ? 'done' : ''}`}>
            <div className="party-top"><ExamLogo exam={r.exam} size={44} className="ready" /><div><b>{r.who}</b><span>{r.exam.name}</span></div>{done && <span className="party-done"><Icon name="check" size={13} />Played today</span>}</div>
            <div className="party-stats">
              <span><b>{ROUND}</b><i><Icon name="list" size={12} />questions</i></span>
              <span><b>{fmtDur(ROUND * (r.exam.secondsPerQuestion ?? 120))}</b><i><Icon name="clock" size={12} />time</i></span>
              <span className={b ? 'best' : 'none'}><b>{b ? `${b.marks}/${b.maxMarks}` : '–'}</b><i>{b ? 'Your best' : 'No score yet'}</i></span>
            </div>
            <button className={`btn ${done ? '' : 'primary'}`} onClick={() => start(r)}><Icon name="play" />{done ? 'Play again' : "Play today's round"}</button>
          </article>
        ); })}
      </div>
    </div>
  );
}
