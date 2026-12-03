/*
 * The one source of time for "Madurai: A Story Written in Light".
 * Camera, objects, materials, light, audio cues and HTML overlays are all pure
 * functions of `clock.time`, so seeking, pausing and replaying cannot drift.
 * Kept free of React and Three.js so it can be unit tested.
 */

export const DURATION = 43

export const CHAPTERS = [
  { start: 0, en: "The First Light", ta: "முதல் ஒளி" },
  { start: 7, en: "A World Unfolds", ta: "விரியும் உலகம்" },
  { start: 15, en: "Through Madurai’s Light", ta: "மதுரையின் ஒளியில்" },
  { start: 25, en: "The Living Weave", ta: "வாழும் நெசவு" },
  { start: 34, en: "The Invitation", ta: "அழைப்பிதழ்" },
] as const

export const chapterAt = (t: number) => {
  for (let i = CHAPTERS.length - 1; i > 0; i--) if (t >= CHAPTERS[i].start) return i
  return 0
}

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
export const mix = (a: number, b: number, k: number) => a + (b - a) * k
/** 0 before `a`, 1 after `b`, eased in between. */
export const span = (t: number, a: number, b: number) => {
  const x = clamp01((t - a) / (b - a))
  return x * x * (3 - 2 * x)
}

export type Vec3 = readonly [number, number, number]
export interface CameraKey {
  t: number
  pos: Vec3
  look: Vec3
}

/*
 * One continuous path in one world. The gateway is modelled at human scale and
 * the desk (lamp, manuscript) at giant scale around it, so "the miniature" is
 * the real gateway seen from far away. Flying in needs no cut or scale change.
 */
export const CAMERA: readonly CameraKey[] = [
  { t: 0, pos: [-28, 26, 104], look: [-24, 14, 30] },
  { t: 4, pos: [-20, 27, 106], look: [-18, 12, 34] },
  { t: 7, pos: [0, 34, 118], look: [0, 8, 34] },
  { t: 11, pos: [8, 46, 140], look: [0, 10, 14] },
  { t: 14.5, pos: [2, 30, 124], look: [0, 10, 0] },
  { t: 18, pos: [0, 7, 44], look: [0, 8, 0] },
  { t: 20.5, pos: [0, 2.6, 13], look: [0, 4.6, -6] },
  { t: 22.5, pos: [0.4, 1.9, -8], look: [0.1, 4.6, -24] },
  { t: 25, pos: [-0.5, 1.9, -30], look: [0, 3, -56] },
  { t: 28, pos: [-5, 2.6, -50], look: [1, 3.4, -72] },
  { t: 31.5, pos: [2.5, 2.5, -66], look: [0, 2.6, -84] },
  { t: 34.5, pos: [0, 2.5, -75.5], look: [0, 2.5, -84] },
  { t: 37.5, pos: [0, 2.5, -79], look: [0, 2.5, -84] },
  { t: 43, pos: [0, 2.5, -79.6], look: [0, 2.5, -84] },
]

/** Keyframed C1 interpolation: velocity is continuous across every key, so the camera never lurches. */
export function cameraAt(t: number, out: { pos: number[]; look: number[] }, k: readonly CameraKey[] = CAMERA) {
  const x = Math.min(k[k.length - 1].t, Math.max(k[0].t, t))
  let i = 0
  while (i < k.length - 2 && x >= k[i + 1].t) i++
  const a = k[i]
  const b = k[i + 1]
  const before = k[Math.max(0, i - 1)]
  const after = k[Math.min(k.length - 1, i + 2)]
  const h = b.t - a.t
  const u = (x - a.t) / h
  const u2 = u * u
  const u3 = u2 * u
  const h00 = 2 * u3 - 3 * u2 + 1
  const h10 = u3 - 2 * u2 + u
  const h01 = -2 * u3 + 3 * u2
  const h11 = u3 - u2
  for (const field of ["pos", "look"] as const) {
    for (let c = 0; c < 3; c++) {
      const tangent = (p: CameraKey, n: CameraKey) =>
        n.t === p.t ? 0 : (n[field][c] - p[field][c]) / (n.t - p.t)
      // The first and last keys come to rest instead of overshooting.
      const m0 = i === 0 ? 0 : tangent(before, b)
      const m1 = i + 2 >= k.length ? 0 : tangent(a, after)
      out[field][c] = h00 * a[field][c] + h10 * h * m0 + h01 * b[field][c] + h11 * h * m1
    }
  }
  return out
}

