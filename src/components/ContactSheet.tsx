import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react'
import { Img } from './ui'
import type { ImgKey } from '../lib/images'
import { useLang } from '../lib/i18n'

/*
 * A photographer's contact sheet laid level across the page between two sections. Each
 * frame starts as an orange film negative and develops into colour as the sheet scrolls
 * into view, left to right; once the keeper has developed it gets circled in red grease
 * pencil. Phones show the first five frames, wider screens nine. Decoration only.
 */

const NEGATIVE = 'invert(1) sepia(1) saturate(2.2) brightness(0.85)'
const POSITIVE = 'invert(0) sepia(0) saturate(1) brightness(1)'
const PENCIL = '#e0453a'

export function ContactSheet({ frames, roll, keeper = 2, className = '' }: { frames: ImgKey[]; roll: string; keeper?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduce = !!useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.9', 'center 0.4'] })
  const shown = frames.slice(0, 9)
  const ta = useLang() === 'ta'
  return (
    <div ref={ref} aria-hidden="true" className={`pointer-events-none relative bg-[#0d0b09] py-8 md:py-12 print:hidden ${className}`}>
      <div className="mx-auto max-w-[1440px] px-5 md:px-8">
        {/* Tamil has no monospace face and reads small, so it takes the sans face a size up. */}
        <div className={`mb-3 flex justify-between text-[#d79a3b]/70 md:mb-4 ${ta ? 'font-sans text-[10.5px] md:text-[11.5px]' : 'font-mono text-[9px] uppercase tracking-[0.2em] md:text-[10px]'}`}>
          <span>{ta ? `மாதிரிப் படங்கள் · சுருள் ${roll}` : `Proof sheet · Roll ${roll}`}</span>
          <span>{ta ? 'TTC பொன் 400' : 'TTC Gold 400'}</span>
        </div>
        <div className="grid grid-cols-5 gap-2 md:grid-cols-9 md:gap-3">
          {shown.map((k, i) => (
            <Frame key={i} k={k} i={i} n={shown.length} progress={scrollYProgress} reduce={reduce} keeper={i === keeper} />
          ))}
        </div>
      </div>
    </div>
  )
}

function Frame({ k, i, n, progress, reduce, keeper }: { k: ImgKey; i: number; n: number; progress: MotionValue<number>; reduce: boolean; keeper: boolean }) {
  // Frames develop in a staggered wave; each takes 40% of the scroll range.
  const start = (i / n) * 0.6
  const end = start + 0.4
  const filter = useTransform(progress, [start, end], [NEGATIVE, POSITIVE])
  const circle = useTransform(progress, [end, Math.min(end + 0.15, 1)], [0, 1])
  return (
    <div className={`relative ${i >= 5 ? 'hidden md:block' : ''}`}>
      <motion.div className="aspect-[3/2] overflow-hidden rounded-[2px] bg-[#1d1813] ring-1 ring-white/10" style={{ filter: reduce ? 'none' : filter }}>
        <Img k={k} w={300} sizes="160px" dark className="h-full w-full" />
      </motion.div>
      <span className={`mt-1.5 block font-mono text-[8px] leading-none tracking-[0.14em] md:text-[9px] ${keeper ? 'text-[#e0453a]' : 'text-[#d79a3b]/60'}`}>
        {String(i + 1).padStart(2, '0')}{i % 2 ? 'A' : ''}{keeper ? '  ✓' : ''}
      </span>
      {keeper && (
        <svg viewBox="0 0 120 90" preserveAspectRatio="none" className="absolute -inset-x-[14%] -top-[18%] h-[136%] w-[128%] overflow-visible">
          <motion.path
            d="M18 20 C40 4 96 4 112 30 C124 56 96 86 58 84 C20 82 2 60 10 38 C14 26 26 16 46 11"
            fill="none"
            stroke={PENCIL}
            strokeWidth={2.5}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            style={{ pathLength: reduce ? 1 : circle }}
          />
        </svg>
      )}
    </div>
  )
}
