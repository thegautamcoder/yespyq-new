import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import {
  BANDS, BAND_NAME, BAND_RULE, DIFF_NAME, KIND_HELP, KIND_NAME, OUTCOMES, OUTCOME_NAME, TYPE_NAME, agg, attemptKind, booster, fmtMin,
  getAttempt, groupBy, movement, pct, speedBand, verdict,
  type ADifficulty, type AOutcome, type AQuestion, type AType, type AttemptData, type AttemptKind,
} from '../../data/analysis';
import { getExam, getGroups, examsOfGroup, getQuestion } from '../../data';
import { ExamLogo, photoStyle } from '../../components/ExamLogo';
import { Icon, Modal } from '../../components/ui';
import { RichHtml } from '../../components/RichHtml';
import { CountUp, Reveal } from '../../components/motion';
import './analysis.css';

const VIEWS = [
  { id: 'overview', name: 'Overview', icon: 'home' }, { id: 'performance', name: 'Performance', icon: 'chart' },
  { id: 'score-booster', name: 'Score Booster', icon: 'bolt' }, { id: 'attempt', name: 'Attempt', icon: 'target' },
  { id: 'difficulty', name: 'Difficulty', icon: 'fire' }, { id: 'question-type', name: 'Question type', icon: 'list' },
  { id: 'time', name: 'Time', icon: 'clock' }, { id: 'movement', name: 'Movement', icon: 'chevron' }, { id: 'rankers', name: 'Rankers', icon: 'user' },
] as const;
type ViewId = (typeof VIEWS)[number]['id'];
const SUBJ_CLASS = (s: string) => 'an-s-' + s.toLowerCase().replace(/[^a-z]/g, '');
const KINDS = ['perfect', 'overtime', 'wasted', 'confused'] as const;

/* ───────── small building blocks ───────── */
function Stack({ parts, tall }: { parts: { cls: string; value: number; label: string }[]; tall?: boolean }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  return (
    <div className={`an-stack ${tall ? 'tall' : ''}`} role="img" aria-label={parts.map((p) => `${p.label} ${p.value}`).join(', ')}>
      {parts.filter((p) => p.value > 0).map((p) => <span key={p.label} className={p.cls} style={{ width: `${(p.value / total) * 100}%` }} title={`${p.label}: ${p.value}`}>{(p.value / total) > 0.07 ? p.value : ''}</span>)}
    </div>
  );
}
const outcomeParts = (rows: AQuestion[]) => OUTCOMES.map((o) => ({ cls: `an-o-${o}`, value: rows.filter((r) => r.outcome === o).length, label: OUTCOME_NAME[o] }));
function Legend({ items }: { items: { cls: string; label: string }[] }) {
  return <div className="an-legend">{items.map((i) => <span key={i.label}><i className={i.cls} />{i.label}</span>)}</div>;
}
const OutcomeLegend = () => <Legend items={OUTCOMES.map((o) => ({ cls: `an-o-${o}`, label: OUTCOME_NAME[o] }))} />;
function Section({ title, hint, children, right }: { title: string; hint?: string; children: ReactNode; right?: ReactNode }) {
  return <Reveal><section className="card an-section"><div className="an-section-head"><div><h2>{title}</h2>{hint && <p className="muted small">{hint}</p>}</div>{right}</div>{children}</section></Reveal>;
}
/** The one thing worth knowing on this screen, said plainly. */
function Insight({ children, tag = 'What this tells you' }: { children: ReactNode; tag?: string }) {
  return <div className="an-insight"><span className="an-insight-ico"><Icon name="bolt" size={20} /></span><div><span className="an-insight-tag">{tag}</span><p>{children}</p></div></div>;
}
const N = ({ v, d = 0 }: { v: number; d?: number }) => <CountUp value={v} decimals={d} />;
function Bar({ value, max, cls = 'an-fill', label }: { value: number; max: number; cls?: string; label?: string }) {
  return <div className="an-bar" title={label}><span className={cls} style={{ width: `${Math.max(0, Math.min(100, (value / (max || 1)) * 100))}%` }} /></div>;
}
const OutChip = ({ o }: { o: AOutcome }) => <span className={`chip ${o === 'correct' ? 'good' : o === 'wrong' ? 'bad' : o === 'skipped' ? 'warn' : ''}`}>{OUTCOME_NAME[o]}</span>;

function QsModal({ title, rows, onClose }: { title: string; rows: AQuestion[]; onClose: () => void }) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="an-qs">
        {rows.map((q) => {
          const real = getQuestion(q.questionId);
          return (
            <div key={q.n} className="an-q">
              <div className="an-q-head"><b>Q{q.n}</b><OutChip o={q.outcome} /><span className="chip">{DIFF_NAME[q.difficulty]}</span><span className="muted small">{fmtMin(q.timeSpent)} of {fmtMin(q.allotted)} · {q.pctCorrect}% got it right</span></div>
              {real ? <RichHtml html={real.content.english} className="small" /> : <p className="muted small">{q.chapter} · {TYPE_NAME[q.type]}. The question text loads from the test paper.</p>}
            </div>
          );
        })}
      </div>
    </Modal>
  );
}

/** Table of groups (subject, type, difficulty…) with the standard outcome columns. */
function BreakTable({ first, groups, marks = true }: { first: string; groups: { label: ReactNode; rows: AQuestion[] }[]; marks?: boolean }) {
  return (
    <div className="table-wrap an-plain">
      <table className="table">
        <thead><tr><th>{first}</th><th>Questions</th><th>Correct</th><th>Wrong</th><th>Unanswered</th>{marks && <th>Marks</th>}<th>Accuracy</th><th>Time</th><th className="an-wide">Split</th></tr></thead>
        <tbody>
          {groups.map((g, i) => { const a = agg(g.rows); return (
            <tr key={i}><td><b>{g.label}</b></td><td>{a.total}</td><td className="an-good">{a.correct}</td><td className="an-bad">{a.wrong}</td><td>{a.total - a.attempted}</td>{marks && <td><b>{a.marks}</b><span className="muted"> / {a.maxMarks}</span></td>}<td>{a.accuracy}%</td><td>{fmtMin(a.time)}</td><td className="an-wide"><Stack parts={outcomeParts(g.rows)} /></td></tr>
          ); })}
        </tbody>
      </table>
    </div>
  );
}

