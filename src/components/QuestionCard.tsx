import { useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { LANG_LABEL, TYPE_SHORT, paperName, questionUrl, type Question } from '../data';
import { correctIndexes, grade, hasAnswer, isGradable, type Answer } from '../lib/test';
import { readStore, toast, useStore, writeStore } from '../lib/store';
import { XP_CORRECT, XP_TRY, recordAnswer, type Solved } from '../lib/progress';
import { Icon, Modal } from './ui';
import { RichHtml } from './RichHtml';
import { PaperTag } from './ExamLogo';
import { NoteButton } from '../pages/room/widgets';

const REASONS = ['Typo', 'Answer error', 'Classification error', 'Translation error', 'Other'];

export function ReportDialog({ q, onClose }: { q: Question; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  return (
    <Modal title="Report this question" onClose={onClose} footer={<>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn primary" disabled={!reason} onClick={() => { const all = readStore<unknown[]>('reports', []); writeStore('reports', [...all, { id: q.id, reason, note, at: Date.now() }]); toast('Noted on this device. Thanks for spotting it.'); onClose(); }}>Save report</button>
    </>}>
      <p className="muted small">{paperName(q)} · ID {q.id}</p>
      <div className="radio-list">
        {REASONS.map((r) => (
          <label key={r} className={reason === r ? 'on' : ''}><input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} />{r}</label>
        ))}
      </div>
      <textarea className="input" rows={3} placeholder="Tell us what is wrong (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
    </Modal>
  );
}

export function MarkingChips({ q }: { q: Question }) {
  if (!q.marking) return null;
  return <><span className="chip good">+{q.marking.correct}</span>{q.marking.wrong !== 0 && <span className="chip bad">{q.marking.wrong > 0 ? '+' : '−'}{Math.abs(q.marking.wrong)}</span>}</>;
}

export function useLang(q: Question): [string, (l: string) => void, string[]] {
  const [pref, setPref] = useStore<string>('lang', 'english');
  const langs = Object.keys(q.content);
  return [langs.includes(pref) ? pref : langs[0], setPref, langs];
}

export function LangSwitch({ q, lang, setLang }: { q: Question; lang: string; setLang: (l: string) => void }) {
  const langs = Object.keys(q.content);
  if (langs.length < 2) return null;
  return (
    <div className="seg" role="group" aria-label="Language">
      {langs.map((l) => <button key={l} className={l === lang ? 'on' : ''} onClick={() => setLang(l)}>{LANG_LABEL[l] ?? l}</button>)}
    </div>
  );
}

/** The answer input shared by practice cards and the test player. */
export function AnswerInput({ q, lang, value, onChange, reveal }: { q: Question; lang: string; value: Answer | undefined; onChange: (v: Answer | undefined) => void; reveal?: boolean }) {
  const opts = q.options[lang] ?? q.options.english ?? [];
  if (q.type === 'numerical') {
    return (
      <div className="numeric">
        <label>Your answer<input className="input" inputMode="decimal" placeholder="Type a number" disabled={reveal} value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value.replace(/[^0-9.\-]/g, ''))} /></label>
      </div>
    );
  }
  if (q.type === 'other' || !opts.length) return null;
  const multi = q.type === 'mcq-multi';
  const picked = (i: number) => (Array.isArray(value) ? value.includes(i) : value === i);
  const pick = (i: number) => {
    if (reveal) return;
    if (!multi) return onChange(value === i ? undefined : i);
    const cur = Array.isArray(value) ? value : [];
    onChange(cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i].sort());
  };
  const known = opts.some((o) => o.isCorrect);
  return (
    <div className="options" role={multi ? 'group' : 'radiogroup'}>
      {multi && !reveal && <div className="muted small">Select all that apply</div>}
      {opts.map((o, i) => {
        const state = reveal && known ? (o.isCorrect ? 'right' : picked(i) ? 'wrong' : '') : '';
        return (
          <button key={i} type="button" role={multi ? 'checkbox' : 'radio'} aria-checked={picked(i)} className={`option ${picked(i) ? 'picked' : ''} ${state}`} onClick={() => pick(i)}>
            <span className="option-key">{'ABCDEFGH'[i]}</span>
            <RichHtml html={o.html} className="option-body" />
            {state === 'right' && <span className="option-tag"><Icon name="check" size={14} />Correct</span>}
            {state === 'wrong' && <span className="option-tag">Your answer</span>}
          </button>
        );
      })}
    </div>
  );
}

