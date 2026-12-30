import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { PAPER_TEST_MAX, chapterQuestions, chapterUrl, getChapter, getExam, getPaper, getQuestion, getSubject, paperName, paperQuestions, paperUrl, TYPE_SHORT, type Question } from '../data';
import { clearAttempt, fmtClock, fmtDur, hasAnswer, isGradable, loadAttempt, loadBest, paletteState, remainingSec, saveAttempt, saveBest, startAttempt, summarise, type Answer, type Attempt, type Outcome, type TestDef } from '../lib/test';
import { AnswerInput, LangSwitch, MarkingChips, Solution, useLang } from '../components/QuestionCard';
import { RichHtml } from '../components/RichHtml';
import { Icon, Modal } from '../components/ui';
import { NotFound } from './Exam';
import { CountUp, Reveal } from '../components/motion';
import { Ring } from '../components/Momentum';
import { ExamLogo, photoStyle } from '../components/ExamLogo';
import { recordAnswer } from '../lib/progress';
import './test.css';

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
    const every = paperQuestions(paper.id).filter(isGradable);
    // Papers without shift data hold a whole year of questions. A test from one of those is an even mix of PAPER_TEST_MAX questions, in the same order every time.
    const qs = every.length > PAPER_TEST_MAX ? Array.from({ length: PAPER_TEST_MAX }, (_, i) => every[Math.floor((i * every.length) / PAPER_TEST_MAX)]) : every;
    const pace = exam.secondsPerQuestion ?? 120;
    return {
      key: `paper:${paper.id}`, title: paper.name, subtitle: every.length > PAPER_TEST_MAX ? `${PAPER_TEST_MAX}-question mix from this year` : 'Full paper as a timed test', examId: exam.id,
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
  const update = useCallback((fn: (a: Attempt) => Attempt) => setAttempt((a) => (a ? fn(a) : a)), []);
  // persist after render (not inside the state updater) so other components listening to the store never update mid-render
  useEffect(() => { if (attempt) saveAttempt(attempt); }, [attempt]);
  const playing = !!attempt && !attempt.submittedAt;
  useEffect(() => { document.body.classList.toggle('in-test', playing); return () => document.body.classList.remove('in-test'); }, [playing]);
  if (!def.questionIds.length) return <div className="page narrow"><div className="empty"><h3>No gradable questions available for this test yet</h3><Link to={def.backUrl}>Back to {def.backLabel}</Link></div></div>;
  if (!attempt) return <Intro def={def} requested={requested} onStart={() => setAttempt(startAttempt(def))} />;
  if (!attempt.submittedAt) return <Player def={def} attempt={attempt} update={update} />;
  return <Result def={def} attempt={attempt} update={update} onRetake={() => { clearAttempt(def.key); setAttempt(null); window.scrollTo(0, 0); }} />;
}

