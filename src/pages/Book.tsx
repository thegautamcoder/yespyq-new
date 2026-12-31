import { Meta } from '../components/Meta';
import { T } from '../lib/titles';
import { useState, type ReactNode } from 'react';
// PYQ Book: ready-made books of real questions for each exam (Must Do 100, Top 500, the latest year, Numerical Only and more).
// A book is only a list of question ids built at data-build time; the reader fetches ten questions a page. Marks, bookmarks and notes
// use the same per-question tools as everywhere else, and progress is this student's own, kept on this device.
import { Link, useNavigate, useParams } from 'react-router-dom';
import { examBooks, examHasContent, getExam, getQuestions, type Book, isPracticeSet } from '../data';
import { ExamSelect } from '../components/ExamSelect';
import { ExamLogo } from '../components/ExamLogo';
import { PassStrip } from '../components/Pass';
import { Breadcrumb, Icon, PdfButton } from '../components/ui';
import { QuestionCard } from '../components/QuestionCard';
import { chapterProgress, useProgress } from '../lib/progress';
import { useStore } from '../lib/store';
import { NotFound } from './Exam';
import './book.css';

const PER = 10;
/** The big mark on a cover: a year, a count, or a sign for the subject. */
const SIGNS: [RegExp, string][] = [[/math|quant|numerical ability|arithmetic/i, 'π'], [/physics/i, 'λ'], [/chemis/i, 'H₂O'], [/biolog|botany|zoolog|life/i, 'DNA'], [/english|language|comprehension/i, 'Aa'], [/hindi/i, 'अ'], [/sanskrit/i, 'ॐ'], [/reason|logic|intelligence/i, '?!'], [/computer|programming/i, '</>'], [/econom|commerce|account|financ|bank/i, '₹'], [/histor/i, '1857'], [/geograph|environment/i, 'N↑'], [/polit|civic|constitution|law|legal/i, '§'], [/general|awareness|knowledge|studies|gk/i, 'GK'], [/pedagog|child|teaching/i, 'ABC']];
function mark(b: Book): string {
  const y = /^pyqs-(\d{4})$/.exec(b.id); if (y) return y[1];
  const fixed: Record<string, string> = { 'must-do': '100', 'top-500': '500', 'last-5-years': '5', 'numerical-only': '123', 'multi-correct': '✓✓', 'hard-ones': '★', 'quick-ones': '»', 'long-ones': '¶', 'easy-ones': 'A+', 'single-correct': '✓', classics: 'Old', 'year-not-tagged': '#' };
  if (fixed[b.id]) return fixed[b.id];
  const c = /^class-(\d+)$/.exec(b.id); if (c) return c[1];
  return SIGNS.find(([r]) => r.test(b.title))?.[1] ?? b.title.trim().charAt(0).toUpperCase();
}
function Cover({ b, n, exam, done, big }: { b: Book; n: number; exam: string; done: number; big?: boolean }) {
  const m = mark(b); const len = [...m].length;
  return (
    <span className={`bk3 pal${n % 8} art${(n * 3 + Math.floor(n / 8)) % 5}${big ? ' big' : ''}`}>
      <span className="bk3-pages" aria-hidden="true" />
      <span className="bk3-front">
        <span className="bk3-art" aria-hidden="true" />
        <span className={`bk3-mark l${Math.min(len, 5)}`} aria-hidden="true">{m}</span>
        <span className="bk3-hinge" aria-hidden="true" />
        <i>{exam}</i>
        <b>{b.title}</b>
        <span className="bk3-foot"><span>{b.ids.length} questions</span><span className="bk3-brand">PYQ Book</span></span>
      </span>
      {done > 0 && <span className="bk3-ribbon" title={`${done} solved`}>{Math.round((done / b.ids.length) * 100)}%</span>}
    </span>
  );
}
function Shelf({ title, sub, children, count }: { title: string; sub: string; count: number; children: ReactNode }) {
  const [all, setAll] = useState(false);
  return (
    <section className="bk-sec">
      <div className="bk-sec-head"><div><h2>{title}</h2><span>{sub}</span></div>{count > 5 && <button className="bk-all" onClick={() => setAll(!all)}>{all ? 'Show less' : `See all ${count}`}</button>}</div>
      <div className={`bk-case${all ? ' open' : ''}`}><div className="bk-row">{children}</div></div>
    </section>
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

/** Books in the order they stand on the shelves, so neighbours never share a colour and a book keeps its cover. */
function sorted(books: Book[]) {
  const used = new Set<string>();
  return SHELVES.map(([title, sub, test]) => { const list = books.filter((b) => !used.has(b.id) && test(b.id)); list.forEach((b) => used.add(b.id)); return { title, sub, list }; }).filter((x) => x.list.length);
}

export function BookShelf() {
  const { exam: examParam } = useParams(); const nav = useNavigate();
  const [roomExam, setRoomExam] = useStore<string>('room:exam', 'jee-main');
  const id = examParam ?? roomExam; const exam = getExam(id) && examHasContent(getExam(id)!) ? getExam(id)! : getExam('jee-main')!;
  const { solved } = useProgress(); const books = examBooks(exam.id);
  const pick = (e: string) => { setRoomExam(e); nav(`/pyq-book/${e}`); };
  const shelves = sorted(books); const order = shelves.flatMap((x) => x.list);
  const opened = books.filter((b) => b.ids.some((i) => i in solved));
  const inBooks = new Set(books.flatMap((b) => b.ids)).size;
  return (
    <div className="page bk-page">
      <header className="bk-hero">
        <Breadcrumb items={[{ label: 'PYQ Book' }]} />
        <div className="bk-hero-row">
          <div className="bk-hero-copy">
            <span className="bk-logo" aria-label="PYQ Book"><span className="bk-logo-book" aria-hidden="true"><i /><i /><i /></span><b>PYQ</b><em>Book</em></span>
            <Meta {...T.books(exam)} /><h1>Your {exam.name} bookshelf. <em>Already sorted for you.</em></h1>
            <p>{books.length} ready-made books of {isPracticeSet(exam) ? 'practice questions' : 'real past questions'}. Open one, solve inside it, and print it when you want paper.</p>
            <div className="bk-for"><ExamSelect value={exam.id} onChange={pick} label="Bookshelf for" />{books[0] && <Link className="btn bk-open" to={`/pyq-book/${exam.id}/${books[0].id}`}>Open {books[0].title}</Link>}</div>
            <p className="bk-hero-note">{inBooks.toLocaleString('en-IN')} questions, every one with a solution{opened.length ? ` · ${opened.length} book${opened.length === 1 ? '' : 's'} started` : ''}</p>
          </div>
          <div className="bk-fan">{books.slice(0, 3).map((b) => <Link key={b.id} to={`/pyq-book/${exam.id}/${b.id}`} aria-label={`Open ${b.title}`}><Cover b={b} n={order.indexOf(b)} exam={exam.name} done={chapterProgress(solved, b.ids).done} big /></Link>)}</div>
        </div>
      </header>
      <PassStrip place="book" text="Open every book on every shelf" />
      {books.length === 0 ? <div className="empty"><h3>No books for {exam.name} yet</h3><p className="muted">This exam needs a few more questions before a book can be made. Pick another exam above.</p></div> : shelves.map((sh) => (
        <Shelf key={exam.id + sh.title} title={sh.title} sub={sh.sub} count={sh.list.length}>
          {sh.list.map((b) => <Link key={b.id} to={`/pyq-book/${exam.id}/${b.id}`} className="bk-book" title={b.sub}><Cover b={b} n={order.indexOf(b)} exam={exam.name} done={chapterProgress(solved, b.ids).done} /></Link>)}
        </Shelf>
      ))}
    </div>
  );
}

export function BookReader() {
  const { exam: examId, book: bookId } = useParams(); const nav = useNavigate();
  const exam = getExam(examId); const { solved } = useProgress();
  const [pages, setPages] = useStore<Record<string, number>>('book:page', {});
  if (!exam || !examHasContent(exam)) return <NotFound what="book" />;
  const books = examBooks(exam.id); const book = books.find((b) => b.id === bookId);
  if (!book) return <NotFound what="book" />;
  const key = `${exam.id}/${book.id}`; const total = Math.ceil(book.ids.length / PER); const page = Math.min(Math.max(0, pages[key] ?? 0), total - 1);
  const ids = book.ids.slice(page * PER, page * PER + PER); const qs = getQuestions(ids);
  const p = chapterProgress(solved, book.ids);
  const go = (n: number) => { setPages({ ...pages, [key]: n }); window.scrollTo(0, 0); };
  const firstOpen = book.ids.findIndex((i) => !(i in solved));
  const from = page * PER + 1; const to = Math.min(book.ids.length, from + PER - 1);
  return (
    <div className="page bk-reader">
      <Breadcrumb items={[{ label: 'PYQ Book', to: `/pyq-book/${exam.id}` }, { label: book.title }]} />
      <header className="bk-desk">
        <Cover b={book} n={sorted(books).flatMap((x) => x.list).indexOf(book)} exam={exam.name} done={p.done} big />
        <div className="bk-desk-info">
          <span className="bk-kicker">{exam.name} · PYQ Book</span>
          <Meta title={`${book.title}: ${exam.name} PYQ Book | YesPYQ`} desc={`${book.sub}. ${book.ids.length} questions with solutions.`} /><h1>{book.title}</h1>
          <p>{book.sub}</p>
          <div className="bk-desk-facts"><span><b>{book.ids.length}</b>questions</span><span><b>{total}</b>pages</span><span><b>{p.done}</b>solved</span><span><b>{p.right}</b>right</span></div>
          <div className="bk-bar"><span style={{ width: `${(p.done / book.ids.length) * 100}%` }} /></div>
          <div className="bk-desk-acts">
            {firstOpen >= 0 && Math.floor(firstOpen / PER) !== page && <button className="btn primary" onClick={() => go(Math.floor(firstOpen / PER))}><Icon name="bolt" />Continue where you left</button>}
            <PdfButton questions={() => qs} label="Print this page" what={`${exam.name} ${book.title} (page ${page + 1})`} className="btn" />
            <PdfButton questions={() => getQuestions(book.ids.slice(0, 200))} label={book.ids.length > 200 ? 'Print first 200' : 'Print the book'} what={`${exam.name} ${book.title}`} className="btn" />
          </div>
        </div>
      </header>
      <details className="bk-toc">
        <summary>Contents · jump to a page</summary>
        <div className="bk-toc-grid">{Array.from({ length: total }, (_, n) => { const part = book.ids.slice(n * PER, n * PER + PER); const d = part.filter((i) => i in solved).length; return (
          <button key={n} className={`${n === page ? 'on' : ''}${d === part.length ? ' done' : d ? ' part' : ''}`} onClick={() => go(n)} title={`Questions ${n * PER + 1} to ${n * PER + part.length}: ${d} solved`}>{n + 1}</button>
        ); })}</div>
      </details>
      <article className="bk-paper">
        <span className="bk-paper-ribbon" aria-hidden="true" />
        <div className="bk-paper-head"><span>{book.title}</span><span>{exam.name} · Questions {from} to {to}</span></div>
        <div className="qstack">{qs.map((q, i) => <QuestionCard key={q.id} q={q} number={page * PER + i + 1} />)}</div>
        <div className="bk-paper-foot">
          <button className="bk-turn" disabled={page === 0} onClick={() => go(page - 1)}>← Turn back</button>
          <span className="bk-folio">{page + 1}<i>of {total}</i></span>
          {page < total - 1 ? <button className="bk-turn next" onClick={() => go(page + 1)}>Turn the page →</button> : <button className="bk-turn next" onClick={() => nav(`/pyq-book/${exam.id}`)}>Close the book</button>}
        </div>
      </article>
    </div>
  );
}
