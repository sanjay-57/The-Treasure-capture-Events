import { motion } from 'motion/react'
import { Icon } from '../../../components/Icon'
import { BEAT, BREATHE, EASE, Pop, usePhase } from './motion'

/**
 * 03 · Poses. The customer taps the pose photos they like (the real pencil-sketch
 * poses in public/poses); the rest go back as No and the likes become the shot list.
 */
/** Beats over the 10 s hold: a like at 1.1, 2.4, (skip 3.7), 5.0 s, shot list 6.5 s; then the liked sketches drift slowly. */
const AT = [1100, 2400, 3700, 5000, 6500, 7800] as const
const POSES: { name: string; src: string; liked: boolean }[] = [
  { name: 'Ring on', src: '/poses/photos/eng-ring-on.webp', liked: true },
  { name: 'Under the arches', src: '/poses/photos/pre-arches.webp', liked: true },
  { name: 'Umbrella', src: '/poses/photos/pre-umbrella.webp', liked: false },
  { name: 'Flower frame', src: '/poses/photos/st-flower-frame.webp', liked: true },
]

export function PoseManager({ active }: { active: boolean }) {
  const p = usePhase(active, AT)
  const ambient = active && p >= 6
  const likedNow = POSES.filter((x, i) => x.liked && p >= 1 + i).length
  return (
    <div className="flex h-full flex-col px-1 xl:px-4">
      <div className="flex items-baseline justify-between text-[9.5px] tracking-[0.16em] text-[#8a8a8a]">
        <span>POSE LIST · WEDDING</span>
        <span className="tracking-normal">{likedNow} of 4 liked</span>
      </div>
      <div className="mt-2.5 flex gap-1.5 text-[10.5px]">
        <span className="rounded-full bg-white px-2.5 py-1 text-[#111]">Hindu</span>
        <span className="rounded-full border border-[#2e2e2e] px-2.5 py-1 text-[#cfcfcf]">Christian</span>
        <span className="rounded-full border border-[#2e2e2e] px-2.5 py-1 text-[#cfcfcf]">Muslim</span>
      </div>
      <div className="mt-3 grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-2">
        {POSES.map((pose, i) => {
          const on = pose.liked && p >= 1 + i
          return (
            <div key={pose.name} className={`relative overflow-hidden rounded-[10px] border bg-[#f4f1ec] transition-colors duration-700 ${on ? 'border-[#c80e2d]' : 'border-[#232323]'}`}>
              <motion.img src={pose.src} alt="" loading="lazy" decoding="async" initial={false} animate={ambient && on ? { scale: 1.05 } : { scale: 1 }} transition={ambient && on ? { ...BREATHE, duration: 5 } : { duration: BEAT, ease: EASE }} className="absolute inset-0 h-full w-full object-cover" />
              <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/75 to-transparent px-2 pb-1.5 pt-4 text-[10.5px] text-white">{pose.name}</span>
              <span className={`absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full transition-colors duration-200 ${on ? 'bg-[#c80e2d] text-white' : 'bg-black/45 text-white/85'}`}>
                <motion.span initial={false} animate={on ? { scale: [0.6, 1.18, 1] } : { scale: 1 }} transition={{ duration: BEAT, ease: EASE }} className="flex">
                  <Icon name="heart" size={11} fill={on ? 'currentColor' : 'none'} strokeWidth={on ? 0 : 2} />
                </motion.span>
              </span>
            </div>
          )
        })}
      </div>
      <Pop show={p >= 5} className="mt-2.5 flex h-8 items-center justify-center gap-1.5 rounded-full bg-white text-[11px] text-[#111]">
        <Icon name="check" size={12} /> 3 poses on the crew’s shot list
      </Pop>
    </div>
  )
}
