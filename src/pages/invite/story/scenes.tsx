import { useContext, useId, type CSSProperties, type ReactNode } from 'react'
import { NoFlowers } from './bloom'

/*
 * Painted scenes for the hero of the scene designs: a whole landscape in vector,
 * drawn here from primitives (no photos, no generated images). Every scene is
 * 360 × 640 with an open sky in the top ~40% where the names sit, and anchors to
 * the bottom of its box (`xMidYMax slice`) so a taller screen shows more sky.
 *
 *   kovil   gopuram at sunset over a lotus tank, coconut palms, kavi-striped walls
 *   palace  a lake palace at dawn under layered hills, a boat, lotus in front
 *   shore   twin granite shore temples by the sea at sunrise, a catamaran on the sand
 *   night   the gopuram by moonlight, lit niches, lamps on the water
 *
 * `lite` (picker thumbnails) drops the filters: no ripple, no grain.
 */

export type SceneKind = 'kovil' | 'palace' | 'shore' | 'night'

const W = 360
const H = 640

const r1 = (n: number) => Math.round(n * 10) / 10
const rand = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}
type P = [number, number]
const qb = (a: P, c: P, b: P, t: number): P => [
  (1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0],
  (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1],
]
const qd = (a: P, c: P, b: P, t: number): P => [2 * (1 - t) * (c[0] - a[0]) + 2 * t * (b[0] - c[0]), 2 * (1 - t) * (c[1] - a[1]) + 2 * t * (b[1] - c[1])]

// ─── Shared pieces ───────────────────────────────────────────────────────────

/** Coconut palm: a tapered, ringed trunk and drooping fronds with leaflets. */
function Palm({ x, y, h, lean, s = 1, leaf, leafDark, trunk, seed = 1 }: { x: number; y: number; h: number; lean: number; s?: number; leaf: string; leafDark: string; trunk: string; seed?: number }) {
  const a: P = [x, y]
  const top: P = [x + lean, y - h]
  const c: P = [x + lean * 0.1 - lean * 0.25, y - h * 0.5]
  const L: P[] = []
  const R: P[] = []
  for (let i = 0; i <= 12; i++) {
    const t = i / 12
    const p = qb(a, c, top, t)
    const d = qd(a, c, top, t)
    const len = Math.hypot(d[0], d[1]) || 1
    const nx = -d[1] / len
    const ny = d[0] / len
    const w = (4.2 - t * 2) * s
    L.push([p[0] + nx * w, p[1] + ny * w])
    R.push([p[0] - nx * w, p[1] - ny * w])
  }
  const trunkD = `M${[...L, ...R.reverse()].map(p => `${r1(p[0])} ${r1(p[1])}`).join('L')}Z`
  const rings = Array.from({ length: 14 }, (_, i) => {
    const t = (i + 0.5) / 14
    const p = qb(a, c, top, t)
    const w = (4.2 - t * 2) * s
    return `M${r1(p[0] - w)} ${r1(p[1])}l${r1(w * 2)} ${r1(-0.6)}`
  }).join('')
  const fronds: string[] = []
  const stems: string[] = []
  const n = 11
  for (let i = 0; i < n; i++) {
    const ang = -Math.PI + (i / (n - 1)) * Math.PI + (rand(seed * 31 + i) - 0.5) * 0.3
    const len = (34 + rand(seed * 17 + i) * 14) * s
    const droop = (Math.abs(Math.cos(ang)) * 0.9 + 0.25) * len * 0.75
    const end: P = [top[0] + Math.cos(ang) * len, top[1] + Math.sin(ang) * len * 0.55 + droop]
    const ctl: P = [top[0] + Math.cos(ang) * len * 0.55, top[1] + Math.sin(ang) * len * 0.75 - 4 * s]
    stems.push(`M${r1(top[0])} ${r1(top[1])}Q${r1(ctl[0])} ${r1(ctl[1])} ${r1(end[0])} ${r1(end[1])}`)
    for (let k = 2; k <= 14; k++) {
      const t = k / 14
      const p = qb(top, ctl, end, t)
      const d = qd(top, ctl, end, t)
      const dl = Math.hypot(d[0], d[1]) || 1
      const ux = d[0] / dl
      const uy = d[1] / dl
      const ll = (11 - t * 6) * s
      for (const side of [-1, 1]) {
        const rot = side * 0.95
        const vx = ux * Math.cos(rot) - uy * Math.sin(rot)
        const vy = ux * Math.sin(rot) + uy * Math.cos(rot)
        fronds.push(`M${r1(p[0])} ${r1(p[1])}l${r1(vx * ll)} ${r1(vy * ll + ll * 0.45)}`)
      }
    }
  }
  return (
    <g>
      <path d={trunkD} fill={trunk} />
      <path d={rings} stroke="rgba(0,0,0,0.28)" strokeWidth={0.7 * s} fill="none" />
      <path d={fronds.join('')} stroke={leafDark} strokeWidth={1.5 * s} strokeLinecap="round" fill="none" />
      <path d={fronds.filter((_, i) => i % 3 === 0).join('')} stroke={leaf} strokeWidth={1.1 * s} strokeLinecap="round" fill="none" />
      <path d={stems.join('')} stroke={leafDark} strokeWidth={1.6 * s} fill="none" strokeLinecap="round" />
      <circle cx={top[0] - 2 * s} cy={top[1] + 3 * s} r={2.6 * s} fill="#6b4a1e" />
      <circle cx={top[0] + 2.5 * s} cy={top[1] + 3.5 * s} r={2.4 * s} fill="#7d5a24" />
    </g>
  )
}

