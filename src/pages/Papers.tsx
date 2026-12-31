import { Meta } from '../components/Meta';
import { T } from '../lib/titles';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { LANG_LABEL, examHasContent, examTotal, examUrl, formatDate, getExam, getGroup, getPaper, getPapers, hasPapers, paperQuestions, papersUrl, paperUrl, type Exam, type Paper, type PaperInfo } from '../data';
import { fmtDur, loadAttempt, summarise } from '../lib/test';
import { chapterProgress, useProgress, type Solved } from '../lib/progress';
import { Breadcrumb, Icon, PdfButton } from '../components/ui';
import { QuestionCard } from '../components/QuestionCard';
import { ExamLogo, photoStyle } from '../components/ExamLogo';
import { Ring } from '../components/Momentum';
import { CountUp, Reveal } from '../components/motion';
import { ComingSoon, NotFound } from './Exam';
import './library2.css';

const isEvening = (shift: string) => /even|after|2|ii/i.test(shift);
function DateBlock({ p }: { p: Paper }) {
  if (!p.paperDate) return <span className="l2-date undated"><b>?</b><i>no date</i></span>;
  const [d, m] = formatDate(p.paperDate, false).split(' ');
  return <span className="l2-date"><b>{d}</b><i>{m}</i></span>;
}
function ShiftBadge({ p }: { p: Paper }) {
  if (!p.shift) return p.year ? <span className="l2-shift none">Shift not tagged</span> : null;
  const eve = isEvening(p.shift);
  return <span className={`l2-shift ${eve ? 'eve' : 'morn'}`}><Icon name={eve ? 'moon' : 'sun'} size={13} />{p.shift}</span>;
}
/** What the student last did with this paper as a test, if anything. */
function attemptNote(p: Paper) {
  const a = loadAttempt(`paper:${p.id}`);
  if (!a) return null;
  if (!a.submittedAt) return { label: 'Test in progress', cta: 'Resume test' };
  const s = summarise(a);
  return { label: `Last test: ${s.marks}/${s.maxMarks}`, cta: 'Retake as test' };
}

function PaperRow({ exam, p, solved }: { exam: Exam; p: PaperInfo; solved: Solved }) {
  const cp = chapterProgress(solved, p.ids);
  const note = attemptNote(p);
  return (
    <div className={`l2-paper ${cp.total > 0 && cp.right === cp.total ? 'done' : ''}`}>
      <DateBlock p={p} />
      <div className="l2-paper-main">
        <div className="l2-paper-top"><Link to={paperUrl(exam, p.id)} className="paper-row-name l2-paper-name">{p.shift ? p.name.replace(` · ${p.shift}`, '') : p.name}</Link><ShiftBadge p={p} />{note && <span className="l2-attempt"><Icon name="clock" size={12} />{note.label}</span>}</div>
        <div className="mix l2-mix" title="Subject mix">{exam.subjects.map((s) => { const n = p.bySubject[s.id] ?? 0; return n ? <span key={s.id} className={`subj-${s.id}`} style={{ flex: n }}>{s.name} {n}</span> : null; })}</div>
        <div className="muted small">{p.count} questions · {p.languages.map((l) => LANG_LABEL[l] ?? l).join(', ')} · {fmtDur(p.count * (exam.secondsPerQuestion ?? 120))} at exam pace</div>
      </div>
      <div className="l2-paper-prog" title={`${cp.right} of ${cp.total} mastered`}><Ring value={cp.right} max={cp.total} size={44} stroke={5}><b>{cp.pct}%</b></Ring><span className="small">{cp.done ? <><b>{cp.done}</b>/{cp.total} tried</> : 'Not started'}</span></div>
      <div className="actions l2-paper-actions">
        <Link className="btn small" to={paperUrl(exam, p.id)}>Practise</Link>
        <PdfButton questions={() => paperQuestions(p.id)} count={p.count} label="PDF" what={p.name} className="btn small" />
        <Link className="btn small primary" to={`${paperUrl(exam, p.id)}/test`}>{note?.cta ?? 'Take as test'}</Link>
      </div>
    </div>
  );
}

