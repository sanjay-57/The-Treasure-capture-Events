import { createContext, useContext, useId, type CSSProperties, type ReactNode } from 'react'
import { rnd } from '../themes'

/*
 * Watercolour Bloom: painted by hand in SVG. Every wash goes through a
 * turbulence-displacement filter so its edge wobbles like wet paint on cold-press
 * paper, a second pass pools darker pigment along the rim, and a fine ink line
 * is drawn over the top slightly off-register, the way a pen sketch sits on a
 * wash. Butterflies are two HTML wings that hinge in 3D on the body.
 * `lite` drops the filters (thumbnails, the PNG).
 */

export type Wash = [light: string, mid: string, deep: string]

/** True when the couple turned the flowers off: blooms, posies and lotuses draw nothing. */
export const NoFlowers = createContext(false)

export const BLUE: Wash = ['#a9cfd8', '#7fb3c2', '#4f8a9c']
export const PEACH: Wash = ['#f8cdb9', '#f0a593', '#d97a72']
export const BLUSH: Wash = ['#f6c6cf', '#ec9aac', '#cf6b84']
const INK = '#36525a'
const SAGE = ['#c3cdab', '#9aab80', '#6f8358'] as const

/** The filters every painting shares: a wet edge and a darker pooled rim. */
function WetFilters({ id, seed }: { id: string; seed: number }) {
  return (
    <defs>
      <filter id={`${id}w`} x="-20%" y="-20%" width="140%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency="0.028" numOctaves="3" seed={seed} result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="11" xChannelSelector="R" yChannelSelector="G" result="d" />
        <feGaussianBlur in="d" stdDeviation="0.7" />
      </filter>
      <filter id={`${id}r`} x="-20%" y="-20%" width="140%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed={seed + 3} result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="7" xChannelSelector="R" yChannelSelector="G" result="d" />
        <feGaussianBlur in="d" stdDeviation="1.1" />
      </filter>
    </defs>
  )
}

/**
 * A petal pointing up from the origin with a round, soft top: the sides flow
 * straight into the cap (the tangents match), so there is no corner anywhere.
 */
function petal(len: number, wide: number): string {
  const w = wide, l = len
  return `M0 0C${-w * 0.8} ${-l * 0.2} ${-w * 1.15} ${-l * 0.72} ${-w * 0.5} ${-l * 0.98}C${-w * 0.24} ${-l * 1.084} ${w * 0.24} ${-l * 1.084} ${w * 0.5} ${-l * 0.98}C${w * 1.15} ${-l * 0.72} ${w * 0.8} ${-l * 0.2} 0 0Z`
}

/**
 * A big open flower (an anemone or a hibiscus, loosely): five or six glazed
 * petals, veins and a stamen in ink. Drawn in a 200 × 200 box.
 */