/** A lotus: back petals, front petals and a gold heart. */
function Lotus({ x, y, s = 1, back, front }: { x: number; y: number; s?: number; back: string; front: string }) {
  // Rounded at the tip: the sides arrive at a shoulder and a short arc caps them.
  const petal = 'M0 0C-5 -5 -5 -13 -2 -18.2C-1 -19.9 1 -19.9 2 -18.2C5 -13 5 -5 0 0Z'
  const off = useContext(NoFlowers)
  if (off) return null
  return (
    <g transform={`translate(${r1(x)} ${r1(y)}) scale(${s})`}>
      {[-64, -32, 0, 32, 64].map(a => <path key={a} d={petal} fill={back} transform={`rotate(${a}) scale(0.95 1)`} />)}
      {[-36, 0, 36].map(a => <path key={a} d={petal} fill={front} transform={`rotate(${a}) scale(0.8 0.78)`} stroke="rgba(160,40,80,0.25)" strokeWidth={0.6} />)}
      <ellipse cx={0} cy={-4} rx={3.4} ry={1.8} fill="#f2c14e" />
    </g>
  )
}

/** A lily pad seen low across the water: an ellipse with a notch. */
function Pad({ x, y, rx, fill, edge }: { x: number; y: number; rx: number; fill: string; edge: string }) {
  const ry = rx * 0.3
  return <path d={`M${r1(x)} ${r1(y)}L${r1(x + rx * 0.96)} ${r1(y - ry * 0.3)}A${r1(rx)} ${r1(ry)} 0 1 1 ${r1(x + rx * 0.96)} ${r1(y + ry * 0.3)}Z`} fill={fill} stroke={edge} strokeWidth={0.8} />
}

function Birds({ x, y, n, color, s = 1 }: { x: number; y: number; n: number; color: string; s?: number }) {
  const d = Array.from({ length: n }, (_, i) => {
    const bx = x + rand(i + 3) * 70 * s
    const by = y + rand(i + 11) * 30 * s
    const w = (5 + rand(i + 7) * 4) * s
    return `M${r1(bx - w)} ${r1(by)}q${r1(w / 2)} ${r1(-w * 0.55)} ${r1(w)} 0q${r1(w / 2)} ${r1(-w * 0.55)} ${r1(w)} 0`
  }).join('')
  return <path d={d} stroke={color} strokeWidth={1.1} fill="none" strokeLinecap="round" />
}

function Cloud({ x, y, w, fill, o = 1 }: { x: number; y: number; w: number; fill: string; o?: number }) {
  return (
    <g opacity={o} fill={fill}>
      <ellipse cx={x} cy={y} rx={w / 2} ry={w * 0.09} />
      <ellipse cx={x - w * 0.16} cy={y - w * 0.07} rx={w * 0.2} ry={w * 0.1} />
      <ellipse cx={x + w * 0.1} cy={y - w * 0.11} rx={w * 0.22} ry={w * 0.13} />
    </g>
  )
}

interface GopuramPal { body: string; shade: string; ledge: string; niche: string; figures: string[]; roof: string; gold: string; door: string; glow: string }

/**
 * A Dravidian gopuram: tiers of niches with painted figures, a central bay of
 * openings, the wagon-vault crown with kalasams, and the great door at its foot.
 */
