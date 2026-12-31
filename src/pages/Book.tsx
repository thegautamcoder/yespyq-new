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
import { LangSelect } from '../components/LangSelect';
import { PassStrip } from '../components/Pass';
import { Breadcrumb, Icon, PdfButton } from '../components/ui';
import { QuestionCard } from '../components/QuestionCard';
import { chapterProgress, useProgress } from '../lib/progress';
import { useStore } from '../lib/store';
import { NotFound } from './Exam';
import './book.css';

const PER = 10;
/** Splits a title into two to four poster lines of similar length, so each can fill the width of the cover. */
function lines(title: string): string[] {
  const words = title.replace(/\s+/g, ' ').trim().split(' '); const longest = Math.max(...words.map((w) => w.length)); const fit = Math.max(longest, Math.ceil(title.length / (title.length > 22 ? 3 : 2)), 4); const out: string[] = [];
  for (const w of words) { const last = out[out.length - 1]; if (last && (last + ' ' + w).length <= fit) out[out.length - 1] = `${last} ${w}`; else out.push(w); }
  return out.length > 4 ? [...out.slice(0, 3), out.slice(3).join(' ')] : out;
}
/** One line of the cover is lit: the one with a number in it, else the longest word. */
const lit = (l: string[]) => { const n = l.findIndex((x) => /\d/.test(x)); return n >= 0 ? n : l.reduce((b, x, i) => (x.length > l[b].length ? i : b), 0); };
function Cover({ b, n, exam, done, big }: { b: Book; n: number; exam: string; done: number; big?: boolean }) {
  // each line fills the width; if the stack is then too tall for the cover, all of it shrinks together
  const l = lines(b.title); const on = lit(l); const size = l.map((x) => Math.min(.42, 1.58 / Math.max(x.length, 3))); const tall = size.reduce((a, x) => a + x * 1.12, 0); const k = Math.min(1, .98 / tall);
  return (
    <span className={`bk3 pal${n % 8} art${(n * 3 + Math.floor(n / 8)) % 5}${big ? ' big' : ''}`}>
      <span className="bk3-pages" aria-hidden="true" />
      <span className="bk3-front">
        <span className="bk3-art" aria-hidden="true" />
        <span className="bk3-hinge" aria-hidden="true" />
        <span className="bk3-top"><i>{exam}</i><em>PYQ Book</em></span>
        <b className="bk3-title">{l.map((x, i) => <span key={i} className={i === on ? 'on' : ''} style={{ fontSize: `calc(var(--w) * ${(size[i] * k).toFixed(3)})` }}>{x}</span>)}</b>
        <span className="bk3-foot">{b.ids.length} Qs with solutions</span>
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
            <div className="bk-for"><ExamSelect value={exam.id} onChange={pick} label="Bookshelf for" /><LangSelect examId={exam.id} />{books[0] && <Link className="btn bk-open" to={`/pyq-book/${exam.id}/${books[0].id}`}>Open {books[0].title}</Link>}</div>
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

/** The open book everything below works with: its index lines with where each starts, how far the student is, and where to carry on. */
function useBook() {
  const { exam: examId, book: bookId } = useParams(); const exam = getExam(examId); const { solved } = useProgress();
  const [pages, setPages] = useStore<Record<string, number>>('book:page', {});
  const books = exam && examHasContent(exam) ? examBooks(exam.id) : []; const book = books.find((b) => b.id === bookId);
  if (!exam || !book) return null;
  let at = 0, folio = 1; const secs = book.secs.map(([title, count, group], i) => { const ids = book.ids.slice(at, at + count); const s = { i, title, group, ids, from: at + 1, page: folio, pages: Math.ceil(count / PER), done: ids.filter((x) => x in solved).length }; at += count; folio += s.pages; return s; });
  const open = book.ids.findIndex((x) => !(x in solved)); const next = open < 0 ? null : secs.find((s) => open < s.from - 1 + s.ids.length)!;
  const url = (sec?: number) => `/pyq-book/${exam.id}/${book.id}${sec == null ? '' : `/${sec + 1}`}`;
  const pageOf = (s: { i: number; pages: number }) => Math.min(Math.max(0, pages[`${exam.id}/${book.id}/${s.i}`] ?? 0), s.pages - 1);
  const setPage = (i: number, page: number) => setPages({ ...pages, [`${exam.id}/${book.id}/${i}`]: page });
  return { exam, book, secs, total: folio - 1, next, openAt: open, url, pageOf, setPage, n: sorted(books).flatMap((x) => x.list).indexOf(book), p: chapterProgress(solved, book.ids) };
}

/** Cover first, then the title page and the index. Questions open only from here. */
export function BookIndex() {
  const x = useBook(); const nav = useNavigate();
  if (!x) return <NotFound what="book" />;
  const { exam, book, secs, total, next, openAt, url, setPage, p } = x;
  const start = () => { if (!next) return nav(url(0)); setPage(next.i, Math.floor((openAt - (next.from - 1)) / PER)); nav(url(next.i)); };
  return (
    <div className="page bk-open-page">
      <Meta title={`${book.title}: ${exam.name} PYQ Book | YesPYQ`} desc={`${book.sub}. ${book.ids.length} questions with solutions.`} />
      <Breadcrumb items={[{ label: 'PYQ Book', to: `/pyq-book/${exam.id}` }, { label: book.title }]} />
      <div className="bk-spread" key={book.id}>
        <div className="bk-flip" aria-hidden="true"><Cover b={book} n={x.n} exam={exam.name} done={0} big /></div>
        <section className="bk-leaf left">
          <span className="bk-mini"><Cover b={book} n={x.n} exam={exam.name} done={0} /></span>
          <span className="bk-exam"><ExamLogo exam={exam} size={30} className="ready" />{exam.name}</span>
          <h1>{book.title}</h1>
          <p className="bk-sub">{book.sub}</p>
          <span className="bk-orn" aria-hidden="true" />
          <p className="bk-nums"><b>{book.ids.length}</b> questions · <b>{secs.length}</b> {secs.length === 1 ? 'section' : 'sections'} · <b>{total}</b> pages</p>
          <div className="bk-read">
            <button className="btn bk-start" onClick={start}>{p.done === 0 ? 'Start reading' : next ? 'Continue reading' : 'Read again'}<Icon name="chevron" size={16} /></button>
            {p.done > 0 && <span className="bk-prog"><i style={{ width: `${(p.done / book.ids.length) * 100}%` }} /></span>}
            <span className="bk-small">{p.done > 0 ? `${p.done} solved, ${p.right} right${next ? ` · next: ${next.title}` : ''}` : 'Solutions are on every page. Answer first, then check.'}</span>
          </div>
          <PdfButton questions={() => getQuestions(book.ids.slice(0, 200))} label={book.ids.length > 200 ? 'Print the first 200' : 'Print this book'} what={`${exam.name} ${book.title}`} className="bk-print" />
        </section>
        <section className="bk-leaf right">
          <h2>Index</h2>
          <ol className="bk-index">{secs.map((s, i) => (
            <li key={s.i}>{s.group && s.group !== secs[i - 1]?.group && <h3>{s.group}</h3>}
              <Link to={url(s.i)}><span className="bk-in-n">{s.i + 1}</span><span className="bk-in-t">{s.title}<small>{s.ids.length} question{s.ids.length === 1 ? '' : 's'}{s.done ? ` · ${s.done === s.ids.length ? 'finished' : `${s.done} solved`}` : ''}</small></span><span className="bk-dots" aria-hidden="true" />{s.done === s.ids.length ? <Icon name="check" size={16} /> : null}<span className="bk-in-p">{s.page}</span></Link>
            </li>
          ))}</ol>
        </section>
      </div>
    </div>
  );
}

export function BookReader() {
  const x = useBook(); const nav = useNavigate(); const { sec } = useParams(); const [turn, setTurn] = useState('');
  if (!x) return <NotFound what="book" />;
  const { exam, book, secs, total, url, pageOf, setPage } = x; const s = secs[Number(sec) - 1];
  if (!s) return <NotFound what="book section" />;
  const page = pageOf(s); const ids = s.ids.slice(page * PER, page * PER + PER); const qs = getQuestions(ids); const prev = secs[s.i - 1], after = secs[s.i + 1];
  const go = (n: number) => { setTurn(n > page ? 'fwd' : 'back'); setPage(s.i, n); window.scrollTo(0, 0); };
  const open = (t: typeof s, last = false) => { setTurn(last ? 'back' : 'fwd'); setPage(t.i, last ? t.pages - 1 : 0); nav(url(t.i)); };
  const first = page === 0 && !prev; const end = page === s.pages - 1 && !after;
  return (
    <div className="page bk-reader">
      <Meta title={`${s.title} · ${book.title} | YesPYQ`} desc={`${s.ids.length} questions from ${s.title} in ${book.title}, ${exam.name}.`} />
      <div className="bk-bar2"><Link to={url()} className="bk-toindex"><Icon name="list" size={16} />Index</Link><span className="bk-where"><b>{book.title}</b><i>{exam.name}</i></span><PdfButton questions={() => qs} label="Print page" what={`${exam.name} ${book.title}, ${s.title}`} className="bk-toindex" /></div>
      <article className={`bk-paper ${turn}`} key={`${s.i}-${page}`}>
        <span className="bk-paper-ribbon" aria-hidden="true" />
        <div className="bk-paper-head"><span>{book.title}</span><span>{s.group || exam.name}</span></div>
        {page === 0 ? <header className="bk-chap"><span>Section {s.i + 1}</span><h1>{s.title}</h1><p>{s.ids.length} question{s.ids.length === 1 ? '' : 's'}{s.done ? ` · ${s.done} solved` : ''}</p></header> : <h1 className="sr-only">{s.title}</h1>}
        <div className="qstack">{qs.map((q, i) => <QuestionCard key={q.id} q={q} number={page * PER + i + 1} />)}</div>
        <div className="bk-paper-foot">
          <button className="bk-turn" disabled={first} onClick={() => (page > 0 ? go(page - 1) : open(prev, true))}>← Back</button>
          <span className="bk-folio">{s.page + page}<i>of {total}</i></span>
          {end ? <button className="bk-turn next" onClick={() => nav(url())}>Close the book</button> : <button className="bk-turn next" onClick={() => (page < s.pages - 1 ? go(page + 1) : open(after))}>{page < s.pages - 1 ? 'Turn the page →' : 'Next section →'}</button>}
        </div>
      </article>
    </div>
  );
}
