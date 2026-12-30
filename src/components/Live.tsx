import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiReady, loadBoard, postScore, session, useStats, type BoardRow } from '../lib/live';
import { fmtDur } from '../lib/test';
import { toast } from '../lib/store';
const n = (x: number, one: string, many = one + 's') => <span><b>{x.toLocaleString('en-IN')}</b> {x === 1 ? one : many}</span>;
/** Real counts only: a number appears once there is one to show. */
export function LiveStrip({ papers }: { papers?: boolean }) {
  const s = useStats(); if (!s || !(s.online || s.papersToday || s.playersToday)) return null;
  return <div className="live-strip"><i className="live-dot" />{s.online > 0 && n(s.online, 'student here now', 'students here now')}{papers ? s.papersToday > 0 && n(s.papersToday, 'paper made today', 'papers made today') : s.playersToday > 0 && n(s.playersToday, 'player on today’s board', 'players on today’s board')}</div>;
}
export function StudentBoard({ round, label, day, mine }: { round: string; label: string; day: string; mine?: { marks: number; maxMarks: number; timeTaken: number } }) {
  const [rows, setRows] = useState<BoardRow[] | null>(null); const [photo, setPhoto] = useState(false);
  const load = () => loadBoard(round, day).then(setRows).catch(() => setRows([]));
  useEffect(() => { if (apiReady) load(); }, [round, day]);
  if (!apiReady) return null;
  const post = () => postScore({ round, day, marks: mine!.marks, maxMarks: mine!.maxMarks, time: Math.max(10, Math.round(mine!.timeTaken)), photo }).then(() => { toast('Your score is on the board.'); load(); }).catch((e) => toast(e.message));
  return (
    <section className="card party-board">
      <div className="party-board-head"><h2>Today’s students</h2><span className="muted small">{label} · first try counts</span></div>
      {mine && (session() ? <div className="live-post"><button className="btn primary" onClick={post}>Post my {mine.marks}/{mine.maxMarks}</button><label><input type="checkbox" checked={photo} onChange={(e) => setPhoto(e.target.checked)} /> Show my photo</label></div> : <p className="small"><Link to="/login">Sign in with Google</Link> to put your {mine.marks}/{mine.maxMarks} on this board.</p>)}
      {rows?.length ? <ol className="live-board">{rows.map((r, i) => <li key={i}><b className="rank">{i + 1}</b>{r.picture ? <img src={r.picture} alt="" referrerPolicy="no-referrer" /> : <span className="live-av">{r.name[0]}</span>}<span className="who">{r.name}</span><span className="score">{r.marks}/{r.maxMarks}</span><span className="muted small">{fmtDur(r.time)}</span></li>)}</ol> : <p className="muted">{rows ? 'No one has posted a score yet today. Be the first.' : 'Loading the board…'}</p>}
    </section>
  );
}
