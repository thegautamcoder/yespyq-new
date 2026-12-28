// Builds src/data/sampleAttempt.json — a SYNTHETIC, deterministic attempt of one full mock.
// A real attempt export with the same per-question rows can replace the JSON; all totals are computed in src/data/analysis.ts.
import { readFileSync, writeFileSync } from 'node:fs';
let seed = 20261228;
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const between = (a, b) => a + rnd() * (b - a);
const pick = (weights) => { let r = rnd(), i = 0; for (; i < weights.length - 1; i++) { if (r < weights[i]) return i; r -= weights[i]; } return i; };
const real = JSON.parse(readFileSync(new URL('../src/data/questions.json', import.meta.url)));

const SYLLABUS = {
  Physics: { Mechanics: ['Kinematics', 'Laws of Motion', 'Work, Energy and Power', 'Rotational Motion'], 'Electricity and Magnetism': ['Current Electricity', 'Electrostatics', 'Magnetism'], 'Modern Physics': ['Dual Nature of Matter', 'Atoms and Nuclei'], Optics: ['Ray Optics'] },
  Chemistry: { 'Physical Chemistry': ['Thermodynamics', 'Chemical Equilibrium', 'Electrochemistry'], 'Inorganic Chemistry': ['Chemical Bonding and Molecular Structure', 'Coordination Compounds', 'p-Block Elements'], 'Organic Chemistry': ['Hydrocarbons', 'Aldehydes and Ketones', 'Amines'] },
  Mathematics: { Algebra: ['Quadratic Equations', 'Matrices and Determinants', 'Sequences and Series', 'Complex Numbers'], Calculus: ['Definite Integration', 'Limits and Continuity', 'Differential Equations'], 'Coordinate Geometry': ['Straight Lines', 'Conic Sections'], 'Vectors and 3D': ['Vector Algebra'] },
};
const CHAPTER_ID = { Kinematics: 'kinematics', 'Laws of Motion': 'laws-of-motion', 'Current Electricity': 'current-electricity', Thermodynamics: 'thermodynamics', 'Chemical Bonding and Molecular Structure': 'chemical-bonding', Hydrocarbons: 'hydrocarbons', 'Quadratic Equations': 'quadratic-equations', 'Matrices and Determinants': 'matrices-and-determinants', 'Definite Integration': 'definite-integration' };
const DIFF = ['easy', 'moderate', 'hard'];
const ALLOT = { easy: 90, moderate: 150, hard: 210 };
const OUT = ['correct', 'wrong', 'skipped', 'not-attempted', 'not-visited'];
const P_OUT = { easy: [0.86, 0.08, 0.02, 0.02, 0.02], moderate: [0.66, 0.16, 0.07, 0.07, 0.04], hard: [0.38, 0.24, 0.14, 0.14, 0.1] };
const used = new Set();
const questions = [];
let n = 0;
for (const [subject, units] of Object.entries(SYLLABUS)) {
  const chapters = Object.entries(units).flatMap(([unit, cs]) => cs.map((chapter) => ({ unit, chapter })));
  for (let i = 0; i < 25; i++) {
    n++;
    const { unit, chapter } = chapters[i % chapters.length];
    const type = i >= 20 ? 'numerical' : i === 7 || i === 15 ? 'mcq-multi' : 'mcq-single';
    const difficulty = DIFF[pick([0.36, 0.44, 0.2])];
    let outcome = OUT[pick(P_OUT[difficulty])];
    if (subject === 'Mathematics' && i >= 21) outcome = i === 21 ? 'not-attempted' : 'not-visited'; // ran out of time
    const allotted = ALLOT[difficulty];
    const k = { correct: between(0.45, 1.5), wrong: between(0.15, 1.9), skipped: between(0.05, 0.2), 'not-attempted': between(0.4, 1.3), 'not-visited': 0 }[outcome];
    const pctCorrect = Math.round({ easy: between(60, 88), moderate: between(35, 62), hard: between(10, 34) }[difficulty]);
    const answered = outcome === 'correct' || outcome === 'wrong';
    const c = rnd();
    const match = real.find((q) => q.subject === subject.toLowerCase() && q.chapter === CHAPTER_ID[chapter] && q.type === type && !used.has(q.id));
    if (match) used.add(match.id);
    questions.push({ n, subject, unit, chapter, type, difficulty, outcome, marks: outcome === 'correct' ? 4 : outcome === 'wrong' ? -1 : 0, timeSpent: Math.round(allotted * k), allotted, visits: 0, answerChanges: answered ? (c < 0.07 ? 2 + Math.round(rnd()) : c < 0.22 ? 1 : 0) : outcome === 'not-attempted' && c < 0.3 ? 1 : 0, pctCorrect, ...(match ? { questionId: match.id } : {}) });
  }
}
// keep inside the 180 minutes
const DURATION = 10800;
const total = questions.reduce((s, q) => s + q.timeSpent, 0);
questions.forEach((q) => { q.timeSpent = Math.round((q.timeSpent * (DURATION - 150)) / total); });
// path: Physics, then first ten of Maths, Chemistry, rest of Maths, then revisits
const order = [...questions.slice(0, 25), ...questions.slice(50, 60), ...questions.slice(25, 50), ...questions.slice(60)].filter((q) => q.outcome !== 'not-visited');
const firsts = [], revisits = [];
for (const q of order) {
  const again = q.timeSpent > 40 && (q.answerChanges > 0 || rnd() < 0.18);
  const first = again ? Math.round(q.timeSpent * between(0.55, 0.8)) : q.timeSpent;
  firsts.push({ n: q.n, dur: first });
  if (again) revisits.push({ n: q.n, dur: q.timeSpent - first });
  if (again && q.answerChanges > 1 && q.timeSpent - first > 30) { const half = Math.round((q.timeSpent - first) / 2); revisits[revisits.length - 1].dur = half; revisits.push({ n: q.n, dur: q.timeSpent - first - half }); }
}
revisits.sort((a, b) => ((a.n * 7919) % 31) - ((b.n * 7919) % 31));
let at = 0;
const path = [...firsts, ...revisits].map((v) => { const row = { n: v.n, at, dur: v.dur }; at += v.dur; return row; });
for (const v of path) questions[v.n - 1].visits++;

