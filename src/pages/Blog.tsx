// Blog: short, practical articles on using previous-year questions. Written as Markdown in content/blog, turned into small files at build.
import { Meta } from '../components/Meta';
import { T } from '../lib/titles';
import { useState, type MouseEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { blogIndex, blogPost, examUrl, getExam, siteSummary, type BlogMeta, type Exam } from '../data';
import { Breadcrumb, Icon } from '../components/ui';
import { ExamLogo } from '../components/ExamLogo';
import { RichHtml } from '../components/RichHtml';
import { Reveal } from '../components/motion';
import { NotFound } from './Exam';
import './blog.css';

const ORDER = ['PYQ method', 'JEE', 'NEET', 'SSC & Railways', 'Banking', 'Defence & Police', 'Teaching & NET', 'PG & Research', 'Boards & CUET', 'More exams'];
export function BlogCard({ p }: { p: BlogMeta }) {
  return (
    <Link to={`/blog/${p.slug}`} className="blog-card">
      <span className="blog-cat">{p.category}</span>
      <b>{p.title}</b>
      <p>{p.description}</p>
      <i><Icon name="clock" size={13} />{p.minutes} min read</i>
    </Link>
  );
}

export function BlogIndex() {
  const posts = blogIndex();
  const [cat, setCat] = useState('All');
  const cats = ORDER.filter((c) => posts.some((p) => p.category === c));
  const shown = posts.filter((p) => cat === 'All' || p.category === cat).sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category));
  return (
    <div className="page blog-page">
      <header className="l2-band blog-band">
        <Breadcrumb items={[{ label: 'Blog' }]} />
        <Meta {...T.page.blog} /><h1>Get more out of every previous-year question</h1>
        <p>Short, practical guides on how to practise PYQs: what to solve, in what order, and what to do after you get one wrong.</p>
        <div className="blog-band-facts"><span><b>{posts.length}</b>guides</span><span><b>{cats.length}</b>topics</span><span><b>3–5</b>minutes each</span></div>
      </header>
      <div className="tabs" role="tablist" aria-label="Topics">
        <button role="tab" aria-selected={cat === 'All'} className={cat === 'All' ? 'on' : ''} onClick={() => setCat('All')}>All<span>{posts.length}</span></button>
        {cats.map((c) => <button key={c} role="tab" aria-selected={cat === c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{c}<span>{posts.filter((p) => p.category === c).length}</span></button>)}
      </div>
      {posts.length === 0 ? <div className="empty"><h3>Guides are on their way</h3></div>
        : <div className="blog-grid" key={cat}>{shown.map((p, i) => <Reveal key={p.slug} delay={Math.min(i, 9) * 30}><BlogCard p={p} /></Reveal>)}</div>}
    </div>
  );
}

export function BlogPostPage() {
  const { slug } = useParams();
  const nav = useNavigate();
  const post = blogPost(slug);
  if (!post) return <NotFound what="article" />;
  const site = siteSummary();
  const exams = post.exams.map((id) => getExam(id)).filter((e): e is Exam => !!e);
  const all = blogIndex();
  const related = [...all.filter((p) => p.category === post.category && p.slug !== post.slug), ...all.filter((p) => p.category === 'PYQ method' && p.slug !== post.slug && post.category !== 'PYQ method')].slice(0, 3);
  // links inside the article are site links: open them inside the app instead of reloading the page
  const onClick = (e: MouseEvent) => { const a = (e.target as HTMLElement).closest('a'); const href = a?.getAttribute('href'); if (href?.startsWith('/') && !e.metaKey && !e.ctrlKey) { e.preventDefault(); nav(href); } };
  return (
    <div className="page narrow blog-post">
      <Breadcrumb items={[{ label: 'Blog', to: '/blog' }, { label: post.category }]} />
      <header className="blog-head">
        <span className="blog-cat">{post.category}</span>
        <Meta {...T.post(post.title, post.description)} /><h1>{post.title}</h1>
        <p className="lead">{post.description}</p>
        <span className="blog-meta"><Icon name="clock" size={14} />{post.minutes} min read</span>
      </header>
      <div onClick={onClick}><RichHtml html={post.html} className="blog-body" /></div>
      {exams.length > 0 && (
        <section className="blog-practise">
          <h2>Practise now</h2>
          <div className="blog-exams">
            {exams.map((e) => (
              <Link key={e.id} to={examUrl(e)} className="more-card">
                <ExamLogo exam={e} size={46} className="ready" />
                <span className="more-text"><b>{e.name}</b><i>Chapter-wise PYQs with solutions</i></span>
                <span className="more-n"><b>{(site.exams[e.id]?.total ?? 0).toLocaleString('en-IN')}</b><i>questions</i></span>
              </Link>
            ))}
          </div>
        </section>
      )}
      {related.length > 0 && <section className="blog-related"><h2>Read next</h2><div className="blog-grid">{related.map((p) => <BlogCard key={p.slug} p={p} />)}</div></section>}
      <div className="blog-back"><Link className="btn" to="/blog">All guides</Link><Link className="btn primary" to="/tests">Take a chapter test</Link></div>
    </div>
  );
}
