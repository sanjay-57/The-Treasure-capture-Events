import { useEffect, useState } from 'react'
import { animate, motion, useMotionValue, useTransform, type MotionValue } from 'motion/react'
import { LogoMark } from '../Icon'

/*
 * The page transition: a lens aperture. Seven ruby blades turn in and close over the
 * old page, the studio's mark and the name of the page ahead sit in the closed iris
 * for a breath, then the blades turn on and open onto the new page. A real iris turns
 * as it stops down, so the blades rotate while the opening shrinks.
 *
 * Geometry: the opening is a regular heptagon of inradius r. Blade i lies beyond side i
 * (outward normal at angle θi) and runs from that side's first corner far along the
 * side, which gives the pinwheel overlap of a real diaphragm. A plate with a heptagon
 * hole sits underneath, so no gap between blades can ever show the page.
 */

const N = 7
const HALF = Math.PI / N
export const SHUTTER_MS = 1250
/** Share of the run spent closing, and the moment it starts to open. */
const CLOSED = 0.36
const OPENS = 0.56

const pt = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`

function blade(i: number, r: number, turn: number, cx: number, cy: number, far: number) {
  const a = turn + (i * 2 * Math.PI) / N
  const nx = Math.cos(a), ny = Math.sin(a)
  const tx = -ny, ty = nx
  const s = r * Math.tan(HALF)
  const ax = cx + r * nx - s * tx, ay = cy + r * ny - s * ty
  return `M${pt(ax, ay)} L${pt(cx + r * nx + far * tx, cy + r * ny + far * ty)} L${pt(cx + far * nx + far * tx, cy + far * ny + far * ty)} L${pt(cx + far * nx - s * tx, cy + far * ny - s * ty)} Z`
}

function plate(r: number, turn: number, cx: number, cy: number, w: number, h: number) {
  const k = r / Math.cos(HALF)
  let d = `M0 0 H${w} V${h} H0 Z M`
  for (let i = 0; i < N; i++) {
    const a = turn + (i * 2 * Math.PI) / N - HALF
    d += `${i ? ' L' : ''}${pt(cx + k * Math.cos(a), cy + k * Math.sin(a))}`
  }
  return d + ' Z'
}

function Blade({ i, r, turn, cx, cy, far }: { i: number; r: MotionValue<number>; turn: MotionValue<number>; cx: number; cy: number; far: number }) {
  const d = useTransform(() => blade(i, r.get(), turn.get(), cx, cy, far))
  return <motion.path d={d} fill={i % 2 ? 'url(#ttc-blade-a)' : 'url(#ttc-blade-b)'} stroke="rgba(217,178,106,0.45)" strokeWidth={1} />
}

export function ApertureShutter({ label, onDone }: { label?: string; onDone: () => void }) {
  const [vp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  const cx = vp.w / 2, cy = vp.h / 2
  const open = Math.hypot(cx, cy) / Math.cos(HALF) + 8
  const far = open * 3
  const r = useMotionValue(open)
  const turn = useMotionValue(-0.25)
  const plateD = useTransform(() => plate(r.get(), turn.get(), cx, cy, vp.w, vp.h))
  // The mark shows only while the iris is (nearly) shut.
  const mark = useTransform(r, [0, open * 0.16], [1, 0])
  const ring = useTransform(r, [0, open * 0.16], [1, 0.7])

  useEffect(() => {
    const t = { duration: SHUTTER_MS / 1000, times: [0, CLOSED, OPENS, 1], ease: [[0.65, 0, 0.35, 1], 'linear', [0.55, 0, 0.15, 1]] as const }
    const a = animate(r, [open, 0, 0, open], { ...t, ease: [...t.ease] })
    const b = animate(turn, [-0.25, 0.2, 0.2, 0.65], { ...t, ease: [...t.ease] })
    a.then(onDone)
    return () => { a.stop(); b.stop() }
    // Runs once per shutter; the parent remounts it for the next page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[70]">
      <svg width="100%" height="100%" viewBox={`0 0 ${vp.w} ${vp.h}`} preserveAspectRatio="none" className="absolute inset-0">
        <defs>
          <linearGradient id="ttc-blade-a" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#7d0a28" />
            <stop offset="1" stopColor="#4a0114" />
          </linearGradient>
          <linearGradient id="ttc-blade-b" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#68021c" />
            <stop offset="1" stopColor="#3c0010" />
          </linearGradient>
        </defs>
        <motion.path d={plateD} fill="#4a0114" fillRule="evenodd" />
        {Array.from({ length: N }, (_, i) => <Blade key={i} i={i} r={r} turn={turn} cx={cx} cy={cy} far={far} />)}
      </svg>
      <motion.div style={{ opacity: mark }} className="absolute inset-0 flex items-center justify-center">
        <motion.div style={{ scale: ring }} className="relative flex flex-col items-center gap-4 text-white">
          {/* A lens ring round the mark, with its focus scale. */}
          <svg viewBox="0 0 200 200" className="absolute left-1/2 top-[34px] h-[200px] w-[200px] -translate-x-1/2 -translate-y-1/2 md:top-[38px]">
            <circle cx="100" cy="100" r="92" fill="none" stroke="rgba(217,178,106,0.55)" strokeWidth="1" />
            <circle cx="100" cy="100" r="84" fill="none" stroke="rgba(217,178,106,0.22)" strokeWidth="6" strokeDasharray="1 5.6" />
          </svg>
          <span className="relative rounded-full bg-white/95 p-3 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)]"><LogoMark size={40} /></span>
          {label && <span className="relative mt-10 font-display text-[clamp(1.7rem,4.6vw,3.2rem)] leading-none">{label}</span>}
        </motion.div>
      </motion.div>
    </div>
  )
}