const names = ['Aarav Menon', 'Ishita Rao', 'Kabir Sethi', 'Meera Pillai', 'Rohan Deshmukh', 'Tanvi Bhatt', 'Vihaan Kapoor', 'Sana Qureshi', 'Arjun Nambiar', 'Diya Fernandes'];
const toppers = names.map((name, i) => {
  const score = 288 - i * 4 - Math.round(rnd() * 2);
  const wrong = Math.round(i / 3 + rnd() * 2);
  const correct = Math.round((score + wrong) / 4);
  const p = Math.round(score / 3 + between(-4, 4)), c = Math.round(score / 3 + between(-4, 4));
  return { rank: i + 1, name, score, correct, wrong, accuracy: Math.round((correct / (correct + wrong)) * 100), timeSec: Math.round(between(9300, 10780)), subjects: { Physics: Math.min(100, p), Chemistry: Math.min(100, c), Mathematics: Math.min(100, score - p - c) }, attempt: 1 };
});
const out = {
  test: { id: 'sample', name: 'JEE Main Full Mock 3', series: 'JEE Main 2027 All-India Test Series', attemptedOn: '2026-12-20', durationSec: DURATION, takers: 18420, rank: 3127, marking: { correct: 4, wrong: -1 } },
  prediction: { percentile: { min: 91.8, expected: 93.6, max: 95.1 }, rank: { min: 58000, max: 98000 }, candidates: 1200000, source: 'Estimated by mapping this score onto the marks-versus-percentile spread of recent JEE Main sessions. Sample figures for this preview.' },
  questions, path, toppers,
};
writeFileSync(new URL('../src/data/sampleAttempt.json', import.meta.url), JSON.stringify(out, null, 1));
const sc = questions.reduce((s, q) => s + q.marks, 0);
console.log('score', sc, 'time', at, 'linked', used.size, 'path', path.length, Object.fromEntries(OUT.map((o) => [o, questions.filter((q) => q.outcome === o).length])));
