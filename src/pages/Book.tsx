// PYQ Book: ready-made books of real questions for each exam (Must Do 100, Top 500, the latest year, Numerical Only and more).
// A book is only a list of question ids built at data-build time; the reader fetches ten questions a page. Marks, bookmarks and notes
// use the same per-question tools as everywhere else, and progress is this student's own, kept on this device.
import { Link, useNavigate, useParams } from 'react-router-dom';
import { examBooks, examHasContent, getExam, getQuestions, type Book } from '../data';
import { ExamSelect } from '../components/ExamSelect';
import { ExamLogo } from '../components/ExamLogo';
import { Breadcrumb, Icon, PdfButton } from '../components/ui';
import { QuestionCard } from '../components/QuestionCard';
import { chapterProgress, useProgress } from '../lib/progress';
import { useStore } from '../lib/store';
import { NotFound } from './Exam';
import './book.css';

const PER = 10;
function Cover({ b, exam, done }: { b: Book; exam: string; done: number }) {
  return (
    <span className={`bk-cover bk-${b.color}`}>
      <span className="bk-spine" aria-hidden="true" /><span className="bk-shine" aria-hidden="true" />
      <i>{exam}</i>
      <span className="bk-badge">PYQ<br />BOOK</span>
      <b>{b.title}</b>
      <em>{b.ids.length} questions · with solutions</em>
      {done > 0 && <span className="bk-mark" title={`${done} solved`}>{Math.round((done / b.ids.length) * 100)}%</span>}
    </span>
  );
}
const SHELVES: [string, string, (id: string) => boolean][] = [
  ['Start here', 'The books most students should open first', (i) => ['must-do', 'top-500', 'last-5-years', 'quick-ones', 'easy-ones'].includes(i)],
  ['Year by year', 'One book for each recent year', (i) => i.startsWith('pyqs-') || i === 'classics'],
  ['By subject and class', 'The newest hundred from each subject', (i) => i.startsWith('best-of-') || i.startsWith('class-')],
  ['Big chapters', 'One chapter, one book', (i) => i.startsWith('chapter-')],
  ['Most-asked topics', 'Topics that keep coming back', (i) => i.startsWith('topic-')],
  ['By type and level', 'Pick the kind of question you want to train', () => true],
];

export function BookShelf() {
  const { exam: examParam } = useParams(); const nav = useNavigate();
  const [roomExam, setRoomExam] = useStore<string>('room:exam', 'jee-main');
  const id = examParam ?? roomExam; const exam = getExam(id) && examHasContent(getExam(id)!) ? getExam(id)! : getExam('jee-main')!;
  const { solved } = useProgress(); const books = examBooks(exam.id);
  const pick = (e: string) => { setRoomExam(e); nav(`/pyq-book/${e}`); };
  const used = new Set<string>();
  const shelves = SHELVES.map(([title, sub, test]) => { const list = books.filter((b) => !used.has(b.id) && test(b.id)); list.forEach((b) => used.add(b.id)); return { title, sub, list }; }).filter((x) => x.list.length);
  const opened = books.filter((b) => b.ids.some((i) => i in solved));
  const inBooks = new Set(books.flatMap((b) => b.ids)).size;
  return (
    <div className="page bk-page">
      <header className="l2-band bk-band">
        <Breadcrumb items={[{ label: 'PYQ Book' }]} />
        <div className="bk-band-row">
          <div className="bk-band-copy">
            <span className="bk-logo" aria-label="PYQ Book"><span className="bk-logo-book" aria-hidden="true"><i /><i /><i /></span><b>PYQ</b><em>Book</em></span>
            <h1>A whole library of {exam.name} PYQs. <em>Pick a book, start solving.</em></h1>
            <p>Every book is real previous-year questions with worked solutions. Solve inside the book, bookmark and add notes, see your progress on the cover, and print it when you want paper.</p>
            <div className="bk-for"><span>Library for</span><ExamSelect value={exam.id} onChange={pick} label="Library for" /></div>
          </div>
          <div className="bk-band-stats"><span><b>{books.length}</b>books</span><span><b>{inBooks.toLocaleString('en-IN')}</b>questions inside</span><span><b>{opened.length}</b>you have opened</span></div>
        </div>
      </header>
      {books.length === 0 ? <div className="empty"><h3>No books for {exam.name} yet</h3><p className="muted">This exam needs a few more questions before a book can be made. Pick another exam above.</p></div> : shelves.map((sh) => (
        <section key={sh.title} className="bk-sec">
          <div className="bk-sec-head"><h2>{sh.title}</h2><span>{sh.sub} · {sh.list.length} book{sh.list.length === 1 ? '' : 's'}</span></div>
          <div className="bk-row">
            {sh.list.map((b) => { const p = chapterProgress(solved, b.ids); return (
              <Link key={b.id} to={`/pyq-book/${exam.id}/${b.id}`} className="bk-book" title={b.sub}>
                <Cover b={b} exam={exam.name} done={p.done} />
                <span className="bk-cap"><b>{b.title}</b><i>{p.done ? `${p.done}/${b.ids.length} solved` : b.sub}</i></span>
              </Link>
            ); })}
          </div>
          <span className="bk-plank" aria-hidden="true" />
        </section>
      ))}
    </div>
  );
}

