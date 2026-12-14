import { motion } from 'motion/react'
import { Icon } from '../../../components/Icon'
import { BEAT, EASE, Pop, SWEEP, usePhase } from './motion'

/**
 * 02 · Select. The RAW stays on the photographer's disk, a 1 MB proof goes up.
 * A wedding of 2,184 photos is about 2.3 GB of proofs (plan decision D6: "about 2 GB").
 */
/** Beats over the 10 s hold: preview 0.9 s, size drops 2.2 s, wedding total 3.6 s, 2 GB 5.0 s, copied 6.6 s; then a proof keeps travelling the line. */
const AT = [900, 2200, 3600, 5000, 6600, 8000] as const

export function RawStays({ active }: { active: boolean }) {
  const p = usePhase(active, AT)
  const ambient = active && p >= 6
  return (
    <div className="flex h-full flex-col px-1 xl:px-4">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#c80e2d] text-[10px] font-bold text-white">NEF</span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[12.5px] text-[#e8e8e8]">DSC_0212.NEF</span>
          <span className="block truncate text-[10.5px] text-[#8a8a8a]">48.2 MB · stays on your computer</span>
        </span>
        <Icon name="lock" size={15} className="text-[#cfcfcf]" />
      </div>
      <div className="relative ml-[19px] h-[38px]">
        <motion.span initial={false} animate={{ scaleY: p >= 1 ? 1 : 0 }} transition={{ duration: BEAT, ease: EASE }} className="absolute left-0 top-0 h-full w-[2px] origin-top bg-[#c80e2d]" />
        {ambient && (
          <motion.span aria-hidden="true" initial={{ y: 0, opacity: 0 }} animate={{ y: [0, 30], opacity: [0, 1, 0] }} transition={SWEEP} className="absolute left-[-2px] top-0 h-[6px] w-[6px] rounded-full bg-[#ec2a4e]" />
        )}
        <Pop show={p >= 1} className="absolute left-4 top-1/2 -translate-y-1/2 text-[10px] text-[#7a7a7a]">reads the camera’s own preview</Pop>
      </div>
      <Pop show={p >= 1} className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-[10px] font-bold text-[#111]">JPG</span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[12.5px] text-[#e8e8e8]">Proof · 2048 px · watermark</span>
          <span className="block truncate text-[10.5px] text-[#8a8a8a]">uploads only <b className="text-[13px] font-semibold text-[#f2f2f2]">{p >= 2 ? '1.1' : '48.2'}</b> MB</span>
        </span>
        <Pop show={p >= 2} className="rounded-full border border-[#c80e2d] px-2 py-0.5 text-[10px] text-[#ec2a4e]">−98%</Pop>
      </Pop>
      <Pop show={p >= 3} className="mt-4 rounded-[14px] border border-[#1f1f1f] bg-[#0d0d0d] p-3.5">
        <p className="text-[10.5px] text-[#8a8a8a]">Whole wedding · 2,184 photos</p>
        <p className="mt-1.5 font-display text-[24px] leading-none xl:text-[27px]">
          <span className={`transition-colors duration-700 ${p >= 4 ? 'text-[#8a8a8a] line-through decoration-[1.5px]' : 'text-[#f2f2f2]'}`}>100 GB</span>
          {p >= 4 && <motion.span initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: BEAT, ease: EASE }} className="ml-2.5 text-[#ec2a4e]">about 2 GB</motion.span>}
        </p>
        <div className="mt-3 h-[5px] overflow-hidden rounded-full bg-[#222]">
          <motion.span initial={false} animate={{ width: p >= 4 ? '3%' : '100%' }} transition={{ duration: BEAT * 2, ease: EASE }} className="block h-full rounded-full bg-[#c80e2d]" />
        </div>
        <div className={`mt-3 flex h-8 items-center justify-center gap-1.5 rounded-full text-[11px] transition-colors duration-700 ${p >= 5 ? 'bg-white text-[#111]' : 'border border-[#c80e2d]/70 text-[#e8e8e8]'}`}>
          {p >= 5 ? <><Icon name="check" size={12} /> Copied, paste into Lightroom</> : <><Icon name="copy" size={12} /> Copy 24 filenames for Lightroom</>}
        </div>
      </Pop>
    </div>
  )
}