export function Solution({ q, lang }: { q: Question; lang: string }) {
  const sol = q.solution[lang] ?? q.solution.english;
  const fellBack = !q.solution[lang] && !!sol && lang !== 'english';
  return (
    <div className="solution l2-sol">
      <div className="l2-sol-head"><span className="l2-sol-ico"><Icon name="bolt" size={15} /></span><span className="solution-head">Explanation</span><span className="l2-sol-why">Why this is the answer</span></div>
      {q.type !== 'mcq-single' && q.type !== 'mcq-multi' && q.answer != null && <p className="l2-sol-answer"><b>Answer:</b> {q.answer}</p>}
      {sol ? <RichHtml html={sol} className="l2-sol-body" /> : <p className="muted">A written solution has not been added for this question yet.</p>}
      {fellBack && <p className="muted small">Solution shown in English — the {LANG_LABEL[lang] ?? lang} version is not available yet.</p>}
      {q.videoSolutionUrl && (
        <a className="video l2-video" href={q.videoSolutionUrl} target="_blank" rel="noreferrer" onClick={(e) => { e.preventDefault(); toast('Video player opens here. Sample URL: ' + q.videoSolutionUrl); }}>
          <span className="l2-video-poster" aria-hidden="true"><span className="video-play"><Icon name="play" size={22} /></span><i /><i /><i /><i /><i /></span>
          <span className="l2-video-text"><span className="l2-video-tag"><Icon name="video" size={13} />Video solution</span><b>Watch the video solution</b><span className="muted small">Step-by-step walkthrough by a YesPYQ teacher</span></span>
          <span className="l2-video-go"><Icon name="chevron" /></span>
        </a>
      )}
    </div>
  );
}

export function QuestionMeta({ q, linkPaper = true }: { q: Question; linkPaper?: boolean }) {
  return (
    <div className="qmeta">
      {linkPaper ? <Link to={questionUrl(q)} className="paper-tag-link"><PaperTag q={q} /></Link> : <PaperTag q={q} />}
      <span className="chip">{TYPE_SHORT[q.type]}</span>
      <MarkingChips q={q} />
      {!q.verified && <span className="chip warn" title="Not yet checked by our team">Unverified</span>}
    </div>
  );
}

const DIFF_LABEL: Record<string, string> = { easy: 'Easy', moderate: 'Moderate', hard: 'Hard' };

