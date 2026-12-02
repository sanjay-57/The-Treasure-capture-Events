import { AnimatePresence, motion } from 'motion/react'
import { useId, type ReactNode } from 'react'
import { useLang } from '../lib/i18n'

/*
 * Traditional Tamil ornaments that appear only in Tamil mode. All drawn in
 * the site palette (ruby / ink / white) so they read as design, not clip-art.
 */

/** Renders children only in Tamil mode, fading them in and out. */
export function TamilOnly({ children }: { children: ReactNode }) {
  const lang = useLang()
  return <AnimatePresence>{lang === 'ta' && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>{children}</motion.div>}</AnimatePresence>
}

// ─── Pulli kolam ─────────────────────────────────────────────────────────────

const KOLAM_DOTS: [number, number][] = []
for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (Math.abs(i) + Math.abs(j) <= 2) KOLAM_DOTS.push([60 + i * 20, 60 + j * 20])

const petal = (rot: number) => (
  <path key={rot} d="M60 60 C 48 48, 48 32, 60 26 C 72 32, 72 48, 60 60" transform={`rotate(${rot} 60 60)`} />
)

/** A dot-grid kolam that draws itself when it scrolls into view. */
export function Kolam({ size = 120, className = '', color = 'currentColor', animate = true, strokeWidth = 1.6 }: { size?: number; className?: string; color?: string; animate?: boolean; strokeWidth?: number }) {
  const draw = {
    hidden: { pathLength: 0, opacity: 0 },
    show: (i: number) => ({ pathLength: 1, opacity: 1, transition: { pathLength: { duration: 1.6, delay: i * 0.12, ease: [0.65, 0, 0.35, 1] as const }, opacity: { duration: 0.2, delay: i * 0.12 } } }),
  }
  const Wrap = animate ? motion.g : 'g'
  const wrapProps = animate ? { initial: 'hidden', whileInView: 'show', viewport: { once: true } } : {}
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" className={className} aria-hidden="true">
      <Wrap {...wrapProps} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
        {[0, 90, 180, 270].map((r, i) => (animate ? <motion.g key={r} custom={i} variants={draw}>{petal(r)}</motion.g> : petal(r)))}
        {[
          'M60 10 L110 60 L60 110 L10 60 Z',
          'M60 60 m -8 0 a 8 8 0 1 0 16 0 a 8 8 0 1 0 -16 0',
          ...[[40, 40], [80, 40], [40, 80], [80, 80]].map(([x, y]) => `M${x} ${y} m -8 0 a 8 8 0 1 0 16 0 a 8 8 0 1 0 -16 0`),
          ...[[60, 20], [100, 60], [60, 100], [20, 60]].map(([x, y]) => `M${x} ${y} m -6.5 0 a 6.5 6.5 0 1 0 13 0 a 6.5 6.5 0 1 0 -13 0`),
        ].map((d, i) => (animate ? <motion.path key={d} d={d} custom={i + 4} variants={draw} /> : <path key={d} d={d} />))}
      </Wrap>
      <g fill={color}>
        {KOLAM_DOTS.map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={1.9} />
        ))}
      </g>
    </svg>
  )
}

/** Section divider: ruby diamond in English, a small kolam between rules in Tamil. */
export function Ornament({ className = '', dark = false }: { className?: string; dark?: boolean }) {
  const lang = useLang()
  const rule = dark ? 'bg-white/20' : 'bg-fg/15'
  return (
    <div className={`flex items-center justify-center gap-4 ${className}`} aria-hidden="true">
      <span className={`h-px w-16 md:w-24 ${rule}`} />
      {lang === 'ta' ? <Kolam size={34} className="text-ruby" strokeWidth={2.2} /> : <span className="h-2 w-2 rotate-45 bg-ruby" />}
      <span className={`h-px w-16 md:w-24 ${rule}`} />
    </div>
  )
}

// ─── Thoranam (hanging garland) ──────────────────────────────────────────────

