import { Link, useParams } from 'react-router-dom';
import { chapterStats, chapterUrl, examHasContent, examUrl, getExam, getGroup, getPapers, getSubject, papersUrl, paperUrl, subjectUrl, type Exam } from '../data';
import { Breadcrumb, Empty, Icon, PdfButton, Trend } from '../components/ui';
import { ExamLogo } from '../components/ExamLogo';
import { Ring } from '../components/Momentum';
import { chapterProgress, useProgress } from '../lib/progress';
import { chapterQuestions } from '../data';

export function NotFound({ what = 'page' }: { what?: string }) {
  return <div className="page"><Empty title={`We could not find that ${what}`}><p>It may have moved. <Link to="/">Go to all exams</Link></p></Empty></div>;
}
export function ComingSoon({ exam }: { exam: Exam }) {
  return <Empty title={`${exam.name} questions are being added`}><p>This preview has sample content for JEE Main and NEET. <Link to="/past-years/jee/jee-main">Open JEE Main</Link></p></Empty>;
}

function topChapter(examId: string, s: { id: string; units: { chapters: { id: string }[] }[] }) {
  const all = s.units.flatMap((u) => u.chapters.map((c) => ({ id: c.id, w: chapterStats(examId, s.id, c.id).latest?.weightage ?? 0 })));
  return all.sort((a, b) => b.w - a.w)[0]?.id;
}

