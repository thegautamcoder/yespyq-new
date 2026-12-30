// The PYQ Party wordmark: chunky white "PYQ" with a solid edge, "Party" on a folded amber ribbon. Drawn as SVG so it stays crisp at any size.
import { useId } from 'react';

export function PartyLogo({ small, className = '' }: { small?: boolean; className?: string }) {
  const id = useId().replace(/:/g, '');
  const u = (n: string) => `url(#${id}${n})`;
  return (
    <svg className={`party-mark ${small ? 'small' : ''} ${className}`} viewBox="0 0 330 200" role="img" aria-label="PYQ Party" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={`${id}amber`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe27d" /><stop offset=".5" stopColor="#ffc531" /><stop offset="1" stopColor="#f3a70e" /></linearGradient>
        <linearGradient id={`${id}tail`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#eda313" /><stop offset="1" stopColor="#cf8200" /></linearGradient>
        <linearGradient id={`${id}white`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#d6e4ff" /></linearGradient>
        <clipPath id={`${id}body`}><rect x="98" y="104" width="192" height="60" rx="13" /></clipPath>
      </defs>
      <g transform="rotate(-5 165 100)">
        <text x="24" y="98" className="pm-pyq" fill="#0a2f8f" stroke="#0a2f8f" strokeWidth="13" strokeLinejoin="round">PYQ</text>
        <text x="24" y="89" className="pm-pyq" fill={u('white')} stroke="#0a2f8f" strokeWidth="9" strokeLinejoin="round" paintOrder="stroke">PYQ</text>
        <g stroke="#0a2f8f" strokeWidth="5" strokeLinejoin="round">
          <path d="M114 120 H72 L87 147 L72 174 H114 Z" fill={u('tail')} />
          <path d="M274 120 H316 L301 147 L316 174 H274 Z" fill={u('tail')} />
          <path d="M98 158 L114 174 V158 Z" fill="#9a6100" />
          <path d="M290 158 L274 174 V158 Z" fill="#9a6100" />
          <rect x="98" y="111" width="192" height="60" rx="13" fill="#0a2f8f" />
          <rect x="98" y="104" width="192" height="60" rx="13" fill={u('amber')} />
        </g>
        <g clipPath={u('body')}><rect x="98" y="108" width="192" height="8" fill="#fff" opacity=".45" /><rect x="98" y="156" width="192" height="8" fill="#c47a00" opacity=".25" /></g>
        <text x="194" y="151" textAnchor="middle" className="pm-party" fill="#fff" opacity=".6">Party</text>
        <text x="194" y="149" textAnchor="middle" className="pm-party" fill="#0a2f8f">Party</text>
        <path d="M262 26 l5 14 14 5 -14 5 -5 14 -5 -14 -14 -5 14 -5 z" fill="#ffc531" stroke="#0a2f8f" strokeWidth="4" strokeLinejoin="round" />
        <path d="M44 128 l3 9 9 3 -9 3 -3 9 -3 -9 -9 -3 9 -3 z" fill="#fff" stroke="#0a2f8f" strokeWidth="3.5" strokeLinejoin="round" />
      </g>
    </svg>
  );
}
