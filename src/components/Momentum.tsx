import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { allQuestions, chapterUrl, getChapter, getExam, getSubject, type Question } from '../data';
import { correctIndexes, isGradable } from '../lib/test';
import { LEVELS, levelOf, recordAnswer, useProgress } from '../lib/progress';
import { RichHtml } from './RichHtml';
import { PaperTag } from './ExamLogo';
import { Icon } from './ui';

export function Ring({ value, max, size = 34, stroke = 4, children }: { value: number; max: number; size?: number; stroke?: number; children?: React.ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, p = Math.min(1, max ? value / max : 0);
  return (
    <span className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}><circle cx={size / 2} cy={size / 2} r={r} className="ring-bg" strokeWidth={stroke} fill="none" /><circle cx={size / 2} cy={size / 2} r={r} className={`ring-fg ${p >= 1 ? 'full' : ''}`} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - p)} transform={`rotate(-90 ${size / 2} ${size / 2})`} /></svg>
      <span className="ring-in">{children}</span>
    </span>
  );
}

/** Header pill: streak, today's goal and XP. Opens a panel that explains each number and where to go next. */
export function MomentumPill() {
  const p = useProgress();
  const [bump, setBump] = useState(false); const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null); const loc = useLocation();
  useEffect(() => { const on = () => { setBump(true); setTimeout(() => setBump(false), 600); }; window.addEventListener('yespyq:xp', on); return () => window.removeEventListener('yespyq:xp', on); }, []);
  useEffect(() => setOpen(false), [loc.pathname, loc.search]);
  useEffect(() => {
    if (!open) return;
    const out = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }; const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', out); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', esc); };
  }, [open]);
  const lv = levelOf(p.xp), left = Math.max(0, p.goal - p.today), solved = Object.values(p.solved), right = solved.filter((x) => x === 'correct').length;
  const top = lv.n >= LEVELS.length;
  return (
    <div className="mo-wrap" ref={box}>
      <button className={`momentum ${bump ? 'bump' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Your progress: ${p.streak} day streak, ${p.today} of ${p.goal} questions today, ${p.xp} XP`}>
        <span className="mo-streak"><Icon name="fire" size={16} /><b>{p.streak}</b></span>
        <Ring value={p.today} max={p.goal} size={28} stroke={3.5}><b>{Math.min(p.today, 99)}</b></Ring>
        <span className="mo-xp"><b>{p.xp}</b> XP</span>
      </button>
      {open && (
        <div className="mo-panel" role="dialog" aria-label="Your progress">
          <div className="mo-row"><span className="mo-i fire"><Icon name="fire" size={20} /></span><span><b>{p.streak ? `${p.streak}-day streak` : 'No streak yet'}</b><i>{left ? `Solve ${left} more today to ${p.streak ? 'keep it' : 'start one'}` : 'Safe for today'}</i></span></div>
          <div className="mo-row"><Ring value={p.today} max={p.goal} size={40} stroke={5}><b>{p.today}</b></Ring><span><b>{p.today} of {p.goal} today</b><i>{left ? 'Your daily goal' : 'Goal done, well played'}</i></span></div>
          <div className="mo-lv"><span><b>Level {lv.n}: {lv.name}</b><i>{top ? `${p.xp} XP` : `${lv.next - lv.into} XP to ${LEVELS[lv.n]}`}</i></span><div className="mo-bar"><span style={{ width: `${top ? 100 : lv.into}%` }} /></div></div>
          <p className="mo-note">+10 XP for a right answer, +3 for trying. {solved.length ? `You have solved ${solved.length}, ${right} right.` : 'Answer one question to get going.'}</p>
          <div className="mo-act"><Link className="btn small primary" to="/room">My progress</Link><Link className="btn small" to="/room/goals">Change goal</Link></div>
        </div>
      )}
    </div>
  );
}