export default function ExamPage() {
  const { group, exam: examId, subject: subjectId } = useParams();
  const prog = useProgress();
  const exam = getExam(examId);
  if (!exam || exam.group !== group) return <NotFound what="exam" />;
  const only = getSubject(exam, subjectId);
  if (subjectId && !only) return <NotFound what="subject" />;
  const subjects = only ? [only] : exam.subjects;
  return (
    <div className="page">
      <Breadcrumb items={[{ label: getGroup(exam.group)!.name, to: `/#${exam.group}` }, { label: exam.name, to: only ? examUrl(exam) : undefined }, ...(only ? [{ label: only.name }] : [])]} />
      <div className="page-head">
        <div className="title-with-logo"><ExamLogo exam={exam} size={56} className="ready" /><div>
          <h1>{exam.name} {only ? only.name + ' ' : ''}previous year questions</h1>
          <p className="lead">Chapter-wise PYQs with solutions. Each chapter shows how much it counted in the latest year.</p>
        </div></div>
        <Link className="btn primary" to={papersUrl(exam)}><Icon name="doc" />Paper-wise</Link>
      </div>
      {!examHasContent(exam) ? <ComingSoon exam={exam} /> : (
        <>
          <div className="exam-top">
            <nav className="chip-row" aria-label="Subjects">
              {exam.subjects.map((s) => only ? <Link key={s.id} to={subjectUrl(exam, s.id)} className={`chip-link ${s.id === only.id ? 'on' : ''}`}>{s.name}</Link> : <a key={s.id} href={`#${s.id}`} className="chip-link">{s.name}</a>)}
              {only && <Link to={examUrl(exam)} className="chip-link">All subjects</Link>}
            </nav>
            <Link to={`${examUrl(exam)}/pdfs`} className="card pdf-card"><span className="pdf-ico"><Icon name="pdf" size={22} /></span><span><b>{exam.name} PYQ PDFs</b><span className="muted small">Chapter-wise and full papers, printable</span></span><Icon name="chevron" /></Link>
          </div>
          {subjects.map((s) => (
            <section key={s.id} id={s.id} className={`subject-section subj-${s.id}`}>
              <h2><span className="subj-dot" /><Link to={subjectUrl(exam, s.id)}>{s.name}</Link><span className="muted h-count">{s.units.reduce((n, u) => n + u.chapters.length, 0)} chapters</span></h2>
              {(() => {
                const all = s.units.flatMap((u) => u.chapters.map((c) => ({ c, st: chapterStats(exam.id, s.id, c.id) }))).filter((x) => x.st.latest);
                if (!all.length) return null;
                const top = [...all].sort((a, b) => b.st.latest!.weightage - a.st.latest!.weightage)[0];
                const riser = [...all].sort((a, b) => (b.st.latest!.change ?? -99) - (a.st.latest!.change ?? -99))[0];
                return <p className="insight slim"><span className="insight-ico"><Icon name="bolt" size={16} /></span><span>Start with <Link to={chapterUrl(exam, s.id, top.c.id)}><b>{top.c.name}</b></Link>: the highest share of {s.name} in {top.st.latest!.year} ({top.st.latest!.weightage.toFixed(1)}%).{riser.c.id !== top.c.id && (riser.st.latest!.change ?? 0) > 0 ? <> Fastest riser: <Link to={chapterUrl(exam, s.id, riser.c.id)}><b>{riser.c.name}</b></Link>.</> : null}</span></p>;
              })()}
              {s.units.map((u) => (
                <div key={u.name}>
                  <h3 className="unit-head">{u.name}</h3>
                  <div className="grid chapter-grid">
                    {u.chapters.map((c) => {
                      const st = chapterStats(exam.id, s.id, c.id);
                      const l = st.latest;
                      const cp = chapterProgress(prog.solved, chapterQuestions(exam.id, s.id, c.id).map((q) => q.id));
                      return (
                        <Link key={c.id} to={chapterUrl(exam, s.id, c.id)} className="card chapter-card">
                          <div className="chapter-card-name">{c.name}{topChapter(exam.id, s) === c.id && <span className="chip hot">High yield</span>}{c.syllabusReduced && <span className="chip warn">Syllabus reduced</span>}</div>
                          {l ? (
                            <div className="chapter-card-stats">
                              <span><b>{l.year}</b><i>latest year</i></span>
                              <span><b>{l.questions}</b><i>questions</i></span>
                              <span><b>{l.weightage.toFixed(1)}%</b><i>weightage</i></span>
                              <Trend change={l.change} />
                            </div>
                          ) : <div className="muted small">No dated questions yet</div>}
                          <div className="wbar" aria-hidden="true"><span style={{ width: `${Math.min(100, (l?.weightage ?? 0) * 4)}%` }} /></div>
                          <div className="chapter-card-foot"><span className="cprog"><Ring value={cp.right} max={cp.total} size={26} stroke={3.5} /><span className="muted small">{cp.done ? <><b>{cp.right}/{cp.total}</b> mastered</> : `${st.total} questions · not started`}</span></span><span className="go">{cp.done ? 'Continue' : 'Start'} <Icon name="chevron" size={12} /></span></div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </section>
          ))}
        </>
      )}
    </div>
  );
}

export function PdfsPage() {
  const { group, exam: examId } = useParams();
  const exam = getExam(examId);
  if (!exam || exam.group !== group) return <NotFound what="exam" />;
  return (
    <div className="page">
      <Breadcrumb items={[{ label: getGroup(exam.group)!.name, to: `/#${exam.group}` }, { label: exam.name, to: examUrl(exam) }, { label: 'PYQ PDFs' }]} />
      <div className="page-head"><div><h1>{exam.name} PYQ PDFs</h1><p className="lead">Printable question papers and chapter-wise sets, with answer keys.</p></div></div>
      {!examHasContent(exam) ? <ComingSoon exam={exam} /> : (
        <div className="two-col">
          <section>
            <h2>Full papers</h2>
            <div className="card list">
              {getPapers(exam.id).map((p) => <div key={p.id} className="list-row"><Link to={paperUrl(exam, p.id)}>{p.name}</Link><PdfButton label="PDF" what={p.name} className="btn small" /></div>)}
            </div>
          </section>
          <section>
            <h2>Chapter-wise</h2>
            <div className="card list">
              {exam.subjects.flatMap((s) => s.units.flatMap((u) => u.chapters.map((c) => (
                <div key={s.id + c.id} className="list-row"><Link to={chapterUrl(exam, s.id, c.id)}>{c.name}<span className="muted small"> · {s.name}</span></Link><PdfButton label="PDF" what={c.name} className="btn small" /></div>
              ))))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
