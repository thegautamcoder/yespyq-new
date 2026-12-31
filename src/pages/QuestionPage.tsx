import { Meta } from '../components/Meta';
import { T } from '../lib/titles';
import { useEffect, useRef, useState } from 'react';
import { ExamLogo, photoStyle } from '../components/ExamLogo';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { writeStore } from '../lib/store';
import { ready, chapterQuestions, chapterStats, chapterUrl, examUrl, formatDate, getChapter, getExam, getGroup, getPaper, getQuestion, getSubject, hasPapers, paperIdOf, paperUrl, questionIdFromSlug, questionUrl, stripHtml, subjectUrl, testUrl } from '../data';
import { chapterProgress, useProgress } from '../lib/progress';
import { Breadcrumb, Icon, PdfButton } from '../components/ui';
import { ChapterSidebar, TestCard } from '../components/Sidebar';
import { QuestionCard } from '../components/QuestionCard';
import { Ring } from '../components/Momentum';
import { NotFound } from './Exam';
import './library2.css';

const PER_PAGE = 4;

export default function QuestionPage() {
  const { slug } = useParams(); const loc = useLocation();
  const q = getQuestion(questionIdFromSlug(slug));
  const exam = getExam(q?.exam);
  const subject = getSubject(exam, q?.subject);
  const chapter = getChapter(subject, q?.chapter);
  const [done, setDone] = useState<Record<string, string>>({});
  const { solved } = useProgress();
  const navRef = useRef<HTMLDivElement>(null);
  useEffect(() => { void ready(() => { if (q && exam && chapter) writeStore('last', { title: chapter.name, sub: `${exam.name} · question ${chapterQuestions(exam.id, q.subject, chapter.id).findIndex((x) => x.id === q.id) + 1}`, url: questionUrl(q) }); }); }, [q, exam, chapter]);
  useEffect(() => { const el = navRef.current?.querySelector('.here') as HTMLElement | null; if (el && navRef.current) navRef.current.scrollLeft = Math.max(0, el.offsetLeft - 60); }, [q?.id]);
  if (!q || !exam || !subject || !chapter) return <NotFound what="question" />;
  if (loc.pathname !== questionUrl(q)) return <Navigate to={questionUrl(q) + loc.search} replace />; // one address per question; old links land here
  const mineLang = chapterQuestions(exam.id, subject.id, chapter.id); const all = mineLang.some((x) => x.id === q.id) ? mineLang : chapterQuestions(exam.id, subject.id, chapter.id, true);     // a direct link always opens
  const idx = all.findIndex((x) => x.id === q.id);
  const page = Math.floor(idx / PER_PAGE);
  const pages = Math.ceil(all.length / PER_PAGE);
  const shown = all.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
  const prev = page > 0 ? all[(page - 1) * PER_PAGE] : null;
  const next = page < pages - 1 ? all[(page + 1) * PER_PAGE] : null;
  const cp = chapterProgress(solved, all.map((x) => x.id));
  const retry = cp.done - cp.right;
  const nextUnsolved = all.find((x) => !(x.id in solved) && !shown.includes(x)) ?? all.find((x) => solved[x.id] === 'wrong' && !shown.includes(x));
  const pageDone = shown.filter((x) => x.id in done).length;
  const sessionRight = Object.values(done).filter((o) => o === 'correct').length;
  const byPaper = new Map<string, number>();
  for (const x of all) byPaper.set(paperIdOf(x), (byPaper.get(paperIdOf(x)) ?? 0) + 1);
  // exams without dated papers have no paper pages; a paper that was not listed (a very large year-wide set) is left out too
  const papers = (hasPapers(exam) ? [...byPaper].map(([pid, n]) => ({ p: getPaper(pid), pid, n })) : []).filter((x): x is { p: NonNullable<ReturnType<typeof getPaper>>; pid: string; n: number } => !!x.p).sort((a, b) => (b.p.paperDate ?? '').localeCompare(a.p.paperDate ?? ''));
  const maxN = Math.max(...papers.map((x) => x.n), 1);
  const years = chapterStats(exam.id, subject.id, chapter.id).years.slice(0, 6).reverse();
  const paperStats = hasPapers(exam); const barOf = (y: typeof years[number]) => (paperStats ? y.weightage : y.questions);
  const maxW = Math.max(...years.map(barOf), 1);
  return (
    <div className="page with-side with-rail l2-qpage">
      <ChapterSidebar exam={exam} subject={subject} activeChapter={chapter.id} expandTypes activeType={q.type} />
      <div className="content">
        <header className={`l2-band subj-${subject.id}`} style={photoStyle(exam)}>
          <Breadcrumb items={[{ label: getGroup(exam.group)!.name, to: `/#${exam.group}` }, { label: exam.name, to: examUrl(exam) }, { label: subject.name, to: subjectUrl(exam, subject.id) }, { label: chapter.name, to: chapterUrl(exam, subject.id, chapter.id) }, { label: `Question ${idx + 1}` }]} />
          <div className="l2-band-row">
            <Ring value={cp.right} max={cp.total} size={62} stroke={6}><b>{cp.pct}%</b></Ring>
            <div className="l2-band-title">
              <span className="band-exam"><ExamLogo exam={exam} size={28} />{exam.name} · {subject.name}</span>
              <Meta {...T.chapter(exam, subject.name, chapter.name, all.length)} /><h1>{chapter.name}</h1>
            </div>
            <div className="l2-band-facts">
              <span><b>{cp.right}</b>/{cp.total}<i>mastered</i></span>
              <span><b>{retry}</b><i>to retry</i></span>
              <span><b>{cp.total - cp.done}</b><i>unseen</i></span>
            </div>
          </div>
          <div className="l2-nav" aria-label="Questions in this chapter">
            <div className="l2-nav-dots" ref={navRef}>
              {all.map((x, i) => (
                <Link key={x.id} to={questionUrl(x)} title={`Question ${i + 1}${solved[x.id] ? ` · ${solved[x.id]}` : ''}`}
                  className={`l2-dot ${solved[x.id] ?? ''} ${shown.includes(x) ? 'here' : ''} ${i % PER_PAGE === 0 ? 'first' : ''}`}>{solved[x.id] === 'correct' ? <Icon name="check" size={13} /> : i + 1}</Link>
              ))}
            </div>
            <span className="l2-nav-note" aria-live="polite">
              {Object.keys(done).length === 0 ? `${all.length} questions · check answers as you go, no login` : <><b>{Object.keys(done).length}</b> checked this session · <b className="ok">{sessionRight}</b> correct{Object.values(done).includes('wrong') ? ' · retry the red ones' : ' · clean run'}</>}
            </span>
            {nextUnsolved && <Link to={questionUrl(nextUnsolved)} className="l2-jump"><Icon name="bolt" size={14} />Next unsolved</Link>}
          </div>
        </header>

        <div className="qstack">{shown.map((x, i) => <QuestionCard key={x.id} q={x} number={page * PER_PAGE + i + 1} highlight={x.id === q.id && idx % PER_PAGE !== 0} onChecked={(id, o) => setDone((d) => ({ ...d, [id]: o }))} />)}</div>

        <div className={`l2-nextup ${pageDone === shown.length ? 'ready' : ''}`}>
          <div className="l2-nextup-main">
            <span className="l2-kicker">{next ? 'Next up' : 'End of chapter'}</span>
            {next ? (
              <>
                <b>Questions {(page + 1) * PER_PAGE + 1}–{Math.min(all.length, (page + 2) * PER_PAGE)} of {all.length}</b>
                <p className="l2-nextup-peek">“{stripHtml(next.content.english ?? Object.values(next.content)[0] ?? '').slice(0, 110)}…”</p>
              </>
            ) : (
              <>
                <b>{cp.right === cp.total ? 'Every question mastered. Lock it in against the clock.' : `You have seen all ${all.length} questions. ${cp.total - cp.right} still to turn green.`}</b>
                <p className="l2-nextup-peek">A timed test at {exam.name} pace shows whether it holds under pressure.</p>
              </>
            )}
            <span className="l2-nextup-prog"><span style={{ width: `${(pageDone / shown.length) * 100}%` }} /></span>
            <span className="small l2-nextup-count">{pageDone} of {shown.length} checked on this page{pageDone === shown.length ? '. You are ready to move on.' : ''}</span>
          </div>
          <div className="pager l2-pager">
            {prev ? <Link className="btn" to={questionUrl(prev)}>← Previous</Link> : <span className="btn disabled">← Previous</span>}
            {next ? <Link className="btn primary" to={questionUrl(next)}>Next →</Link> : <Link className="btn primary" to={testUrl(exam, subject.id, chapter.id, 10)}>Take the test →</Link>}
          </div>
        </div>

        {papers.length > 0 && <section className="by-paper l2-bypaper">
          <h2>{chapter.name} by paper</h2>
          <div className="l2-bypaper-grid">
            {papers.map(({ p, pid, n }) => (
              <Link key={pid} to={paperUrl(exam, pid)} className="l2-bp">
                <span className="l2-bp-date">{p.paperDate ? <><b>{formatDate(p.paperDate, false).split(' ')[0]}</b>{formatDate(p.paperDate, false).split(' ')[1]} {p.year}</> : <><b>?</b>undated</>}</span>
                <span className="l2-bp-main"><span className="l2-bp-name">{p.name}</span><span className="l2-bp-bar"><span style={{ width: `${(n / maxN) * 100}%` }} /></span></span>
                <span className="count">{n} {n === 1 ? 'question' : 'questions'}</span>
              </Link>
            ))}
          </div>
        </section>}
      </div>
      <aside className="rail l2-rail">
        <TestCard exam={exam} subjectId={subject.id} chapterId={chapter.id} chapterName={chapter.name} available={all.length} />
        <div className="card rail-card l2-pdf">
          <span className="l2-file" aria-hidden="true"><i /><i /><i /><b>PDF</b></span>
          <div><b>Take it offline</b><p className="muted small">All {all.length} questions of this chapter with answers.</p></div>
          <PdfButton questions={() => all} label="Download as PDF" what={`${exam.name} ${chapter.name}`} className="btn block" />
        </div>
        <Link to={chapterUrl(exam, subject.id, chapter.id)} className={`card rail-card rail-link l2-overview subj-${subject.id}`}>
          <span><b>Chapter overview</b><span className="muted small">{paperStats ? 'Weightage and year-wise statistics' : 'Questions year by year'}</span></span>
          <span className="l2-spark" aria-hidden="true">{years.map((y) => <i key={y.year} style={{ height: `${Math.max(8, (barOf(y) / maxW) * 100)}%` }} title={paperStats ? `${y.year}: ${y.weightage.toFixed(1)}%` : `${y.year}: ${y.questions} questions`}><u>{String(y.year).slice(2)}</u></i>)}</span>
        </Link>
        <div className="l2-shortcuts"><b>Keyboard</b><span><kbd>A</kbd><kbd>B</kbd><kbd>C</kbd><kbd>D</kbd> pick an option</span><span><kbd>Enter</kbd> check the answer</span><span className="muted">Click a question first to focus it.</span></div>
      </aside>
    </div>
  );
}
