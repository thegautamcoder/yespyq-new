import { Suspense } from 'react';
import { QcPage } from './pages/Qc';
import { Credits } from './pages/Credits';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import Home from './pages/Home';
import ExamPage, { NotFound, PdfsPage } from './pages/Exam';
import ChapterPage from './pages/Chapter';
import QuestionPage from './pages/QuestionPage';
import PapersPage, { PaperPage } from './pages/Papers';
import { ChapterTestPage, PaperTestPage } from './pages/Test';
import SearchPage from './pages/Search';
import { SeriesLanding, SeriesPage } from './pages/series';
import { Login, Room } from './pages/room';
import { BlogIndex, BlogPostPage } from './pages/Blog';
import { About, Contact, Privacy, Terms } from './pages/Info';
import { PassPrompt } from './components/Pass';
import { useStore } from './lib/store';
import { CONTACT_EMAIL } from './config';
import PrintPage from './pages/Print';
import { BookIndex, BookReader, BookShelf } from './pages/Book';

/** The practice area used to live at /room: old links and bookmarks land on the same screen under /pyq-party. */
function OldRoom() { const l = useLocation(); return <Navigate to={l.pathname.replace(/^\/room/, '/pyq-party') + l.search} replace />; }

function OldTests() { const l = useLocation(); return <Navigate to={l.pathname.replace(/^\/test-series/, '/tests') + l.search} replace />; }

export default function App() {
  const [qlang] = useStore<string>('qlang', 'english');     // a new language redraws every list
  return (
    <Layout>
      <PassPrompt />
      <Suspense key={qlang} fallback={<div className="page page-loading" role="status" aria-label="Loading"><span /><span /><span /></div>}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/search" element={<SearchPage />} />
        {/* paper-wise */}
        <Route path="/past-years/year-wise/:group/:exam" element={<PapersPage />} />
        <Route path="/past-years/year-wise/:group/:exam/:paper" element={<PaperPage />} />
        <Route path="/past-years/year-wise/:group/:exam/:paper/test" element={<PaperTestPage />} />
        {/* chapter-wise */}
        <Route path="/past-years/:group/question/:slug" element={<QuestionPage />} />
        <Route path="/:cls/:subject/:chapter/:exam/pyq/:slug" element={<QuestionPage />} />
        <Route path="/:cls/:subject/:chapter/:exam/practice/:slug" element={<QuestionPage />} />
        <Route path="/:subject/:chapter/:exam/pyq/:slug" element={<QuestionPage />} />
        <Route path="/:subject/:chapter/:exam/practice/:slug" element={<QuestionPage />} />
        <Route path="/:cls/:exam/pyq/:slug" element={<QuestionPage />} />
        <Route path="/:cls/:exam/practice/:slug" element={<QuestionPage />} />
        <Route path="/:exam/pyq/:slug" element={<QuestionPage />} />
        <Route path="/:exam/practice/:slug" element={<QuestionPage />} />
        <Route path="/past-years/:group/:exam" element={<ExamPage />} />
        <Route path="/past-years/:group/:exam/pdfs" element={<PdfsPage />} />
        <Route path="/past-years/:group/:exam/:subject" element={<ExamPage />} />
        <Route path="/past-years/:group/:exam/:subject/:chapter" element={<ChapterPage />} />
        <Route path="/past-years/:group/:exam/:subject/:chapter/test" element={<ChapterTestPage />} />
        {/* stage 3: test series + practice room */}
        <Route path="/tests" element={<SeriesLanding />} />
        <Route path="/tests/:series" element={<SeriesPage />} />
        <Route path="/test-series/*" element={<OldTests />} />
        <Route path="/blog" element={<BlogIndex />} />
        <Route path="/blog/:slug" element={<BlogPostPage />} />
        <Route path="/print-pyq" element={<PrintPage />} />
        <Route path="/pyq-book" element={<BookShelf />} />
        <Route path="/pyq-book/:exam" element={<BookShelf />} />
        <Route path="/pyq-book/:exam/:book" element={<BookIndex />} />
        <Route path="/pyq-book/:exam/:book/:sec" element={<BookReader />} />
        <Route path="/print" element={<Navigate to={`/print-pyq${window.location.search}`} replace />} />
        <Route path="/qc" element={<QcPage />} />
        <Route path="/credits" element={<Credits />} />
        <Route path="/about" element={<About />} />
        {CONTACT_EMAIL && <Route path="/contact" element={<Contact />} />}
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/login" element={<Login />} />
        <Route path="/pyq-party/*" element={<Room />} />
        <Route path="/room/*" element={<OldRoom />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
    </Layout>
  );
}
