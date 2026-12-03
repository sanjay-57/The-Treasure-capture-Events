import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform, type Variants } from 'motion/react'
import { EASE } from './motion'

/*
 * The studio's own motion vocabulary, taken from the camera and the darkroom: ink that
 * writes, focus that racks, gold foil that catches the light, prints that develop,
 * an aperture that opens, a light leak across a frame. Everything works with Tamil:
 * text is never split into letters (that would break its conjuncts), only into words
 * or swept with a mask. With reduced motion each falls back to a plain fade.
 */

type Tag = 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'div'

const viewport = { once: true, margin: '0px 0px -10% 0px' } as const

// ─── Text ────────────────────────────────────────────────────────────────────

/**
 * Ink-write: each line is uncovered left to right behind a feathered mask, like a pen
 * stroke drying on paper. `immediate` plays on mount (for page heroes).
 */
export function InkText({ text, as = 'h2', className = '', delay = 0, duration = 1.5, stagger = 0.22, immediate = false }: {
  text: string
  as?: Tag
  className?: string
  delay?: number
  duration?: number
  stagger?: number
  immediate?: boolean
}) {
  const reduce = useReducedMotion()
  const M = motion[as]
  const lines = text.split('\n')
  const line: Variants = reduce
    ? { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.5 } } }
    : {
        hidden: { maskPosition: '100% 0%', y: 6 },
        show: (i: number) => ({
          maskPosition: '0% 0%',
          y: 0,
          transition: { duration, delay: delay + i * stagger, ease: [0.45, 0.05, 0.25, 1] },
        }),
      }
  const trigger = immediate ? { animate: 'show' } : { whileInView: 'show', viewport }
  return (
    <M className={className} initial="hidden" {...trigger} aria-label={text.replace(/\n/g, ' ')}>
      {lines.map((l, i) => (
        <motion.span key={i} custom={i} variants={line} className="block pb-[0.1em]" style={reduce ? undefined : INK_MASK} aria-hidden="true">
          {l}
        </motion.span>
      ))}
    </M>
  )
}

/** A feathered edge that, slid from 100% to 0%, uncovers its element left to right. */
const INK_MASK: CSSProperties = {
  maskImage: 'linear-gradient(90deg, #000 0 42%, transparent 58% 100%)',
  WebkitMaskImage: 'linear-gradient(90deg, #000 0 42%, transparent 58% 100%)',
  maskSize: '260% 100%',
  WebkitMaskSize: '260% 100%',
  maskRepeat: 'no-repeat',
  WebkitMaskRepeat: 'no-repeat',
}

/** Ink-write for any content (a quote with coloured marks, a heading with a link). */
export function InkReveal({ children, className = '', delay = 0, duration = 1.8 }: { children: ReactNode; className?: string; delay?: number; duration?: number }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={className}
      style={reduce ? undefined : INK_MASK}
      initial={reduce ? { opacity: 0 } : { maskPosition: '100% 0%' }}
      whileInView={reduce ? { opacity: 1 } : { maskPosition: '0% 0%' }}
      viewport={viewport}
      transition={{ duration: reduce ? 0.5 : duration, delay, ease: [0.45, 0.05, 0.25, 1] }}
    >
      {children}
    </motion.div>
  )
}

/**
 * Focus-pull: words arrive soft and slightly large, then rack sharp one after another,
 * as a lens finds its subject.
 */
export function FocusText({ text, as = 'h2', className = '', delay = 0, stagger = 0.07, immediate = false }: {
  text: string
  as?: Tag
  className?: string
  delay?: number
  stagger?: number
  immediate?: boolean
}) {
  const reduce = useReducedMotion()
  const M = motion[as]
  const container: Variants = { hidden: {}, show: { transition: { staggerChildren: stagger, delayChildren: delay } } }
  const word: Variants = reduce
    ? { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.5 } } }
    : {
        hidden: { opacity: 0, scale: 1.05, filter: 'blur(12px)' },
        show: { opacity: 1, scale: 1, filter: 'blur(0px)', transition: { duration: 1.1, ease: EASE }, transitionEnd: { filter: 'none' } },
      }
  const trigger = immediate ? { animate: 'show' } : { whileInView: 'show', viewport }
  return (
    <M className={className} initial="hidden" {...trigger} variants={container} aria-label={text.replace(/\n/g, ' ')}>
      {text.split('\n').map((l, li) => (
        <span key={li} className="block" aria-hidden="true">
          {l.split(' ').map((w, wi, all) => (
            <motion.span key={wi} variants={word} className="inline-block will-change-[filter,transform]">
              {w}
              {wi < all.length - 1 ? ' ' : ''}
            </motion.span>
          ))}
        </span>
      ))}
    </M>
  )
}

