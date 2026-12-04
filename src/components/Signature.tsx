import { motion, useReducedMotion } from 'motion/react'
import { useLang } from '../lib/i18n'

/**
 * A name signed by hand: the pen traces the letters' outline stroke by stroke, then the
 * ink fills in, with a flourish under it. English signs in a signature script, Tamil in
 * Arima (loaded with the site's fonts). `on` signs it; turning it off rubs it out, so it
 * signs again next time.
 */
export function Signature({ text, on = true, className = '', color = 'currentColor' }: { text: string; on?: boolean; className?: string; color?: string }) {
  const lang = useLang()
  const reduce = useReducedMotion()
  const ta = lang === 'ta'
  const font = ta ? "'Arima', serif" : "'Mrs Saint Delafield', cursive"
  const size = ta ? 30 : 54
  // The outline is far shorter than this; a long dash means the whole name draws in one pass.
  const dash = 2400
  const write = reduce
    ? { initial: false as const, animate: { strokeDashoffset: 0, fillOpacity: on ? 1 : 0 } }
    : {
        initial: { strokeDashoffset: dash, fillOpacity: 0 },
        animate: on
          ? { strokeDashoffset: 0, fillOpacity: 1, transition: { strokeDashoffset: { duration: 2.2, ease: [0.45, 0.05, 0.3, 1] }, fillOpacity: { duration: 0.8, delay: 1.5 } } }
          : { strokeDashoffset: dash, fillOpacity: 0, transition: { duration: 0.3 } },
      }
  return (
    <svg className={`block h-[64px] w-full overflow-visible ${className}`} viewBox="0 0 400 64" preserveAspectRatio="xMinYMid meet" role="img" aria-label={text}>
      <motion.text
        key={text}
        x="4"
        y={ta ? 40 : 46}
        fontFamily={font}
        fontSize={size}
        fill={color}
        stroke={color}
        strokeWidth={ta ? 0.7 : 0.9}
        strokeDasharray={dash}
        {...write}
      >
        {text}
      </motion.text>
      {/* The flourish under the name. */}
      <motion.path
        d="M6 56 C 60 50, 120 60, 190 52 S 300 46, 330 54"
        fill="none"
        stroke={color}
        strokeWidth={1.2}
        strokeLinecap="round"
        initial={reduce ? false : { pathLength: 0, opacity: 0 }}
        animate={on ? { pathLength: 1, opacity: 0.8, transition: { duration: 0.9, delay: reduce ? 0 : 1.9, ease: 'easeOut' } } : { pathLength: 0, opacity: 0, transition: { duration: 0.2 } }}
      />
    </svg>
  )
}
