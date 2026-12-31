// Real PDFs: lays the questions out as a paper and opens the browser's print dialog, where every device offers "Save as PDF".
import { useEffect, useState } from 'react';
import type { Question } from '../data';
import { paperName } from '../data';
import { RichHtml } from './RichHtml';
/** solutions: answers with worked solutions after the questions. answerKey: just the answer of each question. lang: which language version to print (falls back to English). */
export interface PrintJob { title: string; questions: Question[]; solutions: boolean; answerKey?: boolean; lang?: string; subtitle?: string; nameLine?: boolean }
export const printPdf = (job: PrintJob) => window.dispatchEvent(new CustomEvent('yespyq:print', { detail: job }));
export function PrintSheet() {
  const [job, setJob] = useState<PrintJob | null>(null);
  useEffect(() => { const on = (e: Event) => setJob((e as CustomEvent).detail); window.addEventListener('yespyq:print', on); return () => window.removeEventListener('yespyq:print', on); }, []);
  useEffect(() => {
    if (!job) return;
    const old = document.title; document.title = `YesPYQ - ${job.title}`; let live = true;
    const end = () => { document.title = old; setJob(null); };
    window.addEventListener('afterprint', end, { once: true });
    const imgs = [...document.querySelectorAll<HTMLImageElement>('.print-sheet img')]; imgs.forEach((i) => { i.loading = 'eager'; });
    Promise.race([Promise.all([document.fonts?.ready, ...imgs.map((i) => i.decode().catch(() => {}))]), new Promise((r) => setTimeout(r, 2500))]).then(() => setTimeout(() => live && window.print(), 150));
    return () => { live = false; window.removeEventListener('afterprint', end); document.title = old; };
  }, [job]);
  if (!job) return null;
  const L = job.lang ?? 'english';
  const pick = <T,>(m?: Record<string, T>) => (m ? m[L] ?? m.english ?? Object.values(m)[0] : undefined);
  return (
    <div className="print-sheet">
      <header><b>YesPYQ</b><span>{job.title}</span><i>{job.subtitle ?? `${job.questions.length} questions${job.solutions ? ', with solutions' : ''}`}</i></header>
      {job.nameLine && <p className="ps-name"><span>Name</span><span>Date</span><span>Score ______ / {job.questions.length}</span></p>}
      {job.questions.map((q, i) => (
        <section key={q.id}><h4>{i + 1}. <small>{paperName(q)}</small></h4>{q.passage && <RichHtml html={pick(q.passage)} />}<RichHtml html={pick(q.content)} />
          {pick(q.options) && <ol type="A">{pick(q.options)!.map((o, k) => <li key={k}><RichHtml html={o.html} /></li>)}</ol>}</section>
      ))}
      {job.solutions && <><h3>Answers and solutions</h3>{job.questions.map((q, i) => <section key={q.id}><h4>{i + 1}. {q.answer ? `Answer: ${q.answer}` : 'Answer not available'}</h4>{pick(q.solution) ? <RichHtml html={pick(q.solution)} /> : <p>No solution available.</p>}</section>)}</>}
      {job.answerKey && !job.solutions && <><h3>Answer key</h3><ol className="ps-key">{job.questions.map((q) => <li key={q.id}>{q.answer ?? '—'}</li>)}</ol></>}
      <footer className="ps-foot">Made on yespyq.com</footer>
    </div>
  );
}
