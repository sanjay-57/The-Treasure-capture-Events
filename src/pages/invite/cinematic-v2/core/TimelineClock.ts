import { clamp01, smoothstep } from "../utils/easings"
import type { V2Phase, V2TransitionConfig } from "./types"

export const DEFAULT_V2_TRANSITION: V2TransitionConfig = {
  totalDuration: 5.0,
  introEnd: 1.4,
  handoffStart: 3.65,
  handoffEnd: 4.85,
  cardEnterY: 18,
  cardBlurPx: 6,
}

export interface ClockSnapshot {
  time: number
  progress: number
  phase: V2Phase
  handoff: number
  running: boolean
  settled: boolean
}

type Listener = (snap: ClockSnapshot) => void

/**
 * Deterministic 5.0-second clock for all Cinematic v2 invitations.
 * Kept free of React and Three.js so phases and handoff curves can be unit tested.
 */
export class TimelineClock {
  readonly duration: number
  readonly transition: V2TransitionConfig

  private _time = 0
  private _running = false
  private _raf = 0
  private _lastMs = 0
  private _listeners = new Set<Listener>()

  constructor(transition: V2TransitionConfig = DEFAULT_V2_TRANSITION) {
    this.transition = transition
    this.duration = transition.totalDuration
  }

  get time(): number {
    return this._time
  }

  get progress(): number {
    return clamp01(this._time / this.duration)
  }

  get running(): boolean {
    return this._running
  }

  get settled(): boolean {
    return this._time >= this.duration
  }

  get phase(): V2Phase {
    if (this._time >= this.duration) return "settled"
    if (this._time >= this.transition.handoffStart) return "handoff"
    if (this._time >= this.transition.introEnd) return "focus"
    return "intro"
  }

  /** Normalized 0..1 opacity / mix factor for the HTML invitation handoff. */
  get handoff(): number {
    return smoothstep(this._time, this.transition.handoffStart, this.transition.handoffEnd)
  }

  snapshot(): ClockSnapshot {
    return {
      time: this._time,
      progress: this.progress,
      phase: this.phase,
      handoff: this.handoff,
      running: this._running,
      settled: this.settled,
    }
  }

  subscribe(fn: Listener): () => void {
    this._listeners.add(fn)
    fn(this.snapshot())
    return () => {
      this._listeners.delete(fn)
    }
  }

  play(): void {
    if (this._time >= this.duration) {
      this._time = 0
    }
    if (this._running) return
    this._running = true
    this.emit()
    this.startLoop()
  }

  pause(): void {
    if (!this._running) return
    this._running = false
    this.stopLoop()
    this.emit()
  }

  replay(): void {
    this.stopLoop()
    this._time = 0
    this._running = true
    this.emit()
    this.startLoop()
  }

  skip(): void {
    this.stopLoop()
    this._time = this.duration
    this._running = false
    this.emit()
  }

  seek(t: number): void {
    this.stopLoop()
    this._time = Math.min(this.duration, Math.max(0, t))
    this._running = false
    this.emit()
  }

  /** Advances the clock by delta milliseconds (clamped to avoid tab-switch leaps). */
  step(dtMs: number): void {
    if (!this._running) return
    const clampedDt = Math.min(80, Math.max(0, dtMs)) / 1000
    this._time = Math.min(this.duration, this._time + clampedDt)
    if (this._time >= this.duration) {
      this._running = false
      this.stopLoop()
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
      if (this._running) {
        this._raf = requestAnimationFrame(tick)
      } else {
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