export function Flower({ wash = BLUE, seed = 1, lite = false, petals = 5, className, style }: { wash?: Wash; seed?: number; lite?: boolean; petals?: number; className?: string; style?: CSSProperties }) {
  const id = useId().replace(/:/g, '')
  const off = useContext(NoFlowers)
  const parts = Array.from({ length: petals }, (_, i) => {
    const a = (360 / petals) * i + rnd(seed + i) * 14 - 7
    const l = 78 + rnd(seed + i * 3) * 18
    const w = 40 + rnd(seed + i * 5) * 12
    return { a, l, w, d: petal(l, w) }
  })
  if (off) return null
  return (
    <svg viewBox="0 0 200 200" className={className} style={style} aria-hidden="true">
      {!lite && <WetFilters id={id} seed={seed} />}
      <g transform="translate(100 100)">
        <g filter={lite ? undefined : `url(#${id}w)`}>
          {parts.map((p, i) => <path key={i} d={p.d} transform={`rotate(${p.a})`} fill={wash[0]} opacity={0.62} />)}
          {parts.map((p, i) => <path key={`i${i}`} d={petal(p.l * 0.62, p.w * 0.6)} transform={`rotate(${p.a + 4})`} fill={wash[1]} opacity={0.42} />)}
          <circle r="16" fill={wash[2]} opacity={0.45} />
        </g>
        {!lite && (
          <g filter={`url(#${id}r)`} fill="none" stroke={wash[2]} strokeWidth="2.6" opacity={0.42}>
            {parts.map((p, i) => <path key={i} d={p.d} transform={`rotate(${p.a})`} />)}
          </g>
        )}
        {/* The pen: off-register outline, veins and stamens. */}
        <g fill="none" stroke={INK} strokeLinecap="round" opacity={0.55}>
          {parts.map((p, i) => (
            <g key={i} transform={`rotate(${p.a + 3}) translate(2 -2)`}>
              <path d={p.d} strokeWidth="0.7" opacity={0.6} />
              <path d={`M0 -14Q${-p.w * 0.18} ${-p.l * 0.5} ${-p.w * 0.12} ${-p.l * 0.82}`} strokeWidth="0.8" />
              <path d={`M0 -14Q${p.w * 0.22} ${-p.l * 0.45} ${p.w * 0.3} ${-p.l * 0.74}`} strokeWidth="0.6" />
              <path d={`M0 -12Q${-p.w * 0.4} ${-p.l * 0.4} ${-p.w * 0.55} ${-p.l * 0.62}`} strokeWidth="0.5" />
            </g>
          ))}
          {Array.from({ length: 14 }, (_, i) => {
            const a = (i / 14) * Math.PI * 2
            const r = 13 + rnd(seed + i * 7) * 9
            return <path key={`s${i}`} d={`M${Math.cos(a) * 4} ${Math.sin(a) * 4}L${Math.cos(a) * r} ${Math.sin(a) * r}`} strokeWidth="0.7" />
          })}
        </g>
        <g fill={INK} opacity={0.6}>
          {Array.from({ length: 14 }, (_, i) => {
            const a = (i / 14) * Math.PI * 2
            const r = 13 + rnd(seed + i * 7) * 9
            return <circle key={i} cx={Math.cos(a) * r} cy={Math.sin(a) * r} r={1.3} />
          })}
        </g>
      </g>
      {/* Splashes flicked off the brush. */}
      <g fill={wash[1]} opacity={0.4}>
        {Array.from({ length: 7 }, (_, i) => (
          <circle key={i} cx={20 + rnd(seed + i * 11) * 160} cy={20 + rnd(seed + i * 13) * 160} r={0.8 + rnd(seed + i) * 2.4} />
        ))}
      </g>
    </svg>
  )
}

