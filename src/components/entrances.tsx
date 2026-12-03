import { useState, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { entryDelay } from '../lib/transition'
import { EASE } from './motion'

/*
 * Page entries: the first few seconds of a page, played over its hero, each a moment
 * from a shoot. They never block the page (no clicks are swallowed, the text is
 * readable throughout) and wait for the page transition to open before they start.
 *
 *   Viewfinder   Home         focus brackets close on the subject, focus locks, the shutter fires
 *   Darkroom     About        the hero comes up in the developing tray under the safelight
 *   LightSweep   Services     a studio light comes on and sweeps across the set
 *   Exposure     Gallery      the contact-sheet wall is exposed strip by strip
 *
 * Each is in two parts: a wrapper for the hero image (`*Image`) and an overlay that
 * sits above the image and below the hero's text.
 */

/** Seconds to wait, fixed at mount so re-renders don't restart the entry. */
export function useEntry() {
  const reduce = useReducedMotion()
  const [delay] = useState(entryDelay)
  return { reduce: !!reduce, delay }
}

// ─── Viewfinder (Home) ───────────────────────────────────────────────────────

/** The hero photograph racks from soft to sharp as the camera finds focus. */
export function ViewfinderImage({ children }: { children: ReactNode }) {
  const { reduce, delay } = useEntry()
  if (reduce) return <>{children}</>
  return (
    <motion.div
      className="h-full w-full"
      initial={{ filter: 'blur(18px) brightness(0.7)', scale: 1.08 }}
      animate={{ filter: 'blur(0px) brightness(1)', scale: 1, transitionEnd: { filter: 'none' } }}
      transition={{ delay: delay + 0.25, duration: 1.5, ease: [0.5, 0, 0.15, 1] }}
      style={{ willChange: 'filter, transform' }}
    >
      {children}
    </motion.div>
  )
}

const corner = 'absolute h-7 w-7 border-white/85 md:h-10 md:w-10'

export function Viewfinder() {
  const { reduce, delay } = useEntry()
  if (reduce) return null
  const d = delay
  const frame = {
    initial: { inset: '30% 26%', opacity: 0 },
    animate: { inset: ['30% 26%', '30% 26%', '6% 4%'], opacity: [0, 1, 1, 0] },
    transition: { delay: d, duration: 2.3, times: [0, 0.12, 0.62, 1], ease: EASE, opacity: { delay: d, duration: 2.3, times: [0, 0.1, 0.72, 1] } },
  }
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[6]">
      {/* Frame corners: they hold on the subject, then open out to the edges. */}
      <motion.div className="absolute" {...frame}>
        <span className={`${corner} left-0 top-0 border-l-2 border-t-2`} />
        <span className={`${corner} right-0 top-0 border-r-2 border-t-2`} />
        <span className={`${corner} bottom-0 left-0 border-b-2 border-l-2`} />
        <span className={`${corner} bottom-0 right-0 border-b-2 border-r-2`} />
      </motion.div>
      {/* Focus point: hunts twice, then locks in gold. */}
      <motion.span
        className="absolute left-1/2 top-1/2 h-12 w-16 -translate-x-1/2 -translate-y-1/2 border md:h-16 md:w-24"
        initial={{ opacity: 0, scale: 1.5, borderColor: 'rgba(255,255,255,0.9)' }}
        animate={{ opacity: [0, 1, 0.4, 1, 1, 0], scale: [1.5, 1, 1.12, 1, 1, 0.96], borderColor: ['rgba(255,255,255,0.9)', 'rgba(255,255,255,0.9)', 'rgba(255,255,255,0.9)', 'rgba(217,178,106,1)', 'rgba(217,178,106,1)', 'rgba(217,178,106,1)'] }}
        transition={{ delay: d + 0.15, duration: 1.55, times: [0, 0.22, 0.42, 0.6, 0.85, 1], ease: 'easeOut' }}
      />
      {/* Exposure readout. */}
      <motion.div
        className="absolute left-1/2 top-[calc(50%+3.2rem)] flex -translate-x-1/2 gap-4 font-mono text-[10px] tracking-[0.25em] text-white/75 md:top-[calc(50%+4.4rem)] md:text-[11px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 1, 0] }}
        transition={{ delay: d + 0.2, duration: 1.6, times: [0, 0.2, 0.75, 1] }}
      >
        <span>1/250</span><span>f/1.8</span><span>ISO 200</span>
      </motion.div>
      {/* The shutter fires. */}
      <motion.div
        className="absolute inset-0 bg-white"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.55, 0] }}
        transition={{ delay: d + 1.45, duration: 0.5, times: [0, 0.12, 1], ease: 'easeOut' }}
      />
    </div>
  )
}

