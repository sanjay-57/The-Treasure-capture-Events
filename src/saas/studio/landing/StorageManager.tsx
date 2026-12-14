import { motion } from 'motion/react'
import { Icon } from '../../../components/Icon'
import { BEAT, EASE, Pop, SWEEP, usePhase } from './motion'

/** 04 · Files & Backup. Scan a drive once, label its shelf, find any shoot later. */
/** Beats over the 10 s hold: scan 0–2.9 s with the folders landing, search 5.2 s, found 6.6 s; then a slow shimmer crosses the answer. */
const AT = [1100, 2000, 2900, 3900, 5200, 6600, 8000] as const
const FOLDERS: { name: string; items: string; bar: string }[] = [
  { name: 'Haldi', items: '412', bar: '19%' },
  { name: 'Muhurtham', items: '1,036', bar: '47%' },
  { name: 'Reception', items: '736', bar: '34%' },
]

export function StorageManager({ active }: { active: boolean }) {
  const p = usePhase(active, AT)
  const scanned = p >= 3
  const ambient = active && p >= 7
  return (
    <div className="flex h-full flex-col px-1 xl:px-4">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#2e2e2e] text-[#cfcfcf]">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="3" y="7" width="18" height="10" rx="2" /><path d="M7 12h5" /><circle cx="16.5" cy="12" r="1" fill="currentColor" /></svg>
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[12.5px] text-[#e8e8e8]">Drive A · 4 TB</span>
          <span className="block truncate text-[10.5px] text-[#8a8a8a]">Black case · Shelf 1</span>
        </span>
        <span className="shrink-0 text-[10px] text-[#8a8a8a]">{scanned ? 'Scanned once ✓' : 'Scanning…'}</span>
      </div>
      <div className="mt-3 h-[4px] overflow-hidden rounded-full bg-[#222]">
        <motion.span initial={false} animate={{ width: p >= 3 ? '100%' : `${[30, 55, 80][p] ?? 100}%` }} transition={{ duration: BEAT * 1.2, ease: EASE }} className={`block h-full rounded-full transition-colors duration-700 ${scanned ? 'bg-[#c80e2d]' : 'bg-white/80'}`} />
      </div>

      <Pop show={p >= 1} className="mt-3 flex items-baseline gap-2 border-b-2 border-[#c80e2d] pb-1.5 text-[11.5px]">
        <span className="h-2 w-2 shrink-0 translate-y-[-1px] rounded-[2px] bg-[#c80e2d]" />
        <span className="min-w-0 flex-1 truncate text-[#e8e8e8]">Priya_Arjun_Wedding</span>
        <span className="tabular-nums text-[#e8e8e8]">2,184</span>
        <span className="text-[10px] text-[#7a7a7a]">items</span>
      </Pop>
      <div className="ml-3">
        {FOLDERS.map((f, i) => (
          <Pop key={f.name} show={p >= 2 + i} className="mt-2">
            <div className="flex items-baseline gap-2 text-[11px]">
              <span className="text-[#5a5a5a]">└</span>
              <span className="min-w-0 flex-1 truncate text-[#cfcfcf]">{f.name}</span>
              <span className="tabular-nums text-[#cfcfcf]">{f.items}</span>
              <span className="text-[10px] text-[#7a7a7a]">items</span>
            </div>
            <div className="mt-1 h-[2px] rounded-full bg-[#222]">
              <motion.span initial={false} animate={{ width: p >= 2 + i ? f.bar : '0%' }} transition={{ duration: BEAT * 1.6, ease: EASE }} className="block h-full rounded-full bg-white/90" />
            </div>
          </Pop>
        ))}
      </div>

      <div className="mt-auto pt-3">
        <Pop show={p >= 5} className="flex h-9 items-center gap-2 rounded-full bg-white px-3.5 text-[12px] text-[#111]">
          <Icon name="search" size={11} className="text-[#8a8a8a]" />
          Priya <span className="h-3.5 w-px animate-pulse bg-[#c80e2d]" />
        </Pop>
        <Pop show={p >= 6} className="relative mt-2 flex h-9 items-center justify-between overflow-hidden rounded-lg bg-[#c80e2d] px-3 text-[11px] text-white">
          {ambient && (
            <motion.span aria-hidden="true" initial={{ x: '-120%' }} animate={{ x: '520%' }} transition={{ ...SWEEP, duration: 2.4, repeatDelay: 1.6 }} className="pointer-events-none absolute inset-y-0 left-0 w-1/5 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
          )}
          <span>Priya &amp; Arjun · RAWs</span>
          <span className="font-semibold">Drive A · Shelf 1</span>
        </Pop>
      </div>
    </div>
  )
}
