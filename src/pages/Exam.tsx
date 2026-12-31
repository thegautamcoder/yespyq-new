import { Meta } from '../components/Meta';
import { T } from '../lib/titles';
import { Fragment, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CountUp } from '../components/motion';
import { LangSelect } from '../components/LangSelect';
import { examIndex, chapterIds, isPracticeSet, siteSummary } from '../data';
import './examchapter.css';
import { chapterStats, chapterUrl, examHasContent, examUrl, getExam, getGroup, getPapers, getSubject, hasPapers, papersUrl, paperUrl, subjectUrl, type Exam } from '../data';
import { Breadcrumb, Empty, Icon, PdfButton, Trend } from '../components/ui';
import { ExamLogo, photoStyle } from '../components/ExamLogo';
import { Ring } from '../components/Momentum';
import { chapterProgress, useProgress } from '../lib/progress';

export function NotFound({ what = 'page' }: { what?: string }) {
  return <div className="page"><Empty title={`We could not find that ${what}`}><p>It may have moved. <Link to="/">Go to all exams</Link></p></Empty></div>;
}
export function ComingSoon({ exam }: { exam: Exam }) {
  return <Empty title={`${exam.name} questions are being added`}><p>We are adding exams one by one. JEE Main is ready to practise now. <Link to="/past-years/jee/jee-main">Open JEE Main</Link></p></Empty>;
}

type Sort = 'weight' | 'rising' | 'progress' | 'unit';
const SORTS: [Sort, string][] = [['weight', 'Highest weightage'], ['rising', 'Rising fastest'], ['progress', 'My progress'], ['unit', 'Syllabus order']];
// Exams without dated papers have no "share of the paper": chapters are ranked by how many questions they hold, and no trend is claimed.
const SORTS_PLAIN: [Sort, string][] = [['weight', 'Most questions'], ['progress', 'My progress'], ['unit', 'By subject']];

