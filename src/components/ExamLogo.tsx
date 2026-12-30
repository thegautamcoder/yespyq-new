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
/** Abstract blue art for a group that has no photo of its own: each group gets a slightly different angle and glow, so three in a row never look the same. */
const art = (seed: string) => { const h = [...seed].reduce((n, c) => n + c.charCodeAt(0), 0); return `radial-gradient(70% 90% at ${62 + (h % 5) * 8}% ${8 + (h % 3) * 6}%, rgba(125, 165, 255, .62), transparent 62%), radial-gradient(60% 80% at ${4 + (h % 4) * 6}% 100%, rgba(40, 90, 255, .5), transparent 60%), linear-gradient(${105 + (h % 6) * 13}deg, #081028 0%, #14308f 58%, #2f6bff 100%)`; };
export const photoStyle = (of: string | Exam, small = false) => { const g = typeof of === 'string' ? of : of.group; return ({ '--photo': HAS_PHOTO.has(g) ? `url("${groupPhoto(typeof of === 'string' ? of : OWN_PHOTO.has(of.id) ? of.id : of.group, small)}")` : art(g) }) as React.CSSProperties; };
