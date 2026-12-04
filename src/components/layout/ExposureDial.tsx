import { useState } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { useLenis } from 'lenis/react'
import { useLang } from '../../lib/i18n'

/*
 * Scroll progress as a camera's aperture dial, in the corner on wide screens. The ring
 * of f-stops turns past a ruby index mark as the page scrolls, stopping down from f/1.4
 * at the top to f/22 at the foot, and the stop under the mark reads out in the middle.
 * Tap it to go back to the top. Phones keep the thin bar along the top instead.
 */

const STOPS = ['1.4', '2', '2.8', '4', '5.6', '8', '11', '16', '22']
const STEP = 32
/** The ring turns this far from top to bottom of the page: one step per stop. */
const TRAVEL = STEP * (STOPS.length - 1)

const label = { en: 'Back to the top', ta: 'மேலே செல்ல' }

export function ExposureDial() {
  const lang = useLang()
  const lenis = useLenis()
  const reduce = useReducedMotion()
  const { scrollY, scrollYProgress } = useScroll()
  const p = useSpring(scrollYProgress, { stiffness: 120, damping: 26, restDelta: 0.001 })
  const rotate = useTransform(p, v => -v * TRAVEL)
  const [stop, setStop] = useState(STOPS[0])
  const [show, setShow] = useState(false)
  useMotionValueEvent(p, 'change', v => setStop(STOPS[Math.round(v * (STOPS.length - 1))]))
  useMotionValueEvent(scrollY, 'change', y => setShow(y > 200))

  const top = () => {
    if (lenis) lenis.scrollTo(0, { duration: 1.4 })
    else window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
  }

  return (
    <AnimatePresence>
      {show && (
        <motion.button
          type="button"
          onClick={top}
          aria-label={label[lang]}
          title={label[lang]}
          initial={{ opacity: 0, scale: 0.8, rotate: -30 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          exit={{ opacity: 0, scale: 0.8 }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
          className="group fixed bottom-6 right-6 z-40 hidden h-[68px] w-[68px] cursor-pointer rounded-full shadow-[0_14px_30px_-12px_rgba(0,0,0,0.6)] md:block print:hidden"
        >
          <svg viewBox="0 0 68 68" className="h-full w-full" aria-hidden="true">
            <circle cx="34" cy="34" r="33" fill="#141215" stroke="#b98a2f" strokeOpacity="0.55" />
            {/* The ring: knurled edge, tick marks and the f-stops, turning together. */}
            <motion.g style={{ rotate, originX: '34px', originY: '34px' }}>
              {Array.from({ length: 72 }, (_, i) => (
                <line key={i} x1="34" y1="2.5" x2="34" y2={i % 2 ? 4.5 : 5.5} stroke="#b98a2f" strokeOpacity="0.45" strokeWidth="0.8" transform={`rotate(${i * 5} 34 34)`} />
              ))}
              {STOPS.map((s, i) => (
                <g key={s} transform={`rotate(${i * STEP} 34 34)`}>
                  <line x1="34" y1="7.5" x2="34" y2="10.5" stroke="#e8c374" strokeWidth="1" />
                  <text x="34" y="17" textAnchor="middle" fontSize="5.6" fontFamily="Inter, sans-serif" fill="#e8c374" fillOpacity="0.85">{s}</text>
                </g>
              ))}
            </motion.g>
            {/* The fixed index mark, and the readout. */}
            <path d="M34 1 l2.6 4.4 h-5.2 z" fill="var(--color-ruby-bright, #e0315a)" />
            <circle cx="34" cy="38" r="13.5" fill="#0b0a0c" stroke="#ffffff" strokeOpacity="0.08" />
            <text x="34" y="36" textAnchor="middle" fontSize="4.6" fontFamily="Inter, sans-serif" letterSpacing="0.6" fill="#ffffff" fillOpacity="0.45">f/</text>
            <text x="34" y="44.5" textAnchor="middle" fontSize="9" fontFamily="'Cormorant Garamond', serif" fontWeight="600" fill="#ffffff">{stop}</text>
          </svg>
          {/* On hover the readout gives way to an arrow up. */}
          <span className="pointer-events-none absolute left-1/2 top-[56%] flex h-[27px] w-[27px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#0b0a0c] text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" /></svg>
          </span>
        </motion.button>
      )}
    </AnimatePresence>
  )
}
