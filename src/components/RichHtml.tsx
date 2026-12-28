import { memo, useEffect, useRef } from 'react';
import DOMPurify from 'dompurify';
import 'katex/dist/katex.min.css';
import 'katex/contrib/mhchem';
import renderMathInElement from 'katex/contrib/auto-render';

const DELIMS = [
  { left: '$$', right: '$$', display: true },
  { left: '\\[', right: '\\]', display: true },
  { left: '\\(', right: '\\)', display: false },
];
/** Renders question-bank HTML: sanitises it, typesets LaTeX with KaTeX (+mhchem), lets native MathML through. */
export const RichHtml = memo(function RichHtml({ html, className = '', inline }: { html?: string | null; className?: string; inline?: boolean }) {
  const ref = useRef<HTMLDivElement & HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = DOMPurify.sanitize((html ?? '').replace(/src="\//g, `src="${import.meta.env.BASE_URL}`), { ADD_ATTR: ['display', 'mathvariant', 'target'] });
    try { renderMathInElement(el, { delimiters: DELIMS, throwOnError: false, strict: false }); } catch { /* leave raw text */ }
    el.querySelectorAll('img').forEach((img) => { img.loading = 'lazy'; img.addEventListener('error', () => img.classList.add('img-broken')); });
  }, [html]);
  const Tag = inline ? 'span' : 'div';
  return <Tag ref={ref} className={`rich ${className}`} />;
});
