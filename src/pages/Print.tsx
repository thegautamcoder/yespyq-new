// Print PYQ: pick an exam and chapters, set a few filters, look through the list, untick what you do not want,
// then print it or save it as a PDF (the browser's print dialog offers "Save as PDF" on every device).
import { Meta } from '../components/Meta';
import { T } from '../lib/titles';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LANG_LABEL, TYPE_ORDER, TYPE_SHORT, chaptersQuestions, examHasContent, examIndex, examUrl, getExam, ready, stripHtml, type QType, type Question } from '../data';
import { ExamSelect } from '../components/ExamSelect';
import { Breadcrumb, Icon } from '../components/ui';
import { printPdf } from '../components/PrintSheet';
import { toast, useStore } from '../lib/store';
import { PassStrip } from '../components/Pass';
import { LiveStrip } from '../components/Live';
import { countPaper } from '../lib/live';
import './print.css';

type Order = 'chapter' | 'newest' | 'shuffle';
type Include = 'solutions' | 'key' | 'none';
const COUNTS = [10, 25, 50, 100, 200];
const live = (id?: string | null) => { const e = getExam(id ?? undefined); return e && examHasContent(e) ? e.id : null; };

export default function PrintPage() {
  const [sp] = useSearchParams();
  const [roomExam] = useStore<string>('room:exam', 'jee-main');
  const [examId, setExamId] = useState(() => live(sp.get('exam')) ?? live(roomExam) ?? 'jee-main');
  const exam = getExam(examId)!;
  const index = examIndex(exam.id);
  const years = [...index.years].sort((a, b) => a - b);
  const [chapters, setChapters] = useState<string[]>([]);
  const [count, setCount] = useState(25);
  const [from, setFrom] = useState(0); const [to, setTo] = useState(9999); const [undated, setUndated] = useState(true);
  const [types, setTypes] = useState<Record<QType, boolean>>({ 'mcq-single': true, 'mcq-multi': true, numerical: true, other: true });
  const [order, setOrder] = useState<Order>('chapter');
  const [include, setInclude] = useState<Include>('solutions');
  const [lang, setLang] = useState('english');
  const [title, setTitle] = useState(''); const [nameLine, setNameLine] = useState(true);
  const [list, setList] = useState<Question[] | null>(null); const [off, setOff] = useState<Set<string>>(new Set()); const [busy, setBusy] = useState(false);
  const change = <T,>(set: (v: T) => void) => (v: T) => { set(v); setList(null); };       // any change to the recipe clears the built list
  const pickExam = (id: string) => { setExamId(id); setChapters([]); setFrom(0); setTo(9999); setLang('english'); setList(null); };
  const n = (key: string) => index.chapters[key]?.ids.length ?? 0;
  const available = chapters.reduce((sum, k) => sum + n(k), 0);
  const toggle = (key: string) => change(setChapters)(chapters.includes(key) ? chapters.filter((k) => k !== key) : [...chapters, key]);
  const nameOf = (key: string) => { const [sid, cid] = key.split('/'); return exam.subjects.find((s) => s.id === sid)?.units.flatMap((u) => u.chapters).find((c) => c.id === cid)?.name ?? cid; };
  const autoTitle = `${exam.name} PYQs${chapters.length === 1 ? ` · ${nameOf(chapters[0])}` : ''}`;
  const build = async () => {
    if (!chapters.length) return toast('Tick at least one chapter first.');
    setBusy(true);
    try {
      let qs = (await ready(() => chaptersQuestions(exam.id, chapters))).filter((q) => types[q.type] && (q.year ? q.year >= from && q.year <= to : undated));
      if (order === 'newest') qs = [...qs].sort((a, b) => (b.year ?? 0) - (a.year ?? 0)).slice(0, count);
      else if (order === 'shuffle') { qs = [...qs]; for (let i = qs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [qs[i], qs[j]] = [qs[j], qs[i]]; } qs = qs.slice(0, count); }
      else if (qs.length > count) {
        // chapter order: share the quota across the chosen chapters instead of filling it from the first one
        const buckets = new Map<string, Question[]>(); for (const q of qs) { const k = `${q.subject}/${q.chapter}`; const b = buckets.get(k); if (b) b.push(q); else buckets.set(k, [q]); }
        const take = new Map<string, number>(); let left = count; let moved = true;
        while (left > 0 && moved) { moved = false; for (const [k, b] of buckets) { const t = take.get(k) ?? 0; if (t < b.length && left > 0) { take.set(k, t + 1); left--; moved = true; } } }
        qs = [...buckets].flatMap(([k, b]) => b.slice(0, take.get(k) ?? 0));
      }
      setList(qs); setOff(new Set());
      if (!qs.length) toast('No questions match these filters. Widen the years or the question types.');
      else setTimeout(() => document.getElementById('pr-review')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    } finally { setBusy(false); }
  };
  const chosen = (list ?? []).filter((q) => !off.has(q.id));
  const print = () => {
    if (!chosen.length) return toast('Keep at least one question ticked.');
    countPaper();
    printPdf({ title: title.trim() || autoTitle, subtitle: `${exam.name} · ${chapters.length} chapter${chapters.length === 1 ? '' : 's'} · ${chosen.length} question${chosen.length === 1 ? '' : 's'}`, questions: chosen, solutions: include === 'solutions', answerKey: include === 'key', lang, nameLine });
  };
  const hasHindi = (exam.languages ?? []).includes('hindi');
  return (
    <div className="page pr-page">
      <header className="l2-band pr-band">
        <Breadcrumb items={[{ label: 'Print PYQ' }]} />
        <div className="pr-hero">
          <div className="pr-hero-copy">
            <Meta {...T.page.print} /><h1>Your own question paper, <em>ready in 30 seconds.</em></h1>
            <p>Pick the chapters, choose the years and how many questions, and get a clean paper to print or save as a PDF. Real previous-year questions from {exam.name}, free, no sign-up.</p>
            <ul className="pr-points">
              <li><Icon name="check" size={16} />Only the chapters and years you want</li>
              <li><Icon name="check" size={16} />Worked solutions, or just an answer key for a real self-test</li>
              <li><Icon name="check" size={16} />Name, date and score line on top, like a class test</li>
            </ul>
            <div className="pr-hero-cta"><a className="btn ts3-go" href="#pr-start"><Icon name="pdf" />Make my paper</a><span>{Object.values(index.chapters).filter((c) => c.ids.length).length.toLocaleString('en-IN')} chapters · {index.total.toLocaleString('en-IN')} questions to choose from</span></div>
          </div>
          <div className="pr-hero-art" aria-hidden="true">
            <span className="trio-sheet back"><span className="ts-h"><b>Answer key</b></span><span className="ts-o"><i>1. B</i><i>2. D</i><i>3. A</i><i>4. C</i><i>5. B</i><i>6. A</i></span></span>
            <span className="trio-sheet"><span className="ts-h"><b>YesPYQ</b><i>{exam.name} · 25 questions</i></span><span className="ts-n"><i>Name</i><i>Date</i><i>Score __ / 25</i></span><span className="ts-q"><b>1.</b><u /><u /></span><span className="ts-o"><i>A</i><i>B</i><i>C</i><i>D</i></span><span className="ts-q"><b>2.</b><u /><u /></span><span className="ts-o"><i>A</i><i>B</i><i>C</i><i>D</i></span><span className="ts-q"><b>3.</b><u /><u /></span><em>PDF</em></span>
          </div>
        </div>
      </header>
      <PassStrip place="print" text="Print as many papers as you like" />
      <LiveStrip papers />
      <div className="pr-grid" id="pr-start">
        <div className="pr-form">
          <section className="card pr-step">
            <h2><span>1</span>Exam and chapters<i>{chapters.length} chosen</i></h2>
            <div className="pr-row"><span className="pr-label">Exam</span><ExamSelect value={exam.id} onChange={pickExam} label="Exam" /><Link className="pr-link" to={examUrl(exam)}>Open {exam.name}</Link></div>
            {exam.subjects.map((s, i) => {
              const keys = s.units.flatMap((u) => u.chapters.map((c) => `${s.id}/${c.id}`)).filter((k) => n(k) > 0); const on = keys.filter((k) => chapters.includes(k)).length;
              if (!keys.length) return null;
              return (
                <details key={s.id} className="pr-subject" open={i === 0 && exam.subjects.length <= 6}>
                  <summary><b>{s.name}</b><span className="muted small">{on ? `${on} of ${keys.length} chosen` : `${keys.length} chapters`}</span><Icon name="down" size={14} /></summary>
                  <div className="pr-subject-tools"><button className="pr-link" onClick={() => change(setChapters)(on === keys.length ? chapters.filter((k) => !keys.includes(k)) : [...new Set([...chapters, ...keys])])}>{on === keys.length ? 'Clear all' : 'Select all'}</button></div>
                  <div className="pr-checks">
                    {s.units.flatMap((u) => u.chapters.map((c) => { const key = `${s.id}/${c.id}`; if (!n(key)) return null; const sel = chapters.includes(key);
                      return <label key={key} className={`pr-check ${sel ? 'on' : ''}`}><input type="checkbox" checked={sel} onChange={() => toggle(key)} /><span>{c.name}</span><em>{n(key)}</em></label>; }))}
                  </div>
                </details>
              );
            })}
          </section>
          <section className="card pr-step">
            <h2><span>2</span>Which questions</h2>
            <div className="pr-row"><span className="pr-label">How many</span><div className="seg">{COUNTS.map((c) => <button key={c} className={count === c ? 'on' : ''} onClick={() => change(setCount)(c)}>{c}</button>)}</div></div>
            {years.length > 1 && (
              <div className="pr-row"><span className="pr-label">Years</span>
                <select className="input pr-year" aria-label="From year" value={from || years[0]} onChange={(e) => change(setFrom)(Number(e.target.value))}>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select>
                <span className="muted">to</span>
                <select className="input pr-year" aria-label="To year" value={to === 9999 ? years[years.length - 1] : to} onChange={(e) => change(setTo)(Number(e.target.value))}>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select>
                <label className="pr-tick"><input type="checkbox" checked={undated} onChange={(e) => change(setUndated)(e.target.checked)} />Include questions with no year tagged</label>
              </div>
            )}
            <details className="pr-more"><summary>More choices: question types and order</summary>
            <div className="pr-row"><span className="pr-label">Types</span><div className="pr-chips">{TYPE_ORDER.map((t) => <button key={t} className={`chip-link ${types[t] ? 'on' : ''}`} aria-pressed={types[t]} onClick={() => change(setTypes)({ ...types, [t]: !types[t] })}>{TYPE_SHORT[t]}</button>)}</div></div>
            <div className="pr-row"><span className="pr-label">Order</span><div className="seg">{([['chapter', 'Chapter by chapter'], ['newest', 'Newest first'], ['shuffle', 'Shuffled']] as const).map(([k, l]) => <button key={k} className={order === k ? 'on' : ''} onClick={() => change(setOrder)(k)}>{l}</button>)}</div></div>
            </details>
          </section>
          <section className="card pr-step">
            <h2><span>3</span>What goes on the paper</h2>
            <div className="pr-row"><span className="pr-label">After the questions</span><div className="seg">{([['solutions', 'Answers and solutions'], ['key', 'Answer key only'], ['none', 'Nothing']] as const).map(([k, l]) => <button key={k} className={include === k ? 'on' : ''} onClick={() => setInclude(k)}>{l}</button>)}</div></div>
            {hasHindi && <div className="pr-row"><span className="pr-label">Language</span><div className="seg">{['english', 'hindi'].map((l) => <button key={l} className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>{LANG_LABEL[l]}</button>)}</div><span className="muted small">Questions without a Hindi version print in English.</span></div>}
            <details className="pr-more"><summary>Paper title and name line</summary>
            <div className="pr-row"><span className="pr-label">Title</span><input className="input pr-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={autoTitle} maxLength={90} aria-label="Title on the paper" /></div>
            <div className="pr-row"><span className="pr-label">Top line</span><label className="pr-tick"><input type="checkbox" checked={nameLine} onChange={(e) => setNameLine(e.target.checked)} />Add a line for name, date and score</label></div>
            </details>
          </section>
          {list && list.length > 0 && (
            <section className="card pr-step pr-review" id="pr-review">
              <h2><span>4</span>Review and print<i>{chosen.length} of {list.length} ticked</i></h2>
              <div className="pr-review-tools"><button className="pr-link" onClick={() => setOff(new Set())}>Tick all</button><button className="pr-link" onClick={() => setOff(new Set(list.map((q) => q.id)))}>Untick all</button><span className="muted small">Untick anything you do not want on paper.</span></div>
              <ol className="pr-list">
                {list.map((q, i) => { const sel = !off.has(q.id);
                  return <li key={q.id} className={sel ? 'on' : ''}><label><input type="checkbox" checked={sel} onChange={() => { const s = new Set(off); if (sel) s.add(q.id); else s.delete(q.id); setOff(s); }} /><b>{i + 1}</b><span className="pr-q">{stripHtml(q.content.english ?? Object.values(q.content)[0] ?? '').slice(0, 150) || 'Question'}</span><em>{q.year ?? '—'}</em></label></li>; })}
              </ol>
              <div className="pr-review-foot"><button className="btn primary" onClick={print}><Icon name="pdf" />Print or save as PDF · {chosen.length}</button><span className="muted small">In the print window choose “Save as PDF” to keep a file.</span></div>
            </section>
          )}
        </div>
        <aside className="pr-side">
          <div className="card pr-summary">
            <span className="pr-sheet" aria-hidden="true"><b>PYQ</b><i /><i /><i /><i /><i /></span>
            <h3>{title.trim() || autoTitle}</h3>
            <dl>
              <div><dt>Chapters</dt><dd>{chapters.length || '—'}</dd></div>
              <div><dt>Questions in them</dt><dd>{available ? available.toLocaleString('en-IN') : '—'}</dd></div>
              <div><dt>On your paper</dt><dd>{list ? chosen.length : chapters.length ? `up to ${Math.min(count, available)}` : '—'}</dd></div>
              <div><dt>After the questions</dt><dd>{include === 'solutions' ? 'Solutions' : include === 'key' ? 'Answer key' : 'Nothing'}</dd></div>
            </dl>
            {list && list.length > 0
              ? <button className="btn primary pr-go" onClick={print}><Icon name="pdf" />Print or save as PDF</button>
              : <button className="btn primary pr-go" disabled={busy || !chapters.length} onClick={build}><Icon name="list" />{busy ? 'Collecting questions…' : 'Show my questions'}</button>}
            {list && list.length > 0 && <button className="btn pr-go" onClick={build} disabled={busy}>{order === 'shuffle' ? 'Shuffle again' : 'Rebuild the list'}</button>}
            <p className="muted small">{!chapters.length ? 'Tick one or more chapters to begin.' : list ? 'Change anything on the left and the list is rebuilt.' : 'Next: look through the list and untick what you do not need.'}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
