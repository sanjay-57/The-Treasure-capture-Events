import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { Img } from './ui'
import type { ImgKey } from '../lib/images'

/*
 * A strip of 35mm film laid across the page between two sections: sprocket holes along
 * both edges, the frames of a roll in between, and the edge printing a lab would leave
 * (stock, frame numbers). It runs slightly askew and drifts sideways as the page scrolls,
 * as if being pulled through a viewer. Decoration only: aria-hidden.
 */

const STOCK = 'TTC GOLD 400'

export function FilmStrip({ frames, reverse = false, className = '' }: { frames: ImgKey[]; reverse?: boolean; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const x = useTransform(scrollYProgress, [0, 1], reverse ? ['-22%', '0%'] : ['0%', '-22%'])
  // Twice the frames, so the strip never runs out while it drifts.
  const roll = [...frames, ...frames]
  return (
    <div ref={ref} aria-hidden="true" className={`pointer-events-none relative overflow-hidden py-6 md:py-10 print:hidden ${className}`}>
      <div className="-mx-[4%] -rotate-[1.4deg]">
        <motion.div className="film-strip flex w-max gap-[6px] bg-[#0d0b09] px-2 py-[30px] md:gap-2 md:py-[38px]" style={{ x: reduce ? 0 : x }}>
          {roll.map((k, i) => (
            <div key={i} className="relative">
              <div className="h-[64px] w-[96px] overflow-hidden rounded-[2px] bg-[#1d1813] md:h-[92px] md:w-[138px]">
                <Img k={k} w={300} sizes="140px" dark className="h-full w-full" imgClassName="sepia-[0.25] saturate-[0.85]" />
              </div>
              {/* The edge printing, in the lab's amber. */}
              <span className="absolute -bottom-[13px] left-1 whitespace-nowrap font-mono text-[8px] leading-none tracking-[0.14em] text-[#d79a3b]/75 md:-bottom-[16px] md:text-[9px]">
                {i % 3 === 0 ? STOCK : `${(i % frames.length) + 1}${i % 2 ? 'A' : ''}  ▸`}
              </span>
            </div>
          ))}
        </motion.div>
      </div>
    </div>
  )
}
