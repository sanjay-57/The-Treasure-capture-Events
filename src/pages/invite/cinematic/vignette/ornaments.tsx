import type { VignetteId } from "./defs"

/*
 * Line drawings of each film's subject, for the still (PNG), the page's dividers and the
 * poster shown when there is no WebGL. Strokes only, in the theme's gold.
 */

const props = { fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const }

function Thali({ c, a }: { c: string; a: string }) {
  return (
    <g {...props} stroke={c} strokeWidth="1.6">
      <path d="M22 18 C 30 60, 52 86, 80 92 C 108 86, 130 60, 138 18" stroke={a} strokeWidth="1.8" />
      {[62, 80, 98].map(x => <path key={x} d={`M${x - 6} 14 c 3 -9 9 -9 12 0 c -3 9 -9 9 -12 0 z`} stroke={a} />)}
      <path d="M80 98 c -14 10 -16 28 0 44 c 16 -16 14 -34 0 -44 z" />
      <path d="M80 108 c -7 6 -8 16 0 25 c 8 -9 7 -19 0 -25 z" strokeWidth="1" />
      <circle cx="80" cy="95" r="3.4" />
      <circle cx="80" cy="121" r="2.2" fill={a} stroke="none" />
      <circle cx="58" cy="88" r="4.6" />
      <circle cx="102" cy="88" r="4.6" />
    </g>
  )
}

function Rings({ c, a }: { c: string; a: string }) {
  return (
    <g {...props} stroke={c} strokeWidth="1.6">
      <ellipse cx="64" cy="86" rx="30" ry="30" />
      <ellipse cx="64" cy="86" rx="25" ry="25" strokeWidth="0.8" />
      <ellipse cx="96" cy="86" rx="30" ry="30" />
      <ellipse cx="96" cy="86" rx="25" ry="25" strokeWidth="0.8" />
      <path d="M90 50 l6 -10 l6 10 l-6 7 z" stroke={a} />
      <path d="M90 50 h12" stroke={a} strokeWidth="0.8" />
      {[[80, 34], [112, 40], [72, 46]].map(([x, y]) => <path key={x} d={`M${x} ${y - 4} v8 M${x - 4} ${y} h8`} stroke={a} strokeWidth="0.9" />)}
    </g>
  )
}

function Plate({ c, a }: { c: string; a: string }) {
  return (
    <g {...props} stroke={c} strokeWidth="1.6">
      <ellipse cx="80" cy="104" rx="66" ry="20" />
      <ellipse cx="80" cy="102" rx="54" ry="14" strokeWidth="0.8" />
      <path d="M58 98 c -10 -22 6 -38 18 -44 c 6 14 2 34 -18 44 z" />
      <path d="M60 96 c 4 -12 10 -24 16 -42" strokeWidth="0.8" />
      <path d="M102 98 c 10 -22 -6 -38 -18 -44 c -6 14 -2 34 18 44 z" />
      <circle cx="80" cy="74" r="12" stroke={a} />
      <circle cx="80" cy="74" r="5" stroke={a} strokeWidth="0.9" />
      {[[46, 100], [114, 100], [80, 108]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="3.4" stroke={a} />)}
    </g>
  )
}

function Letter({ c, a }: { c: string; a: string }) {
  return (
    <g {...props} stroke={c} strokeWidth="1.6">
      <rect x="20" y="44" width="120" height="78" rx="3" />
      <path d="M20 46 L80 92 L140 46" />
      <path d="M20 122 L66 84 M140 122 L94 84" strokeWidth="0.8" />
      <circle cx="80" cy="92" r="13" stroke={a} />
      <circle cx="80" cy="92" r="9" stroke={a} strokeWidth="0.8" />
      <path d="M75 92 h10 M80 87 v10" stroke={a} strokeWidth="0.9" />
      <path d="M118 24 c 8 6 10 14 6 22" strokeWidth="0.9" />
      {[0, 1, 2].map(i => <ellipse key={i} cx={120 + i * 5} cy={22 + i * 7} rx="2.6" ry="4.2" transform={`rotate(${20 + i * 10} ${120 + i * 5} ${22 + i * 7})`} strokeWidth="0.9" />)}
    </g>
  )
}

export function Ornament({ id, color, accent, className = "" }: { id: VignetteId; color: string; accent?: string; className?: string }) {
  const a = accent ?? color
  return (
    <svg viewBox="0 0 160 150" aria-hidden="true" className={className}>
      {id === "mangalyam" && <Thali c={color} a={a} />}
      {id === "mothiram" && <Rings c={color} a={a} />}
      {id === "thaambulam" && <Plate c={color} a={a} />}
      {id === "madal" && <Letter c={color} a={a} />}
    </svg>
  )
}

/** A small rule with a diamond: the page's dividers. */
export function Rule({ color, className = "" }: { color: string; className?: string }) {
  return (
    <svg viewBox="0 0 120 10" aria-hidden="true" className={`block h-[10px] w-[120px] ${className}`}>
      <path d="M0 5 H50 M70 5 H120" stroke={color} strokeWidth="0.8" />
      <path d="M60 1 L64 5 L60 9 L56 5 Z" fill="none" stroke={color} strokeWidth="0.9" />
    </svg>
  )
}