export function BookReader() {
  const { exam: examId, book: bookId } = useParams(); const nav = useNavigate();
  const exam = getExam(examId); const { solved } = useProgress();
  const [pages, setPages] = useStore<Record<string, number>>('book:page', {});
  if (!exam || !examHasContent(exam)) return <NotFound what="book" />;
  const book = examBooks(exam.id).find((b) => b.id === bookId);
  if (!book) return <NotFound what="book" />;
  const key = `${exam.id}/${book.id}`; const total = Math.ceil(book.ids.length / PER); const page = Math.min(Math.max(0, pages[key] ?? 0), total - 1);
  const ids = book.ids.slice(page * PER, page * PER + PER); const qs = getQuestions(ids);
  const p = chapterProgress(solved, book.ids);
  const go = (n: number) => { setPages({ ...pages, [key]: n }); window.scrollTo(0, 0); };
  const firstOpen = book.ids.findIndex((i) => !(i in solved));
  return (
    <div className="page narrow bk-reader">
      <header className={`l2-band bk-head bk-${book.color}`}>
        <Breadcrumb items={[{ label: 'PYQ Book', to: `/pyq-book/${exam.id}` }, { label: book.title }]} />
        <div className="bk-head-row"><ExamLogo exam={exam} size={54} className="ready" /><div><span className="bk-kicker">{exam.name} · PYQ Book</span><h1>{book.title}</h1><p>{book.sub}</p></div></div>
        <div className="bk-head-facts"><span><b>{p.done}</b>/{book.ids.length} solved</span><span><b>{p.right}</b> right</span><span>Page <b>{page + 1}</b> of {total}</span>
          {firstOpen >= 0 && Math.floor(firstOpen / PER) !== page && <button className="btn small" onClick={() => go(Math.floor(firstOpen / PER))}><Icon name="bolt" />Jump to first unsolved</button>}
          <PdfButton questions={() => qs} label="Print this page" what={`${exam.name} ${book.title} (page ${page + 1})`} className="btn small" />
          <PdfButton questions={() => getQuestions(book.ids.slice(0, 200))} label={book.ids.length > 200 ? 'Print first 200' : 'Print the book'} what={`${exam.name} ${book.title}`} className="btn small" />
        </div>
        <div className="bk-bar"><span style={{ width: `${(p.done / book.ids.length) * 100}%` }} /></div>
      </header>
      <div className="qstack">{qs.map((q, i) => <QuestionCard key={q.id} q={q} number={page * PER + i + 1} />)}</div>
      <nav className="bk-nav" aria-label="Pages">
        <button className="btn" disabled={page === 0} onClick={() => go(page - 1)}>← Previous page</button>
        <span className="muted small">Page {page + 1} of {total}</span>
        {page < total - 1 ? <button className="btn primary" onClick={() => go(page + 1)}>Next page →</button> : <button className="btn primary" onClick={() => nav(`/pyq-book/${exam.id}`)}>Back to the shelf</button>}
      </nav>
    </div>
  );
}
