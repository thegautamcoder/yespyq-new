// Real PDFs: lays the questions out as a paper and opens the browser's print dialog, where every device offers "Save as PDF".
import { useEffect, useState } from 'react';
import type { Question } from '../data';
import { paperName } from '../data';
import { RichHtml } from './RichHtml';
export interface PrintJob { title: string; questions: Question[]; solutions: boolean }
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
  return (
    <div className="print-sheet">
      <header><b>YesPYQ</b><span>{job.title}</span><i>{job.questions.length} questions{job.solutions ? ', with solutions' : ''}</i></header>
      {job.questions.map((q, i) => (
        <section key={q.id}><h4>{i + 1}. <small>{paperName(q)}</small></h4>{q.passage && <RichHtml html={q.passage.english} />}<RichHtml html={q.content.english ?? Object.values(q.content)[0]} />
          {q.options.english && <ol type="A">{q.options.english.map((o, k) => <li key={k}><RichHtml html={o.html} /></li>)}</ol>}</section>
      ))}
      {job.solutions && <><h3>Answers and solutions</h3>{job.questions.map((q, i) => <section key={q.id}><h4>{i + 1}. {q.answer ? `Answer: ${q.answer}` : 'Answer not available'}</h4>{q.solution.english && <RichHtml html={q.solution.english} />}</section>)}</>}
    </div>
  );
}