/** Practice card: answer, check, read the explanation. No login needed. Keyboard: A–D or 1–4 to pick, Enter to check. */
export function QuestionCard({ q, number, highlight, onChecked }: { q: Question; number: number; highlight?: boolean; onChecked?: (id: string, outcome: string) => void }) {
  const [lang, setLang] = useLang(q);
  const [value, setValue] = useState<Answer | undefined>();
  const [checked, setChecked] = useState(false);
  const [gain, setGain] = useState(0);
  const [report, setReport] = useState(false);
  const [bookmarks, setBookmarks] = useStore<string[]>('bookmarks', []);
  const ref = useRef<HTMLElement>(null);
  const saved = bookmarks.includes(q.id);
  const gradable = isGradable(q);
  const outcome = checked ? grade(q, value) : null;
  const passage = q.passage?.[lang] ?? q.passage?.english;
  const answerText = q.type === 'numerical' ? q.answer : correctIndexes(q).map((i) => 'ABCD'[i]).join(', ');
  const opts = q.options[lang] ?? q.options.english ?? [];
  const isMcq = q.type === 'mcq-single' || q.type === 'mcq-multi';
  const check = () => {
    if (checked) return;
    const o = grade(q, value);
    const before = readStore<Solved>('solved', {})[q.id];
    setGain(o === 'correct' ? (before === undefined ? XP_CORRECT : before === 'wrong' ? XP_CORRECT - XP_TRY : 0) : o === 'wrong' && before === undefined ? XP_TRY : 0);
    setChecked(true); recordAnswer(q.id, o); onChecked?.(q.id, o);
  };
  const retry = () => { setChecked(false); setValue(undefined); ref.current?.focus(); };
  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    const t = e.target as HTMLElement;
    if (report || e.metaKey || e.ctrlKey || e.altKey || t.closest('.modal, .qtools, textarea, a')) return;
    const typing = t.tagName === 'INPUT';
    if (e.key === 'Enter' && !checked) { e.preventDefault(); check(); return; }
    if (typing || checked || !isMcq) return;
    const k = e.key.toLowerCase();
    const i = 'abcd'.includes(k) && k.length === 1 ? 'abcd'.indexOf(k) : '1234'.includes(k) && k.length === 1 ? '1234'.indexOf(k) : -1;
    if (i < 0 || i >= opts.length) return;
    e.preventDefault();
    if (q.type === 'mcq-single') setValue(value === i ? undefined : i);
    else { const cur = Array.isArray(value) ? value : []; setValue(cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i].sort()); }
  };
  const state = !checked ? '' : outcome === 'correct' ? 'l2-correct' : outcome === 'wrong' ? 'l2-wrong' : 'l2-shown';
  return (
    <article ref={ref} tabIndex={0} onKeyDown={onKey} className={`card qcard l2-q ${state} ${highlight ? 'qcard-hl' : ''}`} id={q.id} aria-label={`Question ${number}`}>
      <header className="qhead l2-qhead">
        <span className="qnum l2-qnum"><i>Q</i>{number}</span>
        <div className="l2-qhead-main">
          <QuestionMeta q={q} />
          <div className="l2-qsub">
            {q.difficulty && <span className={`l2-diff ${q.difficulty}`}><i />{DIFF_LABEL[q.difficulty] ?? q.difficulty}</span>}
            {q.topic && <span className="l2-topic qtopic"><Icon name="target" size={12} />{q.topic}</span>}
            {q.videoSolutionUrl && <span className="l2-hasvideo"><Icon name="video" size={12} />Video solution</span>}
          </div>
        </div>
        <div className="qtools">
          <LangSwitch q={q} lang={lang} setLang={setLang} />
          <button className={`icon-btn ${saved ? 'active' : ''}`} title={saved ? 'Remove bookmark' : 'Bookmark'} aria-label="Bookmark" aria-pressed={saved}
            onClick={() => { setBookmarks(saved ? bookmarks.filter((x) => x !== q.id) : [...bookmarks, q.id]); toast(saved ? 'Bookmark removed' : 'Saved to bookmarks'); }}><Icon name="bookmark" /></button>
          <NoteButton questionId={q.id} />
          <button className="icon-btn" title="Report an error" aria-label="Report an error" onClick={() => setReport(true)}><Icon name="flag" /></button>
        </div>
      </header>
      {passage && <RichHtml html={passage} className="passage" />}
      <RichHtml html={q.content[lang]} className="qtext" />
      <AnswerInput q={q} lang={lang} value={value} onChange={setValue} reveal={checked} />
      {!checked ? (
        <div className="qactions l2-actions">
          <button className="btn primary" onClick={check}>{q.type === 'other' ? 'Show answer' : 'Check answer'}</button>
          {isMcq && !hasAnswer(value) && <span className="muted small l2-skiphint">Not sure? Check anyway to see the answer.</span>}
          <span className="l2-keys" aria-hidden="true">{isMcq && <><kbd>A</kbd>–<kbd>{'ABCD'[Math.max(0, opts.length - 1)]}</kbd> pick</>}<kbd>Enter</kbd> check</span>
        </div>
      ) : (
        <div className={`qactions l2-result ${outcome ?? ''}`} role="status">
          <span className="l2-result-ico"><Icon name={outcome === 'correct' ? 'check' : outcome === 'wrong' ? 'close' : 'bolt'} size={20} /></span>
          <span className="l2-result-text">
            {!gradable && q.type !== 'other' && <span className="verdict neutral">Answer key not available yet</span>}
            {!gradable && q.type === 'other' && <span className="verdict neutral">Model answer below</span>}
            {outcome === 'correct' && <span className="verdict good">Correct</span>}
            {outcome === 'wrong' && <span className="verdict bad">Not quite — correct answer: {answerText}</span>}
            {outcome === 'skipped' && <span className="verdict neutral">Correct answer: {answerText}</span>}
            <span className="l2-result-sub">{outcome === 'correct' ? (gain ? 'Counted toward today’s goal and this chapter’s mastery.' : 'Already mastered. Nice to see it stick.') : outcome === 'wrong' ? 'Read the why below, then try it again to turn it green.' : gradable ? 'Not counted. Try it yourself next time for XP.' : 'Compare it with your own working.'}</span>
          </span>
          {gain > 0 && <span className={`l2-xp ${outcome === 'correct' ? 'ok' : ''}`}>+{gain} XP</span>}
          <button className="btn" onClick={retry}>Try again</button>
        </div>
      )}
      {checked && <Solution q={q} lang={lang} />}
      {report && <ReportDialog q={q} onClose={() => setReport(false)} />}
    </article>
  );
}
export { hasAnswer };