/** The guest-facing states. `idle` is the choice screen, before anything has loaded. */
export type ClockState = "idle" | "loading" | "playing"

type Listener = (time: number, state: ClockState) => void

/** How long the camera takes to settle behind the scroll position, in seconds. */
const GLIDE = 0.14

/**
 * The master clock. Story time is owned by the guest's scroll: `scrub` sets where
 * the story should be and time glides there, so the camera moves with the page and
 * rests when the page rests. Only one loop can exist, and it stops when settled.
 */
export class MasterClock {
  time = 0
  target = 0
  state: ClockState = "idle"
  private listeners = new Set<Listener>()
  private raf = 0
  private last = 0

  constructor(readonly duration = DURATION, private readonly glide = GLIDE) {}

  subscribe(fn: Listener) {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  private emit() {
    for (const fn of this.listeners) fn(this.time, this.state)
  }

  load() {
    this.stopLoop()
    this.time = this.target = 0
    this.state = "loading"
    this.emit()
  }
  /** The first frame has drawn: start following the scroll position. */
  ready() {
    if (this.state !== "loading") return
    this.state = "playing"
    this.time = this.target
    this.emit()
  }
  /** Where the scroll says the story should be. */
  scrub(t: number) {
    this.target = Math.min(this.duration, Math.max(0, t))
    if (this.state === "playing" && this.target !== this.time) this.startLoop()
  }
  /** Jump with no glide: replay, skip, verification. */
  seek(t: number) {
    this.stopLoop()
    this.time = this.target = Math.min(this.duration, Math.max(0, t))
    this.emit()
  }
  reset() {
    this.stopLoop()
    this.time = this.target = 0
    this.state = "idle"
    this.emit()
  }
  /** Advance by a real-time delta (ms). A throttled frame cannot overshoot the target. */
  step(dtMs: number) {
    if (this.state !== "playing") return
    const k = 1 - Math.exp(-Math.min(100, Math.max(0, dtMs)) / 1000 / this.glide)
    this.time += (this.target - this.time) * k
    if (Math.abs(this.target - this.time) < 0.002) this.time = this.target
    this.emit()
  }

  private startLoop() {
    if (this.raf || typeof requestAnimationFrame === "undefined") return
    this.last = performance.now()
    const loop = (now: number) => {
      const dt = now - this.last
      this.last = now
      this.step(dt)
      this.raf = this.state === "playing" && this.time !== this.target ? requestAnimationFrame(loop) : 0
    }
    this.raf = requestAnimationFrame(loop)
  }
  private stopLoop() {
    if (this.raf) cancelAnimationFrame(this.raf)
    this.raf = 0
  }
}

export type Quality = "high" | "medium" | "low"

/** A first guess from what the browser reports; the renderer lowers its pixel ratio if frames run slow. */
export function detectQuality(nav: {
  hardwareConcurrency?: number
  deviceMemory?: number
  userAgent?: string
}): Quality {
  const cores = nav.hardwareConcurrency ?? 4
  const mem = nav.deviceMemory ?? 4
  const phone = /Android|iPhone|iPad|Mobile/i.test(nav.userAgent ?? "")
  if (cores <= 4 || mem <= 2) return "low"
  if (phone || cores < 8 || mem < 8) return "medium"
  return "high"
}

export function canUseWebGL(): boolean {
  try {
    const c = document.createElement("canvas")
    return !!(c.getContext("webgl2") || c.getContext("webgl"))
  } catch {
    return false
  }
}
