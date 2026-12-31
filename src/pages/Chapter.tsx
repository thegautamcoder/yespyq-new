import { Meta } from '../components/Meta';
import { T } from '../lib/titles';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { yearsOf, TYPE_LABEL, TYPE_ORDER, TYPE_SHORT, chapterQuestions, chapterStats, examUrl, getChapter, getExam, getGroup, getSubject, hasPapers, questionUrl, subjectUrl, testUrl, isPracticeSet } from '../data';
import { Breadcrumb, Empty, Icon, PdfButton, Trend } from '../components/ui';
import { ChapterSidebar } from '../components/Sidebar';
import { RichHtml } from '../components/RichHtml';
import { CountUp } from '../components/motion';
import { Ring } from '../components/Momentum';
import { chapterProgress, useProgress } from '../lib/progress';
import { writeStore } from '../lib/store';
import { fmtDur } from '../lib/test';
import { LangSelect } from '../components/LangSelect';
import { NotFound } from './Exam';
import { ExamLogo, PaperTag, photoStyle } from '../components/ExamLogo';
import './examchapter.css';

const STEP = 60;   // question rows drawn at a time
export default function ChapterPage() {
  const { group, exam: examId, subject: subjectId, chapter: chapterId } = useParams();
  const exam = getExam(examId);
  const subject = getSubject(exam, subjectId);
  const chapter = getChapter(subject, chapterId);
  const [table, setTable] = useState(false);
  const [type, setType] = useState<string>('all');
  const [topic, setTopic] = useState<string | null>(null);
  const [year, setYear] = useState<number | 'none' | null>(null);
  const [limit, setLimit] = useState(STEP);
  const [allTopics, setAllTopics] = useState(false);
  const prog = useProgress();
  useEffect(() => { if (exam && subject && chapter) writeStore('last', { title: chapter.name, sub: `${exam.name} · ${subject.name}`, url: `/past-years/${exam.group}/${exam.id}/${subject.id}/${chapter.id}` }); }, [exam, subject, chapter]);
  useEffect(() => { setType('all'); setTopic(null); setYear(null); setLimit(STEP); setAllTopics(false); }, [chapterId]);
  useEffect(() => { setLimit(STEP); }, [type, topic, year]);
  if (!exam || exam.group !== group || !subject || !chapter) return <NotFound what="chapter" />;
  const qs = chapterQuestions(exam.id, subject.id, chapter.id); const other = qs.length ? 0 : chapterQuestions(exam.id, subject.id, chapter.id, true).length;
  const st = chapterStats(exam.id, subject.id, chapter.id);
  const pace = exam.secondsPerQuestion ?? 120;
  const cp = chapterProgress(prog.solved, qs.map((q) => q.id));
  const nextQ = qs.find((q) => !(q.id in prog.solved)) ?? qs[0];
  const crumbs = [{ label: getGroup(exam.group)!.name, to: `/#${exam.group}` }, { label: exam.name, to: examUrl(exam) }, { label: subject.name, to: subjectUrl(exam, subject.id) }, { label: chapter.name }];
  const recent = st.years.slice(0, 8); // charts and the summary look at the latest 8 years; the table below lists every year
  const years = [...recent].reverse();
  const papersOn = hasPapers(exam);   // without dated papers there is no "share of the paper": the chart shows plain question counts
  const height = (y: typeof years[number]) => (papersOn ? y.weightage : y.questions);
  const maxW = Math.max(...years.map(height), 1);
  const byTopic = new Map<string, { n: number; done: number }>();
  for (const q of qs) if (q.topic) { const x = byTopic.get(q.topic) ?? { n: 0, done: 0 }; x.n++; if (prog.solved[q.id] === 'correct') x.done++; byTopic.set(q.topic, x); }
  const topicsAll = [...byTopic].map(([t, x]) => ({ t, ...x })); const manyTopics = topicsAll.length > 18;
  const topics = manyTopics && !allTopics ? [...topicsAll].sort((a, b) => b.n - a.n).slice(0, 14) : topicsAll;
  const matching = qs.filter((q) => (type === 'all' || q.type === type) && (!topic || q.topic === topic) && (year == null || (year === 'none' ? !q.year : yearsOf(q).includes(year))));
  const inYear = new Map<number, number>(); for (const q of qs) for (const y of yearsOf(q)) inYear.set(y, (inYear.get(y) ?? 0) + 1); const yearChips = [...inYear].sort((a, b) => b[0] - a[0]).map(([y, questions]) => ({ year: y, questions })); const undatedCount = qs.filter((q) => !q.year).length;
  const shown = matching.slice(0, limit);       // a big chapter is drawn a screenful at a time
  const numberOf = new Map(qs.map((q, i) => [q.id, i + 1]));
  const asked = recent.filter((y) => y.questions > 0).length;
  const per = st.latest?.avgPerPaper ?? 0;
  return (
    <div className="page with-side chapter-page">
      <ChapterSidebar exam={exam} subject={subject} activeChapter={chapter.id} />
      <div className="content">
        <div className="list-tools"><LangSelect examId={exam.id} />{other > 0 && <span className="muted">This chapter’s {other} question{other === 1 ? ' is' : 's are'} in the other language. Switch to see {other === 1 ? 'it' : 'them'}.</span>}</div>
        <section className={`cp-hero subj-${subject.id}`} style={photoStyle(exam)}>
          <Breadcrumb items={crumbs} />
          <div className="cp-hero-main">
            <div className="cp-title">
              <span className="cp-kicker"><ExamLogo exam={exam} size={30} />{exam.name} · {subject.name}{chapter.syllabusReduced && <span className="chip warn">Syllabus reduced</span>}</span>
              <Meta {...T.chapter(exam, subject.name, chapter.name, qs.length, st.minYear, st.maxYear)} /><h1>{chapter.name}</h1>
              <p>{qs.length ? (cp.done === 0 ? `${cp.total} ${isPracticeSet(exam) ? 'practice' : 'previous year'} questions. Your first one takes under a minute.` : cp.right === cp.total ? 'Every question mastered. Take the timed test to lock it in.' : `${cp.right} of ${cp.total} mastered${cp.done - cp.right ? `, ${cp.done - cp.right} to retry` : ''}. ${cp.total - cp.done} still untouched.`) : 'Questions for this chapter are being added.'}</p>
              {qs.length > 0 && (
                <div className="cp-actions">
                  <Link className="btn cp-white" to={questionUrl(nextQ)}><Icon name="play" />{cp.done ? 'Continue solving' : 'Start practice'}</Link>
                  <Link className="btn cp-ghost" to={testUrl(exam, subject.id, chapter.id, 10)}><Icon name="clock" />Take a test</Link>
                  <PdfButton questions={() => qs} what={`${exam.name} ${chapter.name}`} className="btn cp-ghost" />
                </div>
              )}
            </div>
            {qs.length > 0 && <Link to={questionUrl(nextQ)} className="cp-ring"><Ring value={cp.right} max={cp.total} size={128} stroke={11}><b><CountUp value={cp.pct} suffix="%" /></b><i>mastery</i></Ring></Link>}
          </div>
          {qs.length > 0 && (
            <div className="cp-stats">
              <div><b><CountUp value={st.total} /></b><i>total questions</i></div>
              {papersOn ? <div><b><CountUp value={st.papers} /></b><i>papers covered</i></div> : <div><b><CountUp value={topicsAll.length} /></b><i>topics</i></div>}
              {papersOn ? <div><b>{st.latest ? <CountUp value={st.latest.weightage} decimals={1} suffix="%" /> : '—'}</b><i>weightage in {st.latest?.year ?? '—'} {st.latest && <Trend change={st.latest.change} />}</i></div> : <div><b>{st.maxYear ?? '—'}</b><i>latest year tagged</i></div>}
              <div><b><CountUp value={st.yearsCovered} /></b><i>years covered{st.minYear ? ` · ${st.minYear}–${st.maxYear}` : ''}</i></div>
            </div>
          )}
        </section>
        {qs.length === 0 ? <Empty title="No questions tagged to this chapter yet">Check back soon.</Empty> : (
          <>
            <div className="cp-duo">
              <div className="card trend-card">
                <div className="trend-head"><div><b>How often it is asked</b><span className="muted small">{papersOn ? 'share of the paper, year by year' : 'questions here, year by year'}</span></div><button className="btn small" onClick={() => setTable(!table)} aria-expanded={table}><Icon name="chart" />{table ? 'Hide' : 'Year-wise'} statistics</button></div>
                <div className="trend-chart" role="img" aria-label={papersOn ? 'Weightage by year' : 'Questions by year'}>
                  {years.map((y, i) => (
                    <div key={y.year} className={`tc-col ${y === st.latest ? 'latest' : ''}`} title={papersOn ? `${y.year}: ${y.questions} questions, ${y.weightage.toFixed(1)}%` : `${y.year}: ${y.questions} questions`}>
                      <span className="tc-val">{papersOn ? `${y.weightage.toFixed(1)}%` : y.questions}</span>
                      <div className="tc-bar" style={{ height: `${Math.max(3, (height(y) / maxW) * 100)}%`, animationDelay: `${i * 90}ms` }} />
                      <span className="tc-year">{y.year}</span>{papersOn && <span className="tc-q">{y.questions} Q</span>}
                    </div>
                  ))}
                </div>
                {table && (
                  <div className="table-wrap">
                    <table className="table">
                      <thead>{papersOn ? <tr><th>Year</th><th>Questions</th><th>Papers</th><th>Avg per paper</th><th>Weightage</th><th>Trend</th></tr> : <tr><th>Year</th><th>Questions</th></tr>}</thead>
                      <tbody>{st.years.filter((y) => papersOn || y.questions > 0).map((y) => papersOn ? <tr key={y.year}><td><b>{y.year}</b></td><td>{y.questions}</td><td>{y.papers}</td><td>{y.avgPerPaper.toFixed(1)}</td><td>{y.weightage.toFixed(1)}%</td><td><Trend change={y.change} /></td></tr> : <tr key={y.year}><td><b>{y.year}</b></td><td>{y.questions}</td></tr>)}</tbody>
                    </table>
                  </div>
                )}
              </div>
              <div className="read-card">
                <span className="read-tag"><Icon name="target" size={14} />What this means for you</span>
                <p>Asked in <b>{asked} of the last {recent.length} years</b>{per > 0 && papersOn ? <>, about <b>{per >= 1 ? `${per.toFixed(1)} questions per paper` : `1 question in every ${Math.round(1 / per)} papers`}</b></> : ''}.</p>
                <p>{!papersOn ? `These questions come from ${st.yearsCovered} different year${st.yearsCovered === 1 ? '' : 's'}${st.minYear && st.minYear !== st.maxYear ? ` (${st.minYear} to ${st.maxYear})` : ''}. Start with the newest.` : (st.latest?.change ?? 0) > 0 ? 'Its share is growing, so do not skip it.' : (st.latest?.change ?? 0) < 0 ? 'Its share dipped this year, but it still shows up regularly.' : 'Its share is steady.'}{papersOn && st.byType.numerical ? ' Expect at least one numerical-type question.' : ''}</p>
                <div className="read-types">{TYPE_ORDER.filter((t) => st.byType[t]).map((t) => <span key={t}><b>{st.byType[t]}</b>{TYPE_SHORT[t]}</span>)}</div>
              </div>
            </div>
            <div className="launch">
              <div className="launch-copy"><span className="launch-ico"><Icon name="bolt" size={22} /></span><div><b>Test yourself on {chapter.name}</b><span>Timed at {exam.name} pace. No sign-up needed.</span></div></div>
              <div className="launch-sizes">
                {[10, 15, 25].map((n, i) => <Link key={n} to={testUrl(exam, subject.id, chapter.id, n)} className={`launch-size ${i === 0 ? 'pick' : ''}`}><b>{n}</b><i>questions</i><span>{fmtDur(n * pace)}</span></Link>)}
              </div>
            </div>
            <div className="qfilter">
              <div className="list-head"><h2>Questions <span className="muted h-count">{matching.length}{matching.length !== qs.length ? ` of ${qs.length}` : ''}</span></h2>
                <div className="seg"><button className={type === 'all' ? 'on' : ''} onClick={() => setType('all')}>All <span className="count">{qs.length}</span></button>{TYPE_ORDER.filter((t) => st.byType[t]).map((t) => <button key={t} id={`type-${t}`} className={type === t ? 'on' : ''} onClick={() => setType(t)}>{TYPE_LABEL[t]} <span className="count">{st.byType[t]}</span></button>)}</div>
              </div>
              <div className="topic-row year-row"><span className="muted small">Year</span><button className={`topic ${year == null ? 'on' : ''}`} onClick={() => setYear(null)}>All years</button>{yearChips.map((y) => <button key={y.year} className={`topic ${year === y.year ? 'on' : ''}`} onClick={() => setYear(year === y.year ? null : y.year)}>{y.year}<span>{y.questions}</span></button>)}{undatedCount > 0 && <button className={`topic ${year === 'none' ? 'on' : ''}`} onClick={() => setYear(year === 'none' ? null : 'none')}>Year not tagged<span>{undatedCount}</span></button>}</div>
              <div className="topic-row"><span className="muted small">Topics</span>{topics.map(({ t, n, done }) => <button key={t} className={`topic ${topic === t ? 'on' : ''} ${done === n ? 'done' : ''}`} onClick={() => setTopic(topic === t ? null : t)}>{done === n && <Icon name="check" size={12} />}{t}<span>{n}</span></button>)}{manyTopics && <button className="topic topic-more" onClick={() => setAllTopics(!allTopics)}>{allTopics ? 'Fewer topics' : `All ${topicsAll.length} topics`}</button>}</div>
            </div>
            {shown.length === 0 && <div className="empty small"><div className="muted">No questions match this filter.</div></div>}
            {TYPE_ORDER.filter((t) => shown.some((q) => q.type === t)).map((t) => (
              <section key={t} className="qlist-section">
                {type === 'all' && <h3 className="type-head">{TYPE_LABEL[t]}<span>{shown.filter((q) => q.type === t).length}</span></h3>}
                <div className="q-rows">
                  {shown.filter((q) => q.type === t).map((q) => (
                    <Link key={q.id} to={questionUrl(q)} className={`q-row ${prog.solved[q.id] ?? ''}`}>
                      <span className={`qrow-num ${prog.solved[q.id] ?? ''}`}>{prog.solved[q.id] === 'correct' ? <Icon name="check" size={16} /> : numberOf.get(q.id)}</span>
                      <span className="qrow-body">
                        <RichHtml html={q.content.english ?? Object.values(q.content)[0]} className="qrow-text" />
                        <span className="q-meta"><PaperTag q={q} />{q.topic && <span className="chip">{q.topic}</span>}{q.difficulty && <span className={`diff ${q.difficulty}`}><i /><i /><i />{q.difficulty}</span>}{Object.keys(q.content).length > 1 && <span className="chip">हिन्दी</span>}</span>
                      </span>
                      <span className="q-go">{prog.solved[q.id] === 'wrong' ? 'Retry' : prog.solved[q.id] ? 'Review' : 'Solve'}<Icon name="chevron" size={14} /></span>
                    </Link>
                  ))}
                </div>
              </section>
            ))}
            {matching.length > shown.length && <div className="tile-more"><button className="btn" onClick={() => setLimit(limit + STEP)}>Show {Math.min(STEP, matching.length - shown.length)} more <span className="muted">· {matching.length - shown.length} left</span></button></div>}
          </>
        )}
      </div>
    </div>
  );
}
