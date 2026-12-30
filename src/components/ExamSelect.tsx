// One compact exam picker for every screen that works inside a single exam (PYQ Party, search, print). A native menu grouped by goal:
// it scales to a hundred exams, works with a thumb on a phone and needs no custom list to keep accessible.
import { examHasContent, examsOfGroup, getExam, getGroups } from '../data';
import { ExamLogo } from './ExamLogo';

export function ExamSelect({ value, onChange, label = 'Exam', className = '' }: { value: string; onChange: (id: string) => void; label?: string; className?: string }) {
  const exam = getExam(value);
  return (
    <label className={`exam-select ${className}`}>
      {exam && <ExamLogo exam={exam} size={26} className="ready" />}
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        {getGroups().map((g) => { const list = examsOfGroup(g).filter(examHasContent); return list.length ? <optgroup key={g.id} label={g.name}>{list.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</optgroup> : null; })}
      </select>
    </label>
  );
}
