import { useEffect, useState, type ReactNode } from 'react'
import { motion, useReducedMotion, useScroll, useSpring, useTransform, useVelocity, type MotionValue } from 'motion/react'
import { LangImg } from './ui'
import type { Bi } from '../lib/i18n'
import type { ImgKey } from '../lib/images'

/*
 * Prints pegged on a line, like a darkroom drying line. Each print hangs from a wooden
 * peg on a sagging thread and swings as the page scrolls: the faster the scroll, the
 * wider the swing, and the prints settle back with a little overshoot when it stops.
 * Four to a line on wide screens, two on phones. Reduced motion: still, at a slight tilt.
 */

export interface Print { pair: Bi<ImgKey>; cap: string }

/** The thread: a quadratic sag across the row, in a 100 × 40 box. */
const SAG = 34
const ENDS = 6
const threadY = (t: number) => (1 - t) ** 2 * ENDS + 2 * (1 - t) * t * SAG + t ** 2 * ENDS
/** Each print's resting tilt, in degrees: varied so the line looks hung by hand. */
const TILT = [-3, 2.2, -1.6, 3.2, -2.4, 1.8]

function useWide() {
  const [wide, setWide] = useState(() => typeof window === 'undefined' || window.matchMedia('(min-width: 768px)').matches)
  useEffect(() => {
    const m = window.matchMedia('(min-width: 768px)')
    const on = () => setWide(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return wide
}

function Hung({ p, i, n, swing }: { p: Print; i: number; n: number; swing: MotionValue<number> }) {
  const reduce = useReducedMotion()
  const t = (i + 0.5) / n
  // Neighbours swing a little out of step, and the middle of the line swings most.
  const amount = (i % 2 ? 1 : -0.8) * (0.7 + 0.6 * Math.sin(Math.PI * t))
  const rotate = useTransform(swing, v => TILT[i % TILT.length] + v * amount)
  return (
    <div className="absolute top-0" style={{ left: `${t * 100}%`, width: `${88 / n}%`, transform: 'translateX(-50%)' }}>
      <motion.figure
        className="relative origin-top"
        style={{ rotate: reduce ? TILT[i % TILT.length] : rotate }}
        initial={reduce ? false : { y: -60, opacity: 0, rotate: TILT[i % TILT.length] * 4 }}
        whileInView={{ y: 0, opacity: 1 }}
        viewport={{ once: true, margin: '0px 0px -10% 0px' }}
        transition={{ type: 'spring', stiffness: 120, damping: 11, delay: i * 0.12 }}
      >
        {/* The peg, clipped over the top edge of the print. */}
        <span aria-hidden="true" className="absolute left-1/2 top-0 z-10 h-6 w-[11px] -translate-x-1/2 -translate-y-3 rounded-[3px] bg-gradient-to-b from-[#c99b62] to-[#9a6c3a] shadow-[0_2px_4px_rgba(0,0,0,0.35)]">
          <span className="absolute inset-x-0 top-[9px] h-px bg-black/25" />
        </span>
        <div className="rounded-[3px] bg-[#fbf8f2] p-2 pb-0 shadow-[0_18px_30px_-14px_rgba(0,0,0,0.55)] md:p-2.5 md:pb-0">
          <div className="relative aspect-[4/5] overflow-hidden bg-[#1a1714]">
            <LangImg pair={p.pair} className="h-full w-full" w={700} sizes="(min-width:768px) 22vw, 44vw" />
          </div>
          <figcaption className="px-0.5 py-2.5 font-display text-[13px] italic leading-tight text-[#3a302a] md:py-3.5 md:text-[16px]">{p.cap}</figcaption>
        </div>
      </motion.figure>
    </div>
  )
}

function Line({ prints, offset, n, swing }: { prints: Print[]; offset: number; n: number; swing: MotionValue<number> }) {
  return (
    // Room for the sag plus the tallest print (88/n % wide, 4:5, with its border and caption).
    <div className="relative" style={{ paddingBottom: n === 4 ? 'calc(34% + 110px)' : 'calc(66% + 84px)' }}>
      <svg aria-hidden="true" className="absolute inset-x-0 top-0 h-16 w-full overflow-visible md:h-24" viewBox="0 0 100 40" preserveAspectRatio="none">
        <path d={`M0 ${ENDS} Q50 ${2 * SAG - ENDS} 100 ${ENDS}`} fill="none" stroke="currentColor" strokeWidth={1.2} vectorEffect="non-scaling-stroke" className="text-ink/35" />
      </svg>
      {prints.map((p, k) => (
        <PegAt key={k} t={(k + 0.5) / n}>
          <Hung p={p} i={offset + k} n={n} swing={swing} />
        </PegAt>
      ))}
    </div>
  )
}

/** Sets where the thread is at this print's x, so the peg sits on the thread. */
function PegAt({ t, children }: { t: number; children: ReactNode }) {
  // The thread's box is h-16 (64px) on phones and h-24 (96px) on wide screens.
  const frac = threadY(t) / 40
  return <div className="absolute inset-x-0 top-0 [--h:64px] md:[--h:96px]" style={{ transform: `translateY(calc(var(--h) * ${frac.toFixed(3)}))` }}>{children}</div>
}

export function PhotoLine({ prints }: { prints: Print[] }) {
  const wide = useWide()
  const n = wide ? 4 : 2
  const { scrollY } = useScroll()
  const velocity = useVelocity(scrollY)
  // Scroll speed in px/s → degrees of swing, smoothed by a loose spring so the prints overshoot and settle.
  const target = useTransform(velocity, v => Math.max(-9, Math.min(9, v / 140)))
  const swing = useSpring(target, { stiffness: 60, damping: 7, mass: 0.8 })
  const lines: Print[][] = []
  for (let i = 0; i < prints.length; i += n) lines.push(prints.slice(i, i + n))
  return (
    <div className="space-y-6 md:space-y-10">
      {lines.map((l, k) => <Line key={k} prints={l} offset={k * n} n={n} swing={swing} />)}
    </div>
  )
}
