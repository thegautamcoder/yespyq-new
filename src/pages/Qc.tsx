// QC preview: one question laid out in full (statement, options, answer, solution), exactly as a student's browser draws it.
// scripts/qc.mjs opens this page once and hands it each question through window.__qcRender, so unreleased questions never need to be published.
import { useEffect, useState } from 'react';
import { paperName, type Question } from '../data';
import { RichHtml } from '../components/RichHtml';

export function QcPage() {
  const [state, setState] = useState<{ q: Question; lang: string; n: number } | null>(null);
  useEffect(() => { let n = 0; (window as unknown as { __qcRender: (q: Question, lang: string) => void }).__qcRender = (q, lang) => setState({ q, lang, n: ++n }); }, []);
  if (!state) return <div className="page" id="qc-wait">QC preview. Waiting for a question from the QC script.</div>;
  const { q, lang, n } = state; const opts = q.options?.[lang] ?? q.options?.english ?? [];
  return (
    <div className="page narrow" id="qc" data-n={n} data-lang={lang} key={n}>
      <p className="muted small">{q.id} · {paperName(q)} · {q.subject} / {q.chapter} · {q.type} · {lang}</p>
      {q.passage && <div className="card" id="qc-passage"><RichHtml html={q.passage[lang] ?? q.passage.english} /></div>}
      <div className="card" id="qc-content" style={{ padding: 16 }}><RichHtml html={q.content[lang] ?? ''} /></div>
      <ol type="A" id="qc-options" style={{ display: 'grid', gap: 10, lineHeight: 2 }}>{opts.map((o, i) => <li key={i} data-correct={o.isCorrect}><RichHtml html={o.html} /></li>)}</ol>
      <p id="qc-answer"><b>Answer:</b> {q.answer ?? ''}</p>
      <div className="card" id="qc-solution" style={{ padding: 16 }}><RichHtml html={q.solution?.[lang] ?? q.solution?.english ?? ''} /></div>
    </div>
  );
}
