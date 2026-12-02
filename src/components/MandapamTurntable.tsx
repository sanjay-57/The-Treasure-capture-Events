import { useEffect, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { useAnimationFrame, useInView, useMotionValue, useReducedMotion, useTransform, motion } from 'motion/react'

/**
 * A wedding mandapam built from CSS 3D panels (no WebGL): stepped stone platform,
 * four carved pillars with gold capitals, marigold swags, a ruby pyramid roof and
 * a kalasam. It turns slowly on its own; drag to spin it (it keeps the flick's
 * momentum and eases back to the slow turn), or use the arrow keys.
 *
 * Reduced motion: no idle turn and no momentum; drag and keys still turn it,
 * since those are the visitor's own doing.
 */

const A = 78 // pillar offset from centre
const IDLE = 9 // degrees per second when nobody is touching it

type V3 = [number, number, number]

interface BoxProps {
  w: number
  h: number
  d: number
  at: V3
  top: string
  front: string
  side: string
  back?: string
  style?: CSSProperties
}

/** A cuboid centred on `at` (x right, y down, z towards the viewer). No bottom face. */
function Box({ w, h, d, at, top, front, side, back, style }: BoxProps) {
  const face = (width: number, height: number, transform: string, background: string): CSSProperties => ({
    position: 'absolute', left: -width / 2, top: -height / 2, width, height, transform, background, backfaceVisibility: 'hidden',
  })
  return (
    <div className="absolute left-0 top-0 [transform-style:preserve-3d]" style={{ transform: `translate3d(${at[0]}px, ${at[1]}px, ${at[2]}px)`, ...style }}>
      <div style={face(w, h, `translateZ(${d / 2}px)`, front)} />
      <div style={face(w, h, `rotateY(180deg) translateZ(${d / 2}px)`, back ?? side)} />
      <div style={face(d, h, `rotateY(90deg) translateZ(${w / 2}px)`, side)} />
      <div style={face(d, h, `rotateY(-90deg) translateZ(${w / 2}px)`, back ?? front)} />
      <div style={face(w, d, `rotateX(90deg) translateZ(${h / 2}px)`, top)} />
    </div>
  )
}

/** Four triangles meeting at the apex: base half-width `a` at height `y`, rising `rise`. */
function Pyramid({ a, y, rise, faces }: { a: number; y: number; rise: number; faces: [string, string, string, string] }) {
  const slant = Math.hypot(a, rise)
  const tilt = (Math.atan2(a, rise) * 180) / Math.PI
  return (
    <>
      {faces.map((bg, k) => (
        <div key={k} className="absolute left-0 top-0 [transform-style:preserve-3d]" style={{ transform: `rotateY(${k * 90}deg)` }}>
          <div
            style={{
              position: 'absolute', left: -a, top: y - slant, width: 2 * a, height: slant,
              transformOrigin: '50% 100%', transform: `translateZ(${a}px) rotateX(${tilt}deg)`,
              clipPath: 'polygon(50% 0, 100% 100%, 0 100%)', background: bg,
            }}
          />
        </div>
      ))}
    </>
  )
}

/** A flat cut-out shown from two crossed planes so it has body from every angle. */
function Crossed({ y, w, h, children }: { y: number; w: number; h: number; children: ReactNode }) {
  return (
    <>
      {[0, 90].map(r => (
        <div key={r} className="absolute left-0 top-0" style={{ transform: `rotateY(${r}deg)` }}>
          <div style={{ position: 'absolute', left: -w / 2, top: y - h, width: w, height: h }}>{children}</div>
        </div>
      ))}
    </>
  )
}

const Kalasam = (
  <svg viewBox="0 0 40 70" width="100%" height="100%" aria-hidden="true">
    <path d="M20 2c2 4 2 8 0 12-2-4-2-8 0-12Z" fill="#e7c766" />
    <path d="M20 14c9 4 13 12 11 20-1 6-6 9-11 9s-10-3-11-9c-2-8 2-16 11-20Z" fill="#c9a227" />
    <path d="M13 43h14l3 8H10Z" fill="#a8841c" />
    <path d="M8 51h24l4 17H4Z" fill="#c9a227" />
    <path d="M14 20c-3 4-4 9-3 13" stroke="#fff3c4" strokeOpacity="0.6" strokeWidth="2" fill="none" strokeLinecap="round" />
  </svg>
)

/** Marigold swag hung between two pillars, one plane per side. */
function Swags({ y }: { y: number }) {
  const swag = (
    <svg viewBox="0 0 160 40" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true">
      <path d="M2 4 Q40 38 80 14 Q120 38 158 4" fill="none" stroke="#f08c1a" strokeWidth="5" strokeLinecap="round" strokeDasharray="0.1 7" />
      <path d="M2 4 Q40 34 80 10 Q120 34 158 4" fill="none" stroke="#ffd34d" strokeWidth="4" strokeLinecap="round" strokeDasharray="0.1 7" strokeDashoffset="3.5" />
      <path d="M80 12v14M40 22v10M120 22v10" stroke="#f5f0e6" strokeWidth="3" strokeLinecap="round" strokeDasharray="0.1 5" />
    </svg>
  )
  return (
    <>
      {[0, 90, 180, 270].map(r => (
        <div key={r} className="absolute left-0 top-0 [transform-style:preserve-3d]" style={{ transform: `rotateY(${r}deg)` }}>
          <div style={{ position: 'absolute', left: -A, top: y, width: 2 * A, height: 34, transform: `translateZ(${A}px)` }}>{swag}</div>
        </div>
      ))}
    </>
  )
}

export function MandapamTurntable({ label, className = '' }: { label: string; className?: string }) {
  const reduce = useReducedMotion()
  const wrap = useRef<HTMLDivElement>(null)
  const inView = useInView(wrap, { margin: '-10% 0px' })
  const angle = useMotionValue(-28)
  const spin = useTransform(angle, a => `translateY(40px) rotateX(-16deg) rotateY(${a}deg)`)
  const drag = useRef<{ x: number; t: number; v: number } | null>(null)
  const velocity = useRef(0) // degrees per second, from a flick

  useAnimationFrame((_, delta) => {
    if (!inView || drag.current) return
    const dt = Math.min(delta, 64) / 1000
    const idle = reduce ? 0 : IDLE
    // A flick decays towards the idle turn (about a second to settle).
    velocity.current = idle + (velocity.current - idle) * Math.pow(0.04, dt)
    if (Math.abs(velocity.current) > 0.01) angle.set(angle.get() + velocity.current * dt)
  })

  useEffect(() => {
    velocity.current = reduce ? 0 : IDLE
  }, [reduce])

  const down = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, t: performance.now(), v: 0 }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    const now = performance.now()
    const dx = e.clientX - d.x
    angle.set(angle.get() + dx * 0.45)
    const dt = Math.max(1, now - d.t) / 1000
    d.v = d.v * 0.6 + ((dx * 0.45) / dt) * 0.4
    d.x = e.clientX
    d.t = now
  }
  const up = () => {
    const d = drag.current
    drag.current = null
    velocity.current = reduce ? 0 : Math.max(-720, Math.min(720, d?.v ?? 0))
  }
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    angle.set(angle.get() + (e.key === 'ArrowLeft' ? -20 : 20))
  }

  const stone = { top: '#efe4cf', front: '#e2d3b6', side: '#cdbb98', back: '#d8c7a6' }
  const step = (w: number, y: number) => <Box w={w} h={12} d={w} at={[0, y, 0]} top={`radial-gradient(circle at 50% 50%, #f7efdf 0 34%, ${stone.top} 35%)`} front={stone.front} side={stone.side} back={stone.back} />
  const pillar = (x: number, z: number) => (
    <div key={`${x}${z}`}>
      <Box w={18} h={14} d={18} at={[x, 41, z]} top="#d9c7a4" front="#cdb994" side="#b9a37b" />
      <Box w={12} h={118} d={12} at={[x, -25, z]} top="#efe4cf" front="linear-gradient(#e8dcc3, #d7c5a2 40%, #e8dcc3 41%, #e8dcc3 60%, #d7c5a2 61%, #e8dcc3)" side="linear-gradient(#d4c19c, #c3ad85 40%, #d4c19c 41%, #d4c19c 60%, #c3ad85 61%, #d4c19c)" />
      <Box w={22} h={10} d={22} at={[x, -89, z]} top="#e7c766" front="#c9a227" side="#a8841c" />
    </div>
  )

  return (
    <div
      ref={wrap}
      role="img"
      aria-label={label}
      tabIndex={0}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
      className={`relative mx-auto flex h-[340px] w-full max-w-[420px] cursor-grab touch-pan-y select-none items-center justify-center rounded-[28px] outline-none focus-visible:ring-2 focus-visible:ring-ruby active:cursor-grabbing sm:h-[400px] ${className}`}
      style={{ perspective: 1100 }}
    >
      {/* Ground shadow */}
      <div className="pointer-events-none absolute left-1/2 top-[68%] h-10 w-64 -translate-x-1/2 rounded-[50%] bg-black/25 blur-xl" />
      <motion.div className="relative h-0 w-0 scale-[0.85] [transform-style:preserve-3d] sm:scale-100" style={{ transform: spin }}>
        {step(240, 78)}
        {step(212, 66)}
        {step(186, 54)}
        {pillar(-A, -A)}
        {pillar(A, -A)}
        {pillar(-A, A)}
        {pillar(A, A)}
        <Swags y={-84} />
        <Box w={188} h={14} d={188} at={[0, -101, 0]} top="#68021c" front="linear-gradient(#c9a227 0 3px, #9f0a30 3px)" side="linear-gradient(#c9a227 0 3px, #7d0624 3px)" />
        <Pyramid a={92} y={-108} rise={70} faces={['#9f0a30', '#7d0624', '#8a0a2a', '#68021c']} />
        <Crossed y={-176} w={22} h={40}>{Kalasam}</Crossed>
      </motion.div>
    </div>
  )
}