/* ───────── signature visuals ───────── */
function Dial({ value, max, label }: { value: number; max: number; label: string }) {
  const r = 84, len = Math.PI * r, p = Math.max(0, Math.min(1, value / max));
  return (
    <div className="an-dial">
      <svg viewBox="0 0 200 116" role="img" aria-label={`${value} of ${max}`}>
        <path d="M16 104 A84 84 0 0 1 184 104" className="an-dial-bg" />
        <path d="M16 104 A84 84 0 0 1 184 104" className="an-dial-fg" strokeDasharray={len} strokeDashoffset={len * (1 - p)} />
        {[0.25, 0.5, 0.75].map((t) => { const a = Math.PI * (1 - t); return <line key={t} x1={100 + Math.cos(a) * 70} y1={104 - Math.sin(a) * 70} x2={100 + Math.cos(a) * 62} y2={104 - Math.sin(a) * 62} className="an-dial-tick" />; })}
      </svg>
      <div className="an-dial-num"><b><N v={value} /></b><span>/ {max}</span><i>{label}</i></div>
    </div>
  );
}
/** Every question as one square, grouped by subject: the whole paper at a glance. */
function Waffle({ d, onPick }: { d: AttemptData; onPick?: (q: AQuestion) => void }) {
  return (
    <div className="an-waffle">
      {groupBy(d.questions, (q) => q.subject).map((s) => (
        <div key={s.key} className="an-waffle-row"><span className="an-waffle-label"><i className={SUBJ_CLASS(s.key)} />{s.key}</span>
          <div className="an-waffle-cells">{s.rows.map((q, i) => <button key={q.n} onClick={() => onPick?.(q)} className={`an-o-${q.outcome}`} style={{ animationDelay: `${i * 18}ms` }} title={`Q${q.n} · ${q.chapter} · ${OUTCOME_NAME[q.outcome]}`} aria-label={`Question ${q.n}, ${OUTCOME_NAME[q.outcome]}`} />)}</div>
          <b>{agg(s.rows).marks}</b>
        </div>
      ))}
    </div>
  );
}
function Donut({ parts, center, sub }: { parts: { cls: string; value: number; label: string }[]; center: ReactNode; sub: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1, r = 70, c = 2 * Math.PI * r;
  let off = 0;
  return (
    <div className="an-donut">
      <svg viewBox="0 0 180 180" role="img" aria-label={parts.map((p) => `${p.label} ${p.value}`).join(', ')}>
        {parts.map((p) => { const len = (p.value / total) * c; const el = <circle key={p.label} cx="90" cy="90" r={r} className={`an-donut-seg ${p.cls}`} strokeDasharray={`${Math.max(0, len - 3)} ${c}`} strokeDashoffset={-off} transform="rotate(-90 90 90)" />; off += len; return el; })}
      </svg>
      <div className="an-donut-in"><b>{center}</b><span>{sub}</span></div>
    </div>
  );
}

/* ───────── 1. Overview ───────── */
function Overview({ d }: { d: AttemptData }) {
  const all = agg(d.questions);
  const v = verdict(pct(all.marks, all.maxMarks));
  const subjects = groupBy(d.questions, (q) => q.subject);
  const p = d.prediction.percentile;
  const lo = Math.floor(p.min - 3), hi = 100;
  const pos = (x: number) => `${((x - lo) / (hi - lo)) * 100}%`;
  const tOn = (os: AOutcome[]) => d.questions.filter((q) => os.includes(q.outcome)).reduce((s, q) => s + q.timeSpent, 0);
  const ranked = subjects.map((s) => ({ k: s.key, a: agg(s.rows) })).sort((x, y) => y.a.marks - x.a.marks);
  const best = ranked[0], worst = ranked[ranked.length - 1];
  const unopened = worst.a.notVisited + worst.a.notAttempted;
  const [pick, setPick] = useState<AQuestion | null>(null);
  return (
    <>
      <Insight><b>{best.k}</b> carried this paper with {best.a.marks} of {best.a.maxMarks}. <b>{worst.k}</b> held you back at {worst.a.marks}{unopened ? <>, and {unopened} of its questions got no answer at all — that is a time problem before it is a knowledge problem</> : null}.</Insight>
      <div className="an-ov-hero">
        <div className="an-ov-dial">
          <span className="an-kicker">Your score</span>
          <Dial value={all.marks} max={all.maxMarks} label={v.label} />
          <p className="small">{v.line}</p>
          <span className="an-ov-rank">Rank <b>{d.test.rank.toLocaleString('en-IN')}</b> of {d.test.takers.toLocaleString('en-IN')}</span>
        </div>
        <div className="an-trio">
          {subjects.map((s, i) => { const a = agg(s.rows); const h = Math.max(4, pct(a.marks, a.maxMarks)); return (
            <div key={s.key} className="an-trio-col">
              <b><N v={a.marks} /></b>
              <div className="an-trio-tube"><span className={SUBJ_CLASS(s.key)} style={{ height: `${h}%`, animationDelay: `${i * 120}ms` }} /><em style={{ bottom: `${a.accuracy}%` }} title={`Accuracy ${a.accuracy}%`} /></div>
              <span className="an-trio-name">{s.key}</span>
              <span className="an-trio-sub">{a.accuracy}% accurate · {a.attempted}/{a.total}</span>
              {s.key === best.k && <span className="an-trio-tag good">Strongest</span>}{s.key === worst.k && <span className="an-trio-tag bad">Fix first</span>}
            </div>
          ); })}
          <span className="an-trio-note">Column = marks out of {subjects[0] ? agg(subjects[0].rows).maxMarks : 100}. The tick is your accuracy.</span>
        </div>
      </div>
      <Section title="The whole paper at a glance" hint="One square per question. Hover or tap a square to see which question it was." right={<OutcomeLegend />}>
        <Waffle d={d} onPick={setPick} />
        <div className="an-tally">
          <span className="good"><b><N v={all.correct} /></b>correct<i>+{all.correct * d.test.marking.correct}</i></span>
          <span className="bad"><b><N v={all.wrong} /></b>wrong<i>{all.negative}</i></span>
          <span><b><N v={all.skipped} /></b>skipped</span><span><b><N v={all.notAttempted} /></b>left blank</span><span><b><N v={all.notVisited} /></b>never opened</span>
        </div>
        {pick && <QsModal title={`Q${pick.n} · ${pick.chapter}`} rows={[pick]} onClose={() => setPick(null)} />}
      </Section>
      <Section title="Predicted percentile and rank" hint="Where a score like this would have landed in the real exam.">
        <div className="an-pred">
          <div className="an-range">
            <div className="an-range-track"><span className="an-range-band" style={{ left: pos(p.min), width: `calc(${pos(p.max)} - ${pos(p.min)})` }} /><span className="an-range-dot" style={{ left: pos(p.expected) }} /></div>
            <div className="an-range-labels">
              <span style={{ left: pos(p.min) }}><b>{p.min}</b>minimum</span><span className="mid" style={{ left: pos(p.expected) }}><b><N v={p.expected} d={1} /></b>expected</span><span style={{ left: pos(p.max) }}><b>{p.max}</b>maximum</span>
            </div>
          </div>
          <div className="tile an-rank"><i>Likely rank range</i><b>{d.prediction.rank.min.toLocaleString('en-IN')} – {d.prediction.rank.max.toLocaleString('en-IN')}</b><span className="muted small">among about {(d.prediction.candidates / 100000).toFixed(0)} lakh candidates</span></div>
        </div>
        <p className="muted small an-source"><b>Source:</b> {d.prediction.source}</p>
      </Section>
      <Section title="Section-wise summary" right={<OutcomeLegend />}>
        <BreakTable first="Section" groups={[...subjects.map((s) => ({ label: s.key, rows: s.rows })), { label: 'Total', rows: d.questions }]} />
      </Section>
      <Section title="Time management" hint={`${fmtMin(all.time)} used of ${fmtMin(d.test.durationSec)}. An even split would be ${fmtMin(d.test.durationSec / subjects.length)} per section.`}>
        <div className="an-two">
          <div>
            <h3 className="an-h3">Where the time went</h3>
            {subjects.map((s) => { const a = agg(s.rows); return <div key={s.key} className="an-row"><span>{s.key}</span><Bar value={a.time} max={d.test.durationSec / 2} cls={SUBJ_CLASS(s.key)} /><b>{fmtMin(a.time)}</b></div>; })}
          </div>
          <div>
            <h3 className="an-h3">What it bought</h3>
            <Stack tall parts={[{ cls: 'an-o-correct', value: Math.round(tOn(['correct']) / 60), label: 'Minutes on correct answers' }, { cls: 'an-o-wrong', value: Math.round(tOn(['wrong']) / 60), label: 'Minutes on wrong answers' }, { cls: 'an-o-not-attempted', value: Math.round(tOn(['skipped', 'not-attempted']) / 60), label: 'Minutes on unanswered questions' }]} />
            <Legend items={[{ cls: 'an-o-correct', label: `Correct answers · ${fmtMin(tOn(['correct']))}` }, { cls: 'an-o-wrong', label: `Wrong answers · ${fmtMin(tOn(['wrong']))}` }, { cls: 'an-o-not-attempted', label: `Unanswered · ${fmtMin(tOn(['skipped', 'not-attempted']))}` }]} />
            <p className="muted small">Average of {fmtMin(all.time / (all.total - all.notVisited))} on each question you opened.</p>
          </div>
        </div>
      </Section>
    </>
  );
}

/* ───────── 2. Performance ───────── */
function Performance({ d }: { d: AttemptData }) {
  const [asPct, setAsPct] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({ Physics: true, 'Physics/Mechanics': true });
  const [view, setView] = useState<{ title: string; rows: AQuestion[] } | null>(null);
  const toggle = (k: string) => setOpen((o) => ({ ...o, [k]: !o[k] }));
  const cell = (n: number, total: number) => (asPct ? `${pct(n, total)}%` : n);
  const row = (label: ReactNode, rows: AQuestion[], level: number, key: string, expandable: boolean) => {
    const a = agg(rows);
    const over = a.time > a.allotted;
    return (
      <tr key={key} className={`an-l${level}`}>
        <td>{expandable ? <button className="an-tree" onClick={() => toggle(key)} aria-expanded={!!open[key]}><Icon name={open[key] ? 'down' : 'chevron'} size={14} />{label}</button> : <span className="an-leaf">{label}</span>}</td>
        <td>{a.total}</td><td className="an-good">{cell(a.correct, a.total)}</td><td className="an-bad">{cell(a.wrong, a.total)}</td><td>{cell(a.skipped, a.total)}</td><td>{cell(a.notAttempted, a.total)}</td><td>{cell(a.notVisited, a.total)}</td>
        <td>{a.attempted ? a.accuracy + '%' : '—'}</td>
        <td title={`${fmtMin(a.time)} of ${fmtMin(a.allotted)}`}><span className={over ? 'an-bad' : ''}>{Math.round(a.time / 60)}m</span><span className="muted"> / {Math.round(a.allotted / 60)}m</span></td>
        <td><button className="btn small" onClick={() => setView({ title: `${typeof label === 'string' ? label : key.split('/').pop()} · ${rows.length} questions`, rows })}>View Qs</button></td>
      </tr>
    );
  };
  const chapters = groupBy(d.questions, (q) => q.chapter).map((c) => ({ k: c.key, a: agg(c.rows) }));
  const leak = [...chapters].sort((x, y) => (y.a.maxMarks - y.a.marks) - (x.a.maxMarks - x.a.marks) || x.a.marks - y.a.marks)[0];
  const strong = [...chapters].filter((c) => c.a.attempted >= 2).sort((x, y) => y.a.marks / y.a.maxMarks - x.a.marks / x.a.maxMarks)[0];
  return (
    <>
    <Insight><b>{leak.k}</b> is your biggest leak: {String(leak.a.marks).replace('-', '−')} of {leak.a.maxMarks} marks from {leak.a.total} questions. {strong && <>Your safest ground is <b>{strong.k}</b> ({strong.a.correct} of {strong.a.total} correct) — revise the first, bank the second.</>}</Insight>
    <Section title="Chapter heat map" hint="Each strip is one chapter; each cell is one question, in paper order. Long red or grey strips are where the marks leaked." right={<OutcomeLegend />}>
      <div className="an-heat">
        {groupBy(d.questions, (q) => q.subject).map((s) => (
          <div key={s.key} className="an-heat-subject">
            <div className="an-heat-head"><i className={SUBJ_CLASS(s.key)} />{s.key}<span>{agg(s.rows).marks} / {agg(s.rows).maxMarks}</span></div>
            {groupBy(s.rows, (q) => q.chapter).map((c) => { const a = agg(c.rows); return (
              <button key={c.key} className="an-heat-row" onClick={() => setView({ title: `${c.key} · ${c.rows.length} questions`, rows: c.rows })}>
                <span className="an-heat-name">{c.key}</span>
                <span className="an-heat-cells">{c.rows.map((q) => <i key={q.n} className={`an-o-${q.outcome}`} title={`Q${q.n} · ${OUTCOME_NAME[q.outcome]}`} />)}</span>
                <b className={a.marks < 0 ? 'an-bad' : a.marks === a.maxMarks ? 'an-good' : ''}>{String(a.marks).replace('-', '−')}<span className="muted">/{a.maxMarks}</span></b>
              </button>
            ); })}
          </div>
        ))}
      </div>
    </Section>
    <Section title="Subject, unit and chapter" hint="Open a subject to see its units, and a unit to see its chapters. Time is shown against the ideal time for those questions."
      right={<div className="seg"><button className={!asPct ? 'on' : ''} onClick={() => setAsPct(false)}>Counts</button><button className={asPct ? 'on' : ''} onClick={() => setAsPct(true)}>Percentage</button></div>}>
      <div className="table-wrap an-plain">
        <table className="table an-perf">
          <thead><tr><th>Subject / unit / chapter</th><th>Qs</th><th>Correct</th><th>Wrong</th><th>Skipped</th><th>Not attempted</th><th>Not visited</th><th>Accuracy</th><th>Time vs allotted</th><th /></tr></thead>
          <tbody>
            {groupBy(d.questions, (q) => q.subject).map((s) => (
              <Fragment key={s.key}>
                {row(s.key, s.rows, 0, s.key, true)}
                {open[s.key] && groupBy(s.rows, (q) => q.unit).map((u) => (
                  <Fragment key={u.key}>
                    {row(u.key, u.rows, 1, `${s.key}/${u.key}`, true)}
                    {open[`${s.key}/${u.key}`] && groupBy(u.rows, (q) => q.chapter).map((c) => row(c.key, c.rows, 2, `${s.key}/${u.key}/${c.key}`, false))}
                  </Fragment>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {view && <QsModal title={view.title} rows={view.rows} onClose={() => setView(null)} />}
    </Section>
    </>
  );
}

/* ───────── 3. Score Booster ───────── */
function Booster({ d }: { d: AttemptData }) {
  const b = booster(d);
  const max = d.questions.length * d.test.marking.correct;
  const buckets = [
    { name: 'Silly mistakes', n: b.silly.length, marks: b.lost.silly, tone: 'bad', help: 'Wrong answers on questions most test-takers got right. Each one cost the marks you missed plus the penalty.' },
    { name: 'Easy skips', n: b.easySkips.length, marks: b.lost.easySkips, tone: 'warn', help: 'Questions most test-takers got right that you left unanswered.' },
    { name: 'Risky guesses', n: b.risky.length, marks: b.lost.risky, tone: 'mark', help: 'Quick wrong answers on tough questions. Leaving them blank would have saved the penalty.' },
  ];
  return (
    <>
      <Insight tag="Fix these first">You lost <b>{b.lost.silly + b.lost.easySkips} marks</b> on {b.silly.length + b.easySkips.length} questions that most students got right. Nothing new to learn here — win those back and {b.score} becomes <b>{b.reach}</b>.</Insight>
      <div className="an-stairs" role="img" aria-label={`From ${b.score} to ${b.reach} marks`}>
        {(() => { let run = b.score; const steps = [{ name: 'Your score', add: 0, cls: 'base', note: 'today' }, { name: 'Silly mistakes', add: b.lost.silly, cls: 'bad', note: `${b.silly.length} questions` }, { name: 'Easy skips', add: b.lost.easySkips, cls: 'warn', note: `${b.easySkips.length} questions` }, { name: 'Risky guesses', add: b.lost.risky, cls: 'mark', note: `${b.risky.length} questions` }];
          const top = b.reach * 1.08;
          return [...steps.map((st, i) => { const from = run; run += st.add; return (
            <div key={st.name} className={`an-stair ${st.cls}`} style={{ animationDelay: `${i * 140}ms` }}>
              <span className="an-stair-val">{i === 0 ? <N v={run} /> : <>+{st.add}</>}</span>
              <div className="an-stair-col"><span className="an-stair-add" style={{ height: `${(st.add / top) * 100}%` }} /><span className="an-stair-base" style={{ height: `${(from / top) * 100}%` }} /></div>
              <b>{st.name}</b><i>{st.note}</i>
            </div>
          ); }), (
            <div key="reach" className="an-stair reach" style={{ animationDelay: '560ms' }}>
              <span className="an-stair-val"><N v={b.reach} /></span>
              <div className="an-stair-col"><span className="an-stair-base" style={{ height: `${(b.reach / top) * 100}%` }} /></div>
              <b>Within reach</b><i>+{b.reach - b.score} with no new syllabus</i>
            </div>
          )]; })()}
        <span className="an-stairs-max">out of {max}</span>
      </div>
      <div className="an-buckets">
        {buckets.map((k) => <div key={k.name} className={`card an-bucket ${k.tone}`}><i>{k.name}</i><b>{k.marks ? <CountUp value={k.marks} prefix="−" /> : '0'}</b><span className="small">{k.n} question{k.n === 1 ? '' : 's'}</span><p className="muted small">{k.help}</p></div>)}
        <div className="card an-bucket"><i>Negative marks</i><b>{b.negative}</b><span className="small">{agg(d.questions).wrong} wrong answers</span><p className="muted small">Total penalty in this paper. It is already counted inside the three groups where it applies.</p></div>
      </div>
      <Section title="Fix these first" hint="Sorted by how many test-takers got them right. The higher the number, the more avoidable the loss.">
        <div className="an-fix">
          {b.fix.map((q) => (
            <div key={q.n} className="an-fix-row">
              <b className="an-fix-n">Q{q.n}</b>
              <div className="an-fix-main"><span>{q.chapter}</span><span className="muted small">{q.subject} · {DIFF_NAME[q.difficulty]} · {TYPE_NAME[q.type]} · you spent {fmtMin(q.timeSpent)}</span></div>
              <OutChip o={q.outcome} />
              <div className="an-fix-pct"><Bar value={q.pctCorrect} max={100} /><span><b>{q.pctCorrect}%</b> got it right</span></div>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}

/* ───────── 4. Attempt ───────── */
function Attempt({ d }: { d: AttemptData }) {
  const [by, setBy] = useState<'subject' | 'type' | 'difficulty'>('subject');
  const kinds = useMemo(() => d.questions.map((q) => ({ q, k: attemptKind(q) })), [d]);
  const count = (k: AttemptKind, rows = kinds) => rows.filter((x) => x.k === k).length;
  const keyOf = (q: AQuestion) => (by === 'subject' ? q.subject : by === 'type' ? TYPE_NAME[q.type] : DIFF_NAME[q.difficulty]);
  const groups = groupBy(d.questions, keyOf);
  const perfect = count('perfect'), correct = agg(d.questions).correct;
  const wastedT = kinds.filter((x) => x.k === 'wasted').reduce((s, x) => s + x.q.timeSpent, 0);
  return (
    <>
      <Insight><b>{perfect} of your {correct} correct answers</b> came inside the ideal time — that part of your game is exam-ready. But {count('wasted')} questions soaked up <b>{fmtMin(wastedT)}</b> and gave nothing back; learning to walk away sooner is your cheapest gain.</Insight>
      <div className="an-quad-wrap">
        <span className="an-quad-y">result →</span>
        <div className="an-quad">
          {(['overtime', 'perfect', 'confused', 'wasted'] as const).map((k) => { const rows = kinds.filter((x) => x.k === k); return (
            <div key={k} className={`an-quad-cell an-k-${k}`}>
              <div className="an-quad-head"><i>{KIND_NAME[k]}</i><b><N v={rows.length} /></b><span>{fmtMin(rows.reduce((s, x) => s + x.q.timeSpent, 0))}</span></div>
              <div className="an-quad-dots">{rows.map((x, i) => <u key={x.q.n} style={{ animationDelay: `${i * 30}ms` }} title={`Q${x.q.n} · ${x.q.chapter} · ${fmtMin(x.q.timeSpent)}`}>{x.q.n}</u>)}</div>
              <p>{KIND_HELP[k]}</p>
            </div>
          ); })}
        </div>
        <span className="an-quad-x">← slower · faster →</span>
      </div>
      <Section title="How your attempts split" hint="Every opened question gets one label. Questions answered plainly wrong or skipped quickly are left unlabelled."
        right={<div className="seg">{(['subject', 'type', 'difficulty'] as const).map((x) => <button key={x} className={by === x ? 'on' : ''} onClick={() => setBy(x)}>By {x}</button>)}</div>}>
        <Legend items={[...KINDS.map((k) => ({ cls: `an-k-${k}`, label: KIND_NAME[k] })), { cls: 'an-k-none', label: 'Other' }]} />
        {groups.map((g) => { const rows = kinds.filter((x) => keyOf(x.q) === g.key); return (
          <div key={g.key} className="an-row wide"><span>{g.key}</span><Stack tall parts={[...KINDS.map((k) => ({ cls: `an-k-${k}`, value: count(k, rows), label: KIND_NAME[k] })), { cls: 'an-k-none', value: count('none', rows), label: 'Other' }]} /><b>{rows.length}</b></div>
        ); })}
        <div className="table-wrap an-plain an-gap">
          <table className="table"><thead><tr><th>{by[0].toUpperCase() + by.slice(1)}</th>{KINDS.map((k) => <th key={k}>{KIND_NAME[k]}</th>)}<th>Other</th><th>Total</th></tr></thead>
            <tbody>{groups.map((g) => { const rows = kinds.filter((x) => keyOf(x.q) === g.key); return <tr key={g.key}><td><b>{g.key}</b></td>{KINDS.map((k) => <td key={k}>{count(k, rows)}</td>)}<td>{count('none', rows)}</td><td>{rows.length}</td></tr>; })}</tbody>
          </table>
        </div>
      </Section>
    </>
  );
}

/* ───────── 5 + 6. Difficulty and question type ───────── */
function Split<K extends string>({ d, keys, names, of, title, hint, first, insight, visual }: { visual: 'columns' | 'bars'; insight: ReactNode; d: AttemptData; keys: K[]; names: Record<K, string>; of: (q: AQuestion) => K; title: string; hint: string; first: string }) {
  const groups = keys.map((k) => ({ k, rows: d.questions.filter((q) => of(q) === k) })).filter((g) => g.rows.length);
  return (
    <>
      <Insight>{insight}</Insight>
      {visual === 'columns' ? (
        <div className="an-cols">
          {groups.map((g, gi) => { const a = agg(g.rows); const maxN = Math.max(...groups.map((x) => x.rows.length)); return (
            <div key={g.k} className={`an-col an-col-${gi}`}>
              <div className="an-col-top"><b><N v={a.marks} /></b><span>/ {a.maxMarks}</span></div>
              <div className="an-col-stack" style={{ height: `${(g.rows.length / maxN) * 100}%` }}>
                {OUTCOMES.map((o) => { const n = g.rows.filter((r) => r.outcome === o).length; return n ? <span key={o} className={`an-o-${o}`} style={{ flex: n }} title={`${OUTCOME_NAME[o]}: ${n}`}>{n}</span> : null; })}
              </div>
              <h3>{names[g.k]}</h3>
              <div className="an-col-facts"><span><b>{a.accuracy}%</b>accuracy</span><span><b>{a.attempted}/{a.total}</b>attempted</span><span><b>{fmtMin(a.time / (a.total - a.notVisited || 1))}</b>avg time</span></div>
            </div>
          ); })}
        </div>
      ) : (
        <div className="card an-vs">
          {([['Marks won', (a: ReturnType<typeof agg>) => pct(Math.max(0, a.marks), a.maxMarks)], ['Accuracy', (a: ReturnType<typeof agg>) => a.accuracy], ['Attempted', (a: ReturnType<typeof agg>) => pct(a.attempted, a.total)]] as const).map(([label, f]) => (
            <div key={label} className="an-vs-block">
              <h3>{label}</h3>
              {groups.map((g, gi) => { const a = agg(g.rows); const val = f(a); return (
                <div key={g.k} className="an-vs-row"><span>{names[g.k]}</span><div className="an-vs-track"><span className={`an-vs-fill an-vs-${gi}`} style={{ width: `${Math.max(2, val)}%`, animationDelay: `${gi * 100}ms` }} /></div><b>{val}%</b></div>
              ); })}
            </div>
          ))}
          <div className="an-vs-cards">{groups.map((g, gi) => { const a = agg(g.rows); return <div key={g.k} className={`an-vs-card an-vs-${gi}`}><i>{names[g.k]}</i><b><N v={a.marks} /><span> / {a.maxMarks}</span></b><span>{a.total} questions · {fmtMin(a.time / (a.total - a.notVisited || 1))} each</span></div>; })}</div>
        </div>
      )}
      <Section title={title} hint={hint} right={<OutcomeLegend />}>
        <BreakTable first={first} groups={groups.map((g) => ({ label: names[g.k], rows: g.rows }))} />
        <h3 className="an-h3 an-gap">By subject</h3>
        <div className="table-wrap an-plain">
          <table className="table"><thead><tr><th>Subject</th>{groups.map((g) => <th key={g.k}>{names[g.k]}</th>)}</tr></thead>
            <tbody>{groupBy(d.questions, (q) => q.subject).map((s) => <tr key={s.key}><td><b>{s.key}</b></td>{groups.map((g) => { const a = agg(s.rows.filter((q) => of(q) === g.k)); return <td key={g.k}>{a.correct}/{a.total} correct<span className="muted"> · {a.accuracy}%</span></td>; })}</tr>)}</tbody>
          </table>
        </div>
      </Section>
    </>
  );
}

/* ───────── 7. Time ───────── */
function Time({ d }: { d: AttemptData }) {
  const all = agg(d.questions);
  const opened = d.questions.filter((q) => q.outcome !== 'not-visited');
  const wasted = d.questions.filter((q) => q.outcome !== 'correct').reduce((s, q) => s + q.timeSpent, 0);
  const bands = BANDS.map((b) => ({ b, rows: d.questions.filter((q) => speedBand(q) === b) }));
  const maxBand = Math.max(...bands.map((x) => x.rows.length), 1);
  const maxT = Math.max(...d.questions.map((q) => Math.max(q.timeSpent, q.allotted)));
  const slowWrong = d.questions.filter((q) => q.outcome === 'wrong' && q.timeSpent > q.allotted * 1.2);
  const tOf = (os: AOutcome[]) => d.questions.filter((q) => os.includes(q.outcome)).reduce((s2, q) => s2 + q.timeSpent, 0);
  return (
    <>
      <Insight><b>{fmtMin(wasted)}</b> — {pct(wasted, all.time)}% of your paper — went to questions that earned nothing, while {all.notVisited} questions were never opened. {slowWrong.length > 0 && <>{slowWrong.length} wrong answers took longer than they deserved: when a question passes its ideal time, mark it and move.</>}</Insight>
      <div className="an-time-hero">
        <Donut center={fmtMin(all.time)} sub={`of ${fmtMin(d.test.durationSec)} used`} parts={[
          { cls: 'an-o-correct', value: tOf(['correct']), label: 'On correct answers' }, { cls: 'an-o-wrong', value: tOf(['wrong']), label: 'On wrong answers' },
          { cls: 'an-o-skipped', value: tOf(['skipped', 'not-attempted']), label: 'On unanswered questions' }, { cls: 'an-o-not-attempted', value: Math.max(0, d.test.durationSec - all.time), label: 'Unused' }]} />
        <div className="an-time-list">
          {[['an-o-correct', 'Earned marks', tOf(['correct']), `${all.correct} correct answers, ${fmtMin(tOf(['correct']) / (all.correct || 1))} each`], ['an-o-wrong', 'Cost marks', tOf(['wrong']), `${all.wrong} wrong answers, ${fmtMin(tOf(['wrong']) / (all.wrong || 1))} each`], ['an-o-skipped', 'Earned nothing', tOf(['skipped', 'not-attempted']), 'time on questions left unanswered'], ['an-o-not-attempted', 'Left on the clock', Math.max(0, d.test.durationSec - all.time), `${all.notVisited} questions never opened`]].map(([cls, name, sec, note]) => (
            <div key={name as string} className="an-time-row"><i className={cls as string} /><span><b>{name}</b><em>{note}</em></span><strong>{fmtMin(sec as number)}</strong></div>
          ))}
          <p className="an-time-avg">Average <b>{fmtMin(all.time / opened.length)}</b> on each of the {opened.length} questions you opened.</p>
        </div>
      </div>
      <Section title="Speed bands" hint="Each answered or attempted question, by how its time compares with the ideal time for its difficulty." right={<Legend items={[{ cls: 'an-o-correct', label: 'Correct' }, { cls: 'an-o-wrong', label: 'Wrong' }, { cls: 'an-o-not-attempted', label: 'Left blank' }]} />}>
        <svg className="an-curve" viewBox="0 0 500 100" preserveAspectRatio="none" aria-hidden="true">
          {(() => { const pts = bands.map((x, i) => [50 + i * 100, 96 - (x.rows.length / maxBand) * 88]); const dd = pts.map((pt, i) => { if (!i) return `M${pt[0]} ${pt[1]}`; const pr = pts[i - 1]; const mx = (pr[0] + pt[0]) / 2; return `C${mx} ${pr[1]} ${mx} ${pt[1]} ${pt[0]} ${pt[1]}`; }).join(' '); return <><path d={`M0 100 L${pts[0][0]} ${pts[0][1]} ${dd.slice(dd.indexOf('C'))} L500 100 Z`} className="an-curve-area" /><path d={dd} className="an-curve-line" /></>; })()}
        </svg>
        <div className="an-bands">
          {bands.map(({ b, rows }) => { const a = agg(rows); return (
            <div key={b} className="an-band">
              <div className="an-band-col" style={{ height: `${(rows.length / maxBand) * 100}%` }}>
                <span className="an-band-n">{rows.length}</span>
                {[['an-o-correct', a.correct], ['an-o-wrong', a.wrong], ['an-o-not-attempted', a.notAttempted]].map(([c, n]) => (n as number) > 0 && <span key={c as string} className={c as string} style={{ flex: n as number }} />)}
              </div>
              <b>{BAND_NAME[b]}</b><span className="muted small">{BAND_RULE[b]}</span><span className="small">{a.attempted ? `${a.accuracy}% accuracy` : '—'}</span>
            </div>
          ); })}
        </div>
      </Section>
      <Section title="Time on every question" hint="Bar height is your time. The tick marks the ideal time for that question." right={<OutcomeLegend />}>
        <div className="an-qtime-scroll">
          <div className="an-qtime">
            {d.questions.map((q) => (
              <div key={q.n} className={`an-qt ${q.n % 25 === 1 && q.n > 1 ? 'gap' : ''}`} title={`Q${q.n} · ${fmtMin(q.timeSpent)} of ${fmtMin(q.allotted)} · ${OUTCOME_NAME[q.outcome]}`}>
                <span className={`an-o-${q.outcome}`} style={{ height: `${Math.max(2, (q.timeSpent / maxT) * 100)}%`, animationDelay: `${q.n * 8}ms` }} />
                <i style={{ bottom: `${(q.allotted / maxT) * 100}%` }} />
                {(q.n % 5 === 0 || q.n === 1) && <em>{q.n}</em>}
              </div>
            ))}
          </div>
        </div>
        <BreakTable first="Section" marks={false} groups={groupBy(d.questions, (q) => q.subject).map((s) => ({ label: s.key, rows: s.rows }))} />
      </Section>
    </>
  );
}

/* ───────── 8. Movement ───────── */
function Movement({ d }: { d: AttemptData }) {
  const m = movement(d);
  const total = d.test.durationSec;
  const subjects = groupBy(d.questions, (q) => q.subject).map((s) => s.key);
  const cells = [...m.order, ...m.unseen];
  const per = 15;
  const rows: number[][] = [];
  for (let i = 0; i < cells.length; i += per) rows.push(cells.slice(i, i + per));
  const changedQ = d.questions.filter((q) => q.answerChanges > 0);
  const changedWrong = changedQ.filter((q) => q.outcome === 'wrong').length;
  return (
    <>
      <Insight>You changed your answer on <b>{changedQ.length} questions</b> and {changedWrong} of them still ended wrong{changedWrong * 2 >= changedQ.length ? ' — second-guessing is costing you, so trust a worked answer' : ' — your second looks are mostly paying off'}. You came back to {m.revisits} questions but never reached {m.unseen.length}: revisit less, open everything once.</Insight>
      <div className="an-tl-hero">
        <div className="an-tl-top"><div><span className="an-kicker">Your three hours, minute by minute</span><h2>Where you were, and when</h2></div><Legend items={[...subjects.map((s) => ({ cls: SUBJ_CLASS(s), label: s })), { cls: 'an-idle', label: 'Unused' }]} /></div>
        <div className="an-timeline big" role="img" aria-label="Timeline of sections across the test">
          {m.segments.map((s, i) => <span key={i} className={SUBJ_CLASS(s.subject)} style={{ width: `${(s.dur / total) * 100}%` }} title={`${s.subject}: ${fmtMin(s.dur)} from ${fmtMin(s.at)}`}>{s.dur / total > 0.04 && <>{s.dur / total > 0.13 && <em>{s.subject} · </em>}{Math.round(s.dur / 60)}m</>}</span>)}
          <span className="an-idle" style={{ width: `${((total - m.used) / total) * 100}%` }} title={`Unused: ${fmtMin(total - m.used)}`} />
        </div>
        <div className="an-axis">{[0, 30, 60, 90, 120, 150, 180].filter((x) => x * 60 <= total).map((x) => <span key={x} style={{ left: `${((x * 60) / total) * 100}%` }}>{x}m</span>)}</div>
        <div className="an-tl-facts">
          <span><b><N v={m.switches} /></b>section switches</span><span><b><N v={m.revisits} /></b>revisits</span><span><b><N v={m.changed} /></b>answers changed<i>across {m.changedQs} questions</i></span><span><b><N v={m.unseen.length} /></b>never opened</span>
        </div>
      </div>
      <Section title="Your path through the paper" hint="Questions in the order you first opened them. Follow the rows left to right, then right to left. A ring means you came back to it; a dot means you changed the answer." right={<OutcomeLegend />}>
        <div className="an-snake">
          {rows.map((r, i) => (
            <div key={i} className={`an-snake-row ${i % 2 ? 'rev' : ''} ${i === rows.length - 1 ? 'last' : ''}`}>
              {r.map((n, j) => { const q = d.questions[n - 1]; return (
                <span key={n} style={{ animationDelay: `${(i * per + j) * 14}ms` }} className={`an-cell an-o-${q.outcome} ${q.visits > 1 ? 'ring' : ''}`} title={`Q${n} · ${q.subject} · ${OUTCOME_NAME[q.outcome]} · ${q.visits} visit${q.visits === 1 ? '' : 's'}`}>
                  <i className={SUBJ_CLASS(q.subject)} />{n}{q.answerChanges > 0 && <u />}
                </span>
              ); })}
            </div>
          ))}
        </div>
        <Legend items={subjects.map((s) => ({ cls: SUBJ_CLASS(s), label: `${s} (top stripe)` }))} />
      </Section>
    </>
  );
}

/* ───────── 9. Rankers ───────── */
function Rankers({ d }: { d: AttemptData }) {
  const [sel, setSel] = useState(1);
  const all = agg(d.questions);
  const subjects = groupBy(d.questions, (q) => q.subject);
  const you = { score: all.marks, accuracy: all.accuracy, timeSec: all.time, correct: all.correct, wrong: all.wrong, subjects: Object.fromEntries(subjects.map((s) => [s.key, agg(s.rows).marks])) };
  const t = d.toppers.find((x) => x.rank === sel) ?? d.toppers[0];
  const cmp = (label: string, a: number, b: number, max: number, fmt: (n: number) => string = String) => (
    <div className="an-cmp-row" key={label}><span className="an-cmp-label">{label}</span><div className="an-cmp-bars"><div><Bar value={a} max={max} /><b>{fmt(a)}</b></div><div><Bar value={b} max={max} cls="an-fill-alt" /><b>{fmt(b)}</b></div></div></div>
  );
  const top = d.toppers[0];
  return (
    <>
      <Insight>The topper attempted {top.correct + top.wrong} questions to your {you.correct + you.wrong} and got only <b>{top.wrong} wrong</b> against your {you.wrong}. The gap of {top.score - you.score} marks is mostly reach and accuracy — not speed: {top.name.split(' ')[0]} used {fmtMin(top.timeSec)}, about the same clock as you.</Insight>
      <div className="an-podium">
        {[d.toppers[1], d.toppers[0], d.toppers[2]].filter(Boolean).map((x) => (
          <button key={x.rank} className={`an-pod an-pod-${x.rank} ${x.rank === sel ? 'sel' : ''}`} onClick={() => setSel(x.rank)} aria-pressed={x.rank === sel}>
            <span className="an-pod-av">{x.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>
            <b>{x.name}</b><span className="an-pod-score"><N v={x.score} /></span><i>{x.accuracy}% · {fmtMin(x.timeSec)}</i>
            <span className="an-pod-block">#{x.rank}</span>
          </button>
        ))}
        <div className="an-pod-you"><span className="an-kicker">You</span><b>{you.score}</b><i>Rank #{d.test.rank.toLocaleString('en-IN')}</i><span>{top.score - you.score} marks behind #1. Tap a podium to compare.</span></div>
      </div>
      <p className="note"><b>First attempt counts.</b> The leaderboard uses only each student’s first attempt at this mock. Retakes are for practice and do not change ranks.</p>
      <Section title="Top scorers" hint={`${d.test.takers.toLocaleString('en-IN')} students have taken ${d.test.name}.`}>
        <div className="table-wrap an-plain">
          <table className="table">
            <thead><tr><th>Rank</th><th className="an-left">Student</th><th>Score</th>{subjects.map((s) => <th key={s.key}>{s.key}</th>)}<th>Accuracy</th><th>Time</th><th /></tr></thead>
            <tbody>
              {d.toppers.map((x) => <tr key={x.rank} className={x.rank === sel ? 'an-sel' : ''}><td><b>#{x.rank}</b></td><td className="an-left">{x.name}</td><td><b>{x.score}</b></td>{subjects.map((s) => <td key={s.key}>{x.subjects[s.key]}</td>)}<td>{x.accuracy}%</td><td>{fmtMin(x.timeSec)}</td><td><button className="btn small" onClick={() => setSel(x.rank)} aria-pressed={x.rank === sel}>Compare</button></td></tr>)}
              <tr className="an-you"><td><b>#{d.test.rank.toLocaleString('en-IN')}</b></td><td className="an-left">You</td><td><b>{you.score}</b></td>{subjects.map((s) => <td key={s.key}>{you.subjects[s.key]}</td>)}<td>{you.accuracy}%</td><td>{fmtMin(you.timeSec)}</td><td /></tr>
            </tbody>
          </table>
        </div>
      </Section>
      <Section title={`You vs ${t.name}`} hint={`Rank #${t.rank} in this mock.`} right={<Legend items={[{ cls: 'an-fill', label: 'You' }, { cls: 'an-fill-alt', label: t.name }]} />}>
        <div className="an-cmp">
          {cmp('Score', you.score, t.score, all.maxMarks)}
          {subjects.map((s) => cmp(s.key, you.subjects[s.key], t.subjects[s.key], agg(s.rows).maxMarks))}
          {cmp('Accuracy', you.accuracy, t.accuracy, 100, (n) => n + '%')}
          {cmp('Correct answers', you.correct, t.correct, all.total)}
          {cmp('Wrong answers', you.wrong, t.wrong, all.total)}
          {cmp('Time used', you.timeSec, t.timeSec, d.test.durationSec, fmtMin)}
        </div>
        <p className="muted small">The gap is {t.score - you.score} marks. {t.wrong < you.wrong ? `${t.name.split(' ')[0]} gave ${you.wrong - t.wrong} fewer wrong answers, which alone is worth ${(you.wrong - t.wrong) * -d.test.marking.wrong} marks of penalty.` : ''}</p>
      </Section>
    </>
  );
}

/* ───────── shell ───────── */
export default function Analysis() {
  const { attempt, view } = useParams();
  const d = getAttempt(attempt);
  const active: ViewId = VIEWS.some((v) => v.id === view) ? (view as ViewId) : 'overview';
  const base = `/test-analysis/${attempt ?? 'sample'}`;
  const all = agg(d.questions);
  const bo = booster(d), mv = movement(d);
  const exam = getGroups().flatMap(examsOfGroup).sort((x, y) => y.name.length - x.name.length).find((e) => (d.test.name + ' ' + d.test.series).toLowerCase().includes(e.name.toLowerCase())) ?? getExam('jee-main');
  const badge: Record<ViewId, [string, string]> = {
    overview: [`${all.marks}`, ''], performance: [`${all.accuracy}%`, ''], 'score-booster': [`+${bo.reach - bo.score}`, 'good'],
    attempt: [`${d.questions.filter((q) => attemptKind(q) === 'perfect').length} perfect`, ''], difficulty: [`${d.questions.filter((q) => q.difficulty === 'easy' && q.outcome !== 'correct').length} easy lost`, 'bad'],
    'question-type': [`${groupBy(d.questions, (q) => q.type).length} types`, ''], time: [fmtMin(all.time), ''], movement: [`${mv.switches} switches`, ''], rankers: [`#${d.test.rank.toLocaleString('en-IN')}`, ''],
  };
  return (
    <div className="page an-page">
      <div className="an-head an-hero" style={photoStyle(exam?.group ?? 'jee')}>
        {exam && <ExamLogo exam={exam} size={64} className="ready an-hero-logo" />}
        <div className="grow">
          <div className="an-crumb"><Link to="/test-series">Test series</Link><Icon name="chevron" size={12} /><span>{d.test.series}</span></div>
          <h1>{d.test.name} <span className="chip warn">Sample data</span></h1>
          <p>Full analysis · attempted on {new Date(d.test.attemptedOn).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · {all.total} questions · {all.maxMarks} marks · {fmtMin(d.test.durationSec)}</p>
        </div>
        <div className="an-head-score"><b><N v={all.marks} /></b><span>/ {all.maxMarks}</span><em>Rank {d.test.rank.toLocaleString('en-IN')} of {d.test.takers.toLocaleString('en-IN')}</em></div>
      </div>
      <div className="an-layout">
        <nav className="an-nav" aria-label="Analysis views">
          {VIEWS.map((v) => <NavLink key={v.id} to={`${base}/${v.id}`} className={() => (v.id === active ? 'on' : '')}><Icon name={v.icon} size={16} />{v.name}<small className={badge[v.id][1]}>{badge[v.id][0]}</small></NavLink>)}
        </nav>
        <div className="an-main" key={active}>
          {active === 'overview' && <Overview d={d} />}
          {active === 'performance' && <Performance d={d} />}
          {active === 'score-booster' && <Booster d={d} />}
          {active === 'attempt' && <Attempt d={d} />}
          {active === 'difficulty' && <Split<ADifficulty> d={d} insight={(() => { const e = d.questions.filter((q) => q.difficulty === 'easy' && q.outcome !== 'correct'); const h = d.questions.filter((q) => q.difficulty === 'hard' && q.outcome !== 'correct'); return <>You dropped <b>{e.length} easy questions</b> worth {e.length * d.test.marking.correct} marks, while <b>{fmtMin(h.reduce((s, q) => s + q.timeSpent, 0))}</b> went into hard questions that gave nothing. Sweep the easy ones first, then go hunting.</>; })()} visual="columns" keys={['easy', 'moderate', 'hard']} names={DIFF_NAME} of={(q) => q.difficulty} title="Easy, moderate and hard" hint="Difficulty is set from how all test-takers did on each question." first="Difficulty" />}
          {active === 'question-type' && <Split<AType> d={d} insight={(() => { const g = (['mcq-single', 'mcq-multi', 'numerical'] as AType[]).map((t) => ({ t, a: agg(d.questions.filter((q) => q.type === t)) })).filter((x) => x.a.total).sort((x, y) => x.a.marks / x.a.maxMarks - y.a.marks / y.a.maxMarks); const w = g[0], b = g[g.length - 1]; return <><b>{TYPE_NAME[w.t]}</b> questions are your weak format: {w.a.marks} of {w.a.maxMarks} marks, with {w.a.total - w.a.attempted} left unanswered. You are far steadier on {TYPE_NAME[b.t].toLowerCase()} ({b.a.accuracy}% accuracy) — so the gap is the format, not the syllabus.</>; })()} visual="bars" keys={['mcq-single', 'mcq-multi', 'numerical']} names={TYPE_NAME} of={(q) => q.type} title="By question type" hint="Numerical questions have no options to eliminate, so accuracy there says the most about your working." first="Type" />}
          {active === 'time' && <Time d={d} />}
          {active === 'movement' && <Movement d={d} />}
          {active === 'rankers' && <Rankers d={d} />}
        </div>
      </div>
    </div>
  );
}