function ThoranamUnit({ i, leaf, flower }: { i: number; leaf: string; flower: string }) {
  const isLeaf = i % 2 === 0
  return (
    <svg width="34" height="46" viewBox="0 0 34 46" className="shrink-0 overflow-visible" aria-hidden="true">
      <path d="M0 4 Q17 10 34 4" fill="none" stroke={leaf} strokeWidth="1.2" opacity="0.6" />
      <g className="animate-sway" style={{ animationDelay: `${(i % 7) * -0.6}s`, transformOrigin: '17px 7px' }}>
        {isLeaf ? (
          <>
            <path d="M17 7 C 8 18, 9 32, 17 44 C 25 32, 26 18, 17 7 Z" fill={leaf} />
            <path d="M17 9 L17 42" stroke="rgba(255,255,255,0.45)" strokeWidth="0.8" />
          </>
        ) : (
          <>
            <path d="M17 7 L17 16" stroke={leaf} strokeWidth="1" />
            {[0, 60, 120, 180, 240, 300].map(a => (
              <circle key={a} cx={17 + Math.cos((a * Math.PI) / 180) * 4.2} cy={21 + Math.sin((a * Math.PI) / 180) * 4.2} r="3" fill={flower} stroke={leaf} strokeWidth="0.6" />
            ))}
            <circle cx="17" cy="21" r="2.4" fill={leaf} />
            <path d="M17 26 L17 31" stroke={leaf} strokeWidth="1" />
            <circle cx="17" cy="33" r="2.2" fill={flower} stroke={leaf} strokeWidth="0.6" />
          </>
        )}
      </g>
    </svg>
  )
}

/** Mango-leaf and flower festoon hung across a doorway, used under the nav in Tamil mode. */
export function Thoranam({ className = '', dark = false }: { className?: string; dark?: boolean }) {
  return (
    <div className={`pointer-events-none flex overflow-hidden ${className}`} aria-hidden="true">
      {Array.from({ length: 64 }, (_, i) => (
        <ThoranamUnit key={i} i={i} leaf="var(--color-ruby)" flower={dark ? 'var(--c-fg)' : '#ffffff'} />
      ))}
    </div>
  )
}

// ─── Kuthu vilakku (brass lamp) ──────────────────────────────────────────────

function Flame({ x, y, delay }: { x: number; y: number; delay: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="animate-flicker" style={{ animationDelay: `${delay}s` }}>
        <path d="M0 0 C -4 -5, -3 -11, 0 -17 C 3 -11, 4 -5, 0 0 Z" fill="url(#flame)" />
        <path d="M0 -1 C -1.6 -4, -1.2 -7, 0 -10 C 1.2 -7, 1.6 -4, 0 -1 Z" fill="#fff" opacity="0.9" />
      </g>
    </g>
  )
}

