// The question shape mirrors the question-bank export. Everything optional is handled gracefully in the UI.
export type Lang = 'english' | 'hindi' | (string & {});
export type QType = 'mcq-single' | 'mcq-multi' | 'numerical' | 'other';
export type Difficulty = 'easy' | 'moderate' | 'hard';

export interface Option { html: string; isCorrect: boolean }
export interface Marking { correct: number; wrong: number }

export interface Question {
  /** Page address, built once by scripts/build-data.mjs. */
  url: string;
  /** Id of the paper it belongs to. */
  paper: string;
  /** 'practice' for questions that never appeared in an exam paper. Anything else is a previous-year question. */
  kind?: 'pyq' | 'practice';
  id: string;
  exam: string;            // exam id, e.g. "jee-main"
  category: string;        // exam group id, e.g. "jee"
  year: number | null;
  shift: string;           // often empty
  paperDate: string | null; // ISO date
  subject: string;         // subject id
  chapter: string;         // chapter id
  topic: string;
  type: QType;
  difficulty?: Difficulty;
  verified: boolean;
  marking: Marking | null;
  content: Record<string, string>;     // per-language HTML with LaTeX / MathML
  options: Record<string, Option[]>;   // per-language
  answer: string | null;
  solution: Record<string, string>;
  /** No written solution exists: the page says so and shows the answer key. */
  noSolution?: boolean;
  /** Other years the very same question was asked. `year` is the newest. */
  alsoYears?: number[];
  passageId?: string;
  passage?: Record<string, string>;
  images?: string[];
}

export interface Chapter { id: string; name: string; syllabusReduced?: boolean; /** School class the chapter is taught in (11 or 12). Decides the class part of a question's address. */ class?: number }
export interface Unit { name: string; chapters: Chapter[] }
export interface Subject { id: string; name: string; units: Unit[] }
export interface Exam {
  /** Set for board exams that belong to one class (CBSE Class 10 = 10). */
  class?: number;
  id: string; group: string; name: string; subjects: Subject[];
  secondsPerQuestion?: number; marking?: Marking; languages?: string[];
  /** Subjects and chapters are fetched on demand (data/cat/{id}), not bundled. Always has questions. */
  lazy?: boolean;
  /** false = no dated papers: chapter-wise practice only. */
  paperwise?: boolean;
  /** Questions live (lazy exams). */
  count?: number;
  /** The real exam's marking is not known here, so tests use +1 and no negative marks. */
  practiceMarking?: boolean;
}
export interface Group { id: string; name: string; exams: string[] }

export interface Paper {
  id: string;            // url slug
  exam: string;
  year: number | null;
  paperDate: string | null;
  shift: string;
  name: string;          // "JEE Main 2025 · 22 Jan · Morning Shift"
  short: string;         // "22 Jan 2025 · Morning Shift"
  languages: string[];
  count: number;
}

export interface YearStat {
  year: number; questions: number; papers: number; avgPerPaper: number;
  weightage: number; change: number | null;
}
export interface ChapterStats {
  total: number; papers: number; years: YearStat[]; yearsCovered: number;
  latest: YearStat | null; byType: Partial<Record<QType, number>>;
  minYear: number | null; maxYear: number | null;
}
