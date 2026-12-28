import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { chapterQuestions, chapterUrl, getChapter, getExam, getPaper, getQuestion, getSubject, paperName, paperQuestions, paperUrl, TYPE_SHORT, type Question } from '../data';
import { clearAttempt, fmtClock, fmtDur, hasAnswer, isGradable, loadAttempt, paletteState, remainingSec, saveAttempt, startAttempt, summarise, type Answer, type Attempt, type Outcome, type TestDef } from '../lib/test';
import { AnswerInput, LangSwitch, MarkingChips, Solution, useLang } from '../components/QuestionCard';
import { RichHtml } from '../components/RichHtml';
import { Icon, Modal } from '../components/ui';
import { NotFound } from './Exam';
import { CountUp } from '../components/motion';

/* ───────── route wrappers: build a test definition, hand it to the runner ───────── */
export function ChapterTestPage() {
  const { exam: examId, subject: subjectId, chapter: chapterId } = useParams();
  const [sp] = useSearchParams();
  const exam = getExam(examId); const subject = getSubject(exam, subjectId); const chapter = getChapter(subject, chapterId);
  const n = [10, 15, 25].includes(Number(sp.get('n'))) ? Number(sp.get('n')) : 10;
  const def = useMemo<TestDef | null>(() => {
    if (!exam || !subject || !chapter) return null;
    const pool = chapterQuestions(exam.id, subject.id, chapter.id).filter(isGradable)
      .sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
    const qs = pool.slice(0, n);
    const years = qs.map((q) => q.year).filter((y): y is number => !!y);
    const pace = exam.secondsPerQuestion ?? 120;
    return {
      key: `chapter:${exam.id}:${subject.id}:${chapter.id}:${n}`, title: `${chapter.name} test`, subtitle: `${exam.name} · ${subject.name}`,
      examId: exam.id, questionIds: qs.map((q) => q.id), durationSec: qs.length * pace, paceSec: pace,
      yearRange: years.length ? `${Math.min(...years)}–${Math.max(...years)}` : 'mixed years',
      backUrl: chapterUrl(exam, subject.id, chapter.id), backLabel: chapter.name,
    };
  }, [exam, subject, chapter, n]);
  if (!def) return <NotFound what="test" />;
  return <TestRunner def={def} requested={n} key={def.key} />;
}
export function PaperTestPage() {
  const { exam: examId, paper: paperId } = useParams();
  const exam = getExam(examId); const paper = getPaper(paperId);
  const def = useMemo<TestDef | null>(() => {
    if (!exam || !paper) return null;
    const qs = paperQuestions(paper.id).filter(isGradable);
    const pace = exam.secondsPerQuestion ?? 120;
    return {
      key: `paper:${paper.id}`, title: paper.name, subtitle: 'Full paper as a timed test', examId: exam.id,
      questionIds: qs.map((q) => q.id), durationSec: qs.length * pace, paceSec: pace, yearRange: String(paper.year ?? 'undated'),
      backUrl: paperUrl(exam, paper.id), backLabel: paper.short,
    };
  }, [exam, paper]);
  if (!def) return <NotFound what="test" />;
  return <TestRunner def={def} key={def.key} />;
}

/* ───────── runner: intro → player → result, driven by the saved attempt ───────── */
export function TestRunner({ def, requested }: { def: TestDef; requested?: number }) {
  const [attempt, setAttempt] = useState<Attempt | null>(() => loadAttempt(def.key));
  const update = useCallback((fn: (a: Attempt) => Attempt) => setAttempt((a) => { if (!a) return a; const next = fn(a); saveAttempt(next); return next; }), []);
  const playing = !!attempt && !attempt.submittedAt;
  useEffect(() => { document.body.classList.toggle('in-test', playing); return () => document.body.classList.remove('in-test'); }, [playing]);
  if (!def.questionIds.length) return <div className="page narrow"><div className="empty"><h3>No gradable questions available for this test yet</h3><Link to={def.backUrl}>Back to {def.backLabel}</Link></div></div>;
  if (!attempt) return <Intro def={def} requested={requested} onStart={() => setAttempt(startAttempt(def))} />;
  if (!attempt.submittedAt) return <Player def={def} attempt={attempt} update={update} />;
  return <Result def={def} attempt={attempt} onRetake={() => { clearAttempt(def.key); setAttempt(null); window.scrollTo(0, 0); }} />;
}

