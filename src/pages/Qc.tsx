// QC preview: one question laid out in full (statement, options, answer, solution) so the QC script and a human reviewer see exactly what a student sees.
import { useParams, useSearchParams } from 'react-router-dom';
import { anyQuestion, paperName } from '../data';
import { RichHtml } from '../components/RichHtml';

export function QcPage() {
  const { id } = useParams(); const [sp] = useSearchParams(); const q = anyQuestion(id); const lang = sp.get('lang') ?? 'english';
  if (!q) return <div className="page" id="qc-missing">No such question</div>;
  const opts = q.options?.[lang] ?? q.options?.english ?? [];
  return (
    <div className="page narrow" id="qc" data-lang={lang}>
      <p className="muted small">{q.id} · {paperName(q)} · {q.subject} / {q.chapter} · {q.type} · {lang}</p>
      {q.passage && <div className="card" id="qc-passage"><RichHtml html={q.passage[lang] ?? q.passage.english} /></div>}
      <div className="card" id="qc-content" style={{ padding: 16 }}><RichHtml html={q.content[lang] ?? ''} /></div>
      <ol type="A" id="qc-options" style={{ display: 'grid', gap: 10, lineHeight: 2 }}>{opts.map((o, i) => <li key={i} data-correct={o.isCorrect}><RichHtml html={o.html} /></li>)}</ol>
      <p id="qc-answer"><b>Answer:</b> {q.answer ?? ''}</p>
      <div className="card" id="qc-solution" style={{ padding: 16 }}><RichHtml html={q.solution?.[lang] ?? q.solution?.english ?? ''} /></div>
    </div>
  );
}
