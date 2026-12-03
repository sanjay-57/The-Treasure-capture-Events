import { clamp01, mix, smoothstep } from "../utils/easings"

export const TOTAL_TIMELINE_SECONDS = 10

/**
 * 5-phase deterministic scroll choreography across 0–10 seconds (progress 0..1):
 * - establishment  (0–2s,  0.00..0.20): Environmental establishment & depth
 * - transformation (2–4s,  0.20..0.40): Signature 3D visual transformation
 * - couple         (4–6s,  0.40..0.60): Couple names reveal & tracking settle
 * - event          (6–8s,  0.60..0.80): Ceremony title, date, time & countdown
 * - landing        (8–10s, 0.80..1.00): Venue landing & transition into RSVP flow
 */
export type ScrollPhase =
  | "establishment"
  | "transformation"
  | "couple"
  | "event"
  | "landing"

/** Backward-compatible alias */
export type ScrollChapter = ScrollPhase

export interface ScrollPhaseWeights {
  establishment: number
  transformation: number
  couple: number
  event: number
  landing: number
}

export interface ScrollSnapshot {
  /** Smoothed scroll progress 0..1 */
  progress: number
  /** Target raw scroll progress 0..1 */
  target: number
  /** Equivalent timeline time in seconds (0..10s) */
  timeSec: number
  /** Active phase index (0..4) and key */
  phaseIndex: 0 | 1 | 2 | 3 | 4
  phase: ScrollPhase
  /** Backward-compatible alias for active phase */
  chapter: ScrollPhase
  /** Signature Phase-2 visual transformation curve (0..1 across 0.16..0.44) */
  transformProgress: number
  /** Smooth overlapping weights (0..1) for each of the 5 phases */
  weights: ScrollPhaseWeights
  /** Deterministic typographic reveal parameters synchronized to scroll */
  reveal: {
    /** 0..1 wipe reveal for Couple Names */
    coupleMask: number
    /** Dynamic letter-spacing (em) that tightens cleanly as couple names settle */
    coupleTrackingEm: number
    /** 0..1 reveal for Event Information */
    eventReveal: number
    /** 0..1 reveal for Final Venue Landing */
    landingReveal: number
  }
  /** True when sequence reaches the final landing phase (8–10s) */
  atLanding: boolean
}

type Listener = (snap: ScrollSnapshot) => void

/**
 * Computes continuous, overlapping 5-phase weights from normalized scroll progress (0..1).
 * Because every curve is pure & monotonic per band, scrolling forward, backward, or pausing
 * anywhere preserves legible composition without broken states or restarting timers.
 */
export function computeChapterWeights(p: number): ScrollPhaseWeights {
  const x = clamp01(p)
  const establishment = 1 - smoothstep(x, 0.14, 0.26)
  const transformation = smoothstep(x, 0.12, 0.24) * (1 - smoothstep(x, 0.36, 0.47))
  const couple = smoothstep(x, 0.35, 0.46) * (1 - smoothstep(x, 0.56, 0.67))
  const event = smoothstep(x, 0.55, 0.66) * (1 - smoothstep(x, 0.76, 0.87))
  const landing = smoothstep(x, 0.75, 0.88)
  return { establishment, transformation, couple, event, landing }
}

export function phaseIndexForProgress(p: number): 0 | 1 | 2 | 3 | 4 {
  const x = clamp01(p)
  if (x >= 0.80) return 4
  if (x >= 0.60) return 3
  if (x >= 0.40) return 2
  if (x >= 0.20) return 1
  return 0
}

export function chapterForProgress(p: number): ScrollPhase {
  const idx = phaseIndexForProgress(p)
  const order: readonly ScrollPhase[] = [
    "establishment",
    "transformation",
    "couple",
    "event",
    "landing",
  ]
  return order[idx]
}

/**
 * Deterministic damped scroll-driven timeline controller (0..1 = 0..10s).
 * Separates target scroll from smoothed render progress so WebGL cameras,
 * GLSL uniforms, SVG ornaments, and HTML typography stay synchronized
 * seamlessly across scroll-down, scroll-up, jump seeks, and auto-glide.
 */
export class ScrollClock {
  private _progress = 0
  private _target = 0
  private _glideSec: number
  private _raf = 0
  private _lastMs = 0
  private _listeners = new Set<Listener>()

  constructor(glideSec = 0.13) {
    this._glideSec = Math.max(0.02, glideSec)
  }

  get progress(): number {
    return this._progress
  }

  get target(): number {
    return this._target
  }

  get timeSec(): number {
    return this._progress * TOTAL_TIMELINE_SECONDS
  }

  snapshot(): ScrollSnapshot {
    const p = this._progress
    const weights = computeChapterWeights(p)
    const idx = phaseIndexForProgress(p)
    const phase = chapterForProgress(p)
    const coupleIn = smoothstep(p, 0.36, 0.50)

    return {
      progress: p,
      target: this._target,
      timeSec: p * TOTAL_TIMELINE_SECONDS,
      phaseIndex: idx,
      phase,
      chapter: phase,
      transformProgress: smoothstep(p, 0.16, 0.44),
      weights,
      reveal: {
        coupleMask: coupleIn,
        coupleTrackingEm: mix(0.09, 0.0, coupleIn),
        eventReveal: smoothstep(p, 0.56, 0.70),
        landingReveal: smoothstep(p, 0.76, 0.90),
      },
      atLanding: p >= 0.80,
    }
  }

  subscribe(fn: Listener): () => void {
    this._listeners.add(fn)
    fn(this.snapshot())
    return () => {
      this._listeners.delete(fn)
    }
  }

  /** Updates the target scroll progress (0..1) and glides smoothly toward it. */
  scrub(nextTarget: number): void {
    this._target = clamp01(nextTarget)
    if (Math.abs(this._target - this._progress) < 0.0005) {
      this._progress = this._target
      this.emit()
      return
    }
    this.startLoop()
  }

  /** Immediately jumps progress and target with zero damping (`?p=`, skip, tests). */
  seek(p: number): void {
    this.stopLoop()
    this._progress = this._target = clamp01(p)
    this.emit()
  }

  /** Advances smoothing by `dtMs` (clamped at 80ms). */
  step(dtMs: number): void {
    const dt = Math.min(80, Math.max(0, dtMs)) / 1000
    const k = 1 - Math.exp(-dt / this._glideSec)
    this._progress += (this._target - this._progress) * k
    if (Math.abs(this._target - this._progress) < 0.0005) {
      this._progress = this._target
    }
    this.emit()
  }

  dispose(): void {
    this.stopLoop()
    this._listeners.clear()
  }

  private emit(): void {
    const snap = this.snapshot()
    for (const fn of this._listeners) fn(snap)
  }

  private startLoop(): void {
    if (this._raf || typeof requestAnimationFrame === "undefined") return
    this._lastMs = performance.now()
    const tick = (now: number) => {
      const dt = now - this._lastMs
      this._lastMs = now
      this.step(dt)
      if (Math.abs(this._target - this._progress) > 0.0005) {
        this._raf = requestAnimationFrame(tick)
      } else {
        this._progress = this._target
        this.emit()
        this._raf = 0
      }
    }
    this._raf = requestAnimationFrame(tick)
  }

  private stopLoop(): void {
    if (this._raf && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(this._raf)
    }
    this._raf = 0
  }
}