export default function PapersPage() {
  const { group, exam: examId } = useParams();
  const exam = getExam(examId);
  const { solved } = useProgress();
  if (!exam || exam.group !== group) return <NotFound what="exam" />;
  if (examHasContent(exam) && !hasPapers(exam)) return (
    <div className="page l2-papers">
      <header className="l2-band l2-band-wide" style={photoStyle(exam)}>
        <Breadcrumb items={[{ label: getGroup(exam.group)!.name, to: `/#${exam.group}` }, { label: exam.name, to: examUrl(exam) }, { label: 'Paper-wise' }]} />
        <div className="l2-band-row"><ExamLogo exam={exam} size={62} className="ready" /><div className="l2-band-title"><h1>{exam.name} previous year questions</h1><span>These questions are sorted chapter by chapter. Shift-by-shift papers are not available for this exam yet.</span></div></div>
      </header>
      <div className="empty"><div className="empty-mark"><Icon name="list" size={26} /></div><h3>Practise {exam.name} chapter-wise</h3><p className="muted">{examTotal(exam.id).toLocaleString('en-IN')} questions with answers and solutions, grouped by subject and chapter, each tagged with its year where known.</p><div className="actions center"><Link className="btn primary" to={examUrl(exam)}>Open chapters</Link><Link className="btn" to={`/tests/${exam.id}`}>Chapter tests</Link></div></div>
    </div>
  );
  const papers = getPapers(exam.id);
  const years = [...new Set(papers.map((p) => p.year))];
  const dated = years.filter((y): y is number => !!y);
  const all = { length: examTotal(exam.id) };
  const tried = papers.filter((p) => p.ids.some((id) => id in solved)).length;
  const nextPaper = papers.find((p) => p.ids.some((id) => !(id in solved)));
  return (
    <div className="page l2-papers">
      <header className="l2-band l2-band-wide" style={photoStyle(exam)}>
        <Breadcrumb items={[{ label: getGroup(exam.group)!.name, to: `/#${exam.group}` }, { label: exam.name, to: examUrl(exam) }, { label: 'Paper-wise' }]} />
        <div className="l2-band-row">
          <ExamLogo exam={exam} size={62} className="ready" />
          <div className="l2-band-title"><Meta {...T.papers(exam)} /><h1>{exam.name} previous year papers</h1><span>Every paper with questions in order. Practise freely, download, or take it as a timed test.</span></div>
          <Link className="btn l2-band-btn" to={examUrl(exam)}><Icon name="list" />Chapter-wise</Link>
        </div>
        {examHasContent(exam) && (
          <div className="l2-band-stats">
            <div><b><CountUp value={papers.length} /></b><i>papers</i></div>
            <div><b>{dated.length ? `${Math.min(...dated)}–${String(Math.max(...dated)).slice(2)}` : '—'}</b><i>{dated.length} years</i></div>
            <div><b><CountUp value={all.length} /></b><i>questions</i></div>
            <div><b><CountUp value={tried} /></b><i>papers you have started</i></div>
            {nextPaper && <Link to={paperUrl(exam, nextPaper.id)} className="l2-band-next"><i>{tried ? 'Continue with' : 'Start with the newest'}</i><b>{nextPaper.short}</b><Icon name="chevron" /></Link>}
          </div>
        )}
      </header>
      {!examHasContent(exam) ? <ComingSoon exam={exam} /> : (
        <>
          <nav className="chip-row l2-years" aria-label="Years">{years.map((y) => <a key={String(y)} href={`#y-${y ?? 'undated'}`} className="chip-link">{y ?? 'Undated'}<span className="count">{papers.filter((p) => p.year === y).length}</span></a>)}</nav>
          <div className="l2-timeline">
            {years.map((y) => {
              const list = papers.filter((p) => p.year === y);
              const qn = list.reduce((n, p) => n + p.count, 0);
              return (
                <section key={String(y)} id={`y-${y ?? 'undated'}`} className="year-section l2-year">
                  <div className="l2-year-mark"><span className="l2-year-num">{y ?? '—'}</span><h2>{y ?? 'Year not tagged'}</h2><span className="muted small">{list.length} {list.length === 1 ? 'paper' : 'papers'} · {qn} questions</span></div>
                  <div className="l2-year-list">{list.map((p, i) => <Reveal key={p.id} delay={i * 50}><PaperRow exam={exam} p={p} solved={solved} /></Reveal>)}</div>
                </section>
              );
            })}
          </div>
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
  const { solved } = useProgress();
  if (!exam || exam.group !== group || !paper || paper.exam !== exam.id) return <NotFound what="paper" />;
  const allQs = paperQuestions(paper.id);
  const subj = exam.subjects.find((s) => s.id === sp.get('subject'));
  const qs = subj ? allQs.filter((q) => q.subject === subj.id) : allQs;
  const pages = Math.max(1, Math.ceil(qs.length / PER_PAGE));
  const page = Math.min(pages - 1, Math.max(0, Number(sp.get('page') ?? 1) - 1));
  const shown = qs.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
  const url = (p: number, s = subj?.id) => `${paperUrl(exam, paper.id)}?${s ? `subject=${s}&` : ''}page=${p + 1}`;
  const cp = chapterProgress(solved, allQs.map((q) => q.id));
  const marks = allQs.reduce((n, q) => n + (q.marking?.correct ?? 0), 0);
  const firstUnsolved = qs.findIndex((q) => !(q.id in solved));
  const note = attemptNote(paper);
  return (
    <div className="page with-side l2-paperpage">
      <aside className="sidebar l2-side">
        <details open={window.innerWidth > 860} className="sidebar-box">
          <summary className="sidebar-title">{exam.name} papers<Icon name="down" size={14} /></summary>
          {[...new Set(getPapers(exam.id).map((p) => p.year))].map((y) => (
            <div key={String(y)} className="side-unit">
              <div className="side-unit-name">{y ?? 'Year not tagged'}</div>
              {getPapers(exam.id).filter((p) => p.year === y).map((p) => {
                const c = chapterProgress(solved, p.ids);
                return <Link key={p.id} className={`side-link l2-side-link ${p.id === paper.id ? 'on' : ''}`} to={paperUrl(exam, p.id)}><span className="l2-side-name">{p.short}</span><span className="l2-side-prog"><Ring value={c.right} max={c.total} size={18} stroke={3} /><b>{c.right}/{c.total}</b></span></Link>;
              })}
            </div>
          ))}
        </details>
      </aside>
      <div className="content">
        <header className="l2-band" style={photoStyle(exam)}>
          <Breadcrumb items={[{ label: getGroup(exam.group)!.name, to: `/#${exam.group}` }, { label: exam.name, to: examUrl(exam) }, { label: 'Paper-wise', to: papersUrl(exam) }, { label: paper.short }]} />
          <div className="l2-band-row">
            <DateBlock p={paper} />
            <div className="l2-band-title"><Meta {...T.paper(paper.name, allQs.length)} /><h1>{paper.name}</h1><span>{allQs.length} questions in paper order · {paper.languages.map((l) => LANG_LABEL[l] ?? l).join(', ')}</span></div>
            <Ring value={cp.right} max={cp.total} size={62} stroke={6}><b>{cp.pct}%</b></Ring>
          </div>
          <div className="l2-band-stats">
            <div><b>{paper.shift || '—'}</b><i>{paper.shift ? 'shift' : 'shift not tagged'}</i></div>
            <div><b>{marks}</b><i>marks</i></div>
            <div><b>{fmtDur(allQs.length * (exam.secondsPerQuestion ?? 120))}</b><i>at exam pace</i></div>
            <div><b>{cp.right}/{cp.total}</b><i>mastered</i></div>
            <span className="l2-band-actions"><PdfButton questions={() => paperQuestions(paper.id)} what={paper.name} className="btn l2-band-btn" /><Link className="btn l2-band-main" to={`${paperUrl(exam, paper.id)}/test`}><Icon name="clock" />{note?.cta ?? 'Take as test'}</Link></span>
          </div>
        </header>
        <div className="l2-tabs" role="tablist" aria-label="Subjects">
          <Link role="tab" aria-selected={!subj} className={!subj ? 'on' : ''} to={url(0, '')}>All<span>{allQs.length}</span></Link>
          {exam.subjects.map((s) => { const n = allQs.filter((q) => q.subject === s.id).length; return n ? <Link key={s.id} role="tab" aria-selected={subj?.id === s.id} className={`subj-${s.id} ${subj?.id === s.id ? 'on' : ''}`} to={url(0, s.id)}><i />{s.name}<span>{n}</span></Link> : null; })}
          {firstUnsolved >= 0 && Math.floor(firstUnsolved / PER_PAGE) !== page && <Link className="l2-jump" to={url(Math.floor(firstUnsolved / PER_PAGE))}><Icon name="bolt" size={14} />First unsolved: Q{allQs.indexOf(qs[firstUnsolved]) + 1}</Link>}
        </div>
        <div className="qstack">{shown.map((q) => <QuestionCard key={q.id} q={q} number={allQs.indexOf(q) + 1} />)}</div>
        <div className="pager">
          {page > 0 ? <Link className="btn" to={url(page - 1)}>← Previous</Link> : <span className="btn disabled">← Previous</span>}
          <span className="muted small">Questions {page * PER_PAGE + 1}–{page * PER_PAGE + shown.length} of {qs.length}{subj ? ` in ${subj.name}` : ''}</span>
          {page < pages - 1 ? <Link className="btn primary" to={url(page + 1)}>Next →</Link> : <span className="btn disabled">Next →</span>}
        </div>
      </div>
    </div>
  );
}