function Gopuram({ id, cx, base, w0, w1, h, tiers, pal, lit = false }: { id: string; cx: number; base: number; w0: number; w1: number; h: number; tiers: number; pal: GopuramPal; lit?: boolean }) {
  const th = h / tiers
  const width = (y: number) => w0 + (w1 - w0) * ((base - y) / h)
  const parts: ReactNode[] = []
  for (let i = 0; i < tiers; i++) {
    const y0 = base - i * th
    const y1 = y0 - th
    const a = width(y0) / 2
    const b = width(y1) / 2
    parts.push(<path key={`b${i}`} d={`M${r1(cx - a)} ${r1(y0)}L${r1(cx - b)} ${r1(y1)}H${r1(cx + b)}L${r1(cx + a)} ${r1(y0)}Z`} fill={pal.body} />)
    // Ledge at the top of the tier, a little proud of the body.
    const lw = b + 3
    parts.push(<rect key={`l${i}`} x={r1(cx - lw)} y={r1(y1 - 1.2)} width={r1(lw * 2)} height={r1(Math.max(2.2, th * 0.14))} rx={0.8} fill={pal.ledge} />)
    parts.push(<rect key={`ls${i}`} x={r1(cx - lw + 1)} y={r1(y1 + Math.max(2.2, th * 0.14) - 1.2)} width={r1(lw * 2 - 2)} height={1} fill="rgba(0,0,0,0.25)" />)
    // Niches with figures across the tier.
    const mid = (y0 + y1) / 2 + th * 0.06
    const span = (a + b) - 6
    const slots = Math.max(3, Math.round(span / 9))
    const fh = th * 0.62
    for (let j = 0; j < slots; j++) {
      const fx = cx - span / 2 + (span / slots) * (j + 0.5)
      if (Math.abs(fx - cx) < span * 0.09) continue
      const fw = Math.min(6, (span / slots) * 0.62)
      const col = pal.figures[(i + j) % pal.figures.length]
      parts.push(
        <g key={`f${i}-${j}`}>
          <path d={`M${r1(fx - fw / 2 - 1)} ${r1(mid + fh / 2)}V${r1(mid - fh / 2 + 2)}Q${r1(fx)} ${r1(mid - fh / 2 - 2.5)} ${r1(fx + fw / 2 + 1)} ${r1(mid - fh / 2 + 2)}V${r1(mid + fh / 2)}Z`} fill={pal.niche} />
          <rect x={r1(fx - fw / 2)} y={r1(mid - fh / 2 + 3.2)} width={r1(fw)} height={r1(fh - 3.6)} rx={fw / 2.4} fill={col} />
          <circle cx={r1(fx)} cy={r1(mid - fh / 2 + 3)} r={r1(fw * 0.32)} fill={col} />
          {lit && <rect x={r1(fx - fw / 2)} y={r1(mid - fh / 2 + 3.2)} width={r1(fw)} height={r1(fh - 3.6)} rx={fw / 2.4} fill={pal.glow} opacity={rand(i * 13 + j) > 0.55 ? 0.85 : 0.15} />}
        </g>,
      )
    }
    // The central bay: a lighter band with one opening per tier.
    const cw = Math.max(9, b * 0.36)
    parts.push(<rect key={`c${i}`} x={r1(cx - cw / 2)} y={r1(y1 + 1)} width={r1(cw)} height={r1(th - 1)} fill={pal.ledge} opacity={0.55} />)
    const ow = cw * 0.5
    parts.push(<path key={`o${i}`} d={`M${r1(cx - ow / 2)} ${r1(y0 - 1.5)}V${r1(y1 + th * 0.42)}Q${r1(cx)} ${r1(y1 + th * 0.08)} ${r1(cx + ow / 2)} ${r1(y1 + th * 0.42)}V${r1(y0 - 1.5)}Z`} fill={lit ? pal.glow : pal.door} opacity={lit ? 0.9 : 1} />)
  }
  const top = base - h
  const rw = w1 / 2 + 6
  const rh = Math.max(16, th * 1.25)
  const outline = `M${r1(cx - w0 / 2)} ${base}L${r1(cx - w1 / 2)} ${r1(top)}H${r1(cx + w1 / 2)}L${r1(cx + w0 / 2)} ${base}Z`
  const pots = 5
  return (
    <g>
      <defs>
        <clipPath id={`${id}-gc`}><path d={outline} /></clipPath>
        <linearGradient id={`${id}-gs`} x1="0" x2="1">
          <stop offset="0" stopColor={pal.shade} stopOpacity={0.55} />
          <stop offset="0.3" stopColor={pal.shade} stopOpacity={0} />
          <stop offset="0.72" stopColor={pal.shade} stopOpacity={0} />
          <stop offset="1" stopColor={pal.shade} stopOpacity={0.7} />
        </linearGradient>
        <linearGradient id={`${id}-door`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={pal.door} />
          <stop offset="1" stopColor={pal.glow} stopOpacity={0.8} />
        </linearGradient>
      </defs>
      {parts}
      {/* The crown: a wagon-vault roof with its horns and a row of kalasams. */}
      <path d={`M${r1(cx - rw)} ${r1(top + 2)}V${r1(top - rh * 0.45)}Q${r1(cx - rw)} ${r1(top - rh)} ${r1(cx - rw + rh * 0.5)} ${r1(top - rh)}H${r1(cx + rw - rh * 0.5)}Q${r1(cx + rw)} ${r1(top - rh)} ${r1(cx + rw)} ${r1(top - rh * 0.45)}V${r1(top + 2)}Z`} fill={pal.roof} />
      <path d={`M${r1(cx - rw)} ${r1(top - rh * 0.4)}q-7 -2 -8 -9q5 3 8 1z M${r1(cx + rw)} ${r1(top - rh * 0.4)}q7 -2 8 -9q-5 3 -8 1z`} fill={pal.roof} />
      <rect x={r1(cx - rw)} y={r1(top - 1)} width={r1(rw * 2)} height={3} fill={pal.ledge} />
      <ellipse cx={cx} cy={r1(top - rh * 0.5)} rx={r1(rw * 0.18)} ry={r1(rh * 0.32)} fill={pal.niche} />
      {lit && <ellipse cx={cx} cy={r1(top - rh * 0.5)} rx={r1(rw * 0.12)} ry={r1(rh * 0.22)} fill={pal.glow} />}
      {Array.from({ length: pots }, (_, i) => {
        const px = cx - rw + rh * 0.5 + ((rw * 2 - rh) / (pots - 1)) * i
        const py = top - rh
        return (
          <g key={i} fill={pal.gold}>
            <ellipse cx={r1(px)} cy={r1(py - 3)} rx={2.6} ry={2.4} />
            <path d={`M${r1(px - 1.4)} ${r1(py - 5)}L${r1(px)} ${r1(py - 12)}L${r1(px + 1.4)} ${r1(py - 5)}Z`} />
            <rect x={r1(px - 2)} y={r1(py - 1.2)} width={4} height={1.4} />
          </g>
        )
      })}
      <rect x={r1(cx - w0 / 2)} y={r1(top)} width={r1(w0)} height={r1(h)} fill={`url(#${id}-gs)`} clipPath={`url(#${id}-gc)`} />
      {/* Plinth and the great door. */}
      <rect x={r1(cx - w0 / 2 - 4)} y={r1(base - 2)} width={r1(w0 + 8)} height={6} fill={pal.ledge} />
      <rect x={r1(cx - w0 / 2 - 8)} y={r1(base + 4)} width={r1(w0 + 16)} height={8} fill={pal.shade} opacity={0.9} />
      <path d={`M${r1(cx - w0 * 0.1)} ${r1(base + 4)}V${r1(base - th * 1.25)}Q${r1(cx)} ${r1(base - th * 1.75)} ${r1(cx + w0 * 0.1)} ${r1(base - th * 1.25)}V${r1(base + 4)}Z`} fill={`url(#${id}-door)`} />
    </g>
  )
}

/** Red-and-white kavi stripes on the temple's outer wall. */
function KaviWall({ x0, x1, y, h, red = '#b8402e', white = '#f6e6cc', cap = '#e9cfa6' }: { x0: number; x1: number; y: number; h: number; red?: string; white?: string; cap?: string }) {
  const stripes = []
  const step = 7
  for (let x = x0, i = 0; x < x1; x += step, i++) stripes.push(<rect key={i} x={r1(x)} y={r1(y)} width={step + 0.3} height={h} fill={i % 2 ? red : white} />)
  return (
    <g>
      {stripes}
      <rect x={x0 - 1} y={y - 3} width={x1 - x0 + 2} height={3.5} fill={cap} />
      <rect x={x0} y={y + h - 2} width={x1 - x0} height={2} fill="rgba(0,0,0,0.18)" />
    </g>
  )
}

/** Paint grain over the whole scene. */
function Grain({ id, o = 0.16 }: { id: string; o?: number }) {
  return (
    <>
      <filter id={`${id}-grain`} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} stitchTiles="stitch" />
        <feColorMatrix values={`0 0 0 0 0.25  0 0 0 0 0.16  0 0 0 0 0.08  0 0 0 ${o} 0`} />
      </filter>
      <rect width={W} height={H} filter={`url(#${id}-grain)`} />
    </>
  )
}