/* ───────── intro: a launch screen ───────── */
function Intro({ def, requested, onStart }: { def: TestDef; requested?: number; onStart: () => void }) {
  const n = def.questionIds.length;
  const exam = getExam(def.examId)!;
  const best = loadBest(def.key);
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    if (count == null) return;
    if (count === 0) { onStart(); return; }
    const t = setTimeout(() => setCount(count - 1), 650);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);
  const plus = exam.marking?.correct ?? 4, minus = exam.marking?.wrong ?? -1;
  const firstPass = Math.round(def.durationSec * 0.7), secondPass = def.durationSec - firstPass;
  const rules: [string, string, string][] = [
    ['clock', 'The clock never pauses', 'It starts the moment you begin and the test submits itself when time runs out.'],
    ['target', `+${plus} right, ${minus} wrong, 0 blank`, 'Same marking as the real exam, so a blind guess costs you here too.'],
    ['flag', 'Jump around, mark for later', 'Move between questions freely and flag anything you want to revisit.'],
    ['check', 'Saved on this device', 'A refresh or a closed tab will not lose your answers or your time.'],
  ];
  return (
    <div className="t2-intro">
      <section className="t2-launch" style={photoStyle(exam ?? 'jee')}>
        <div className="t2-launch-in">
          <div className="t2-launch-copy">
            <Link to={def.backUrl} className="t2-back">← {def.backLabel}</Link>
            <span className="eyebrow"><i className="live-dot" />Free test · no sign-up</span>
            <h1>{def.title}</h1>
            <p className="t2-sub"><ExamLogo exam={exam} size={34} className="ready" />{def.subtitle}</p>
            <div className="t2-facts">
              <div><span className="t2-fact-ico"><Icon name="list" size={20} /></span><b><CountUp value={n} /></b><i>questions</i></div>
              <div><span className="t2-fact-ico"><Icon name="clock" size={20} /></span><b>{fmtDur(def.durationSec)}</b><i className="t2-withlogo"><ExamLogo exam={exam} size={18} className="ready" />at {exam.name} pace</i></div>
              <div><span className="t2-fact-ico"><Icon name="doc" size={20} /></span><b>{def.yearRange}</b><i>year range</i></div>
            </div>
          </div>
          <div className="t2-pad">
            <span className="t2-pad-label">Your clock</span>
            <div className="t2-pace" aria-label={`${n} questions at ${fmtDur(def.paceSec)} each is ${fmtDur(def.durationSec)}`}>
              {def.questionIds.map((id, i) => <span key={id} style={{ animationDelay: `${i * 70}ms` }}>{i + 1}</span>)}
            </div>
            <div className="t2-pace-eq"><b>{n}</b> questions <i>×</i> <b>{fmtDur(def.paceSec)}</b> each <i>=</i> <b className="t2-total">{fmtDur(def.durationSec)}</b></div>
            <div className="t2-plan"><Icon name="bolt" size={16} /><span>A plan that works: sweep everything you are sure of in the first <b>{fmtDur(firstPass)}</b>, then spend the last <b>{fmtDur(secondPass)}</b> on the ones you marked.</span></div>
            {best && (
              <div className="t2-best"><Ring value={Math.max(0, best.marks)} max={best.maxMarks} size={44} stroke={5}><b>{best.marks}</b></Ring><span><i>Your best so far</i><b>{best.marks} / {best.maxMarks}</b> · {best.accuracy}% accuracy. Beat it.</span></div>
            )}
            <button className="btn primary big t2-start" onClick={() => setCount(3)} disabled={count != null}><Icon name="play" />Start test</button>
            <span className="t2-pad-foot">No account needed. Takes {fmtDur(def.durationSec)} at most.</span>
          </div>
        </div>
      </section>
      <div className="page narrow t2-intro-body">
        {requested && requested > n && <p className="note">This chapter has {n} questions so far, so the test uses all of them.</p>}
        <h2 className="t2-h">Before you start</h2>
        <div className="t2-rules">
          {rules.map(([ic, t, d], i) => (
            <div key={t} className={`t2-rule t2-rule-${i}`} style={{ animationDelay: `${150 + i * 80}ms` }}><span className="t2-rule-n">{i + 1}</span><span className="t2-rule-ico"><Icon name={ic} size={20} /></span><b>{t}</b><p>{d}</p></div>
          ))}
        </div>
      </div>
      {count != null && (
        <div className="t2-count" onClick={onStart} role="status" aria-live="assertive">
          <span className="t2-count-n" key={count}>{count === 0 ? 'Go' : count}</span>
          <span className="t2-count-sub">Clock starts now · tap to skip</span>
        </div>
      )}
    </div>
  );
}

const PALETTE_LABEL = { answered: 'Answered', marked: 'Marked for review', 'not-answered': 'Not answered', 'not-visited': 'Not visited' } as const;

