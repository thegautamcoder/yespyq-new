import { Link } from 'react-router-dom';
import { TYPE_LABEL, TYPE_ORDER, chapterQuestions, chapterUrl, questionUrl, testUrl, type Exam, type Subject } from '../data';
import { fmtDur } from '../lib/test';
import { Icon } from './ui';

/** Chapters grouped by unit. On question pages the active chapter expands into its question types. */
export function ChapterSidebar({ exam, subject, activeChapter, expandTypes, activeType }: { exam: Exam; subject: Subject; activeChapter?: string; expandTypes?: boolean; activeType?: string }) {
  return (
    <aside className="sidebar">
      <details open={window.innerWidth > 860} className="sidebar-box">
        <summary className="sidebar-title">{subject.name} chapters<Icon name="down" size={14} /></summary>
        {subject.units.map((u) => (
          <div key={u.name} className="side-unit">
            <div className="side-unit-name">{u.name}</div>
            {u.chapters.map((c) => {
              const on = c.id === activeChapter;
              const qs = on && expandTypes ? chapterQuestions(exam.id, subject.id, c.id) : [];
              return (
                <div key={c.id}>
                  <Link className={`side-link ${on ? 'on' : ''}`} to={chapterUrl(exam, subject.id, c.id)}>{c.name}</Link>
                  {on && expandTypes && (
                    <div className="side-types">
                      {TYPE_ORDER.map((t) => {
                        const first = qs.find((q) => q.type === t);
                        if (!first) return null;
                        return <Link key={t} to={questionUrl(first)} className={t === activeType ? 'on' : ''}>{TYPE_LABEL[t]}<span className="count">{qs.filter((q) => q.type === t).length}</span></Link>;
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </details>
    </aside>
  );
}

export function testSizes(available: number) {
  return [25, 15, 10].map((n) => ({ n, real: Math.min(n, available) }));
}

/** "Chapter test" card: 25 / 15 / 10 questions, timed at exam pace, no sign-up. */
export function TestCard({ exam, subjectId, chapterId, chapterName, available }: { exam: Exam; subjectId: string; chapterId: string; chapterName: string; available: number }) {
  const pace = exam.secondsPerQuestion ?? 120;
  return (
    <div className="card testcard">
      <div className="testcard-head"><Icon name="clock" /><b>Chapter test</b><span className="chip good">Free · no sign-up</span></div>
      <p className="muted small">Timed at {exam.name} pace on {chapterName}. Pick a length:</p>
      <div className="testcard-sizes">
        {testSizes(available).map(({ n }) => (
          <Link key={n} to={testUrl(exam, subjectId, chapterId, n)} className="size-btn"><b>{n}</b><span>questions</span><span className="muted">{fmtDur(n * pace)}</span></Link>
        ))}
      </div>
    </div>
  );
}