/** A garden rose: a soft wash, then the petals wrapping round the heart in short strokes. 100 × 100. */
function Rose({ wash, cx, cy, r, seed, lite, id }: { wash: Wash; cx: number; cy: number; r: number; seed: number; lite: boolean; id: string }) {
  const arcs = Array.from({ length: 7 }, (_, k) => {
    const rr = r * (0.9 - k * 0.12)
    const a0 = rnd(seed + k) * 360
    const sweep = 120 + rnd(seed + k * 2) * 90
    // Each petal's curve is a little off-centre, so they overlap like a rose and not like rings.
    const ox = cx + (rnd(seed + k * 5) - 0.5) * r * 0.16
    const oy = cy + (rnd(seed + k * 9) - 0.5) * r * 0.12
    const p = (deg: number) => [ox + Math.cos((deg * Math.PI) / 180) * rr, oy + Math.sin((deg * Math.PI) / 180) * rr * 0.86]
    const [x0, y0] = p(a0)
    const [x1, y1] = p(a0 + sweep)
    return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${rr.toFixed(1)} ${(rr * 0.86).toFixed(1)} 0 ${sweep > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`
  })
  return (
    <g>
      <g filter={lite ? undefined : `url(#${id}w)`}>
        {/* Cupped outer petals scalloping the edge. */}
        {Array.from({ length: 6 }, (_, k) => {
          const a = k * 60 + rnd(seed + k) * 30
          const rad = (a * Math.PI) / 180
          return <ellipse key={k} cx={cx + Math.cos(rad) * r * 0.62} cy={cy + Math.sin(rad) * r * 0.55} rx={r * 0.5} ry={r * 0.36} fill={wash[0]} opacity={0.75} transform={`rotate(${a + 90} ${cx + Math.cos(rad) * r * 0.62} ${cy + Math.sin(rad) * r * 0.55})`} />
        })}
        <ellipse cx={cx} cy={cy} rx={r * 0.82} ry={r * 0.74} fill={wash[0]} opacity={0.7} />
        <ellipse cx={cx + r * 0.08} cy={cy - r * 0.06} rx={r * 0.55} ry={r * 0.48} fill={wash[1]} opacity={0.55} />
        <ellipse cx={cx + r * 0.1} cy={cy - r * 0.08} rx={r * 0.22} ry={r * 0.2} fill={wash[2]} opacity={0.55} />
      </g>
      <g fill="none" stroke={wash[2]} strokeLinecap="round" filter={lite ? undefined : `url(#${id}r)`} opacity={0.7}>
        {arcs.map((d, i) => <path key={i} d={d} strokeWidth={2.4 - i * 0.25} />)}
      </g>
      <g fill="none" stroke={INK} strokeWidth="0.6" opacity={0.35}>
        {arcs.slice(0, 3).map((d, i) => <path key={i} d={d} transform="translate(1.5 1)" />)}
      </g>
    </g>
  )
}

/** A leaf from (x, y) at an angle, its tip rounded off, with its midrib in ink. */
function Leaf({ x, y, a, l, id, lite, tone = 1 }: { x: number; y: number; a: number; l: number; id: string; lite: boolean; tone?: number }) {
  const d = softLeaf(l, 0.24)
  return (
    <g transform={`translate(${x} ${y}) rotate(${a})`}>
      <path d={d} fill={SAGE[tone]} opacity={0.75} filter={lite ? undefined : `url(#${id}w)`} />
      <path d={`M2 0Q${l * 0.5} ${-l * 0.04} ${l * 0.94} 0`} fill="none" stroke={INK} strokeWidth="0.6" opacity={0.4} />
    </g>
  )
}

/** A leaf along +x, `l` long and `w`·l wide, whose tip is a small round cap rather than a point. */
export function softLeaf(l: number, w: number): string {
  const f = (n: number) => n.toFixed(1)
  return `M0 0C${f(l * 0.24)} ${f(-l * w)} ${f(l * 0.74)} ${f(-l * w)} ${f(l * 0.93)} ${f(-l * 0.06)}Q${f(l)} 0 ${f(l * 0.93)} ${f(l * 0.06)}C${f(l * 0.74)} ${f(l * w)} ${f(l * 0.24)} ${f(l * w)} 0 0Z`
}

/** A corner posy: two or three roses with leaves and buds, 200 × 200, tucked into the bottom-left corner. */
export function Posy({ seed = 2, lite = false, wash = PEACH, second = BLUSH, className, style }: { seed?: number; lite?: boolean; wash?: Wash; second?: Wash; className?: string; style?: CSSProperties }) {
  const id = useId().replace(/:/g, '')
  const off = useContext(NoFlowers)
  if (off) return null
  return (
    <svg viewBox="0 0 200 200" className={className} style={style} aria-hidden="true">
      {!lite && <WetFilters id={id} seed={seed + 20} />}
      <Leaf x={70} y={150} a={-78} l={70} id={id} lite={lite} />
      <Leaf x={70} y={150} a={-40} l={64} id={id} lite={lite} tone={2} />
      <Leaf x={80} y={160} a={-8} l={72} id={id} lite={lite} />
      <Leaf x={40} y={130} a={-118} l={52} id={id} lite={lite} tone={0} />
      <Leaf x={100} y={170} a={14} l={58} id={id} lite={lite} tone={2} />
      <Rose wash={wash} cx={52} cy={156} r={40} seed={seed} lite={lite} id={id} />
      <Rose wash={second} cx={110} cy={178} r={28} seed={seed + 4} lite={lite} id={id} />
      <Rose wash={wash} cx={22} cy={104} r={22} seed={seed + 9} lite={lite} id={id} />
      {/* Buds on fine stems. */}
      <g fill="none" stroke={SAGE[2]} strokeWidth="1.2" opacity={0.7}>
        <path d="M90 140Q112 98 126 82" />
        <path d="M60 120Q60 84 74 64" />
      </g>
      <g filter={lite ? undefined : `url(#${id}w)`}>
        <ellipse cx="128" cy="78" rx="7" ry="10" fill={second[1]} opacity={0.8} transform="rotate(30 128 78)" />
        <ellipse cx="75" cy="60" rx="6" ry="9" fill={wash[1]} opacity={0.8} transform="rotate(14 75 60)" />
      </g>
      <g fill={wash[1]} opacity={0.45}>
        {Array.from({ length: 6 }, (_, i) => <circle key={i} cx={10 + rnd(seed + i * 9) * 150} cy={40 + rnd(seed + i * 5) * 120} r={0.8 + rnd(i + seed) * 2} />)}
      </g>
    </svg>
  )
}

/** Faint newsprint columns under the washes, the old-paper ground of the design. Kept as an inline SVG so it scales with the page. */
export function Newsprint({ className, style }: { className?: string; style?: CSSProperties }) {
  const lines: ReactNode[] = []
  for (let c = 0; c < 3; c++) {
    for (let r = 0; r < 34; r++) {
      const w = 54 + rnd(c * 97 + r) * 14
      if (rnd(c * 31 + r * 7) < 0.06) continue
      lines.push(<rect key={`${c}-${r}`} x={8 + c * 78} y={(c === 0 ? 30 : 10) + r * 6.6} width={r % 11 === 10 ? w * 0.5 : w} height="1.8" />)
    }
  }
  return (
    <svg viewBox="0 0 240 240" preserveAspectRatio="xMidYMid slice" className={className} style={style} aria-hidden="true">
      <g fill="#5e584c" opacity="0.07">
        <rect x="8" y="10" width="68" height="5" />
        <rect x="8" y="18" width="50" height="5" />
        {lines}
      </g>
    </svg>
  )
}

// ─── Butterflies ────────────────────────────────────────────────────────────

/** One wing: an upper and a lower lobe, painted with a darker edge and spots. */
function Wing({ color, edge, flip }: { color: string; edge: string; flip?: boolean }) {
  return (
    <svg viewBox="0 0 40 50" className="h-full w-full" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M40 22C30 2 10-4 3 6C-2 14 8 24 40 26Z" fill={color} opacity="0.9" />
      <path d="M40 26C22 26 8 34 12 44C16 52 32 46 40 30Z" fill={color} opacity="0.8" />
      <path d="M40 22C30 2 10-4 3 6C-2 14 8 24 40 26Z" fill="none" stroke={edge} strokeWidth="2.2" opacity="0.7" />
      <path d="M40 26C22 26 8 34 12 44C16 52 32 46 40 30Z" fill="none" stroke={edge} strokeWidth="1.8" opacity="0.6" />
      <circle cx="12" cy="9" r="2.4" fill="#fffaf0" opacity="0.85" />
      <circle cx="18" cy="40" r="1.8" fill="#fffaf0" opacity="0.8" />
    </svg>
  )
}

/**
 * A butterfly whose wings hinge on its body in 3D, flying a looping path over
 * its parent. `path` picks one of three flights; reduced motion leaves it resting.
 */
export function Butterfly({ size = '2.4em', color = BLUSH[1], edge = BLUSH[2], path = 0, delay = 0, className = '', style }: { size?: string; color?: string; edge?: string; path?: 0 | 1 | 2; delay?: number; className?: string; style?: CSSProperties }) {
  return (
    <span className={`st-flight-${path} pointer-events-none absolute ${className}`} style={{ width: size, height: size, animationDelay: `${delay}s`, ...style }} aria-hidden="true">
      <span className="absolute inset-0 [perspective:200px]" style={{ transform: 'rotateX(48deg) rotateZ(-14deg)', transformStyle: 'preserve-3d' }}>
        <span className="st-flap-l absolute inset-y-0 left-0 w-1/2 origin-right" style={{ animationDelay: `${delay}s` }}><Wing color={color} edge={edge} /></span>
        <span className="st-flap-r absolute inset-y-0 right-0 w-1/2 origin-left" style={{ animationDelay: `${delay}s` }}><Wing color={color} edge={edge} flip /></span>
        <span className="absolute left-1/2 top-[22%] h-[56%] w-[7%] -translate-x-1/2 rounded-full" style={{ background: INK }} />
      </span>
    </span>
  )
}
