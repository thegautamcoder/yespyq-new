import { Link, useParams, useSearchParams } from 'react-router-dom';
import { LANG_LABEL, examHasContent, examUrl, getExam, getGroup, getPaper, getPapers, paperQuestions, papersUrl, paperUrl } from '../data';
import { Breadcrumb, Icon, PdfButton } from '../components/ui';
import { QuestionCard } from '../components/QuestionCard';
import { ComingSoon, NotFound } from './Exam';

export default function PapersPage() {
  const { group, exam: examId } = useParams();
  const exam = getExam(examId);
  if (!exam || exam.group !== group) return <NotFound what="exam" />;
  const papers = getPapers(exam.id);
  const years = [...new Set(papers.map((p) => p.year))];
  return (
    <div className="page">
      <Breadcrumb items={[{ label: getGroup(exam.group)!.name, to: `/#${exam.group}` }, { label: exam.name, to: examUrl(exam) }, { label: 'Paper-wise' }]} />
      <div className="page-head"><div><h1>{exam.name} previous year papers</h1><p className="lead">Every paper with questions in order. Practise freely, download, or take it as a timed test.</p></div><Link className="btn" to={examUrl(exam)}><Icon name="list" />Chapter-wise</Link></div>
      {!examHasContent(exam) ? <ComingSoon exam={exam} /> : (
        <>
          <nav className="chip-row" aria-label="Years">{years.map((y) => <a key={String(y)} href={`#y-${y ?? 'undated'}`} className="chip-link">{y ?? 'Undated'}<span className="count">{papers.filter((p) => p.year === y).length}</span></a>)}</nav>
          {years.map((y) => (
            <section key={String(y)} id={`y-${y ?? 'undated'}`} className="year-section">
              <h2>{y ?? 'Year not tagged'}</h2>
              <div className="card list">
                {papers.filter((p) => p.year === y).map((p) => (
                  <div key={p.id} className="paper-row">
                    <div className="paper-row-main">
                      <Link to={paperUrl(exam, p.id)} className="paper-row-name">{p.name}</Link>
                      <div className="mix" title="Subject mix">{exam.subjects.map((s) => { const n = paperQuestions(p.id).filter((q) => q.subject === s.id).length; return n ? <span key={s.id} className={`subj-${s.id}`} style={{ flex: n }}>{s.name} {n}</span> : null; })}</div>
                      <div className="muted small">{p.count} questions · {p.languages.map((l) => LANG_LABEL[l] ?? l).join(', ')}{!p.shift && p.year ? ' · shift not tagged' : ''}</div>
                    </div>
                    <div className="actions">
                      <Link className="btn small" to={paperUrl(exam, p.id)}>Practice questions</Link>
                      <PdfButton label="PDF" what={p.name} className="btn small" />
                      <Link className="btn small primary" to={`${paperUrl(exam, p.id)}/test`}>Take as test</Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  );
}

const PER_PAGE = 4;
export function PaperPage() {
  const { group, exam: examId, paper: paperId } = useParams();
  const [sp] = useSearchParams();
  const exam = getExam(examId);
  const paper = getPaper(paperId);
  if (!exam || exam.group !== group || !paper || paper.exam !== exam.id) return <NotFound what="paper" />;
  const qs = paperQuestions(paper.id);
  const pages = Math.ceil(qs.length / PER_PAGE);
  const page = Math.min(pages - 1, Math.max(0, Number(sp.get('page') ?? 1) - 1));
  const shown = qs.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
  const url = (p: number) => `${paperUrl(exam, paper.id)}?page=${p + 1}`;
  return (
    <div className="page with-side">
      <aside className="sidebar">
        <details open={window.innerWidth > 860} className="sidebar-box">
          <summary className="sidebar-title">{exam.name} papers<Icon name="down" size={14} /></summary>
          {[...new Set(getPapers(exam.id).map((p) => p.year))].map((y) => (
            <div key={String(y)} className="side-unit">
              <div className="side-unit-name">{y ?? 'Year not tagged'}</div>
              {getPapers(exam.id).filter((p) => p.year === y).map((p) => <Link key={p.id} className={`side-link ${p.id === paper.id ? 'on' : ''}`} to={paperUrl(exam, p.id)}>{p.short}</Link>)}
            </div>
          ))}
        </details>
      </aside>
      <div className="content">
        <Breadcrumb items={[{ label: getGroup(exam.group)!.name, to: `/#${exam.group}` }, { label: exam.name, to: examUrl(exam) }, { label: 'Paper-wise', to: papersUrl(exam) }, { label: paper.short }]} />
        <div className="page-head">
          <div><h1>{paper.name}</h1><p className="lead">{qs.length} questions in paper order · {paper.languages.map((l) => LANG_LABEL[l] ?? l).join(', ')}</p></div>
          <div className="actions"><PdfButton what={paper.name} /><Link className="btn primary" to={`${paperUrl(exam, paper.id)}/test`}><Icon name="clock" />Take as test</Link></div>
        </div>
        <div className="qstack">{shown.map((q, i) => <QuestionCard key={q.id} q={q} number={page * PER_PAGE + i + 1} />)}</div>
        <div className="pager">
          {page > 0 ? <Link className="btn" to={url(page - 1)}>← Previous</Link> : <span className="btn disabled">← Previous</span>}
          <span className="muted small">Questions {page * PER_PAGE + 1}–{page * PER_PAGE + shown.length} of {qs.length}</span>
          {page < pages - 1 ? <Link className="btn primary" to={url(page + 1)}>Next →</Link> : <span className="btn disabled">Next →</span>}
        </div>
      </div>
    </div>
  );
}