/** Reflection of `href` below the waterline, rippled and fading. */
function Reflection({ id, href, line, o, lite }: { id: string; href: string; line: number; o: number; lite: boolean }) {
  return (
    <g mask={`url(#${id}-rm)`}>
      <defs>
        <linearGradient id={`${id}-rg`} x1="0" y1="0" x2="0" y2="1">
          <stop offset={line / H} stopColor="#fff" stopOpacity={o} />
          <stop offset={Math.min(1, (line + 150) / H)} stopColor="#fff" stopOpacity={0} />
        </linearGradient>
        <mask id={`${id}-rm`}><rect y={line} width={W} height={H - line} fill={`url(#${id}-rg)`} /></mask>
        {!lite && (
          <filter id={`${id}-ripple`} x="-5%" y="0" width="110%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.006 0.16" numOctaves={2} seed={4} />
            <feDisplacementMap in="SourceGraphic" scale={7} />
          </filter>
        )}
      </defs>
      <use href={`#${href}`} transform={`translate(0 ${line * 2}) scale(1 -1)`} filter={lite ? undefined : `url(#${id}-ripple)`} />
    </g>
  )
}

function Shimmer({ y0, y1, color, n = 26, seed = 1 }: { y0: number; y1: number; color: string; n?: number; seed?: number }) {
  const d = Array.from({ length: n }, (_, i) => {
    const y = y0 + rand(seed + i * 3) * (y1 - y0)
    const x = 10 + rand(seed + i * 7) * (W - 20)
    const w = 6 + rand(seed + i * 11) * 22
    return `M${r1(x)} ${r1(y)}h${r1(w)}`
  }).join('')
  return <path d={d} stroke={color} strokeWidth={1} strokeLinecap="round" opacity={0.55} />
}

// ─── Scenes ──────────────────────────────────────────────────────────────────

