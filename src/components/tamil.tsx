import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { type ReactNode } from 'react'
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

// ─── Vaasal kolam (threshold kolam) ──────────────────────────────────────────
// A sikku (kambi) kolam border: unbroken lines that travel diagonally between
// the dots of a pulli grid and turn around the outer dots. It is what is drawn
// in rice flour on the threshold each morning, so it sits at the foot of a
// hero the way the thoranam hangs at its head. Built once as a repeating tile
// and painted through a CSS mask, so it takes any colour, including CSS vars.

const KOLAM_ROWS = 3
const KOLAM_PERIOD = KOLAM_ROWS * 2 // one tile, in dot spacings
const KOLAM_PAD = 0.62 // room above and below the dots for the loops
const KOLAM_H = KOLAM_ROWS - 1 + KOLAM_PAD * 2
/** Height of the border in dot spacings, bottom gap included. Use with `KOLAM_UNIT` to clear it. */
export const VAASAL_KOLAM_UNITS = KOLAM_H + 0.5
/** Default dot spacing: scales with the viewport, clamped so the loops stay legible. */
export const KOLAM_UNIT = 'clamp(20px, 2.2vw, 30px)'

const KOLAM_TILE = (() => {
  const n = (v: number) => +v.toFixed(3)
  const X = (x: number) => n(x + 0.5)
  const Y = (y: number) => n(KOLAM_PAD + (KOLAM_ROWS - 1 - y))
  const top = KOLAM_ROWS - 1
  const bulge = 0.5
  let d = ''
  // 2R strands, each a rounded zigzag of period 2R; drawn one period either
  // side of the tile so every piece that crosses it is present.
  for (let k = -KOLAM_PERIOD; k < KOLAM_PERIOD * 2; k++) {
    const x = k + 0.5
    d += `M${X(x)} ${Y(0)}L${X(x + top)} ${Y(top)}`
    d += `C${X(x + top + 0.5)} ${Y(top + bulge)} ${X(x + top + 0.5)} ${Y(top + bulge)} ${X(x + top + 1)} ${Y(top)}`
    d += `L${X(x + top * 2 + 1)} ${Y(0)}`
    d += `C${X(x + top * 2 + 1.5)} ${Y(-bulge)} ${X(x + top * 2 + 1.5)} ${Y(-bulge)} ${X(x + top * 2 + 2)} ${Y(0)}`
  }
  let dots = ''
  for (let i = 0; i < KOLAM_PERIOD; i++) for (let j = 0; j < KOLAM_ROWS; j++) dots += `<circle cx="${X(i)}" cy="${Y(j)}" r="0.075"/>`
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${KOLAM_PERIOD} ${n(KOLAM_H)}" preserveAspectRatio="none">` +
    `<path d="${d}" fill="none" stroke="#000" stroke-width="0.058" stroke-linecap="round" stroke-linejoin="round"/>${dots}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
})()

/**
 * Threshold kolam border, repeated across the full width and centred. Pass
 * positioning classes only. `ground` lays a dark earth fade behind it so the
 * white lines read over any photo; `draw` wipes it in from the middle outward.
 */
export function VaasalKolam({ className = '', color = '#ffffff', opacity = 1, unit = KOLAM_UNIT, ground = false, draw = false }: { className?: string; color?: string; opacity?: number; unit?: string; ground?: boolean; draw?: boolean }) {
  const reduce = useReducedMotion()
  const band = {
    height: `calc(${unit} * ${KOLAM_H})`,
    backgroundColor: color,
    opacity,
    maskImage: KOLAM_TILE,
    WebkitMaskImage: KOLAM_TILE,
    maskRepeat: 'repeat-x',
    WebkitMaskRepeat: 'repeat-x',
    maskPosition: 'center',
    WebkitMaskPosition: 'center',
    maskSize: `calc(${unit} * ${KOLAM_PERIOD}) 100%`,
    WebkitMaskSize: `calc(${unit} * ${KOLAM_PERIOD}) 100%`,
  }
  return (
    <div
      className={className}
      aria-hidden="true"
      style={{
        paddingBottom: `calc(${unit} * 0.5)`,
        paddingTop: ground ? `calc(${unit} * 3)` : undefined,
        background: ground ? 'linear-gradient(to top, #0a0a0b 0%, rgba(10,10,11,0.9) 45%, rgba(10,10,11,0) 100%)' : undefined,
      }}
    >
      {draw && !reduce ? (
        <motion.div style={band} initial={{ clipPath: 'inset(0% 50% 0% 50%)' }} animate={{ clipPath: 'inset(0% 0% 0% 0%)' }} transition={{ duration: 2.6, delay: 0.5, ease: [0.65, 0, 0.35, 1] }} />
      ) : (
        <div style={band} />
      )}
    </div>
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
