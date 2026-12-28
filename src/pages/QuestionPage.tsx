import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { writeStore } from '../lib/store';
import { chapterQuestions, chapterUrl, examUrl, getChapter, getExam, getGroup, getPaper, getQuestion, getSubject, paperIdOf, paperUrl, questionIdFromSlug, questionUrl, subjectUrl } from '../data';
import { Breadcrumb, Icon, PdfButton } from '../components/ui';
import { ChapterSidebar, TestCard } from '../components/Sidebar';
import { QuestionCard } from '../components/QuestionCard';
import { NotFound } from './Exam';

const PER_PAGE = 4;

export default function QuestionPage() {
  const { slug } = useParams();
  const q = getQuestion(questionIdFromSlug(slug));
  const exam = getExam(q?.exam);
  const subject = getSubject(exam, q?.subject);
  const chapter = getChapter(subject, q?.chapter);
  const [done, setDone] = useState<Record<string, string>>({});
  useEffect(() => { if (q && exam && chapter) writeStore('last', { title: chapter.name, sub: `${exam.name} · question ${chapterQuestions(exam.id, q.subject, chapter.id).findIndex((x) => x.id === q.id) + 1}`, url: questionUrl(q) }); }, [q, exam, chapter]);
  if (!q || !exam || !subject || !chapter) return <NotFound what="question" />;
  const all = chapterQuestions(exam.id, subject.id, chapter.id);
  const idx = all.findIndex((x) => x.id === q.id);
  const page = Math.floor(idx / PER_PAGE);
  const pages = Math.ceil(all.length / PER_PAGE);
  const shown = all.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
  const prev = page > 0 ? all[(page - 1) * PER_PAGE] : null;
  const next = page < pages - 1 ? all[(page + 1) * PER_PAGE] : null;
  const byPaper = new Map<string, number>();
  for (const x of all) byPaper.set(paperIdOf(x), (byPaper.get(paperIdOf(x)) ?? 0) + 1);
  const pager = (
    <div className="pager">
      {prev ? <Link className="btn" to={questionUrl(prev)}>← Previous</Link> : <span className="btn disabled">← Previous</span>}
      <span className="muted small">Questions {page * PER_PAGE + 1}–{page * PER_PAGE + shown.length} of {all.length}</span>
      {next ? <Link className="btn primary" to={questionUrl(next)}>Next →</Link> : <span className="btn disabled">Next →</span>}
    </div>
  );
  return (
    <div className="page with-side with-rail">
      <ChapterSidebar exam={exam} subject={subject} activeChapter={chapter.id} expandTypes activeType={q.type} />
      <div className="content">
        <Breadcrumb items={[{ label: getGroup(exam.group)!.name, to: `/#${exam.group}` }, { label: exam.name, to: examUrl(exam) }, { label: subject.name, to: subjectUrl(exam, subject.id) }, { label: chapter.name, to: chapterUrl(exam, subject.id, chapter.id) }, { label: `Question ${idx + 1}` }]} />
        <h1 className="h-small">{chapter.name} <span className="h-sub">{exam.name} PYQs with solutions</span></h1>
        <div className="session-strip" aria-live="polite">
          <div className="session-dots">{all.map((x, i) => <Link key={x.id} to={questionUrl(x)} title={`Question ${i + 1}`} className={`sd ${done[x.id] ?? ''} ${shown.includes(x) ? 'here' : ''}`} />)}</div>
          <span className="small">{Object.keys(done).length === 0 ? `${all.length} questions in this chapter · check answers as you go, no login` : <><b>{Object.keys(done).length}</b> checked · <b className="ok">{Object.values(done).filter((o) => o === 'correct').length}</b> correct{Object.values(done).includes('wrong') ? ' · wrong ones are worth a second look before you move on' : ' · clean run so far'}</>}</span>
        </div>
        <div className="qstack">{shown.map((x, i) => <QuestionCard key={x.id} q={x} number={page * PER_PAGE + i + 1} highlight={x.id === q.id && idx % PER_PAGE !== 0} onChecked={(id, o) => setDone((d) => ({ ...d, [id]: o }))} />)}</div>
        {pager}
        <section className="by-paper">
          <h2>{chapter.name} by paper</h2>
          <div className="card list">
            {[...byPaper].map(([pid, n]) => ({ p: getPaper(pid)!, pid, n })).sort((a, b) => (b.p.paperDate ?? '').localeCompare(a.p.paperDate ?? '')).map(({ p, pid, n }) => { return <Link key={pid} to={paperUrl(exam, pid)} className="list-row"><span>{p.name}</span><span className="count">{n} {n === 1 ? 'question' : 'questions'}</span></Link>; })}
          </div>
        </section>
      </div>
      <aside className="rail">
        <div className="card rail-card"><b>Take it offline</b><p className="muted small">All {all.length} questions of this chapter with answers.</p><PdfButton label="Download as PDF" what={`${exam.name} ${chapter.name}`} className="btn block" /></div>
        <TestCard exam={exam} subjectId={subject.id} chapterId={chapter.id} chapterName={chapter.name} available={all.length} />
        <Link to={chapterUrl(exam, subject.id, chapter.id)} className="card rail-card rail-link"><Icon name="chart" /><span><b>Chapter overview</b><span className="muted small">Weightage and year-wise statistics</span></span></Link>
      </aside>
    </div>
  );
}
