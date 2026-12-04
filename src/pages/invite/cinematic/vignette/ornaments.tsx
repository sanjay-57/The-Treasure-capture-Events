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

function Veil({ c, a }: { c: string; a: string }) {
  return (
    <g {...props} stroke={c} strokeWidth="1.6">
      <ellipse cx="80" cy="120" rx="58" ry="12" />
      <path d="M22 120 v8 c 0 7 116 7 116 0 v-8" strokeWidth="0.9" />
      <rect x="58" y="62" width="44" height="52" rx="2" stroke={a} transform="rotate(-8 80 88)" />
      <path d="M72 88 h16 M80 80 v16" stroke={a} strokeWidth="0.8" />
      <path d="M20 66 C 40 30, 70 46, 92 26 C 108 12, 130 20, 144 10" />
      <path d="M26 74 C 48 44, 76 58, 98 38 C 114 24, 134 30, 148 22" strokeWidth="0.8" />
      <path d="M118 52 l2 -6 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 z" stroke={a} strokeWidth="0.9" />
    </g>
  )
}

function Arch({ c, a }: { c: string; a: string }) {
  return (
    <g {...props} stroke={c} strokeWidth="1.6">
      <path d="M52 92 V48 a28 28 0 0 1 56 0 V92" />
      <path d="M44 96 V48 a36 36 0 0 1 72 0 V96" strokeWidth="0.8" />
      <path d="M52 92 L24 136 H96 L108 92" stroke={a} strokeWidth="0.9" />
      <rect x="58" y="112" width="26" height="20" rx="1" stroke={a} transform="rotate(-6 71 122)" />
      {[[70, 70], [84, 84], [62, 98], [92, 104]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.2" stroke={a} strokeWidth="0.8" />)}
    </g>
  )
}

function Bloom({ c, a }: { c: string; a: string }) {
  return (
    <g {...props} stroke={c} strokeWidth="1.6">
      {[0, 72, 144, 216, 288].map(r => <path key={r} d="M80 86 C 60 70, 62 40, 80 30 C 98 40, 100 70, 80 86 Z" transform={`rotate(${r} 80 76)`} />)}
      {[36, 108, 180, 252, 324].map(r => <path key={r} d="M80 80 C 70 70, 72 54, 80 48 C 88 54, 90 70, 80 80 Z" strokeWidth="0.8" transform={`rotate(${r} 80 76)`} />)}
      <circle cx="80" cy="76" r="9" stroke={a} />
      <path d="M80 118 V146" strokeWidth="1.2" />
    </g>
  )
}

function Armillary({ c, a }: { c: string; a: string }) {
  return (
    <g {...props} stroke={c} strokeWidth="1.6">
      <circle cx="80" cy="66" r="44" />
      <ellipse cx="80" cy="66" rx="44" ry="12" strokeWidth="1" />
      <ellipse cx="80" cy="66" rx="40" ry="14" transform="rotate(-24 80 66)" stroke={a} />
      <ellipse cx="80" cy="66" rx="14" ry="44" strokeWidth="0.8" />
      <path d="M60 24 L100 108" strokeWidth="0.8" />
      <path d="M80 62 l2 4 l-2 4 l-2 -4 z" stroke={a} />
      <path d="M80 110 V128 M62 140 H98 M70 128 H90 L96 140 M64 140 L70 128" />
    </g>
  )
}

function Plates({ c, a }: { c: string; a: string }) {
  return (
    <g {...props} stroke={c} strokeWidth="1.6">
      {[0, 10, 20, 30].map(r => <rect key={r} x="34" y="66" width="104" height="30" rx="2" transform={`rotate(${-r} 40 81)`} strokeWidth={r ? 0.9 : 1.6} />)}
      <circle cx="40" cy="81" r="9" stroke={a} />
      <circle cx="40" cy="70" r="7" stroke={a} strokeWidth="1" />
      <path d="M70 84 h40 M70 76 h12 M98 76 h12" strokeWidth="0.8" />
      <path d="M134 120 c -8 -10 8 -10 0 -22" stroke={a} strokeWidth="1" />
      <path d="M124 128 q10 8 20 0 z" />
    </g>
  )
}

function Bangles({ c, a }: { c: string; a: string }) {
  return (
    <g {...props} stroke={c} strokeWidth="1.6">
      <path d="M68 32 h24 l4 100 h-32 z" strokeWidth="0.9" />
      {[60, 70, 80, 90, 100].map((y, i) => <ellipse key={y} cx="80" cy={y + 24} rx="34" ry="8" stroke={i % 2 ? a : c} />)}
      <rect x="44" y="58" width="72" height="16" rx="8" stroke={a} />
      <path d="M44 138 h72" />
    </g>
  )
}

function Toran({ c, a }: { c: string; a: string }) {
  return (
    <g {...props} stroke={c} strokeWidth="1.6">
      <path d="M30 146 V28 H130 V146" />
      <path d="M40 146 V38 H120 V146" strokeWidth="0.8" />
      <path d="M80 38 V146" strokeWidth="0.8" />
      <path d="M26 30 Q80 44 134 30" stroke={a} strokeWidth="1" />
      {[34, 46, 58, 70, 82, 94, 106, 118].map((x, i) => <path key={x} d={`M${x} ${33 + Math.sin((i / 7) * Math.PI) * 6} c -5 8 -3 18 0 22 c 3 -4 5 -14 0 -22 z`} stroke={a} strokeWidth="0.9" />)}
      {[22, 138].map(x => [36, 46, 56, 66].map(y => <circle key={x + y} cx={x} cy={y} r="3.6" strokeWidth="0.9" />))}
    </g>
  )
}

function Camera({ c, a }: { c: string; a: string }) {
  return (
    <g {...props} stroke={c} strokeWidth="1.6">
      <rect x="30" y="34" width="84" height="64" rx="12" />
      <circle cx="68" cy="70" r="18" />
      <circle cx="68" cy="70" r="11" strokeWidth="0.9" />
      <rect x="90" y="42" width="16" height="9" rx="2" stroke={a} />
      <path d="M88 30 h10" stroke={a} />
      <rect x="92" y="88" width="46" height="56" rx="2" transform="rotate(10 115 116)" />
      <rect x="97" y="93" width="36" height="36" transform="rotate(10 115 116)" stroke={a} strokeWidth="0.9" />
    </g>
  )
}

function Board({ c, a }: { c: string; a: string }) {
  return (
    <g {...props} stroke={c} strokeWidth="1.6">
      <rect x="12" y="52" width="136" height="60" rx="8" />
      {[0, 1, 2, 3, 4, 5].map(i => <circle key={`t${i}`} cx={38 + i * 17} cy="66" r="5.5" />)}
      {[0, 1, 2, 3, 4, 5].map(i => <circle key={`b${i}`} cx={38 + i * 17} cy="98" r="5.5" stroke={i === 5 ? a : c} />)}
      <ellipse cx="22" cy="82" rx="5" ry="14" />
      <ellipse cx="138" cy="82" rx="5" ry="14" />
      <rect x="48" y="76" width="64" height="12" rx="2" stroke={a} strokeWidth="1" />
      <path d="M115 86 q8 -26 20 -8" stroke={a} strokeWidth="0.9" strokeDasharray="2 3" />
    </g>
  )
}

function Sprinkler({ c, a }: { c: string; a: string }) {
  return (
    <g {...props} stroke={c} strokeWidth="1.6">
      <g transform="rotate(28 110 140)">
        <path d="M100 140 h20 l-3 -6 c 12 -8 14 -26 2 -34 c -4 -3 -6 -6 -6 -10 V48 c 0 -3 3 -4 3 -8 c 0 -5 -5 -8 -6 -12 c -1 4 -6 7 -6 12 c 0 4 3 5 3 8 V90 c 0 4 -2 7 -6 10 c -12 8 -10 26 2 34 z" />
        <path d="M102 108 h16" stroke={a} strokeWidth="0.9" />
      </g>
      {[[52, 30], [44, 44], [60, 48], [38, 60], [54, 66]].map(([x, y]) => <path key={x + y} d={`M${x} ${y} c -4 -4 -4 -9 0 -11 c 4 2 4 7 0 11 z`} stroke={a} strokeWidth="0.9" />)}
      <rect x="20" y="104" width="56" height="34" rx="2" transform="rotate(-4 48 121)" />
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
      {id === "aura" && <Veil c={color} a={a} />}
      {id === "solenne" && <Arch c={color} a={a} />}
      {id === "petalia" && <Bloom c={color} a={a} />}
      {id === "celeste" && <Armillary c={color} a={a} />}
      {id === "thamira" && <Plates c={color} a={a} />}
      {id === "valayal" && <Bangles c={color} a={a} />}
      {id === "thoranam" && <Toran c={color} a={a} />}
      {id === "padam" && <Camera c={color} a={a} />}
      {id === "pallanguzhi" && <Board c={color} a={a} />}
      {id === "panneer" && <Sprinkler c={color} a={a} />}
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