/**
 * Gold foil: the words take a pass of light across them when they come into view, and
 * again on hover, like a foil-stamped card tilted under a lamp. Inherits the text colour.
 */
export function FoilText({ children, className = '', delay = 0.2, sheen = '#f6e2b0' }: { children: ReactNode; className?: string; delay?: number; sheen?: string }) {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, viewport)
  const pos = useMotionValue(100)
  const bg = useTransform(pos, p => `${p}% 0%`)
  const sweep = () => animate(pos, [100, 0], { duration: 1.6, ease: [0.4, 0, 0.2, 1] })
  useEffect(() => {
    if (!inView || reduce) return
    const id = setTimeout(sweep, delay * 1000)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, reduce, delay])
  if (reduce) return <span className={className}>{children}</span>
  return (
    <motion.span
      ref={ref}
      onHoverStart={sweep}
      className={`bg-clip-text [-webkit-text-fill-color:transparent] ${className}`}
      style={{
        backgroundImage: `linear-gradient(105deg, currentColor 0 40%, ${sheen} 48%, #fffaf0 50%, ${sheen} 52%, currentColor 60% 100%)`,
        backgroundSize: '300% 100%',
        backgroundRepeat: 'no-repeat',
        backgroundPosition: bg,
      }}
    >
      {children}
    </motion.span>
  )
}

/**
 * A gold thread drawn across the page with a knot at its middle: the thread of the thali,
 * used as a rule under headings and between sections.
 */
export function ThreadRule({ className = '', delay = 0, color = 'var(--color-gold-bright)', immediate = false }: { className?: string; delay?: number; color?: string; immediate?: boolean }) {
  const reduce = useReducedMotion()
  const draw: Variants = reduce
    ? { hidden: { opacity: 0 }, show: { opacity: 1 } }
    : {
        hidden: { pathLength: 0, opacity: 0 },
        show: { pathLength: 1, opacity: 1, transition: { pathLength: { duration: 1.8, delay, ease: [0.6, 0, 0.2, 1] as const }, opacity: { duration: 0.2, delay } } },
      }
  const bead: Variants = { hidden: { scale: 0, opacity: 0 }, show: { scale: 1, opacity: 1, transition: { delay: delay + (reduce ? 0 : 1.5), duration: 0.5, ease: EASE } } }
  const trigger = immediate ? { animate: 'show' } : { whileInView: 'show', viewport }
  return (
    <motion.svg viewBox="0 0 240 18" className={`h-[18px] w-[200px] overflow-visible ${className}`} initial="hidden" {...trigger} aria-hidden="true">
      <motion.path
        d="M4 9 C 40 5, 76 13, 108 9 C 114 8, 118 3, 114 1.5 C 109 0, 106 6, 112 9.5 C 117 12.5, 125 12.5, 128 8 C 131 3.5, 126 1, 123 4 C 120 7.5, 126 10, 132 9 C 164 5, 200 13, 236 9"
        fill="none"
        stroke={color}
        strokeWidth={1.4}
        strokeLinecap="round"
        variants={draw}
      />
      <motion.circle cx="4" cy="9" r="2.2" fill={color} variants={bead} />
      <motion.circle cx="236" cy="9" r="2.2" fill={color} variants={bead} />
    </motion.svg>
  )
}

// ─── Images ──────────────────────────────────────────────────────────────────

/**
 * Develop: the photograph comes up in the tray under a red safelight, from a dim
 * ruby-tinted latent image to full colour.
 */
export function DevelopImage({ children, className = '', delay = 0, duration = 2.2 }: { children: ReactNode; className?: string; delay?: number; duration?: number }) {
  const reduce = useReducedMotion()
  if (reduce) return <div className={className}>{children}</div>
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <motion.div
        className="h-full w-full"
        initial={{ filter: 'grayscale(1) brightness(0.32) contrast(1.35)', scale: 1.06 }}
        whileInView={{ filter: 'grayscale(0) brightness(1) contrast(1)', scale: 1 }}
        viewport={viewport}
        transition={{ duration, delay, ease: [0.3, 0, 0.2, 1] }}
      >
        {children}
      </motion.div>
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[#8c0a26] mix-blend-multiply"
        initial={{ opacity: 0.85 }}
        whileInView={{ opacity: 0 }}
        viewport={viewport}
        transition={{ duration: duration * 0.9, delay: delay + 0.15, ease: [0.4, 0, 0.2, 1] }}
      />
    </div>
  )
}

