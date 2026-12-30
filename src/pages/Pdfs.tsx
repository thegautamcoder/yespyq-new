import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { LANG_LABEL, chapterQuestions, paperQuestions, chapterUrl, examHasContent, examTotal, chapterIds, examUrl, formatDate, getExam, getGroup, getPapers, paperUrl } from '../data';
import { Breadcrumb, Icon, PdfButton } from '../components/ui';
import { ExamLogo, photoStyle } from '../components/ExamLogo';
import { CountUp } from '../components/motion';
import { ComingSoon, NotFound } from './Exam';
import './library2.css';

export function PdfsPage() {
  const { group, exam: examId } = useParams();
  const exam = getExam(examId);
  const [withSol, setWithSol] = useState(true);
  if (!exam || exam.group !== group) return <NotFound what="exam" />;
  const papers = getPapers(exam.id);
  const chapters = exam.subjects.flatMap((s) => s.units.flatMap((u) => u.chapters));
  const kind = withSol ? 'with solutions' : 'questions only';
  return (
    <div className="page l2-pdfs">
      <header className="l2-band l2-band-wide" style={photoStyle(exam)}>
        <Breadcrumb items={[{ label: getGroup(exam.group)!.name, to: `/#${exam.group}` }, { label: exam.name, to: examUrl(exam) }, { label: 'PYQ PDFs' }]} />
        <div className="l2-band-row">
          <ExamLogo exam={exam} size={62} className="ready" />
          <div className="l2-band-title"><h1>{exam.name} PYQ PDFs</h1><span>Printable question papers and chapter-wise sets, with answer keys.</span></div>
          <Link className="btn l2-band-btn" to={examUrl(exam)}><Icon name="list" />Chapter-wise</Link>
        </div>
        {examHasContent(exam) && (
          <div className="l2-band-stats">
            {papers.length > 0 && <div><b><CountUp value={papers.length} /></b><i>full papers</i></div>}
            <div><b><CountUp value={chapters.length} /></b><i>chapter sets</i></div>
            <div><b><CountUp value={examTotal(exam.id)} /></b><i>questions in all</i></div>
            <span className="l2-band-actions">
              <span className="l2-toggle" role="group" aria-label="What to include">
                <button className={withSol ? 'on' : ''} onClick={() => setWithSol(true)}>With solutions</button>
                <button className={!withSol ? 'on' : ''} onClick={() => setWithSol(false)}>Questions only</button>
              </span>
            </span>
          </div>
        )}
      </header>
      {!examHasContent(exam) ? <ComingSoon exam={exam} /> : (
        <>
          {papers.length > 0 && <section className="l2-pdf-sec">
            <div className="l2-sec-head"><span className="l2-kicker">Print and sit it like the real thing</span><h2>Full papers</h2><p className="muted">{withSol ? 'Answer key and worked solutions follow the last question, so you can attempt first and check after.' : 'Just the paper, exactly in order. Good for a timed sitting on paper.'}</p></div>
            <div className="l2-files">
              {papers.map((p) => (
                <div key={p.id} className="l2-filecard">
                  <span className="l2-sheet" aria-hidden="true"><b>{p.year ?? '—'}</b><i /><i /><i /><i /></span>
                  <div className="l2-filecard-main">
                    <Link to={paperUrl(exam, p.id)}>{p.paperDate ? formatDate(p.paperDate) : 'Year not tagged'}{p.shift ? ` · ${p.shift}` : ''}</Link>
                    <span className="muted small">{p.count} questions · {p.languages.map((l) => LANG_LABEL[l] ?? l).join(', ')}</span>
                  </div>
                  <PdfButton questions={() => paperQuestions(p.id)} solutions={kind.toLowerCase().includes("solution")} label="PDF" what={`${p.name} (${kind})`} className="btn small" />
                </div>
              ))}
            </div>
          </section>}
          <section className="l2-pdf-sec">
            <div className="l2-sec-head"><span className="l2-kicker">One chapter at a time</span><h2>Chapter-wise sets</h2><p className="muted">Every PYQ of a chapter in one file, newest paper first.</p></div>
            <div className="l2-shelves">
              {exam.subjects.map((s) => (
                <div key={s.id} className={`l2-shelf subj-${s.id}`}>
                  <div className="l2-shelf-head"><i /><b>{s.name}</b><span className="muted small">{s.units.reduce((n, u) => n + u.chapters.length, 0)} sets</span></div>
                  {s.units.flatMap((u) => u.chapters.map((c) => {
                    const n = chapterIds(exam.id, s.id, c.id).length;
                    return (
                      <div key={c.id} className="l2-booklet">
                        <span className="l2-booklet-spine" aria-hidden="true" />
                        <div><Link to={chapterUrl(exam, s.id, c.id)}>{c.name}</Link><span className="muted small">{u.name} · {n} questions</span></div>
                        <PdfButton questions={() => chapterQuestions(exam.id, s.id, c.id)} solutions={kind.toLowerCase().includes("solution")} label="PDF" what={`${exam.name} ${c.name} (${kind})`} className="btn small" />
                      </div>
                    );
                  }))}
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
