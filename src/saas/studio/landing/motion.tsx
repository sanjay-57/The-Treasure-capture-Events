import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { useLocation } from 'react-router'
import { useLenis } from 'lenis/react'

/** The one curve of the Shotcut skin (plan 3.3). */
export const EASE = [0.16, 1, 0.3, 1] as const

/** How long each open row stays before autoplay opens the next (the crimson line fills over it). */
export const HOLD = 10000

/** Seconds for one beat inside a demo (pops, hearts, chips), and for row open/close and the stage cross-fade. */
export const BEAT = 0.8

/**
 * The slow ambient loop a demo settles into after its beats, so nothing sits
 * dead during the hold. Transform/opacity only. A breathing loop is a sine, not
 * the one curve: mirrored, the expo-out curve reads as a twitch.
 */
export const BREATHE = { duration: 2.6, ease: 'easeInOut', repeat: Infinity, repeatType: 'mirror' } as const
/** A one-way sweep (shimmer, a dot travelling a line) on the one curve, with a rest between passes. */
export const SWEEP = { duration: 1.8, ease: EASE, repeat: Infinity, repeatDelay: 1.2 } as const

export const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`

export function usePageVisible() {
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden)
  useEffect(() => {
    const on = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])
  return visible
}

/**
 * A demo's own little film. While it is active it walks through its phases
 * (each `at` is when the next phase starts, in ms); at rest it shows the last one,
 * which is also what reduced motion sees.
 */
export function usePhase(active: boolean, at: readonly number[]) {
  const [phase, setPhase] = useState(at.length)
  useEffect(() => {
    if (!active) {
      setPhase(at.length)
      return
    }
    setPhase(0)
    const ids = at.map((ms, i) => window.setTimeout(() => setPhase(i + 1), ms))
    return () => ids.forEach(id => window.clearTimeout(id))
  }, [active, at])
  return phase
}

export const Pop = ({ show, children, className = '', delay = 0 }: { show: boolean; children: ReactNode; className?: string; delay?: number }) => (
  <motion.div initial={false} animate={show ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }} transition={{ duration: BEAT, ease: EASE, delay }} className={className}>
    {children}
  </motion.div>
)

/** Smooth-scroll to an id on the page (Lenis when it runs, the browser otherwise). */
export function scrollToId(id: string, lenis?: { scrollTo: (el: HTMLElement, o?: { offset?: number }) => void } | null) {
  const el = document.getElementById(id)
  if (!el) return false
  if (lenis) lenis.scrollTo(el, { offset: -112 })
  else el.scrollIntoView({ behavior: 'smooth' })
  return true
}

/**
 * Arriving on /studio#tools or #pricing (from a tool page's header): scroll to
 * the hash once the page has rendered, and again whenever the hash changes.
 */
export function useHashScroll() {
  const { hash } = useLocation()
  const lenis = useLenis()
  useEffect(() => {
    const id = decodeURIComponent(hash.replace(/^#/, ''))
    if (!id) return
    // Wait a frame so the sections exist and layout has settled.
    const raf = window.requestAnimationFrame(() => {
      window.setTimeout(() => scrollToId(id, lenis), 60)
    })
    return () => window.cancelAnimationFrame(raf)
  }, [hash, lenis])
}