function Intro({ def, requested, onStart }: { def: TestDef; requested?: number; onStart: () => void }) {
  const n = def.questionIds.length;
  const exam = getExam(def.examId)!;
  return (
    <div className="page narrow">
      <Link to={def.backUrl} className="back-link">← {def.backLabel}</Link>
      <div className="card intro">
        <span className="chip good">Free test · no sign-up</span>
        <h1>{def.title}</h1>
        <p className="muted">{def.subtitle}</p>
        <div className="intro-facts">
          <div><b>{n}</b><i>questions</i></div>
          <div><b>{fmtDur(def.durationSec)}</b><i>at {exam.name} pace</i></div>
          <div><b>{def.yearRange}</b><i>year range</i></div>
        </div>
        {requested && requested > n && <p className="note">You asked for {requested} questions; this preview has {n} sample questions in the chapter, so the test uses all of them. With the real bank it will be {requested} questions in {fmtDur(requested * def.paceSec)}.</p>}
        <h3>Before you start</h3>
        <ol className="rules">
          <li>The clock starts as soon as you begin and cannot be paused. The test submits itself when time runs out.</li>
          <li>Marking follows the exam: +{exam.marking?.correct ?? 4} for a correct answer, {exam.marking?.wrong ?? -1} for a wrong one, 0 if left blank.</li>
          <li>You can move between questions freely and mark any question to review later.</li>
          <li>Your progress is saved on this device, so a refresh or a closed tab will not lose your answers.</li>
        </ol>
        <button className="btn primary big" onClick={onStart}><Icon name="play" />Start test</button>
      </div>
    </div>
  );
}

const PALETTE_LABEL = { answered: 'Answered', marked: 'Marked for review', 'not-answered': 'Not answered', 'not-visited': 'Not visited' } as const;