/** "+10 XP" bursts, confetti on a correct answer, and a banner when the daily goal is reached. */
export function XpLayer() {
  const [items, setItems] = useState<{ id: number; gain: number; correct: boolean; goalHit: boolean }[]>([]);
  const n = useRef(0);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent).detail; if (!d.gain && !d.goalHit) return;
      const id = ++n.current; setItems((x) => [...x, { id, ...d }]);
      setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), d.goalHit ? 3800 : 1700);
    };
    window.addEventListener('yespyq:xp', on); return () => window.removeEventListener('yespyq:xp', on);
  }, []);
  return (
    <div className="xp-layer" aria-live="polite">
      {items.map((i) => (
        <div key={i.id} className="xp-item">
          {i.gain > 0 && <span className={`xp-burst ${i.correct ? 'ok' : ''}`}>+{i.gain} XP</span>}
          {i.correct && <span className="confetti">{Array.from({ length: 26 }, (_, k) => <i key={k} style={{ '--a': `${(k / 26) * 360}deg`, '--d': `${70 + (k * 37) % 110}px`, '--c': ['#2f55e0', '#7f9bff', '#14b86a', '#ffb020', '#ff5c7a', '#ffffff'][k % 6] } as React.CSSProperties} />)}</span>}
          {i.goalHit && <span className="goal-hit"><Icon name="fire" size={20} />Daily goal done. Streak saved!</span>}
        </div>
      ))}
    </div>
  );
}

/** Hero quick-fire: one-tap questions, instant feedback, endless "next". The ten-second hook. */
export function QuickFire() {
  const pool = useRef<Question[]>(allQuestions().filter((q) => q.type === 'mcq-single' && isGradable(q) && !q.passage && !(q.images?.length) && (q.options.english?.length ?? 0) === 4));
  const p = useProgress();
  const [idx, setIdx] = useState(() => { const unseen = pool.current.findIndex((q) => !(q.id in p.solved)); return unseen < 0 ? 0 : unseen; });
  const [pick, setPick] = useState<number | null>(null);
  const [run, setRun] = useState(0);
  const q = pool.current[idx % pool.current.length];
  const right = correctIndexes(q)[0];
  const exam = getExam(q.exam), subject = getSubject(exam, q.subject), chapter = getChapter(subject, q.chapter);
  const choose = (i: number) => { if (pick != null) return; setPick(i); const ok = i === right; setRun(ok ? run + 1 : 0); recordAnswer(q.id, ok ? 'correct' : 'wrong'); };
  const next = () => { setPick(null); setIdx(idx + 1); };
  const left = Math.max(0, p.goal - p.today);
  return (
    <div className="quickfire" key={q.id}>
      <div className="qf-head"><span className="qf-live"><i className="live-dot" />Try one now</span><PaperTag q={q} className="qf-paper" />{run >= 2 && <span className="qf-run"><Icon name="fire" size={14} />{run} in a row</span>}</div>
      <RichHtml html={q.content.english} className="qf-text" />
      <div className="qf-opts">
        {q.options.english.map((o, i) => (
          <button key={i} className={`qf-opt ${pick != null ? (i === right ? 'right' : i === pick ? 'wrong' : 'dim') : ''}`} onClick={() => choose(i)} disabled={pick != null}>
            <span>{'ABCD'[i]}</span><RichHtml html={o.html} inline />
          </button>
        ))}
      </div>
      {pick == null ? <div className="qf-foot muted">One tap to answer · no sign-up · +10 XP if you get it</div> : (
        <div className="qf-foot done">
          <span className={pick === right ? 'ok' : 'no'}>{pick === right ? 'Correct!' : `Answer: ${'ABCD'[right]}`}</span>
          <span className="qf-goal">{left > 0 ? `${left} more to hit today’s goal` : 'Today’s goal done'}</span>
          {exam && subject && chapter && <Link to={chapterUrl(exam, subject.id, chapter.id)} className="qf-link">More {chapter.name}</Link>}
          <button className="qf-next" onClick={next} autoFocus>Next question →</button>
        </div>
      )}
    </div>
  );
}
