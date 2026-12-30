import { examLogo, getExam, paperName, type Exam, type Question } from '../data';

const mono = (name: string) => name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();

/** Exam logo on a white disc. Falls back to a monogram until a real logo file is supplied. */
export function ExamLogo({ exam, size = 38, className = '' }: { exam: Exam; size?: number; className?: string }) {
  const raw = examLogo(exam.id);
  const src = raw?.startsWith('/') ? import.meta.env.BASE_URL + raw.slice(1) : raw;
  return (
    <span className={`exam-logo ${src ? 'has-img' : ''} ${className}`} style={{ width: size, height: size, fontSize: size * 0.34 }} aria-hidden="true">
      {src ? <img src={src} alt="" loading="lazy" /> : mono(exam.name)}
    </span>
  );
}

/** Paper name with the exam's logo in front. Use wherever a question's source paper is shown. */
export function PaperTag({ q, className = 'paper-tag' }: { q: Question; className?: string }) {
  const exam = getExam(q.exam);
  return <span className={`${className} with-logo`}>{exam && <ExamLogo exam={exam} size={18} />}{paperName(q)}</span>;
}

/** Photo for an exam group (IIT for JEE, AIIMS for Medical, ...). Files live in public/photos/{groupId}.jpg. */
// Absolute URL: the value is used inside a CSS variable, where a relative path would resolve against the stylesheet.
export const groupPhoto = (groupId: string, small = false) => new URL(`${import.meta.env.BASE_URL}photos/${groupId}${small && window.devicePixelRatio < 1.5 ? '-sm' : ''}.jpg`, document.baseURI).href;
/** Exams with their own photo; every other exam uses its group's. JEE Main = an NIT, JEE Advanced = an IIT. */
const OWN_PHOTO = new Set(['jee-main']);
/** Groups that have a photo file; any other group falls back to the general one. */
const HAS_PHOTO = new Set(['jee', 'medical', 'gate', 'civil-services', 'defence', 'ssc', 'cbse', 'railways', 'teaching', 'banking', 'cuet', 'engineering-services', 'home', 'jee-main']);
export const photoStyle = (of: string | Exam, small = false) => ({ '--photo': `url("${groupPhoto(HAS_PHOTO.has(typeof of === 'string' ? of : of.group) ? (typeof of === 'string' ? of : OWN_PHOTO.has(of.id) ? of.id : of.group) : 'home', small)}")` }) as React.CSSProperties;
