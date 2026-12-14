import { motion } from 'motion/react'
import { STAGE_LABEL } from '../../os/WorkStepper'
import { WORK_STAGES, type WorkStage } from '../../os/types'
import { BEAT, BREATHE, EASE, Pop, usePhase } from './motion'

/**
 * 05 · Events & progress. The events list with the eight real work stages.
 * No calendar: there is no calendar screen in this build (plan decision D4).
 */
/** Beats over the 10 s hold: rows land 0–2.7 s, two move on at 4.0 s, two more at 5.4 s; then the next stage of the engagement breathes, work in progress. */
const AT = [900, 1800, 2700, 4000, 5400, 6800] as const
const EVENTS: { who: string; what: string; stage: WorkStage; from: WorkStage }[] = [
  { who: 'Priya & Arjun', what: 'Wedding', stage: 'delivered', from: 'editing' },
  { who: 'Karthik & Divya', what: 'Engagement', stage: 'selection_received', from: 'selection_sent' },
  { who: 'Meena', what: 'Baby shower', stage: 'shoot_done', from: 'booked' },
  { who: 'Anbu & Kavya', what: 'Reception', stage: 'booked', from: 'booked' },
]

export function EventsProgress({ active }: { active: boolean }) {
  const p = usePhase(active, AT)
  const ambient = active && p >= 6
  return (
    <div className="flex h-full flex-col px-1 xl:px-4">
      <div className="flex items-baseline justify-between">
        <span className="font-display text-[15.5px] text-[#e8e8e8] xl:text-[17px]">Events</span>
        <span className="text-[10px] tracking-[0.2em] text-[#8a8a8a]">8 WORK STAGES</span>
      </div>
      <div className="mt-3 space-y-1.5">
        {EVENTS.map((e, i) => {
          const moved = p >= (i < 2 ? 4 : 5)
          const stage = moved ? e.stage : e.from
          const at = WORK_STAGES.indexOf(stage)
          const done = stage === 'delivered'
          return (
            <Pop key={e.who} show={p >= i} className="rounded-[10px] border border-[#1f1f1f] bg-[#0d0d0d] px-2.5 pb-2 pt-2">
              <div className="flex items-center gap-2 text-[10.5px]">
                <span className="min-w-0 flex-1 truncate">
                  <span className="text-[#e8e8e8]">{e.who}</span>
                  <span className="text-[#7a7a7a]"> · {e.what}</span>
                </span>
                <motion.span key={stage} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: BEAT, ease: EASE }} className={`shrink-0 rounded-full px-2 py-[1px] text-[9px] ${done ? 'bg-[#c80e2d] text-white' : 'border border-[#3a3a3a] text-[#cfcfcf]'}`}>
                  {STAGE_LABEL[stage].en}{done ? ' ✓' : ''}
                </motion.span>
              </div>
              <div className="mt-2 flex gap-1" aria-hidden="true">
                {WORK_STAGES.map((s, j) => (
                  <span key={s} className={`relative h-[3px] flex-1 overflow-hidden rounded-full transition-colors duration-1000 ${j <= at ? (done ? 'bg-[#c80e2d]' : 'bg-white/90') : 'bg-[#262626]'}`}>
                    {ambient && i === 1 && j === at + 1 && (
                      <motion.span initial={{ opacity: 0 }} animate={{ opacity: 0.7 }} transition={BREATHE} className="absolute inset-0 bg-white/90" />
                    )}
                  </span>
                ))}
              </div>
            </Pop>
          )
        })}
      </div>
    </div>
  )
}
