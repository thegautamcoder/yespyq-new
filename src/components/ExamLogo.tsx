import { examLogo, type Exam } from '../data';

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