/** Traditional five-faced lamp with flickering flames. */
/** `lit` is how many of the five wicks burn (all by default), lit from the middle outward. */
export function Vilakku({ height = 160, className = '', tone = 'ink', lit = 5 }: { height?: number; className?: string; tone?: 'ink' | 'white' | 'ruby'; lit?: number }) {
  const body = tone === 'white' ? '#ffffff' : tone === 'ruby' ? 'var(--color-ruby)' : 'var(--c-fg)'
  return (
    <svg height={height} viewBox="0 0 80 160" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="flame" cx="0.5" cy="0.8" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.35" stopColor="#ff5a7a" />
          <stop offset="1" stopColor="var(--color-ruby)" />
        </radialGradient>
        <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="var(--color-ruby-bright)" stopOpacity="0.45" />
          <stop offset="1" stopColor="var(--color-ruby-bright)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="40" cy="44" rx="40" ry="26" fill="url(#glow)" opacity={lit / 5} style={{ transition: 'opacity 600ms ease-out' }} />
      <g fill={body}>
        {/* finial */}
        <path d="M40 6 C 44 12, 44 18, 40 22 C 36 18, 36 12, 40 6 Z" />
        <rect x="38.6" y="21" width="2.8" height="10" />
        {/* bowl */}
        <path d="M14 46 Q40 64 66 46 L62 44 Q40 56 18 44 Z" />
        <path d="M10 44 L18 44 L16 48 Z M70 44 L62 44 L64 48 Z" />
        <ellipse cx="40" cy="45" rx="23" ry="4" />
        {/* stem */}
        <rect x="37.5" y="54" width="5" height="62" rx="2" />
        <ellipse cx="40" cy="66" rx="6" ry="3.2" />
        <ellipse cx="40" cy="84" rx="7.5" ry="4" />
        <ellipse cx="40" cy="102" rx="6" ry="3.2" />
        {/* base */}
        <path d="M22 132 Q40 112 58 132 Z" />
        <ellipse cx="40" cy="134" rx="26" ry="5" />
        <rect x="16" y="136" width="48" height="5" rx="2.5" />
        <ellipse cx="40" cy="146" rx="30" ry="5" />
      </g>
      {lit > 4 && <Flame x={12} y={43} delay={0} />}
      {lit > 2 && <Flame x={27} y={40} delay={-0.7} />}
      {lit > 0 && <Flame x={40} y={39} delay={-1.3} />}
      {lit > 1 && <Flame x={53} y={40} delay={-0.4} />}
      {lit > 3 && <Flame x={68} y={43} delay={-1.8} />}
    </svg>
  )
}

// ─── Temple skyline ──────────────────────────────────────────────────────────
// Dravidian temple silhouettes built from their real parts: gopurams (tiered
// gateway towers with a barrel-vault crown and kalasams), vimanas (shrines
// with an onion dome), pillared mandapams and the prakaram wall. Doorways and
// pillar gaps are cut through with a mask so they read on any background.

const SKY_W = 1600
const SKY_H = 230
const GROUND = SKY_H

const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}Z`
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

function kalasam(x: number, baseY: number, s: number): string {
  // Pot, collar and pointed spike.
  const r = 2.3 * s
  return (
    `M${x - r} ${baseY} Q${x - r * 1.35} ${baseY - r * 1.4} ${x} ${baseY - r * 2.1} Q${x + r * 1.35} ${baseY - r * 1.4} ${x + r} ${baseY}Z` +
    rect(x - r * 0.55, baseY - r * 2.6, r * 1.1, r * 0.55) +
    `M${x - r * 0.45} ${baseY - r * 2.6}L${x} ${baseY - r * 5.2}L${x + r * 0.45} ${baseY - r * 2.6}Z`
  )
}

interface Shape { d: string; cut: string }

/**
 * Gopuram (gateway tower) after Madurai Meenakshi and Srirangam: a tall stone
 * storey with a doorway, then many close-set talas that taper on a concave
 * curve, each with a thin projecting cornice and small corner pavilions, and a
 * long low barrel-vault crown carrying a row of kalasams.
 */
function gopuram(cx: number, baseW: number, h: number, tiers: number): Shape {
  let d = ''
  let cut = ''
  const s = h / 150
  const baseH = h * 0.23
  d += rect(cx - baseW / 2 - 5 * s, GROUND - 6 * s, baseW + 10 * s, 6 * s)
  d += rect(cx - baseW / 2, GROUND - baseH, baseW, baseH)
  d += rect(cx - baseW / 2 - 4 * s, GROUND - baseH - 3 * s, baseW + 8 * s, 3 * s)
  const dw = baseW * 0.16
  const dh = baseH * 0.86
  cut += `M${cx - dw / 2} ${GROUND}V${GROUND - dh + dw / 2}A${dw / 2} ${dw / 2} 0 0 1 ${cx + dw / 2} ${GROUND - dh + dw / 2}V${GROUND}Z`
  let y = GROUND - baseH - 3 * s

  const towerH = h * 0.62
  const th = towerH / tiers
  const w0 = baseW * 0.9
  const wTop = baseW * 0.34
  const wAt = (t: number) => wTop + (w0 - wTop) * Math.pow(1 - t, 1.35)
  for (let i = 0; i < tiers; i++) {
    const wb = wAt(i / tiers)
    const wt = wAt((i + 1) / tiers)
    const bodyH = th * 0.72
    d += `M${cx - wb / 2} ${y}L${cx - wt / 2} ${y - bodyH}L${cx + wt / 2} ${y - bodyH}L${cx + wb / 2} ${y}Z`
    y -= bodyH
    const ledgeH = th * 0.28
    d += rect(cx - wt / 2 - 2.5 * s, y - ledgeH, wt + 5 * s, ledgeH)
    y -= ledgeH
    // Small corner pavilions: a low square cell, no dome, so the outline stays calm.
    const k = Math.min(th * 0.36, wt * 0.16)
    d += rect(cx - wt / 2 - 1.5 * s, y - k * 0.5, k, k * 0.5)
    d += rect(cx + wt / 2 + 1.5 * s - k, y - k * 0.5, k, k * 0.5)
  }

  // Crown: a long, low barrel vault that just overhangs the top tala.
  const wc = wTop * 1.22
  const band = h * 0.025
  d += rect(cx - wc / 2, y - band, wc, band)
  y -= band
  const hc = h * 0.075
  d += `M${cx - wc / 2} ${y}C${cx - wc / 2} ${y - hc * 1.32} ${cx + wc / 2} ${y - hc * 1.32} ${cx + wc / 2} ${y}Z`
  // Kalasams along the ridge, small and evenly spaced.
  const count = tiers >= 13 ? 9 : tiers >= 9 ? 7 : 5
  for (let i = 0; i < count; i++) {
    const t = (i / (count - 1)) * 2 - 1
    const kx = cx + t * wc * 0.4
    const ky = y - hc * 0.98 * Math.sqrt(1 - (t * 0.8) ** 2)
    d += kalasam(kx, ky + 0.5, s * 0.95)
  }
  return { d, cut }
}

/**
 * Vimana after Thanjavur's Brihadeeswarar: a plain tall sanctum wall, a steep
 * straight pyramid of close-set storeys, a square neck and the round cupola
 * with its single tall kalasam.
 */
function vimana(cx: number, w: number, h: number): Shape {
  let d = ''
  let cut = ''
  const s = h / 110
  const baseH = h * 0.3
  d += rect(cx - w / 2 - 4 * s, GROUND - 5 * s, w + 8 * s, 5 * s)
  d += rect(cx - w / 2, GROUND - baseH, w, baseH)
  d += rect(cx - w / 2 - 3 * s, GROUND - baseH - 3 * s, w + 6 * s, 3 * s)
  const dw = w * 0.14
  cut += `M${cx - dw / 2} ${GROUND}V${GROUND - baseH * 0.6 + dw / 2}A${dw / 2} ${dw / 2} 0 0 1 ${cx + dw / 2} ${GROUND - baseH * 0.6 + dw / 2}V${GROUND}Z`
  let y = GROUND - baseH - 3 * s

  const steps = 7
  const pyrH = h * 0.44
  const sh = pyrH / steps
  const w0 = w * 0.9
  const wTop = w * 0.3
  for (let i = 0; i < steps; i++) {
    const wb = lerp(w0, wTop, i / steps)
    const wt = lerp(w0, wTop, (i + 1) / steps)
    d += `M${cx - wb / 2} ${y}L${cx - wt / 2} ${y - sh * 0.68}L${cx + wt / 2} ${y - sh * 0.68}L${cx + wb / 2} ${y}Z`
    y -= sh * 0.68
    d += rect(cx - wt / 2 - 2 * s, y - sh * 0.32, wt + 4 * s, sh * 0.32)
    y -= sh * 0.32
    if (i % 2 === 0) {
      const k = Math.min(sh * 0.5, wt * 0.2)
      d += rect(cx - wt / 2 - 1.5 * s, y - k * 0.5, k, k * 0.5)
      d += rect(cx + wt / 2 + 1.5 * s - k, y - k * 0.5, k, k * 0.5)
    }
  }
  // Neck and cupola.
  const neckW = wTop * 0.62
  d += rect(cx - neckW / 2, y - h * 0.05, neckW, h * 0.05)
  y -= h * 0.05
  const cw = wTop * 1.3
  const ch = h * 0.13
  d += `M${cx - cw / 2} ${y}C${cx - cw / 2} ${y - ch * 0.85} ${cx - cw * 0.3} ${y - ch * 1.08} ${cx} ${y - ch}C${cx + cw * 0.3} ${y - ch * 1.08} ${cx + cw / 2} ${y - ch * 0.85} ${cx + cw / 2} ${y}Z`
  d += kalasam(cx, y - ch + 1, s * 1.4)
  return { d, cut }
}

function mandapam(x1: number, x2: number, h: number): Shape {
  const s = h / 40
  let d = rect(x1, GROUND - h, x2 - x1, h)
  let cut = ''
  d += `M${x1 - 4 * s} ${GROUND - h}Q${(x1 + x2) / 2} ${GROUND - h - 7 * s} ${x2 + 4 * s} ${GROUND - h}Z`
  const n = Math.max(2, Math.round((x2 - x1) / (22 * s)))
  for (let i = 0; i <= n; i++) {
    const px = lerp(x1 + 6 * s, x2 - 6 * s, i / n)
    d += `M${px - 4 * s} ${GROUND - h - 3 * s}Q${px} ${GROUND - h - 12 * s} ${px + 4 * s} ${GROUND - h - 3 * s}Z`
  }
  const bays = Math.max(3, Math.round((x2 - x1) / (14 * s)))
  const bw = (x2 - x1) / bays
  for (let i = 0; i < bays; i++) cut += rect(x1 + i * bw + bw * 0.28, GROUND - h * 0.78, bw * 0.44, h * 0.66)
  return { d, cut }
}

function wall(): Shape {
  const h = 16
  let d = rect(0, GROUND - h, SKY_W, h) + rect(0, GROUND - h - 3, SKY_W, 3)
  for (let x = 20; x < SKY_W; x += 46) d += `M${x - 4} ${GROUND - h - 3}Q${x} ${GROUND - h - 11} ${x + 4} ${GROUND - h - 3}Z`
  return { d, cut: '' }
}

// Left to right: a Meenakshi east-type gopuram, the Thanjavur vimana, the big
// Meenakshi south tower, Srirangam's slender rajagopuram, and a west gopuram.
const SKYLINE: Shape[] = [
  wall(),
  mandapam(300, 420, 40),
  mandapam(600, 700, 44),
  mandapam(930, 1020, 44),
  mandapam(1200, 1300, 40),
  vimana(70, 60, 78),
  vimana(1530, 66, 84),
  gopuram(222, 112, 148, 9),
  vimana(510, 112, 150),
  gopuram(800, 172, 200, 13),
  gopuram(1100, 98, 184, 13),
  gopuram(1392, 120, 150, 9),
]
const SKY_PATH = SKYLINE.map(s => s.d).join('')
const SKY_CUT = SKYLINE.map(s => s.cut).join('')
/** The same skyline as raw path data, for canvas drawing (the invite's PNG download). */
export const GOPURAM_SKYLINE = { w: SKY_W, h: SKY_H, path: SKY_PATH, cut: SKY_CUT }

/**
 * Temple skyline silhouette. It sizes itself from its width (true proportions,
 * so tower tops are never cropped); pass only positioning classes.
 */
export function GopuramSkyline({ className = '', color = '#0a0a0b', opacity = 1, minHeight = 110 }: { className?: string; color?: string; opacity?: number; minHeight?: number }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg
      viewBox={`0 0 ${SKY_W} ${SKY_H}`}
      preserveAspectRatio="xMidYMax slice"
      className={`block w-full ${className}`}
      style={{ aspectRatio: `${SKY_W} / ${SKY_H}`, minHeight }}
      aria-hidden="true"
    >
      <defs>
        <mask id={`sky-${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width={SKY_W} height={SKY_H}>
          <rect width={SKY_W} height={SKY_H} fill="#fff" />
          <path d={SKY_CUT} fill="#000" />
        </mask>
      </defs>
      <path d={SKY_PATH} fill={color} opacity={opacity} mask={`url(#sky-${id})`} />
    </svg>
  )
}

/** Koil (temple) saree border — a repeating row of ruby triangles with white dots. */
export function TempleBorder({ className = '', flip = false }: { className?: string; flip?: boolean }) {
  return <div className={`temple-border w-full ${flip ? 'temple-border-down' : ''} ${className}`} aria-hidden="true" />
}

/** Small kolam corner flourish for cards in Tamil mode. */
export function KolamCorner({ className = '' }: { className?: string }) {
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" className={className} aria-hidden="true" fill="none" stroke="var(--color-ruby)" strokeWidth="1.3" strokeLinecap="round">
      <path d="M2 22 C 2 10, 10 2, 22 2" />
      <path d="M8 22 C 8 14, 14 8, 22 8" opacity="0.6" />
      <circle cx="22" cy="22" r="5" />
      <circle cx="22" cy="22" r="1.4" fill="var(--color-ruby)" />
      <circle cx="4" cy="4" r="1.4" fill="var(--color-ruby)" />
      <circle cx="12" cy="12" r="1.2" fill="var(--color-ruby)" />
    </svg>
  )
}