// ─── Darkroom (About) ────────────────────────────────────────────────────────

/** The hero image comes up from a dim latent image to full tone. */
export function DarkroomImage({ children }: { children: ReactNode }) {
  const { reduce, delay } = useEntry()
  if (reduce) return <>{children}</>
  return (
    <motion.div
      className="h-full w-full"
      initial={{ filter: 'grayscale(1) brightness(0.18) contrast(1.5)' }}
      animate={{ filter: 'grayscale(0) brightness(1) contrast(1)', transitionEnd: { filter: 'none' } }}
      transition={{ delay: delay + 0.3, duration: 2.6, ease: [0.35, 0, 0.2, 1] }}
    >
      {children}
    </motion.div>
  )
}

export function Darkroom() {
  const { reduce, delay } = useEntry()
  if (reduce) return null
  // Siblings in the hero's own stacking context, not wrapped: a wrapper with a z-index
  // would isolate the blend and the safelight would show as flat red.
  return (
    <>
      {/* Safelight. */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[#a10c2c] mix-blend-multiply"
        initial={{ opacity: 0.9 }}
        animate={{ opacity: 0 }}
        transition={{ delay: delay + 0.6, duration: 2.4, ease: [0.4, 0, 0.2, 1] }}
      />
      {/* The developer washing over the paper as the tray is rocked. */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -z-10 h-[45%] bg-gradient-to-b from-transparent via-white/[0.09] to-transparent"
        initial={{ top: '-45%' }}
        animate={{ top: ['-45%', '100%', '-45%'] }}
        transition={{ delay: delay + 0.1, duration: 2.8, times: [0, 0.55, 1], ease: 'easeInOut' }}
      />
    </>
  )
}

// ─── Light sweep (Services) ──────────────────────────────────────────────────

export function LightSweep() {
  const { reduce, delay } = useEntry()
  if (reduce) return null
  const mask = 'linear-gradient(90deg, transparent 0 38%, #000 62% 100%)'
  return (
    <>
      {/* The set in the dark, uncovered as the light travels across it. */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-ink"
        style={{ maskImage: mask, WebkitMaskImage: mask, maskSize: '260% 100%', WebkitMaskSize: '260% 100%', maskRepeat: 'no-repeat', WebkitMaskRepeat: 'no-repeat' }}
        initial={{ maskPosition: '100% 0%' }}
        animate={{ maskPosition: '0% 0%' }}
        transition={{ delay: delay + 0.15, duration: 2, ease: [0.55, 0, 0.25, 1] }}
      />
      {/* The beam itself, riding the edge of the light. */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 -z-10 w-[38%] mix-blend-screen"
        style={{ background: 'linear-gradient(90deg, transparent, rgba(255,214,160,0.28) 45%, rgba(255,236,206,0.42) 50%, rgba(255,214,160,0.28) 55%, transparent)', filter: 'blur(6px)' }}
        initial={{ left: '-40%', opacity: 0 }}
        animate={{ left: ['-40%', '105%'], opacity: [0, 1, 1, 0] }}
        transition={{ delay: delay + 0.15, duration: 2, ease: [0.55, 0, 0.25, 1], opacity: { delay: delay + 0.15, duration: 2, times: [0, 0.15, 0.8, 1] } }}
      />
    </>
  )
}

// ─── Exposure (Gallery) ──────────────────────────────────────────────────────

/** Six dark strips over the photo wall lift one after another, alternating up and down. */
export function Exposure({ strips = 6 }: { strips?: number }) {
  const { reduce, delay } = useEntry()
  if (reduce) return null
  const order = [2, 3, 1, 4, 0, 5]
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] flex">
      {Array.from({ length: strips }, (_, i) => (
        <motion.div
          key={i}
          className="h-full flex-1 bg-ink"
          style={{ transformOrigin: i % 2 ? '50% 100%' : '50% 0%' }}
          initial={{ scaleY: 1 }}
          animate={{ scaleY: 0 }}
          transition={{ delay: delay + 0.1 + order.indexOf(i % 6) * 0.11, duration: 1.1, ease: [0.7, 0, 0.2, 1] }}
        />
      ))}
    </div>
  )
}