/* ───────── player: exam hall ───────── */
function Player({ def, attempt, update }: { def: TestDef; attempt: Attempt; update: (fn: (a: Attempt) => Attempt) => void }) {
  const [left, setLeft] = useState(() => remainingSec(attempt));
  const [confirm, setConfirm] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [saved, setSaved] = useState(0);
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
  useEffect(() => { if (!saved) return; const t = setTimeout(() => setSaved(0), 1400); return () => clearTimeout(t); }, [saved]);
  const go = (i: number) => { if (i < 0 || i >= ids.length) return; update((a) => ({ ...a, current: i, visited: a.visited.includes(ids[i]) ? a.visited : [...a.visited, ids[i]] })); setShowPalette(false); window.scrollTo(0, 0); };
  const setAnswer = (v: Answer | undefined) => { update((a) => { const answers = { ...a.answers }; if (hasAnswer(v)) answers[id] = v as Answer; else delete answers[id]; return { ...a, answers }; }); if (hasAnswer(v)) setSaved(Date.now()); };
  const toggleMark = () => update((a) => ({ ...a, marked: a.marked.includes(id) ? a.marked.filter((x) => x !== id) : [...a.marked, id] }));
  const answered = ids.filter((x) => hasAnswer(attempt.answers[x])).length;
  const counts = { answered: 0, marked: 0, 'not-answered': 0, 'not-visited': 0 };
  ids.forEach((x) => counts[paletteState(attempt, x)]++);
  const isMarked = attempt.marked.includes(id);
  const last = attempt.current === ids.length - 1;
  const low = left <= 60;

  // keyboard: A–D / 1–4 pick an option, N next, P previous, M mark
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    if (confirm || e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const k = e.key.toLowerCase();
    const nOpts = (q.options[lang] ?? q.options.english ?? []).length;
    const idx = 'abcd'.includes(k) && k.length === 1 ? 'abcd'.indexOf(k) : '1234'.includes(k) && k.length === 1 ? '1234'.indexOf(k) : -1;
    if (idx >= 0 && idx < nOpts && (q.type === 'mcq-single' || q.type === 'mcq-multi')) {
      e.preventDefault();
      const cur = attempt.answers[id];
      if (q.type === 'mcq-single') setAnswer(cur === idx ? undefined : idx);
      else { const arr = Array.isArray(cur) ? cur : []; setAnswer(arr.includes(idx) ? arr.filter((x) => x !== idx) : [...arr, idx].sort()); }
    } else if (k === 'n' || k === 'arrowright') { if (!last) go(attempt.current + 1); }
    else if (k === 'p' || k === 'arrowleft') go(attempt.current - 1);
    else if (k === 'm') toggleMark();
  };
  useEffect(() => { const on = (e: KeyboardEvent) => keyRef.current(e); window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on); }, []);

  const R = 17, C = 2 * Math.PI * R;
  const unanswered = ids.length - answered;
  const perLeft = unanswered > 0 ? Math.floor(left / unanswered) : 0;
  const spent = attempt.timeSpent[id] ?? 0; const over = spent > def.paceSec;
  const palette = (
    <div className="palette t2-palette">
      <div className="palette-title">Question palette<span className="t2-pal-count">{answered}/{ids.length}</span></div>
      <div className="palette-grid">
        {ids.map((x, i) => <button key={x} className={`pal ${paletteState(attempt, x)} ${i === attempt.current ? 'current' : ''}`} onClick={() => go(i)} aria-label={`Question ${i + 1}, ${PALETTE_LABEL[paletteState(attempt, x)]}`}>{i + 1}</button>)}
      </div>
      <div className="palette-legend">
        {(Object.keys(PALETTE_LABEL) as (keyof typeof PALETTE_LABEL)[]).map((s) => <span key={s}><i className={`pal ${s}`}>{counts[s]}</i>{PALETTE_LABEL[s]}</span>)}
      </div>
      {unanswered > 0 && <div className={`t2-budget ${perLeft < def.paceSec * 0.6 ? 'tight' : ''}`}><Icon name="clock" size={16} /><span><b>{fmtClock(perLeft)}</b> for each of the {unanswered} you have not answered{perLeft < def.paceSec * 0.6 ? '. Pick the quick ones first.' : '.'}</span></div>}
      <button className="btn primary block" onClick={() => setConfirm(true)}>Submit test</button>
      <div className="t2-keys only-desktop" aria-hidden="true"><kbd>A</kbd>–<kbd>D</kbd> answer <kbd>N</kbd> next <kbd>P</kbd> previous <kbd>M</kbd> mark</div>
    </div>
  );
  return (
    <div className="player t2-player">
      <div className="player-bar t2-bar">
        <div className={`time-drain ${low ? 'low' : ''}`} style={{ transform: `scaleX(${left / attempt.durationSec})` }} aria-hidden="true" />
        <div className="player-title t2-title"><ExamLogo exam={getExam(def.examId)!} size={38} className="ready" /><span><b>{def.title}</b><span className="muted small">{def.subtitle}</span></span></div>
        <div className="t2-segs" aria-hidden="true">
          {ids.map((x, i) => <button key={x} tabIndex={-1} className={`t2-seg ${paletteState(attempt, x)} ${i === attempt.current ? 'current' : ''}`} onClick={() => go(i)} title={`Question ${i + 1}`} />)}
        </div>
        <div className="player-meta">
          <span className={`t2-saved ${saved ? 'show' : ''}`} aria-live="polite"><Icon name="check" size={14} />Saved</span>
          <span className="answered-count">Answered <b>{answered}/{ids.length}</b></span>
          <span className={`timer t2-timer ${low ? 'low' : ''}`} aria-live="off">
            <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r={R} className="t2-tr-bg" /><circle cx="20" cy="20" r={R} className="t2-tr-fg" strokeDasharray={C} strokeDashoffset={C * (1 - left / attempt.durationSec)} transform="rotate(-90 20 20)" /></svg>
            {fmtClock(left)}
          </span>
          <button className="btn small only-mobile" onClick={() => setShowPalette(true)}><Icon name="list" />Palette</button>
          <button className="btn small primary only-desktop" onClick={() => setConfirm(true)}>Submit</button>
        </div>
      </div>
      <div className="player-body">
        <div className="card qcard player-q t2-q" key={id}>
          <header className="qhead">
            <span className="t2-qno"><b>{attempt.current + 1}</b><i>of {ids.length}</i></span>
            <div className="qmeta"><span className="chip">{TYPE_SHORT[q.type]}</span><MarkingChips q={q} />{isMarked && <span className="chip marked">Marked for review</span>}</div>
            <div className="qtools"><LangSwitch q={q} lang={lang} setLang={setLang} /></div>
          </header>
          {q.passage && <RichHtml html={q.passage[lang] ?? q.passage.english} className="passage" />}
          <RichHtml html={q.content[lang]} className="qtext" />
          <AnswerInput q={q} lang={lang} value={attempt.answers[id]} onChange={setAnswer} />
          <div className={`pace ${over ? 'over' : ''}`}><div className="pace-track"><span style={{ width: `${Math.min(100, (spent / def.paceSec) * 100)}%` }} /></div>
            <span className="small">{over ? <>You have spent <b>{fmtClock(spent)}</b> here; exam pace is {fmtClock(def.paceSec)}. Mark it and move on, then come back.</> : <>On this question: <b>{fmtClock(spent)}</b> of {fmtClock(def.paceSec)} exam pace</>}</span></div>
          <div className="player-actions t2-actions">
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
          <div className="t2-submit-head"><ExamLogo exam={getExam(def.examId)!} size={36} className="ready" /><span><b>{def.title}</b><span className="muted small">{def.subtitle}</span></span></div>
          <div className="t2-submit-segs" aria-hidden="true">{ids.map((x) => <i key={x} className={`t2-seg ${paletteState(attempt, x)}`} />)}</div>
          <div className="submit-grid t2-submit-grid">
            <div className="ok"><b>{answered}</b><i>Answered</i></div>
            <div className={unanswered ? 'warn' : ''}><b>{unanswered}</b><i>Not answered</i></div>
            <div className="mk"><b>{attempt.marked.length}</b><i>Marked for review</i></div>
            <div><b>{fmtClock(left)}</b><i>Time left</i></div>
          </div>
          {unanswered > 0 && <p className="muted small">You still have {unanswered} unanswered question{unanswered === 1 ? '' : 's'}{left > 30 ? ` and ${fmtClock(left)} on the clock` : ''}. You cannot change answers after submitting.</p>}
          {unanswered === 0 && attempt.marked.length > 0 && <p className="muted small">Everything is answered. {attempt.marked.length} marked question{attempt.marked.length === 1 ? ' is' : 's are'} worth one last look if you have time.</p>}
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

/* ───────── result: celebration and diagnosis ───────── */
function Result({ def, attempt, update, onRetake }: { def: TestDef; attempt: Attempt; update: (fn: (a: Attempt) => Attempt) => void; onRetake: () => void }) {
  const s = useMemo(() => summarise(attempt), [attempt]);
  const [filter, setFilter] = useState<'all' | Outcome>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [lang] = useLang(s.rows[0].q);
  const once = useRef(false);
  // count this attempt into XP / streak / best score exactly once, even across reloads
  useEffect(() => {
    if (attempt.recorded || once.current) return;
    once.current = true;
    const prev = loadBest(def.key);
    if (!prev || s.marks > prev.marks) saveBest(def.key, { marks: s.marks, maxMarks: s.maxMarks, accuracy: s.accuracy, at: Date.now() });
    update((a) => ({ ...a, recorded: true, prevBest: prev ? { marks: prev.marks, maxMarks: prev.maxMarks } : null }));
    s.rows.filter((r) => r.outcome === 'correct' || r.outcome === 'wrong').forEach((r, i) => setTimeout(() => recordAnswer(r.q.id, r.outcome, r.q.exam), 500 + i * 220));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const longest = Math.max(...s.rows.map((r) => r.time), 1);
  // if every question was far quicker than exam pace, zoom in so the bars stay readable and say the pace line is off the chart
  const zoomed = longest < def.paceSec * 0.6;
  const maxT = zoomed ? longest * 1.35 : Math.max(def.paceSec * 1.25, longest);
  const slowest = s.rows.reduce((a, b) => (b.time > a.time ? b : a), s.rows[0]);
  const rows = s.rows.map((r, i) => ({ ...r, n: i + 1 })).filter((r) => filter === 'all' || r.outcome === filter);
  const faster = s.avgTime <= def.paceSec;
  const pct = s.maxMarks ? Math.max(0, Math.round((s.marks / s.maxMarks) * 100)) : 0;
  const verdict = pct >= 80 ? ['Exam-ready', 'You would walk out of this chapter smiling.'] : pct >= 55 ? ['Solid base', 'A couple of fixes away from strong.'] : pct > 0 ? ['A real start', 'The marks you want are in the review below.'] : ['Tough round', 'Slow down, read each solution, then come back at it.'];
  const wrong = s.rows.filter((r) => r.outcome === 'wrong'), skipped = s.rows.filter((r) => r.outcome === 'skipped');
  const gained = s.rows.filter((r) => r.outcome === 'correct').reduce((n, r) => n + r.marks, 0);
  const negative = wrong.reduce((n, r) => n + r.marks, 0);
  const leftOnTable = skipped.reduce((n, r) => n + (r.q.marking?.correct ?? 4), 0) + wrong.reduce((n, r) => n + (r.q.marking?.correct ?? 4), 0);
  const slowWrong = wrong.filter((r) => r.time > def.paceSec);
  const lost = wrong.reduce((n, r) => n + (r.q.marking?.correct ?? 4) - r.marks, 0);
  const fix = slowWrong.length ? <>You spent over exam pace on <b>{slowWrong.length}</b> question{slowWrong.length > 1 ? 's' : ''} and still got {slowWrong.length > 1 ? 'them' : 'it'} wrong. Learning to let go sooner is your quickest gain.</>
    : wrong.length ? <><b>{wrong.length}</b> wrong answer{wrong.length > 1 ? 's' : ''} cost you <b>{lost} marks</b> ({wrong.map((r) => r.q.topic).filter((t, i, a) => a.indexOf(t) === i).slice(0, 2).join(', ')}). Review {wrong.length > 1 ? 'those' : 'that'} first.</>
    : skipped.length ? <>No wrong answers. <b>{skipped.length}</b> skipped question{skipped.length > 1 ? 's' : ''} left <b>{skipped.reduce((n, r) => n + (r.q.marking?.correct ?? 4), 0)} marks</b> on the table; try them untimed below.</>
    : <>A clean sheet. Try the next size up, or a different chapter.</>;
  const firstFix = wrong[0] ?? skipped[0];
  const topics = [...new Set(s.rows.map((r) => r.q.topic))].map((t) => { const rs = s.rows.filter((r) => r.q.topic === t); return { t, rs, time: rs.reduce((n, r) => n + r.time, 0), marks: rs.reduce((n, r) => n + r.marks, 0) }; });
  const prev = attempt.prevBest;
  const delta = prev ? s.marks - prev.marks : null;
  const R = 66, C = 2 * Math.PI * R;
  const openRow = (qid: string) => { setFilter('all'); setOpen(qid); setTimeout(() => document.getElementById(`rev-${qid}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60); };
  return (
    <div className="page narrow result t2-result">
      <Link to={def.backUrl} className="back-link">← {def.backLabel}</Link>
      <section className="t2-hero">
        <div className="t2-ring" style={{ '--c': C } as React.CSSProperties}>
          <svg width="160" height="160" viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r={R} className="t2-ring-bg" /><circle cx="80" cy="80" r={R} className="t2-ring-fg" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} transform="rotate(-90 80 80)" /></svg>
          <span className="t2-ring-in score"><b><CountUp value={s.marks} /></b><span>/ {s.maxMarks}</span></span>
        </div>
        <div className="t2-hero-copy">
          <span className="t2-kicker">Your result{attempt.autoSubmitted ? ' · submitted automatically when time ran out' : ''}</span>
          <h1>{verdict[0]}</h1>
          <p className="t2-verdict">{verdict[1]}</p>
          <p className="lead t2-withlogo"><ExamLogo exam={getExam(def.examId)!} size={26} className="ready" />{def.title} · {def.subtitle}</p>
          <div className="t2-hero-chips">
            <span><b>{s.accuracy}%</b> accuracy on attempted</span>
            <span><b>{fmtDur(s.timeTaken)}</b> of {fmtDur(attempt.durationSec)}</span>
            {delta != null && <span className={delta > 0 ? 'up' : delta < 0 ? 'down' : ''}>{delta > 0 ? `▲ ${delta} better than your best (${prev!.marks})` : delta < 0 ? `▼ ${-delta} below your best (${prev!.marks})` : `Level with your best (${prev!.marks})`}</span>}
            {delta == null && <span>First attempt. This is the score to beat.</span>}
          </div>
          <div className="actions"><button className="btn t2-white" onClick={onRetake}>Retake test</button><Link className="btn t2-ghost" to={def.backUrl}>Back to {def.backLabel}</Link></div>
        </div>
      </section>

      <div className="insight big t2-fix"><span className="insight-ico"><Icon name="target" size={20} /></span><span><i>Your one biggest fix</i>{fix}</span>{firstFix && <button className="btn small t2-white" onClick={() => openRow(firstFix.q.id)}>Show me</button>}</div>

      <div className="t2-outcomes">
        <div className="t2-out ok"><span className="t2-out-ico"><Icon name="check" size={20} /></span><b><CountUp value={s.correct} /></b><i>Correct</i><span>+{gained} marks</span></div>
        <div className="t2-out no"><span className="t2-out-ico"><Icon name="close" size={20} /></span><b><CountUp value={s.wrong} /></b><i>Wrong</i><span>{negative} marks</span></div>
        <div className="t2-out sk"><span className="t2-out-ico"><Icon name="chevron" size={20} /></span><b><CountUp value={s.skipped} /></b><i>Skipped</i><span>0 marks</span></div>
      </div>

      <div className="card t2-card t2-marks">
        <div className="t2-card-head"><b>How your marks added up</b><span className="muted small">out of {s.maxMarks}</span></div>
        <div className="t2-wbar" role="img" aria-label={`Plus ${gained} from correct answers, ${negative} from wrong answers, net ${s.marks} of ${s.maxMarks}`}>
          {gained > 0 && <span className="g" style={{ flex: gained }}>+{gained}</span>}
          {negative < 0 && <span className="n" style={{ flex: -negative }}>{negative}</span>}
          {s.maxMarks - gained + negative > 0 && <span className="r" style={{ flex: Math.max(0, s.maxMarks - gained + negative) }} />}
        </div>
        <div className="t2-wlegend"><span><i className="g" />Earned <b>+{gained}</b></span><span><i className="n" />Negative marking <b>{negative}</b></span><span><i className="r" />Still available <b>{leftOnTable}</b></span><span className="t2-net">Net <b>{s.marks}</b></span></div>
      </div>

      <div className="stat-tiles three t2-time-tiles">
        <div className="tile"><i>Time taken</i><b>{fmtDur(s.timeTaken)}</b><span className="muted small">of {fmtDur(attempt.durationSec)}</span></div>
        <div className="tile"><i>Average per question</i><b>{fmtDur(s.avgTime)}</b><span className={`trend ${faster ? 'up' : 'down'}`}>{faster ? 'inside' : 'over'} exam pace of {fmtDur(def.paceSec)}</span></div>
        <div className="tile"><i>Slowest question</i><b>Q{s.rows.indexOf(slowest) + 1}</b><span className="muted small">{fmtDur(slowest.time)} · {slowest.q.topic}</span></div>
      </div>

      <div className="card chart-card t2-card">
        <div className="chart-head"><b>Time on each question</b><span className="legend"><i className="dot correct" />Correct<i className="dot wrong" />Wrong<i className="dot skipped" />Skipped<i className="dash" />Exam pace ({fmtDur(def.paceSec)})</span></div>
        <div className="timechart t2-chart" role="img" aria-label="Bar chart of time spent on each question against exam pace">
          {zoomed ? <div className="t2-offchart">▲ exam pace of {fmtDur(def.paceSec)} is above this chart: you were faster on every question</div> : <div className="pace-line" style={{ bottom: `${(def.paceSec / maxT) * 100}%` }}><span>exam pace · {fmtDur(def.paceSec)}</span></div>}
          {s.rows.map((r, i) => (
            <button key={r.q.id} className={`bar-col ${r.time > def.paceSec ? 'over' : ''}`} title={`Q${i + 1}: ${fmtDur(r.time)} · ${OUTCOME_LABEL[r.outcome]}`} onClick={() => openRow(r.q.id)}>
              <span className="bar-val">{fmtDur(r.time)}</span>
              <div className={`bar ${r.outcome}`} style={{ height: `${Math.max(1.5, (r.time / maxT) * 100)}%`, animationDelay: `${i * 60}ms` }} />
              <span className="bar-label">Q{i + 1}</span>
            </button>
          ))}
        </div>
        <p className="muted small t2-chart-note">Tap a bar to jump to that question’s solution. Bars above the dashed line took longer than the exam allows on average.</p>
      </div>

      <div className="card t2-card">
        <div className="t2-card-head"><b>Topic by topic</b><span className="muted small">where the marks and minutes went</span></div>
        <div className="table-wrap t2-topics">
          <table className="table">
            <thead><tr><th>Topic</th><th>Result</th><th>Marks</th><th>Time</th></tr></thead>
            <tbody>
              {topics.map((t) => (
                <tr key={t.t}><td><b>{t.t}</b></td><td><span className="t2-dots">{t.rs.map((r) => <i key={r.q.id} className={r.outcome} title={`Q${s.rows.indexOf(r) + 1}: ${OUTCOME_LABEL[r.outcome]}`} />)}</span></td><td className={t.marks > 0 ? 'pos' : t.marks < 0 ? 'neg' : ''}>{t.marks > 0 ? '+' : ''}{t.marks}</td><td>{fmtDur(t.time)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Reveal><div className="card teaser t2-teaser">
        <div className="teaser-blur" aria-hidden="true"><div className="tile"><i>Predicted percentile</i><b>94.2</b></div><div className="tile"><i>Silly mistakes</i><b>−8</b></div><div className="tile"><i>Within reach</i><b>+17</b></div><div className="tile"><i>Rank range</i><b>8k–11k</b></div></div>
        <div className="teaser-over">
          <span className="lock"><Icon name="lock" size={22} /></span>
          <h3>See what a full analysis looks like</h3>
          <p className="muted">Percentile and rank prediction, marks you could have saved, speed bands, your path through the paper and a comparison with toppers.</p>
          <div className="actions center"><Link className="btn primary" to="/test-analysis/sample/overview">See a sample analysis</Link><Link className="btn" to="/test-series">More tests</Link></div>
        </div>
      </div></Reveal>

      <section>
        <div className="review-head">
          <h2>Review with solutions</h2>
          <div className="seg">{(['all', 'wrong', 'skipped', 'correct'] as const).map((f) => <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f === 'all' ? 'All' : OUTCOME_LABEL[f]} <span className="count">{f === 'all' ? s.rows.length : s.rows.filter((r) => r.outcome === f).length}</span></button>)}</div>
        </div>
        {rows.length === 0 && <div className="empty small"><div className="muted">No questions in this filter.</div></div>}
        <div className="review-list">
          {rows.map((r) => (
            <div key={r.q.id} id={`rev-${r.q.id}`} className={`card review t2-review ${r.outcome} ${open === r.q.id ? 'is-open' : ''}`}>
              <button className="review-row" onClick={() => setOpen(open === r.q.id ? null : r.q.id)} aria-expanded={open === r.q.id}>
                <span className={`qnum ${r.outcome}`}>{r.n}</span>
                <span className="review-main"><RichHtml html={r.q.content[lang] ?? r.q.content.english} className="qrow-text" /><span className="t2-rev-meta"><span className="paper-tag t2-papertag"><ExamLogo exam={getExam(r.q.exam) ?? getExam(def.examId)!} size={18} className="ready" />{paperName(r.q)}</span><span>{r.q.topic}</span><span className={r.time > def.paceSec ? 'slow' : ''}><Icon name="clock" size={12} />{fmtDur(r.time)} spent</span></span></span>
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