/** Regular heptagon of radius k% around the centre, turned by `turn` radians. */
function heptagon(k: number, turn: number) {
  const pts: string[] = []
  for (let i = 0; i < 7; i++) {
    const a = turn + (i * 2 * Math.PI) / 7
    pts.push(`${(50 + k * Math.cos(a)).toFixed(2)}% ${(50 + k * Math.sin(a)).toFixed(2)}%`)
  }
  return `polygon(${pts.join(', ')})`
}

/** Aperture: the frame opens from a point through a turning seven-bladed iris. */
export function ApertureImage({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '0px 0px -8% 0px' })
  const k = useMotionValue(0)
  const clip = useTransform(k, v => (v >= 82 ? 'none' : heptagon(v, -0.6 + v / 70)))
  useEffect(() => {
    if (!inView || reduce) return
    const a = animate(k, 82, { duration: 1.4, delay, ease: [0.65, 0, 0.2, 1] })
    return () => a.stop()
  }, [inView, reduce, delay, k])
  if (reduce) return <div className={className}>{children}</div>
  return (
    <div ref={ref} className={`overflow-hidden ${className}`}>
      <motion.div className="h-full w-full" style={{ clipPath: clip }}>
        <motion.div
          className="h-full w-full"
          initial={{ scale: 1.2 }}
          animate={inView ? { scale: 1 } : undefined}
          transition={{ duration: 1.9, delay, ease: EASE }}
        >
          {children}
        </motion.div>
      </motion.div>
    </div>
  )
}

/**
 * Print: a photograph laid down on the table in a white border, settling at a slight
 * angle, its image coming up from washed-out to full like an instant print.
 */
export function PrintImage({ children, className = '', tilt = -2, delay = 0, caption }: { children: ReactNode; className?: string; tilt?: number; delay?: number; caption?: ReactNode }) {
  const reduce = useReducedMotion()
  return (
    <motion.figure
      className={`bg-[#fbf8f2] p-2.5 pb-3 shadow-[0_30px_60px_-28px_rgba(0,0,0,0.55),0_2px_6px_rgba(0,0,0,0.12)] md:p-3 md:pb-4 ${className}`}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 60, rotate: tilt - 8, scale: 0.94 }}
      whileInView={{ opacity: 1, y: 0, rotate: tilt, scale: 1 }}
      viewport={viewport}
      transition={reduce ? { duration: 0.5 } : { type: 'spring', stiffness: 70, damping: 15, delay }}
    >
      <div className="overflow-hidden">
        <motion.div
          className="h-full w-full"
          initial={reduce ? {} : { filter: 'grayscale(0.7) brightness(1.75) contrast(0.55)' }}
          whileInView={{ filter: 'grayscale(0) brightness(1) contrast(1)' }}
          viewport={viewport}
          transition={{ duration: 2.6, delay: delay + 0.4, ease: [0.3, 0, 0.2, 1] }}
        >
          {children}
        </motion.div>
      </div>
      {caption && <figcaption className="mt-2.5 text-center font-display text-[15px] italic text-[#3a2a22]/75">{caption}</figcaption>}
    </motion.figure>
  )
}

/**
 * Light leak: a warm flare drifts across a frame once when it comes into view. Place it
 * inside a positioned, overflow-hidden image box.
 */
export function LightLeak({ delay = 0.3, className = '' }: { delay?: number; className?: string }) {
  const reduce = useReducedMotion()
  if (reduce) return null
  return (
    <motion.div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-y-[-20%] left-0 w-[70%] mix-blend-screen ${className}`}
      style={{ background: 'radial-gradient(closest-side, rgba(255,186,110,0.55), rgba(244,24,79,0.25) 55%, transparent 75%)', filter: 'blur(12px)' }}
      initial={{ x: '-110%', opacity: 0 }}
      whileInView={{ x: ['-110%', '170%'], opacity: [0, 1, 1, 0] }}
      viewport={viewport}
      transition={{ duration: 2.4, delay, ease: [0.45, 0, 0.3, 1], opacity: { duration: 2.4, delay, times: [0, 0.2, 0.75, 1] } }}
    />
  )
}
