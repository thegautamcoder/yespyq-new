import { Link } from 'react-router-dom';
import { ExamLogo } from './ExamLogo';
import { TYPE_LABEL, TYPE_ORDER, chapterQuestions, chapterIds, chapterUrl, questionUrl, testUrl, type Exam, type Subject } from '../data';
import { fmtDur } from '../lib/test';
import { chapterProgress, useProgress } from '../lib/progress';
import { Ring } from './Momentum';
import { Icon } from './ui';

/** Chapters grouped by unit, each with your progress. On question pages the active chapter expands into its question types. */
export function ChapterSidebar({ exam, subject, activeChapter, expandTypes, activeType }: { exam: Exam; subject: Subject; activeChapter?: string; expandTypes?: boolean; activeType?: string }) {
  const { solved } = useProgress();
  return (
    <aside className="sidebar l2-side">
      <details open={window.innerWidth > 860} className="sidebar-box">
        <summary className="sidebar-title"><span className="side-exam"><ExamLogo exam={exam} size={26} />{exam.name} · {subject.name}</span><Icon name="down" size={14} /></summary>
        {subject.units.map((u) => (
          <div key={u.name} className="side-unit">
            <div className="side-unit-name">{u.name}</div>
            {u.chapters.map((c) => {
              const on = c.id === activeChapter;
              const cp = chapterProgress(solved, chapterIds(exam.id, subject.id, c.id));
              const all = on && expandTypes ? chapterQuestions(exam.id, subject.id, c.id) : [];
              return (
                <div key={c.id}>
                  <Link className={`side-link l2-side-link ${on ? 'on' : ''} ${cp.total > 0 && cp.right === cp.total ? 'done' : ''}`} to={chapterUrl(exam, subject.id, c.id)}>
                    <span className="l2-side-name">{c.name}</span>
                    <span className="l2-side-prog" title={`${cp.right} of ${cp.total} mastered`}><Ring value={cp.right} max={cp.total} size={18} stroke={3} /><b>{cp.right}/{cp.total}</b></span>
                  </Link>
                  {on && expandTypes && (
                    <div className="side-types">
                      {TYPE_ORDER.map((t) => {
                        const first = all.find((q) => q.type === t);
                        if (!first) return null;
                        return <Link key={t} to={questionUrl(first)} className={t === activeType ? 'on' : ''}>{TYPE_LABEL[t]}<span className="count">{all.filter((q) => q.type === t).length}</span></Link>;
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
    <div className="card testcard l2-testcard">
      <div className="l2-dial" aria-hidden="true">
        <svg viewBox="0 0 120 120" width="96" height="96">
          <circle cx="60" cy="60" r="50" className="l2-dial-bg" />
          <circle cx="60" cy="60" r="50" className="l2-dial-fg" pathLength={100} />
          {Array.from({ length: 12 }, (_, i) => <line key={i} x1="60" y1="14" x2="60" y2={i % 3 === 0 ? 22 : 18} transform={`rotate(${i * 30} 60 60)`} className="l2-dial-tick" />)}
          <line x1="60" y1="60" x2="60" y2="26" className="l2-dial-hand" />
          <circle cx="60" cy="60" r="4" className="l2-dial-pin" />
        </svg>
        <span className="l2-dial-pace"><b>{fmtDur(pace)}</b>per question</span>
      </div>
      <div className="testcard-head"><b>Chapter test</b><span className="chip good">Free · no sign-up</span></div>
      <p className="small l2-testcard-sub">Timed at {exam.name} pace on {chapterName}. Pick a length:</p>
      <div className="testcard-sizes">
        {testSizes(available).map(({ n }) => (
          <Link key={n} to={testUrl(exam, subjectId, chapterId, n)} className="size-btn"><b>{n}</b><span>questions</span><span className="muted">{fmtDur(n * pace)}</span></Link>
        ))}
      </div>
    </div>
  );
}
