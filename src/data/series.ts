// Test-series catalogue loader. Swap series.json for the real catalogue (or fetch it) — screens only use these functions.
import json from './series.json';

export type TestKind = 'full' | 'part' | 'chapter' | 'pyq' | 'live';
export type TestState = 'open' | 'resume' | 'analysed' | 'locked' | 'scheduled';
export type SeriesStatus = 'live' | 'upcoming' | 'completed';
export interface SeriesTest { id: string; kind: TestKind; name: string; questions: number; minutes: number; state: TestState; free?: boolean; inHours?: number }
export interface Series {
  id: string; name: string; group: string; exam: string; status: SeriesStatus; tagline: string;
  price: number; mrp: number; languages: string[]; students: number; startsInHours?: number;
  inside: Partial<Record<TestKind, number>>; questions: number; highlights: string[]; tests: SeriesTest[];
}
export interface KindInfo { id: TestKind; label: string; blurb: string }

const data = json as unknown as { kinds: KindInfo[]; series: Series[]; faq: { q: string; a: string }[] };
// Sample dates are stored as "hours from now" so countdowns always work in the preview. Real data would carry ISO timestamps.
const LOADED_AT = Date.now();
export const startsAt = (inHours: number) => LOADED_AT + inHours * 3600_000;

export const getKinds = () => data.kinds;
export const kindLabel = (k: TestKind) => data.kinds.find((x) => x.id === k)?.label ?? k;
export const getSeriesList = () => data.series;
export const getSeries = (id?: string) => data.series.find((s) => s.id === id);
export const getFaq = () => data.faq;
export const totalTests = (s: Series) => Object.values(s.inside).reduce((a, b) => a + (b ?? 0), 0);
export const rupees = (n: number) => '₹' + n.toLocaleString('en-IN');
