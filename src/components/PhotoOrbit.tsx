import { useRef, type CSSProperties } from 'react'
import { motion, useAnimationFrame, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react'
import { Img } from './ui'
import type { GalleryItem } from '../lib/gallery'
import { useLang } from '../lib/i18n'

/*
 * A ring of photographs turning in 3D, after the orbit reel the client sent.
 * It turns slowly by itself; drag sideways to spin it (it keeps a little of the
 * throw and settles back to its own pace), and it tips toward the viewer as the
 * page scrolls past. Frames on the far side dim, so the ring reads as depth, not
 * a mirror. Pure CSS 3D on a dozen images: no WebGL. Tap a frame to open it.
 */

const N = 14
const STEP = 360 / N
/** Ring radius as a multiple of the tile width, so the tiles just clear each other. */
const RADIUS = 1.12 / (2 * Math.tan(Math.PI / N))

export function PhotoOrbit({ items, onOpen, className = '' }: { items: GalleryItem[]; onOpen: (id: string) => void; className?: string }) {
  const reduce = useReducedMotion()
  const lang = useLang()
  const section = useRef<HTMLDivElement>(null)
  const angle = useMotionValue(0)
  const kick = useRef(0)
  const dragged = useRef(false)
  const { scrollYProgress } = useScroll({ target: section, offset: ['start end', 'end start'] })
  const tilt = useSpring(useTransform(scrollYProgress, [0, 1], [16, -10]), { stiffness: 80, damping: 20 })

  useAnimationFrame((_, dt) => {
    const auto = reduce ? 0 : 5
    angle.set(angle.get() - (auto + kick.current) * (dt / 1000))
    kick.current *= Math.pow(0.04, dt / 1000)
  })

  const frames = items.filter(i => i.img || i.url).slice(0, N)
  if (frames.length < 6) return null
  const ring = Array.from({ length: N }, (_, i) => frames[i % frames.length])

  return (
    <div ref={section} className={`relative select-none ${className}`} style={{ '--tw': 'clamp(118px, 15vw, 210px)' } as CSSProperties}>
      <motion.div
        className="relative mx-auto flex h-[clamp(340px,52vw,560px)] cursor-grab items-center justify-center active:cursor-grabbing"
        style={{ perspective: '1500px', touchAction: 'pan-y' }}
        onPanStart={() => { dragged.current = true }}
        onPan={(_, info) => angle.set(angle.get() + info.delta.x * 0.22)}
        onPanEnd={(_, info) => {
          kick.current = -info.velocity.x * 0.06
          window.setTimeout(() => { dragged.current = false }, 0)
        }}
      >
        <motion.div className="relative" style={{ width: 'var(--tw)', aspectRatio: '3 / 4', transformStyle: 'preserve-3d', rotateX: tilt }}>
          <motion.div className="absolute inset-0" style={{ transformStyle: 'preserve-3d', rotateY: angle }}>
            {ring.map((item, i) => (
              <Frame key={i} item={item} i={i} angle={angle} label={item.title[lang]} onOpen={() => { if (!dragged.current) onOpen(item.id) }} />
            ))}
          </motion.div>
        </motion.div>
        {/* A pool of light on the floor under the ring. */}
        <div className="pointer-events-none absolute bottom-[4%] left-1/2 h-16 w-[min(80%,720px)] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgba(244,24,79,0.22),transparent)] blur-xl" />
      </motion.div>
    </div>
  )
}

function Frame({ item, i, angle, label, onOpen }: { item: GalleryItem; i: number; angle: MotionValue<number>; label: string; onOpen: () => void }) {
  // How squarely this frame faces the viewer: 1 at the front, -1 at the back.
  const facing = useTransform(angle, a => Math.cos(((a + i * STEP) * Math.PI) / 180))
  const shade = useTransform(facing, f => 0.62 - f * 0.62)
  return (
    <div
      className="absolute inset-0"
      style={{ transform: `rotateY(${i * STEP}deg) translateZ(calc(var(--tw) * ${RADIUS.toFixed(3)}))`, transformStyle: 'preserve-3d' }}
    >
      <button type="button" onClick={onOpen} aria-label={label} className="group absolute inset-0 block overflow-hidden rounded-2xl bg-ink-2 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)] ring-1 ring-white/10 cursor-pointer">
        <Img k={item.img} src={item.url} w={420} ratio={3 / 4} sizes="210px" className="h-full w-full" imgClassName="transition duration-700 group-hover:scale-105" dark />
        <motion.span className="pointer-events-none absolute inset-0 bg-ink" style={{ opacity: shade }} />
      </button>
    </div>
  )
}