function Kovil({ id, lite, night }: { id: string; lite: boolean; night: boolean }) {
  const water = 500
  const sky = night ? ['#0b1230', '#1c2257', '#3d2f63', '#6b4470'] : ['#fdf0d8', '#fbd9a6', '#f5ad6a', '#e9844a']
  const pal: GopuramPal = night
    ? { body: '#3a2f55', shade: '#120c26', ledge: '#55477a', niche: '#1d1636', figures: ['#4c3f72', '#5b4a80', '#463a68'], roof: '#2f2650', gold: '#f2c66b', door: '#1a1030', glow: '#ffcf6b' }
    : { body: '#e8b07a', shade: '#7a3a1e', ledge: '#f6d7a8', niche: '#8a4426', figures: ['#3f8f88', '#c2412f', '#f3dfb6', '#2f6aa0', '#e0a03c', '#7b9a3e'], roof: '#d9915a', gold: '#f2c14e', door: '#4a1d10', glow: '#ffd98a' }
  const leaf = night ? '#1d3a3a' : '#3f6f34'
  const leafDark = night ? '#0f2224' : '#24481f'
  const trunk = night ? '#2a2233' : '#7a5a3a'
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky[0]} />
          <stop offset="0.38" stopColor={sky[1]} />
          <stop offset="0.62" stopColor={sky[2]} />
          <stop offset="0.78" stopColor={sky[3]} />
        </linearGradient>
        <radialGradient id={`${id}-sun`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={night ? '#fffbe8' : '#fff6d6'} stopOpacity={0.95} />
          <stop offset="0.25" stopColor={night ? '#e8e4ff' : '#ffd88a'} stopOpacity={0.55} />
          <stop offset="1" stopColor={night ? '#8c86c8' : '#f6a35a'} stopOpacity={0} />
        </radialGradient>
        <linearGradient id={`${id}-water`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={night ? '#2c2658' : '#f2b27a'} />
          <stop offset="0.45" stopColor={night ? '#1a1a42' : '#d98a5f'} />
          <stop offset="1" stopColor={night ? '#0b0d26' : '#7d4a3e'} />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      {night && Array.from({ length: 46 }, (_, i) => (
        <circle key={i} cx={r1(rand(i) * W)} cy={r1(rand(i + 99) * 360)} r={r1(0.4 + rand(i + 7) * 1.1)} fill="#fffbe8" opacity={r1(0.35 + rand(i + 3) * 0.6)} />
      ))}
      <circle cx={night ? 282 : 180} cy={night ? 300 : 392} r={night ? 70 : 150} fill={`url(#${id}-sun)`} />
      <circle cx={night ? 282 : 180} cy={night ? 300 : 392} r={night ? 17 : 34} fill={night ? '#fbf6e2' : '#fff1c4'} opacity={night ? 1 : 0.9} />
      {!night && (
        <>
          <Cloud x={70} y={318} w={120} fill="#fff4e0" o={0.75} />
          <Cloud x={300} y={300} w={140} fill="#fde6c8" o={0.7} />
          <Cloud x={250} y={350} w={90} fill="#ffe9cf" o={0.6} />
          <Birds x={210} y={300} n={5} color="#6b3a22" />
        </>
      )}
      {/* Far hills and the treeline. */}
      <path d="M0 448Q50 420 100 436T200 430T300 426T360 432V470H0Z" fill={night ? '#241f4a' : '#d98a62'} opacity={0.6} />
      <path d={`M0 470${Array.from({ length: 19 }, (_, i) => `Q${i * 20 + 10} ${452 + rand(i + 40) * 12} ${(i + 1) * 20} 466`).join('')}V${water}H0Z`} fill={night ? '#14203a' : '#4f7a3c'} />
      <g id={`${id}-temple`}>
        <KaviWall x0={8} x1={118} y={462} h={26} red={night ? '#5a2a3c' : '#b8402e'} white={night ? '#4a4468' : '#f6e6cc'} cap={night ? '#5d5182' : '#ecd3a8'} />
        <KaviWall x0={242} x1={352} y={462} h={26} red={night ? '#5a2a3c' : '#b8402e'} white={night ? '#4a4468' : '#f6e6cc'} cap={night ? '#5d5182' : '#ecd3a8'} />
        {/* Two smaller towers behind the walls. */}
        <Gopuram id={`${id}-g2`} cx={52} base={466} w0={52} w1={26} h={70} tiers={4} pal={pal} lit={night} />
        <Gopuram id={`${id}-g3`} cx={310} base={466} w0={48} w1={24} h={62} tiers={4} pal={pal} lit={night} />
        <Gopuram id={`${id}-g1`} cx={180} base={484} w0={150} w1={64} h={214} tiers={7} pal={pal} lit={night} />
        {/* Mandapam roofs either side of the tower's foot. */}
        <path d="M98 490V474H124L130 468H230L236 474H262V490Z" fill={night ? '#2e2650' : '#c98c5c'} />
        <path d="M98 474H262" stroke={night ? '#5d5182' : '#f3d3a2'} strokeWidth={2} />
      </g>
      {/* Palms flanking. */}
      <Palm x={22} y={505} h={150} lean={18} s={1.15} leaf={leaf} leafDark={leafDark} trunk={trunk} seed={2} />
      <Palm x={78} y={505} h={110} lean={-10} s={0.9} leaf={leaf} leafDark={leafDark} trunk={trunk} seed={5} />
      <Palm x={338} y={505} h={160} lean={-22} s={1.2} leaf={leaf} leafDark={leafDark} trunk={trunk} seed={9} />
      <Palm x={288} y={505} h={104} lean={8} s={0.85} leaf={leaf} leafDark={leafDark} trunk={trunk} seed={13} />
      {/* Tank steps and water. */}
      <rect y={water - 6} width={W} height={4} fill={night ? '#4a4070' : '#ecc79a'} />
      <rect y={water - 2} width={W} height={3} fill={night ? '#2f2856' : '#c99464'} />
      <rect y={water} width={W} height={H - water} fill={`url(#${id}-water)`} />
      <Reflection id={id} href={`${id}-temple`} line={water} o={night ? 0.45 : 0.38} lite={lite} />
      <Shimmer y0={water + 8} y1={600} color={night ? '#ffd98a' : '#fff3d6'} seed={3} />
      {night && Array.from({ length: 9 }, (_, i) => {
        const x = 24 + i * 38 + rand(i) * 10
        const y = 540 + rand(i + 5) * 70
        return (
          <g key={i}>
            <ellipse cx={r1(x)} cy={r1(y + 8)} rx={2.5} ry={10} fill="#ffcf6b" opacity={0.25} />
            <path d={`M${r1(x - 5)} ${r1(y)}q5 4 10 0z`} fill="#c06a2a" />
            <path d={`M${r1(x)} ${r1(y - 1)}c-2 -3 -1 -6 0 -8c1 2 2 5 0 8z`} fill="#ffd36b" />
            <circle cx={r1(x)} cy={r1(y - 4)} r={6} fill="#ffcf6b" opacity={0.25} />
          </g>
        )
      })}
      {/* Lotuses in front. */}
      {[[40, 590, 22], [120, 620, 26], [215, 600, 20], [300, 625, 28], [330, 572, 16], [85, 556, 14], [255, 548, 13]].map(([x, y, rx], i) => (
        <Pad key={i} x={x} y={y} rx={rx} fill={night ? '#1d3a3a' : '#4f7d3a'} edge={night ? '#2d5250' : '#6f9a4a'} />
      ))}
      <Lotus x={52} y={588} s={1.1} back={night ? '#c98aa8' : '#f49ab4'} front={night ? '#f2d6e2' : '#fbd3de'} />
      <Lotus x={300} y={622} s={1.3} back={night ? '#c98aa8' : '#f49ab4'} front={night ? '#f2d6e2' : '#fbd3de'} />
      <Lotus x={208} y={598} s={0.8} back={night ? '#c98aa8' : '#f07da0'} front={night ? '#f2d6e2' : '#fbd3de'} />
      <Lotus x={128} y={618} s={0.9} back="#fffaf0" front="#fff4e0" />
      {!lite && <Grain id={id} o={night ? 0.1 : 0.16} />}
    </>
  )
}