export default function ExamPage() {
  const { group, exam: examId, subject: subjectId } = useParams();
  const prog = useProgress();
  const [sort, setSort] = useState<Sort>('weight');
  const exam = getExam(examId);
  if (!exam || exam.group !== group) return <NotFound what="exam" />;
  const only = getSubject(exam, subjectId);
  if (subjectId && !only) return <NotFound what="subject" />;
  const subjects = only ? [only] : exam.subjects;
  const crumbs = [{ label: getGroup(exam.group)!.name, to: `/#${exam.group}` }, { label: exam.name, to: only ? examUrl(exam) : undefined }, ...(only ? [{ label: only.name }] : [])];
  if (!examHasContent(exam)) {
    return (
      <div className="page">
        <Breadcrumb items={crumbs} />
        <div className="page-head"><div className="title-with-logo"><ExamLogo exam={exam} size={56} /><div><h1>{exam.name} {isPracticeSet(exam) ? 'questions' : 'previous year questions'}</h1></div></div></div>
        <ComingSoon exam={exam} />
      </div>
    );
  }
  const rows = subjects.flatMap((s) => s.units.flatMap((u) => u.chapters.map((c) => {
    const ids = chapterIds(exam.id, s.id, c.id);
    return { s, u, c, st: chapterStats(exam.id, s.id, c.id), cp: chapterProgress(prog.solved, ids), n: ids.length };
  }))).filter((r) => r.n > 0 || !r.st.total);     // chapters with nothing in the chosen language step aside
  const papersOn = hasPapers(exam);
  const totalQ = rows.reduce((n, r) => n + r.n, 0), right = rows.reduce((n, r) => n + r.cp.right, 0);
  const w = (r: typeof rows[number]) => (papersOn ? r.st.latest?.weightage ?? 0 : totalQ ? (r.n / totalQ) * 100 : 0);
  const ch = (r: typeof rows[number]) => (papersOn ? r.st.latest?.change ?? -999 : -999);
  const ranked = [...rows].sort((x, y) => w(y) - w(x));
  const sorted = sort === 'unit' ? rows : sort === 'rising' ? [...rows].sort((x, y) => ch(y) - ch(x)) : sort === 'progress' ? [...rows].sort((x, y) => y.cp.pct - x.cp.pct || y.cp.done - x.cp.done) : ranked;
  const maxW = Math.max(...rows.map(w), 1);
  const top = ranked[0], riser = [...rows].sort((x, y) => ch(y) - ch(x)).find((r) => r !== top && ch(r) > 0), untouched = ranked.find((r) => r.cp.done === 0 && r !== top && r !== riser);
  const latestYear = top?.st.latest?.year;
  // paper split of the latest year where papers are dated; otherwise how the whole bank divides between subjects (top four, rest together)
  const split = exam.subjects.map((s) => ({ id: s.id, name: s.name, n: papersOn ? examIndex(exam.id).subjectLatest[s.id] ?? 0 : rows.filter((r) => r.s.id === s.id).reduce((n, r) => n + r.n, 0) })).filter((x) => x.n).sort((a, b) => (papersOn ? 0 : b.n - a.n));
  const share = papersOn || split.length <= 5 ? split : [...split.slice(0, 4), { id: 'others', name: 'Others', n: split.slice(4).reduce((n, x) => n + x.n, 0) }];
  const shareTotal = share.reduce((n, x) => n + x.n, 0) || 1;
  const Row = ({ r, rank }: { r: typeof rows[number]; rank?: number }) => {
    const l = r.st.latest;
    return (
      <Link to={chapterUrl(exam, r.s.id, r.c.id)} className={`ch-row subj-${r.s.id} ${rank && rank <= 3 ? 'top' : ''}`}>
        <span className="ch-rank">{rank ?? <Icon name="list" size={14} />}</span>
        <span className="ch-name"><b>{r.c.name}</b><i><em />{r.s.name} · {r.u.name}{r.c.syllabusReduced && <span className="chip warn">Syllabus reduced</span>}</i></span>
        <span className="ch-year">{!papersOn ? <><b>{r.n.toLocaleString('en-IN')}</b><i>questions</i></> : l ? <><b>{l.questions}</b><i>Qs in {l.year}</i></> : <i>no dated Qs</i>}</span>
        <span className="ch-weight"><span className="ch-bar"><span style={{ width: `${(w(r) / maxW) * 100}%` }} /></span><b>{!papersOn ? w(r).toFixed(1) + '%' : l ? l.weightage.toFixed(1) + '%' : '—'}</b></span>
        <span className="ch-trend">{papersOn && l && <Trend change={l.change} />}</span>
        <span className="ch-prog"><Ring value={r.cp.right} max={r.cp.total} size={30} stroke={4} /><i>{r.cp.right}/{r.cp.total}</i></span>
        <span className="ch-go"><Icon name="chevron" size={16} /></span>
      </Link>
    );
  };
  return (
    <div className="exam-page">
      <section className="ex-hero" style={photoStyle(exam)}>
        <div className="ex-hero-in">
          <Breadcrumb items={crumbs} />
          <LangSelect examId={exam.id} />
          <div className="ex-hero-main">
            <ExamLogo exam={exam} size={76} className="ready" />
            <div className="ex-hero-title">
              <Meta {...(only ? T.subject(exam, only.name) : T.exam(exam, siteSummary().exams[exam.id]?.total ?? 0, siteSummary().exams[exam.id]?.minYear, siteSummary().exams[exam.id]?.maxYear))} /><h1>{exam.name} {only ? only.name + ' ' : ''}<em>{isPracticeSet(exam) ? 'questions' : 'previous year questions'}</em></h1>
              <p>{papersOn ? `Chapter-wise PYQs with solutions, ranked by how much each chapter counted in ${latestYear ?? 'the latest year'}.` : 'Chapter-wise PYQs with worked solutions. The chapters with the most questions come first.'}</p>
              <div className="ex-cta">
                <Link className="btn ex-white" to={top ? chapterUrl(exam, top.s.id, top.c.id) : examUrl(exam)}><Icon name="bolt" />Start with {top?.c.name ?? 'a chapter'}</Link>
                {hasPapers(exam) ? <Link className="btn ex-ghost" to={papersUrl(exam)}><Icon name="doc" />Paper-wise</Link> : <Link className="btn ex-ghost" to={`/tests/${exam.id}`}><Icon name="clock" />Chapter tests</Link>}
                <Link className="btn ex-ghost" to={`/print-pyq?exam=${exam.id}`}><Icon name="pdf" />Print PYQ</Link>
              </div>
            </div>
            <div className="ex-ring"><Ring value={right} max={totalQ} size={112} stroke={10}><b><CountUp value={totalQ ? Math.round((right / totalQ) * 100) : 0} suffix="%" /></b></Ring><span>{right} of {totalQ} mastered</span></div>
          </div>
          <div className="ex-stats">
            <div><b><CountUp value={totalQ} /></b><i>questions</i></div>
            <div><b><CountUp value={rows.length} /></b><i>chapters</i></div>
            {hasPapers(exam) ? <div><b><CountUp value={getPapers(exam.id).length} /></b><i>papers</i></div> : <div><b><CountUp value={examIndex(exam.id).years.length} /></b><i>years covered</i></div>}
            <div className="ex-share"><i>{papersOn ? `${latestYear} paper split` : 'Questions by subject'}</i><span className="share-bar">{share.map((x) => <span key={x.id} className={`subj-${x.id}`} style={{ flex: x.n }} title={`${x.name}: ${Math.round((x.n / shareTotal) * 100)}%`}>{x.n / shareTotal >= 0.1 ? `${x.name} ` : ''}{Math.round((x.n / shareTotal) * 100)}%</span>)}</span></div>
          </div>
        </div>
      </section>
      <div className="page">
        <nav className="subj-tabs" aria-label="Subjects">
          <Link to={examUrl(exam)} className={!only ? 'on' : ''}>All subjects<span>{exam.subjects.reduce((n, s) => n + s.units.reduce((m, u) => m + u.chapters.length, 0), 0)}</span></Link>
          {exam.subjects.map((s) => <Link key={s.id} to={subjectUrl(exam, s.id)} className={`subj-${s.id} ${only?.id === s.id ? 'on' : ''}`}><i />{s.name}<span>{s.units.reduce((m, u) => m + u.chapters.length, 0)}</span></Link>)}
        </nav>
        <div className="spot-grid">
          {top && <Link to={chapterUrl(exam, top.s.id, top.c.id)} className="spot spot-top"><span className="spot-tag"><Icon name="fire" size={14} />Start here</span><b>{top.c.name}</b><p>{papersOn ? `The biggest share of the paper: ${w(top).toFixed(1)}% in ${top.st.latest?.year}.` : `The biggest chapter here, ${w(top).toFixed(1)}% of all ${exam.name} questions.`} {top.cp.done ? `You have mastered ${top.cp.right} of ${top.cp.total}.` : top.cp.total > 60 ? `${top.cp.total.toLocaleString('en-IN')} questions to work through.` : `${top.cp.total} questions, about ${Math.max(1, Math.round((top.cp.total * (exam.secondsPerQuestion ?? 120)) / 60))} minutes.`}</p><span className="spot-go">{top.cp.done ? 'Continue' : 'Begin'} →</span></Link>}
          {riser && <Link to={chapterUrl(exam, riser.s.id, riser.c.id)} className="spot spot-rise"><span className="spot-tag"><Icon name="up" size={14} />Rising</span><b>{riser.c.name}</b><p>Up {ch(riser).toFixed(1)} points on last year. Examiners are leaning on it more.</p><span className="spot-go">Open →</span></Link>}
          {untouched && <Link to={chapterUrl(exam, untouched.s.id, untouched.c.id)} className="spot spot-new"><span className="spot-tag"><Icon name="target" size={14} />Not started yet</span><b>{untouched.c.name}</b><p>{papersOn ? `Worth ${w(untouched).toFixed(1)}% and you have not tried a single question. A quick win.` : `${untouched.n.toLocaleString('en-IN')} questions and you have not tried one yet. A quick win.`}</p><span className="spot-go">Try one →</span></Link>}
        </div>
        <div className="list-head">
          <h2>{only ? only.name : 'All'} chapters <span className="muted h-count">{rows.length}</span></h2>
          <div className="seg">{(papersOn ? SORTS : SORTS_PLAIN).map(([k, label]) => <button key={k} className={sort === k ? 'on' : ''} onClick={() => setSort(k)}>{label}</button>)}</div>
        </div>
        <div className="ch-cols" aria-hidden="true"><span>#</span><span>Chapter</span><span>{papersOn ? 'Latest year' : 'Questions'}</span><span>{papersOn ? 'Weightage' : 'Share of bank'}</span><span>{papersOn ? 'Trend' : ''}</span><span>Mastered</span><span /></div>
        {sort !== 'unit' ? (
          <div className="ch-list" key={sort}>{sorted.map((r, i) => <Fragment key={r.s.id + r.c.id}>{Row({ r, rank: sort === 'weight' ? i + 1 : undefined })}</Fragment>)}</div>
        ) : subjects.map((s) => (
          <section key={s.id} id={s.id} className={`subject-section subj-${s.id}`}>
            <h3 className="subj-head"><span className="subj-dot" />{s.name}</h3>
            {s.units.map((u) => (
              <div key={u.name}><h4 className="unit-head">{u.name}</h4><div className="ch-list">{rows.filter((r) => r.s.id === s.id && r.u.name === u.name).map((r) => <Fragment key={r.c.id}>{Row({ r })}</Fragment>)}</div></div>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}

// The PDFs page lives in its own file.
export { PdfsPage } from './Pdfs';
