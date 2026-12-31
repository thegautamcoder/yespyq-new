// The one year picker used by Tests and PYQ Party. Native menu: one tap on a phone. Hidden when an exam has no year to choose.
import { yearChoices } from '../data';
export function YearSelect({ examId, value, onChange, min = 20 }: { examId: string; value: number; onChange: (y: number) => void; min?: number }) {
  const years = yearChoices(examId, min); if (!years.length) return null;
  return (
    <label className={`year-select ${value ? 'on' : ''}`}><span>Year</span>
      <select value={years.some((y) => y.year === value) ? value : 0} onChange={(e) => onChange(Number(e.target.value))} aria-label="Year"><option value={0}>All years</option>{years.map((y) => <option key={y.year} value={y.year}>{y.year}</option>)}</select>
    </label>
  );
}