function Player({ def, attempt, update }: { def: TestDef; attempt: Attempt; update: (fn: (a: Attempt) => Attempt) => void }) {
  const [left, setLeft] = useState(() => remainingSec(attempt));
  const [confirm, setConfirm] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const ids = attempt.questionIds;
  const id = ids[attempt.current];
  const q = getQuestion(id)!;
  const [lang, setLang] = useLang(q);
  const submit = useCallback((auto = false) => update((a) => ({ ...a, submittedAt: Date.now(), autoSubmitted: auto })), [update]);
  useEffect(() => {
    const t = setInterval(() => {
      const r = remainingSec(attempt);
      setLeft(r);
      if (r <= 0) return submit(true);
      update((a) => ({ ...a, timeSpent: { ...a.timeSpent, [a.questionIds[a.current]]: (a.timeSpent[a.questionIds[a.current]] ?? 0) + 1 } }));
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt.startedAt, submit, update]);
  const go = (i: number) => { if (i < 0 || i >= ids.length) return; update((a) => ({ ...a, current: i, visited: a.visited.includes(ids[i]) ? a.visited : [...a.visited, ids[i]] })); setShowPalette(false); window.scrollTo(0, 0); };
  const setAnswer = (v: Answer | undefined) => update((a) => { const answers = { ...a.answers }; if (hasAnswer(v)) answers[id] = v as Answer; else delete answers[id]; return { ...a, answers }; });
  const toggleMark = () => update((a) => ({ ...a, marked: a.marked.includes(id) ? a.marked.filter((x) => x !== id) : [...a.marked, id] }));
  const answered = ids.filter((x) => hasAnswer(attempt.answers[x])).length;
  const counts = { answered: 0, marked: 0, 'not-answered': 0, 'not-visited': 0 };
  ids.forEach((x) => counts[paletteState(attempt, x)]++);
  const isMarked = attempt.marked.includes(id);
  const last = attempt.current === ids.length - 1;
  const palette = (
    <div className="palette">
      <div className="palette-title">Question palette</div>
      <div className="palette-grid">
        {ids.map((x, i) => <button key={x} className={`pal ${paletteState(attempt, x)} ${i === attempt.current ? 'current' : ''}`} onClick={() => go(i)} aria-label={`Question ${i + 1}, ${PALETTE_LABEL[paletteState(attempt, x)]}`}>{i + 1}</button>)}
      </div>
      <div className="palette-legend">
        {(Object.keys(PALETTE_LABEL) as (keyof typeof PALETTE_LABEL)[]).map((s) => <span key={s}><i className={`pal ${s}`}>{counts[s]}</i>{PALETTE_LABEL[s]}</span>)}
      </div>
      <button className="btn primary block" onClick={() => setConfirm(true)}>Submit test</button>
    </div>
  );
  return (
    <div className="player">
      <div className="player-bar">
        <div className={`time-drain ${left <= 60 ? 'low' : ''}`} style={{ transform: `scaleX(${left / attempt.durationSec})` }} aria-hidden="true" />
        <div className="player-title"><b>{def.title}</b><span className="muted small">{def.subtitle}</span></div>
        <div className="player-meta">
          <span className="answered-count">Answered <b>{answered}/{ids.length}</b></span>
          <span className={`timer ${left <= 60 ? 'low' : ''}`} aria-live="off"><Icon name="clock" />{fmtClock(left)}</span>
          <button className="btn small only-mobile" onClick={() => setShowPalette(true)}><Icon name="list" />Palette</button>
          <button className="btn small primary only-desktop" onClick={() => setConfirm(true)}>Submit</button>
        </div>
      </div>
      <div className="player-body">
        <div className="card qcard player-q">
          <header className="qhead">
            <span className="qnum">{attempt.current + 1}</span>
            <div className="qmeta"><span className="chip">{TYPE_SHORT[q.type]}</span><MarkingChips q={q} />{isMarked && <span className="chip marked">Marked for review</span>}</div>
            <div className="qtools"><LangSwitch q={q} lang={lang} setLang={setLang} /></div>
          </header>
          {q.passage && <RichHtml html={q.passage[lang] ?? q.passage.english} className="passage" />}
          <RichHtml html={q.content[lang]} className="qtext" />
          <AnswerInput q={q} lang={lang} value={attempt.answers[id]} onChange={setAnswer} />
          {(() => { const spent = attempt.timeSpent[id] ?? 0; const over = spent > def.paceSec; return (
            <div className={`pace ${over ? 'over' : ''}`}><div className="pace-track"><span style={{ width: `${Math.min(100, (spent / def.paceSec) * 100)}%` }} /></div>
              <span className="small">{over ? <>You have spent <b>{fmtClock(spent)}</b> here; exam pace is {fmtClock(def.paceSec)}. Mark it and move on, then come back.</> : <>On this question: <b>{fmtClock(spent)}</b> of {fmtClock(def.paceSec)} exam pace</>}</span></div>
          ); })()}
          <div className="player-actions">
            <button className={`btn ${isMarked ? 'marked-on' : ''}`} onClick={toggleMark}><Icon name="flag" />{isMarked ? 'Unmark' : 'Mark for review'}</button>
            <button className="btn" onClick={() => setAnswer(undefined)} disabled={!hasAnswer(attempt.answers[id])}>Clear</button>
            <span className="grow" />
            <button className="btn" onClick={() => go(attempt.current - 1)} disabled={attempt.current === 0}>Previous</button>
            {last ? <button className="btn primary" onClick={() => setConfirm(true)}>Save &amp; submit</button> : <button className="btn primary" onClick={() => go(attempt.current + 1)}>Save &amp; next</button>}
          </div>
        </div>
        <div className={`palette-wrap ${showPalette ? 'open' : ''}`} onClick={(e) => e.target === e.currentTarget && setShowPalette(false)}>{palette}</div>
      </div>
      {confirm && (
        <Modal title="Submit the test?" onClose={() => setConfirm(false)} footer={<><button className="btn" onClick={() => setConfirm(false)}>Keep going</button><button className="btn primary" onClick={() => submit(false)}>Submit now</button></>}>
          <div className="submit-grid">
            <div><b>{answered}</b><i>Answered</i></div>
            <div><b>{ids.length - answered}</b><i>Not answered</i></div>
            <div><b>{attempt.marked.length}</b><i>Marked for review</i></div>
            <div><b>{fmtClock(left)}</b><i>Time left</i></div>
          </div>
          {ids.length - answered > 0 && <p className="muted small">You still have {ids.length - answered} unanswered question{ids.length - answered === 1 ? '' : 's'}. You cannot change answers after submitting.</p>}
        </Modal>
      )}
    </div>
  );
}

const OUTCOME_LABEL: Record<Outcome, string> = { correct: 'Correct', wrong: 'Wrong', skipped: 'Skipped', ungraded: 'Not graded' };

function givenText(q: Question, v: Answer | undefined) {
  if (!hasAnswer(v)) return '—';
  if (q.type === 'numerical') return String(v);
  return (Array.isArray(v) ? v : [v as number]).map((i) => 'ABCD'[i]).join(', ');
}

function Result({ def, attempt, onRetake }: { def: TestDef; attempt: Attempt; onRetake: () => void }) {
  const s = useMemo(() => summarise(attempt), [attempt]);
  const [filter, setFilter] = useState<'all' | Outcome>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [lang] = useLang(s.rows[0].q);
  const maxT = Math.max(def.paceSec * 1.25, ...s.rows.map((r) => r.time), 1);
  const slowest = s.rows.reduce((a, b) => (b.time > a.time ? b : a), s.rows[0]);
  const rows = s.rows.map((r, i) => ({ ...r, n: i + 1 })).filter((r) => filter === 'all' || r.outcome === filter);
  const faster = s.avgTime <= def.paceSec;
  return (
    <div className="page narrow result">
      <Link to={def.backUrl} className="back-link">← {def.backLabel}</Link>
      <div className="page-head">
        <div><h1>Your result</h1><p className="lead">{def.title} · {def.subtitle}{attempt.autoSubmitted ? ' · submitted automatically when time ran out' : ''}</p></div>
        <div className="actions"><button className="btn" onClick={onRetake}>Retake test</button><Link className="btn" to={def.backUrl}>Back to {def.backLabel}</Link></div>
      </div>
      <div className="result-top">
        <div className="card score-card"><i>Marks</i><div className="score"><b><CountUp value={s.marks} /></b><span>/ {s.maxMarks}</span></div><div className="meter"><span style={{ width: `${Math.max(0, (s.marks / (s.maxMarks || 1)) * 100)}%` }} /></div><span className="muted small">Accuracy {s.accuracy}% on attempted questions</span></div>
        <div className="stat-tiles three">
          <div className="tile good"><i>Correct</i><b><CountUp value={s.correct} /></b></div>
          <div className="tile bad"><i>Wrong</i><b><CountUp value={s.wrong} /></b></div>
          <div className="tile"><i>Skipped</i><b><CountUp value={s.skipped} /></b></div>
          <div className="tile"><i>Time taken</i><b>{fmtDur(s.timeTaken)}</b><span className="muted small">of {fmtDur(attempt.durationSec)}</span></div>
          <div className="tile"><i>Average per question</i><b>{fmtDur(s.avgTime)}</b><span className={`trend ${faster ? 'up' : 'down'}`}>{faster ? 'inside' : 'over'} exam pace of {fmtDur(def.paceSec)}</span></div>
          <div className="tile"><i>Slowest question</i><b>Q{s.rows.indexOf(slowest) + 1}</b><span className="muted small">{fmtDur(slowest.time)} · {slowest.q.topic}</span></div>
        </div>
      </div>
      {(() => {
        const wrong = s.rows.filter((r) => r.outcome === 'wrong'), skipped = s.rows.filter((r) => r.outcome === 'skipped');
        const slowWrong = wrong.filter((r) => r.time > def.paceSec);
        const lost = wrong.reduce((n, r) => n + (r.q.marking?.correct ?? 4) - r.marks, 0);
        const msg = slowWrong.length ? <>You spent over exam pace on <b>{slowWrong.length}</b> question{slowWrong.length > 1 ? 's' : ''} and still got {slowWrong.length > 1 ? 'them' : 'it'} wrong. Learning to let go sooner is your quickest gain.</>
          : wrong.length ? <><b>{wrong.length}</b> wrong answer{wrong.length > 1 ? 's' : ''} cost you <b>{lost} marks</b> ({wrong.map((r) => r.q.topic).filter((t, i, a) => a.indexOf(t) === i).slice(0, 2).join(', ')}). Review {wrong.length > 1 ? 'those' : 'that'} first.</>
          : skipped.length ? <>No wrong answers. <b>{skipped.length}</b> skipped question{skipped.length > 1 ? 's' : ''} left <b>{skipped.reduce((n, r) => n + (r.q.marking?.correct ?? 4), 0)} marks</b> on the table; try them untimed below.</>
          : <>A clean sheet. Try the next size up, or a different chapter.</>;
        return <div className="insight big"><span className="insight-ico"><Icon name="target" size={20} /></span><span><i>Your one biggest fix</i>{msg}</span></div>;
      })()}
      <div className="card chart-card">
        <div className="chart-head"><b>Time on each question</b><span className="legend"><i className="dot correct" />Correct<i className="dot wrong" />Wrong<i className="dot skipped" />Skipped<i className="dash" />Exam pace ({fmtDur(def.paceSec)})</span></div>
        <div className="timechart" role="img" aria-label="Bar chart of time spent on each question against exam pace">
          <div className="pace-line" style={{ bottom: `${(def.paceSec / maxT) * 100}%` }}><span>exam pace</span></div>
          {s.rows.map((r, i) => (
            <div key={r.q.id} className="bar-col" title={`Q${i + 1}: ${fmtDur(r.time)} · ${OUTCOME_LABEL[r.outcome]}`}>
              <span className="bar-val">{r.time}s</span>
              <div className={`bar ${r.outcome}`} style={{ height: `${Math.max(1.5, (r.time / maxT) * 100)}%`, animationDelay: `${i * 60}ms` }} />
              <span className="bar-label">Q{i + 1}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="card teaser">
        <div className="teaser-blur" aria-hidden="true"><div className="tile"><i>Predicted percentile</i><b>94.2</b></div><div className="tile"><i>Silly mistakes</i><b>−8</b></div><div className="tile"><i>Within reach</i><b>+17</b></div><div className="tile"><i>Rank range</i><b>8k–11k</b></div></div>
        <div className="teaser-over">
          <span className="lock"><Icon name="lock" size={22} /></span>
          <h3>Full analysis is part of the test series</h3>
          <p className="muted">Percentile and rank prediction, marks you could have saved, speed bands, your path through the paper and a comparison with toppers.</p>
          <div className="actions center"><Link className="btn primary" to="/test-analysis/sample/overview">See a sample analysis</Link><Link className="btn" to="/test-series">Explore test series</Link></div>
        </div>
      </div>
      <section>
        <div className="review-head">
          <h2>Review with solutions</h2>
          <div className="seg">{(['all', 'wrong', 'skipped', 'correct'] as const).map((f) => <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f === 'all' ? 'All' : OUTCOME_LABEL[f]} <span className="count">{f === 'all' ? s.rows.length : s.rows.filter((r) => r.outcome === f).length}</span></button>)}</div>
        </div>
        {rows.length === 0 && <div className="empty small"><div className="muted">No questions in this filter.</div></div>}
        <div className="review-list">
          {rows.map((r) => (
            <div key={r.q.id} className={`card review ${r.outcome}`}>
              <button className="review-row" onClick={() => setOpen(open === r.q.id ? null : r.q.id)} aria-expanded={open === r.q.id}>
                <span className={`qnum ${r.outcome}`}>{r.n}</span>
                <span className="review-main"><RichHtml html={r.q.content[lang] ?? r.q.content.english} className="qrow-text" /><span className="muted small">{paperName(r.q)} · {r.q.topic} · {fmtDur(r.time)} spent</span></span>
                <span className={`chip ${r.outcome === 'correct' ? 'good' : r.outcome === 'wrong' ? 'bad' : ''}`}>{OUTCOME_LABEL[r.outcome]} {r.marks ? `(${r.marks > 0 ? '+' : ''}${r.marks})` : ''}</span>
                <Icon name={open === r.q.id ? 'down' : 'chevron'} />
              </button>
              {open === r.q.id && (
                <div className="review-open">
                  {r.q.passage && <RichHtml html={r.q.passage[lang] ?? r.q.passage.english} className="passage" />}
                  <RichHtml html={r.q.content[lang] ?? r.q.content.english} className="qtext" />
                  <AnswerInput q={r.q} lang={lang} value={r.answer} onChange={() => {}} reveal />
                  <p className="small"><b>Your answer:</b> {givenText(r.q, r.answer)}{r.q.type === 'numerical' && <> · <b>Correct answer:</b> {r.q.answer}</>}</p>
                  <Solution q={r.q} lang={lang} />
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
