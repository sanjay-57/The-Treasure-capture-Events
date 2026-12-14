import { AnimatePresence, motion } from 'motion/react'
import { Icon } from '../../../components/Icon'
import { photoUrl, type ImgKey } from '../../../lib/images'
import { BEAT, BREATHE, EASE, Pop, usePhase } from './motion'

/**
 * 01 · Select. The customer's page under the studio's logo: hearts on a grid
 * first (the default picker), a note, then one-by-one as a second beat (an extra
 * the TTC admin switches on; plan decision D3). Photos are the existing seed images.
 */
/** Beats spread over the 10 s hold: hearts 1.3 s and 2.8 s, note 4.3 s, one-by-one 5.9 s, then the heart button breathes. */
const AT = [1300, 2800, 4300, 5900, 7400] as const
const SHOTS: ImgKey[] = ['m_couple_bokeh', 'm_couple_lights', 'm_couple_garden', 'm_couple_path', 'm_couple_swing', 'm_couple_field']
/** Which tiles get a heart, and in which phase. */
const HEARTS: Record<number, number> = { 0: 1, 2: 2, 3: 0 }

export function PhotoChoosing({ active }: { active: boolean }) {
  const p = usePhase(active, AT)
  const hearted = (i: number) => i in HEARTS && p >= HEARTS[i]
  const count = 21 + [0, 2, 3].filter(hearted).length
  const oneByOne = p >= 4
  const ambient = active && p >= 5
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2.5">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white font-display text-[13px] text-[#0a0a0a]">R</span>
        <span className="text-[14px] text-[#e8e8e8] xl:text-[15px]">Ravi Studio</span>
        <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-[#c80e2d] px-3 py-1 text-[13px] text-white">
          <Icon name="heart" size={12} fill="currentColor" strokeWidth={0} />
          <motion.span key={count} initial={{ y: 6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: BEAT * 0.75, ease: EASE }} className="font-semibold tabular-nums">{count}</motion.span>
          <span className="text-white/80">/ 60</span>
        </span>
      </div>

      <div className="relative mt-4 min-h-0 flex-1">
        <AnimatePresence initial={false} mode="popLayout">
          {!oneByOne ? (
            <motion.div key="grid" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: BEAT, ease: EASE }} className="grid h-full grid-cols-3 grid-rows-2 gap-1.5">
              {SHOTS.map((k, i) => (
                <div key={k} className="relative overflow-hidden rounded-[10px] bg-[#1a1a1a]">
                  <img src={photoUrl(k, 360)} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
                  <span className={`absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full transition-colors duration-200 ${hearted(i) ? 'bg-[#c80e2d] text-white' : 'bg-black/45 text-white/85'}`}>
                    <motion.span initial={false} animate={hearted(i) ? { scale: [0.6, 1.18, 1] } : { scale: 1 }} transition={{ duration: BEAT, ease: EASE }} className="flex">
                      <Icon name="heart" size={13} fill={hearted(i) ? 'currentColor' : 'none'} strokeWidth={hearted(i) ? 0 : 2} />
                    </motion.span>
                  </span>
                  {i === 2 && (
                    <Pop show={p >= 3} className="absolute inset-x-1.5 bottom-1.5 truncate rounded-md bg-white px-2 py-1 text-[11px] text-[#111]">
                      ✎ “crop tighter”
                    </Pop>
                  )}
                </div>
              ))}
            </motion.div>
          ) : (
            <motion.div key="one" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: BEAT * 1.1, ease: EASE }} className="flex h-full flex-col items-center">
              <span className="text-[10px] tracking-[0.2em] text-[#8a8a8a]">OR ONE BY ONE</span>
              <div className="relative mt-2 min-h-0 w-[62%] max-w-[240px] flex-1">
                <div aria-hidden="true" className="absolute inset-0 translate-x-[-4px] translate-y-[6px] rotate-[-3deg] rounded-[14px] border border-[#262626] bg-[#1a1a1a]" />
                <motion.div initial={{ rotate: 0, x: 0 }} animate={{ rotate: 4, x: 8 }} transition={{ duration: BEAT * 1.4, ease: EASE, delay: 0.4 }} className="absolute inset-0 overflow-hidden rounded-[14px] border border-[#2a2a2a]">
                  <img src={photoUrl('m_couple_bokeh', 480)} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  <span className="absolute left-3 top-3 rotate-[-14deg] rounded-md border-2 border-[#ec2a4e] bg-black/30 px-2 py-0.5 text-[12px] font-bold tracking-[0.16em] text-[#ec2a4e]">♥ KEEP</span>
                </motion.div>
              </div>
              <div className="mt-3 flex items-center gap-8">
                <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#3a3a3a] text-[#e8e8e8]"><Icon name="x" size={16} /></span>
                <motion.span initial={false} animate={ambient ? { scale: 1.08 } : { scale: 1 }} transition={ambient ? BREATHE : { duration: BEAT, ease: EASE }} className="flex h-11 w-11 items-center justify-center rounded-full bg-[#c80e2d] text-white"><Icon name="heart" size={17} fill="currentColor" strokeWidth={0} /></motion.span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
