import { Suspense } from 'react';
import { QcPage } from './pages/Qc';
import { Credits } from './pages/Credits';
import { Route, Routes } from 'react-router-dom';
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
import PrintPage from './pages/Print';

export default function App() {
  return (
    <Layout>
      <Suspense fallback={<div className="page page-loading" role="status" aria-label="Loading"><span /><span /><span /></div>}>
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
        <Route path="/test-series" element={<SeriesLanding />} />
        <Route path="/test-series/:series" element={<SeriesPage />} />
        <Route path="/blog" element={<BlogIndex />} />
        <Route path="/blog/:slug" element={<BlogPostPage />} />
        <Route path="/print" element={<PrintPage />} />
        <Route path="/qc" element={<QcPage />} />
        <Route path="/credits" element={<Credits />} />
        <Route path="/login" element={<Login />} />
        <Route path="/room/*" element={<Room />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
    </Layout>
  );
}
