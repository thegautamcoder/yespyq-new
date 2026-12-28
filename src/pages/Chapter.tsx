import { useEffect, useState } from 'react';
import { writeStore } from '../lib/store';
import { Link, useParams } from 'react-router-dom';
import { TYPE_LABEL, TYPE_ORDER, chapterQuestions, chapterStats, examUrl, getChapter, getExam, getGroup, getSubject, paperName, questionUrl, subjectUrl, testUrl } from '../data';
import { Breadcrumb, Empty, Icon, PdfButton, Trend } from '../components/ui';
import { ChapterSidebar } from '../components/Sidebar';
import { RichHtml } from '../components/RichHtml';
import { fmtDur } from '../lib/test';
import { CountUp } from '../components/motion';
import { Ring } from '../components/Momentum';
import { chapterProgress, useProgress } from '../lib/progress';
import { NotFound } from './Exam';

export default function ChapterPage() {
  const { group, exam: examId, subject: subjectId, chapter: chapterId } = useParams();
  const exam = getExam(examId);
  const subject = getSubject(exam, subjectId);
  const chapter = getChapter(subject, chapterId);
  const [open, setOpen] = useState(false);
  const prog = useProgress();
  useEffect(() => { if (exam && subject && chapter) writeStore('last', { title: chapter.name, sub: `${exam.name} · ${subject.name}`, url: `/past-years/${exam.group}/${exam.id}/${subject.id}/${chapter.id}` }); }, [exam, subject, chapter]);
  if (!exam || exam.group !== group || !subject || !chapter) return <NotFound what="chapter" />;
  const qs = chapterQuestions(exam.id, subject.id, chapter.id);
  const st = chapterStats(exam.id, subject.id, chapter.id);
  const pace = exam.secondsPerQuestion ?? 120;
  return (
    <div className="page with-side">
      <ChapterSidebar exam={exam} subject={subject} activeChapter={chapter.id} />
      <div className="content">
        <Breadcrumb items={[{ label: getGroup(exam.group)!.name, to: `/#${exam.group}` }, { label: exam.name, to: examUrl(exam) }, { label: subject.name, to: subjectUrl(exam, subject.id) }, { label: chapter.name }]} />
        <div className="page-head">
          <div>
            <h1>{chapter.name} <span className="h-sub">{exam.name} previous year questions</span></h1>
            {chapter.syllabusReduced && <span className="chip warn">Syllabus reduced</span>}
          </div>
          <div className="actions">
            <PdfButton what={`${exam.name} ${chapter.name}`} />
            {qs[0] && <Link className="btn" to={questionUrl(qs[0])}><Icon name="list" />Start practice</Link>}
            {qs.length > 0 && <Link className="btn primary" to={testUrl(exam, subject.id, chapter.id, 10)}><Icon name="clock" />Take a test</Link>}
          </div>
        </div>
        {qs.length === 0 ? <Empty title="No questions tagged to this chapter yet">Check back soon.</Empty> : (
          <>
            {(() => { const cp = chapterProgress(prog.solved, qs.map((q) => q.id)); const nextQ = qs.find((q) => !(q.id in prog.solved)) ?? qs[0]; return (
              <Link to={questionUrl(nextQ)} className="mastery"><Ring value={cp.right} max={cp.total} size={64} stroke={7}><b>{cp.pct}%</b></Ring><span><i>Your mastery of {chapter.name}</i><b>{cp.done === 0 ? `0 of ${cp.total} solved. Your first one takes under a minute.` : cp.right === cp.total ? 'Every question mastered. Take the timed test to lock it in.' : `${cp.right} of ${cp.total} mastered${cp.done - cp.right ? ` · ${cp.done - cp.right} to retry` : ''}. ${cp.total - cp.done} left.`}</b><span className="mastery-bar"><span style={{ width: `${cp.pct}%` }} /></span></span><span className="btn primary">{cp.done ? 'Continue' : 'Start solving'} →</span></Link>
            ); })()}
            <div className="stat-tiles">
              <div className="tile"><i>Total questions</i><b><CountUp value={st.total} /></b></div>
              <div className="tile"><i>Papers covered</i><b><CountUp value={st.papers} /></b></div>
              <div className="tile"><i>Weightage in {st.latest?.year ?? '—'}</i><b>{st.latest ? <CountUp value={st.latest.weightage} decimals={1} suffix="%" /> : '—'}</b>{st.latest && <Trend change={st.latest.change} />}</div>
              <div className="tile"><i>Years covered</i><b><CountUp value={st.yearsCovered} /></b>{st.minYear && <span className="muted small">{st.minYear}–{st.maxYear}</span>}</div>
            </div>
            {st.latest && (() => {
              const asked = st.years.filter((y) => y.questions > 0).length, of = st.years.length;
              const per = st.latest.avgPerPaper;
              const rising = (st.latest.change ?? 0) > 0;
              return (
                <div className="insight"><span className="insight-ico"><Icon name="target" size={18} /></span>
                  <span><b>What this means for you:</b> asked in {asked} of the last {of} years{per > 0 ? <>, about <b>{per >= 1 ? `${per.toFixed(1)} questions per paper` : `1 question in every ${Math.round(1 / per)} papers`}</b></> : ''}. {rising ? 'Its share is growing, so do not skip it.' : (st.latest.change ?? 0) < 0 ? 'Its share dipped this year, but it still shows up regularly.' : 'Its share is steady.'} {st.byType.numerical ? 'Expect at least one numerical-type question.' : ''}</span>
                </div>
              );
            })()}
            <div className="chip-row">
              {TYPE_ORDER.filter((t) => st.byType[t]).map((t) => <a key={t} href={`#type-${t}`} className="chip-link">{TYPE_LABEL[t]}<span className="count">{st.byType[t]}</span></a>)}
            </div>
            <Link to={testUrl(exam, subject.id, chapter.id, 10)} className="banner">
              <span className="banner-ico"><Icon name="bolt" size={22} /></span>
              <span><b>Test yourself on {chapter.name}</b><span>10 questions · {fmtDur(10 * pace)} at {exam.name} pace · no sign-up needed</span></span>
              <span className="btn primary">Start free test</span>
            </Link>
            <div className="card collapse">
              <button className="collapse-head" onClick={() => setOpen(!open)} aria-expanded={open}><Icon name="chart" /><b>Year-wise statistics</b><span className="muted small">questions, average per paper, weightage, trend</span><Icon name={open ? 'down' : 'chevron'} /></button>
              {open && (
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>Year</th><th>Questions</th><th>Papers</th><th>Avg per paper</th><th>Weightage</th><th>Trend</th></tr></thead>
                    <tbody>
                      {st.years.map((y) => <tr key={y.year}><td><b>{y.year}</b></td><td>{y.questions}</td><td>{y.papers}</td><td>{y.avgPerPaper.toFixed(1)}</td><td>{y.weightage.toFixed(1)}%</td><td><Trend change={y.change} /></td></tr>)}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            {TYPE_ORDER.filter((t) => st.byType[t]).map((t) => (
              <section key={t} id={`type-${t}`} className="qlist-section">
                <h2>{TYPE_LABEL[t]} <span className="muted h-count">{st.byType[t]}</span></h2>
                <div className="card list">
                  {qs.filter((q) => q.type === t).map((q) => (
                    <Link key={q.id} to={questionUrl(q)} className="qrow">
                      <span className={`qrow-num ${prog.solved[q.id] ?? ''}`}>{prog.solved[q.id] === 'correct' ? <Icon name="check" size={16} /> : qs.indexOf(q) + 1}</span>
                      <span className="qrow-body"><RichHtml html={q.content.english ?? Object.values(q.content)[0]} className="qrow-text" /><span className="paper-tag">{paperName(q)}</span></span>
                      <Icon name="chevron" />
                    </Link>
                  ))}
                </div>
              </section>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