function Palace({ id, lite }: { id: string; lite: boolean }) {
  const water = 468
  const cream = '#f5ead8'
  const shadow = '#d8c4a8'
  const win = '#8a6a78'
  const chhatri = (x: number, y: number, s: number) => (
    <g key={`${x}-${y}`}>
      <rect x={r1(x - 6 * s)} y={r1(y - 6 * s)} width={r1(12 * s)} height={r1(6 * s)} fill={cream} />
      <path d={`M${r1(x - 5 * s)} ${r1(y - 6 * s)}V${r1(y)}M${r1(x + 5 * s)} ${r1(y - 6 * s)}V${r1(y)}`} stroke={shadow} strokeWidth={1} />
      <path d={`M${r1(x - 7.5 * s)} ${r1(y - 6 * s)}Q${r1(x)} ${r1(y - 18 * s)} ${r1(x + 7.5 * s)} ${r1(y - 6 * s)}Z`} fill={cream} stroke={shadow} strokeWidth={0.6} />
      <path d={`M${r1(x)} ${r1(y - 15 * s)}V${r1(y - 20 * s)}`} stroke="#d4a64a" strokeWidth={1.2} />
    </g>
  )
  const block = (x: number, y: number, w: number, h: number, rows: number, key: string) => {
    const cols = Math.max(3, Math.round(w / 11))
    const rh = h / rows
    return (
      <g key={key}>
        <rect x={x} y={y} width={w} height={h} fill={cream} />
        <rect x={x + w - 4} y={y} width={4} height={h} fill={shadow} opacity={0.7} />
        {Array.from({ length: rows }, (_, r) => (
          <g key={r}>
            <rect x={x - 1.5} y={r1(y + r * rh - 1)} width={w + 3} height={2} fill={shadow} />
            {Array.from({ length: cols }, (_, c) => {
              const cx = x + (w / cols) * (c + 0.5)
              const ww = Math.min(5.5, (w / cols) * 0.5)
              const top = y + r * rh + rh * 0.28
              return <path key={c} d={`M${r1(cx - ww / 2)} ${r1(y + (r + 1) * rh - 2)}V${r1(top + ww / 2)}Q${r1(cx)} ${r1(top - ww * 0.3)} ${r1(cx + ww / 2)} ${r1(top + ww / 2)}V${r1(y + (r + 1) * rh - 2)}Z`} fill={win} />
            })}
          </g>
        ))}
        <rect x={x - 2} y={y - 3} width={w + 4} height={3} fill={shadow} />
        {/* Battlement scallops. */}
        <path d={`M${x} ${y - 3}${Array.from({ length: Math.floor(w / 6) }, () => 'q1.5 -4 3 0q1.5 -4 3 0').join('')}`} fill="none" stroke={cream} strokeWidth={1.4} />
      </g>
    )
  }
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fdf4ec" />
          <stop offset="0.4" stopColor="#fbe1d4" />
          <stop offset="0.62" stopColor="#f4c2ad" />
          <stop offset="0.74" stopColor="#e9a99a" />
        </linearGradient>
        <linearGradient id={`${id}-water`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e3b7ae" />
          <stop offset="0.4" stopColor="#a9a5c4" />
          <stop offset="1" stopColor="#5d6b96" />
        </linearGradient>
        <radialGradient id={`${id}-sun`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff6e6" stopOpacity={0.9} />
          <stop offset="1" stopColor="#f6b7a0" stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      <circle cx={92} cy={372} r={110} fill={`url(#${id}-sun)`} />
      <circle cx={92} cy={372} r={22} fill="#fff4e4" opacity={0.9} />
      <Cloud x={250} y={300} w={150} fill="#fff6ee" o={0.8} />
      <Cloud x={70} y={290} w={110} fill="#fdeee6" o={0.7} />
      <Birds x={190} y={320} n={4} color="#7a4a5a" />
      <g id={`${id}-land`}>
        <path d="M0 400Q40 360 90 380T170 360T250 372T360 350V470H0Z" fill="#c8b0c4" />
        {/* A hill fort along the far ridge. */}
        <path d="M200 372V356h6v-6h8v6h18v-4h6v4h20v-8h8v8h12v6h10V376Z" fill="#b49cb4" />
        <path d="M0 430Q60 398 120 418T240 404T360 416V470H0Z" fill="#a48fae" />
        <path d={`M0 456${Array.from({ length: 18 }, (_, i) => `q10 ${-8 - rand(i + 21) * 10} 20 0`).join('')}V${water}H0Z`} fill="#56704f" />
        {block(64, 420, 52, 46, 3, 'w1')}
        {block(244, 420, 52, 46, 3, 'w2')}
        {block(112, 396, 136, 70, 4, 'c')}
        {block(150, 372, 60, 26, 1, 't')}
        {[66, 114, 150, 180, 210, 246, 294].map((x, i) => chhatri(x, i === 3 ? 372 : i === 2 || i === 4 ? 372 : i === 1 || i === 5 ? 396 : 420, i === 3 ? 1.5 : 1))}
        <rect x={56} y={464} width={248} height={5} fill={shadow} />
      </g>
      <rect y={water} width={W} height={H - water} fill={`url(#${id}-water)`} />
      <Reflection id={id} href={`${id}-land`} line={water} o={0.42} lite={lite} />
      <Shimmer y0={water + 6} y1={590} color="#fff6ee" seed={8} />
      {/* A boat with a canopy. */}
      <g transform="translate(250 520)">
        <path d="M-34 0Q0 12 34 0L28 6Q0 14 -28 6Z" fill="#7a3b2a" />
        <path d="M-14 0V-14H14V0" fill="none" stroke="#5a2a1e" strokeWidth={1.4} />
        <path d="M-17 -14Q0 -22 17 -14Z" fill="#c2412f" />
        <path d="M30 2L44 -8" stroke="#5a2a1e" strokeWidth={1.2} />
      </g>
      {[[40, 600, 24], [110, 630, 22], [320, 610, 26], [270, 640, 20]].map(([x, y, rx], i) => (
        <Pad key={i} x={x} y={y} rx={rx} fill="#4a7a50" edge="#6f9a6a" />
      ))}
      <Lotus x={52} y={598} s={1.2} back="#f49ab4" front="#fbd3de" />
      <Lotus x={316} y={606} s={1.3} back="#f49ab4" front="#fbd3de" />
      {!lite && <Grain id={id} o={0.12} />}
    </>
  )
}

function Shore({ id, lite }: { id: string; lite: boolean }) {
  const sea = 430
  const sand = 560
  const granite = '#b49a80'
  const dark = '#7d6650'
  const light = '#d6c0a2'
  // A pyramidal vimana: stepped storeys with little shrines, an octagonal cap and finial.
  const vimana = (cx: number, base: number, w: number, h: number, key: string) => {
    const steps = 4
    const sh = (h * 0.72) / steps
    const out: ReactNode[] = []
    for (let i = 0; i < steps; i++) {
      const y0 = base - i * sh
      const ww = w * (1 - i * 0.2)
      out.push(<rect key={`s${i}`} x={r1(cx - ww / 2)} y={r1(y0 - sh)} width={r1(ww)} height={r1(sh)} fill={granite} />)
      out.push(<rect key={`r${i}`} x={r1(cx - ww / 2 - 2)} y={r1(y0 - sh - 1)} width={r1(ww + 4)} height={2.6} fill={light} />)
      const cells = Math.max(2, Math.round(ww / 11))
      for (let c = 0; c < cells; c++) {
        const x = cx - ww / 2 + (ww / cells) * (c + 0.5)
        out.push(<path key={`c${i}-${c}`} d={`M${r1(x - 2.6)} ${r1(y0 - 1)}V${r1(y0 - sh * 0.62)}Q${r1(x)} ${r1(y0 - sh * 0.85)} ${r1(x + 2.6)} ${r1(y0 - sh * 0.62)}V${r1(y0 - 1)}Z`} fill={dark} opacity={0.75} />)
      }
      out.push(<rect key={`d${i}`} x={r1(cx + ww / 2 - 4)} y={r1(y0 - sh)} width={4} height={r1(sh)} fill={dark} opacity={0.35} />)
    }
    const capY = base - h * 0.72
    // Octagonal shikhara: a short neck, then a faceted cap with its finial.
    out.push(<rect key="neck" x={r1(cx - w * 0.12)} y={r1(capY - h * 0.05)} width={r1(w * 0.24)} height={r1(h * 0.05)} fill={dark} opacity={0.8} />)
    out.push(<path key="cap" d={`M${r1(cx - w * 0.17)} ${r1(capY - h * 0.05)}L${r1(cx - w * 0.13)} ${r1(capY - h * 0.13)}L${r1(cx - w * 0.05)} ${r1(capY - h * 0.17)}H${r1(cx + w * 0.05)}L${r1(cx + w * 0.13)} ${r1(capY - h * 0.13)}L${r1(cx + w * 0.17)} ${r1(capY - h * 0.05)}Z`} fill={granite} />)
    out.push(<path key="facet" d={`M${r1(cx - w * 0.05)} ${r1(capY - h * 0.17)}L${r1(cx - w * 0.06)} ${r1(capY - h * 0.05)}M${r1(cx + w * 0.05)} ${r1(capY - h * 0.17)}L${r1(cx + w * 0.06)} ${r1(capY - h * 0.05)}`} stroke={dark} strokeWidth={0.8} opacity={0.6} />)
    out.push(<path key="fin" d={`M${r1(cx)} ${r1(capY - h * 0.17)}V${r1(capY - h * 0.25)}`} stroke={dark} strokeWidth={2} />)
    out.push(<circle key="fb" cx={r1(cx)} cy={r1(capY - h * 0.26)} r={2} fill={dark} />)
    return <g key={key}>{out}</g>
  }
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7f6f2" />
          <stop offset="0.38" stopColor="#fde8da" />
          <stop offset="0.6" stopColor="#f8c7b2" />
          <stop offset="0.68" stopColor="#f2ad96" />
        </linearGradient>
        <linearGradient id={`${id}-sea`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9cc0c8" />
          <stop offset="0.5" stopColor="#5f93a6" />
          <stop offset="1" stopColor="#3e7388" />
        </linearGradient>
        <linearGradient id={`${id}-sand`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e8c9a0" />
          <stop offset="1" stopColor="#f5dfbf" />
        </linearGradient>
        <radialGradient id={`${id}-sun`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff2d8" stopOpacity={0.95} />
          <stop offset="1" stopColor="#f6a68a" stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      <circle cx={268} cy={sea} r={120} fill={`url(#${id}-sun)`} />
      <circle cx={268} cy={sea - 4} r={26} fill="#fff0d0" />
      <Cloud x={110} y={330} w={160} fill="#fff8f2" o={0.85} />
      <Cloud x={290} y={318} w={110} fill="#fff1e8" o={0.75} />
      <Birds x={170} y={340} n={5} color="#6a5060" />
      <rect y={sea} width={W} height={sand - sea} fill={`url(#${id}-sea)`} />
      <path d={`M0 ${sea}H360`} stroke="#fff3e4" strokeWidth={1} opacity={0.6} />
      <rect x={250} y={sea + 2} width={36} height={70} fill="#ffe7c4" opacity={0.28} />
      <Shimmer y0={sea + 6} y1={sand - 10} color="#fff6e6" seed={21} n={30} />
      <g id={`${id}-temple`}>
        {/* Rocky outcrop. */}
        <path d="M20 520Q30 494 70 492L160 488Q200 490 214 506L222 530H14Z" fill="#8c7562" />
        <path d="M30 506H206" stroke="#a88f78" strokeWidth={3} />
        {vimana(150, 496, 70, 150, 'v1')}
        {vimana(78, 498, 46, 96, 'v2')}
        {/* The enclosing wall with its row of Nandis. */}
        <rect x={32} y={490} width={170} height={12} fill={granite} />
        {Array.from({ length: 13 }, (_, i) => <ellipse key={i} cx={38 + i * 13} cy={489} rx={4} ry={3} fill={light} />)}
      </g>
      {!lite && <Reflection id={id} href={`${id}-temple`} line={526} o={0.25} lite={lite} />}
      {/* Waves running onto the sand. */}
      <path d={`M0 ${sand}${Array.from({ length: 12 }, () => 'q15 -7 30 0').join('')}V${H}H0Z`} fill={`url(#${id}-sand)`} />
      <path d={`M0 ${sand}${Array.from({ length: 12 }, () => 'q15 -7 30 0').join('')}`} stroke="#ffffff" strokeWidth={2.4} fill="none" opacity={0.85} />
      <path d={`M0 ${sand - 12}${Array.from({ length: 9 }, () => 'q20 -5 40 0').join('')}`} stroke="#ffffff" strokeWidth={1.2} fill="none" opacity={0.5} />
      {/* A kattumaram drawn up on the beach. */}
      <g transform="translate(220 598)">
        <path d="M-46 0H40Q48 0 50 -5L-40 -5Q-48 -4 -46 0Z" fill="#6b4226" />
        <path d="M-44 -5H46" stroke="#8a5a34" strokeWidth={2} />
        <path d="M-6 -5V-52" stroke="#5a3820" strokeWidth={2} />
        <path d="M-6 -50Q22 -30 -4 -10Z" fill="#f3e3c4" stroke="#c9a77a" strokeWidth={0.8} />
      </g>
      <Palm x={338} y={600} h={170} lean={-28} s={1.25} leaf="#3f6f44" leafDark="#24482a" trunk="#7a5a3a" seed={17} />
      <Palm x={300} y={606} h={120} lean={-8} s={0.95} leaf="#3f6f44" leafDark="#24482a" trunk="#7a5a3a" seed={23} />
      {Array.from({ length: 14 }, (_, i) => <ellipse key={i} cx={r1(20 + rand(i + 60) * 300)} cy={r1(585 + rand(i + 80) * 50)} rx={1.6} ry={1} fill="#c9a070" opacity={0.6} />)}
      {!lite && <Grain id={id} o={0.12} />}
    </>
  )
}

export function Scene({ kind, lite = false, className = '', style }: { kind: SceneKind; lite?: boolean; className?: string; style?: CSSProperties }) {
  const id = `sc${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true" className={`pointer-events-none ${className}`} style={style}>
      {kind === 'kovil' && <Kovil id={id} lite={lite} night={false} />}
      {kind === 'night' && <Kovil id={id} lite={lite} night />}
      {kind === 'palace' && <Palace id={id} lite={lite} />}
      {kind === 'shore' && <Shore id={id} lite={lite} />}
    </svg>
  )
}

// ─── Borders and ornaments for the scene designs ─────────────────────────────

/** A painted temple border: alternating triangles over a gold rule, repeated across. */
export function Zigzag({ colors, gold, className = '', style }: { colors: [string, string, string]; gold: string; className?: string; style?: CSSProperties }) {
  const id = `zz${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  return (
    <svg aria-hidden="true" className={`pointer-events-none block w-full ${className}`} style={{ height: '1.15em', ...style }} preserveAspectRatio="none">
      <defs>
        <pattern id={id} width="24" height="18" patternUnits="userSpaceOnUse">
          <rect width="24" height="18" fill={colors[0]} />
          <path d="M0 4L6 14L12 4L18 14L24 4V0H0Z" fill={colors[1]} />
          <path d="M0 4L6 14L12 4" fill="none" stroke={gold} strokeWidth="1.2" />
          <path d="M12 4L18 14L24 4" fill="none" stroke={gold} strokeWidth="1.2" />
          <circle cx="6" cy="9" r="1.3" fill={colors[2]} />
          <circle cx="18" cy="9" r="1.3" fill={colors[2]} />
          <rect y="15.5" width="24" height="2.5" fill={gold} />
          <rect width="24" height="1.6" fill={gold} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  )
}

/** A gold ogee arch with a lamp, kalash or garland inside: the crown of a ceremony card. */
export function ArchCrown({ motif, gold, fill, className = '', style }: { motif: 'kalash' | 'diya' | 'garland' | 'lotus'; gold: string; fill: string; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 120 92" aria-hidden="true" className={className} style={style}>
      <path d="M10 92V48Q10 30 26 22Q44 12 52 4Q60 -2 68 4Q76 12 94 22Q110 30 110 48V92Z" fill={fill} stroke={gold} strokeWidth="2.4" />
      <path d="M18 92V50Q18 35 31 28Q47 19 55 11Q60 7 65 11Q73 19 89 28Q102 35 102 50V92" fill="none" stroke={gold} strokeWidth="0.9" strokeDasharray="1.5 2.5" />
      <circle cx="60" cy="2.5" r="3" fill={gold} />
      <g transform="translate(60 60)" fill="none" stroke={gold} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        {motif === 'kalash' && (
          <>
            <path d="M-11 -14c-5-4-11-3-14 0M11 -14c5-4 11-3 14 0M-6 -16c-2-5-6-7-10-7M6 -16c2-5 6-7 10-7" />
            <circle cx="0" cy="-20" r="6" fill={gold} fillOpacity="0.3" />
            <path d="M-10 -13h20l-2 4c7 3 10 9 10 15c0 9-8 13-18 13s-18-4-18-13c0-6 3-12 10-15z" fill={gold} fillOpacity="0.22" />
            <path d="M-13 4h26M-12 9h24" />
          </>
        )}
        {motif === 'diya' && (
          <>
            <path d="M-20 2Q0 18 20 2Q16 -2 0 -1Q-16 -2 -20 2Z" fill={gold} fillOpacity="0.28" />
            <path d="M0 -4C-5 -10 -4 -18 0 -26C4 -18 5 -10 0 -4Z" fill="#ffcf6b" stroke="#ffcf6b" />
            <path d="M-8 12h16l-3 6h-10z" />
          </>
        )}
        {motif === 'garland' && (
          <>
            <path d="M-26 -18Q0 26 26 -18" strokeWidth="5" stroke="#f59a12" strokeDasharray="0.1 6.5" />
            <path d="M-20 -18Q0 14 20 -18" strokeWidth="4" stroke="#fff6e0" strokeDasharray="0.1 5.5" />
            <path d="M0 4v12M-4 16h8" />
          </>
        )}
        {motif === 'lotus' && (
          <>
            {[-50, -25, 0, 25, 50].map(a => <path key={a} d="M0 8C-5 3 -4.5 -6 0 -12C4.5 -6 5 3 0 8Z" transform={`rotate(${a} 0 8)`} fill={gold} fillOpacity="0.25" />)}
            <path d="M-18 14h36" />
          </>
        )}
      </g>
    </svg>
  )
}

/** A jasmine flower for the falling drift: five rounded petals and a pale heart. */
export function Jasmine({ size }: { size: number }) {
  return (
    <svg viewBox="-10 -10 20 20" width={size} height={size} aria-hidden="true">
      {[0, 72, 144, 216, 288].map(a => <ellipse key={a} cx="0" cy="-5" rx="3.1" ry="5" fill="#fffdf6" transform={`rotate(${a})`} />)}
      <circle r="2" fill="#f5e6b8" />
    </svg>
  )
}
