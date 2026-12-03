import { CUES } from "./story"

/** One beat of the score: a note (semitones above G3), the doors, or the bell. */
export type Cue = { readonly t: number; readonly kind: "note"; readonly n: number } | { readonly t: number; readonly kind: "door" | "bell" }

/*
 * An original soundscape synthesised in the browser: quiet garden air, soft door
 * movement, one restrained bell and sparse piano-like notes. No recordings, hymns,
 * prayers or songs, and no files that can fail to load. Starts only from a guest's
 * click; stays silent if Web Audio is missing. Scrolling back rewinds the cues but
 * never plays sound in reverse.
 */

const ROOT = 196 // G3
const pitch = (n: number) => ROOT * 2 ** (n / 12)

export class CovenantAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private air: GainNode | null = null
  private noise: AudioBuffer | null = null
  private sources: AudioScheduledSourceNode[] = []
  private muted = true
  private next = 0
  private fadeTimer = 0

  constructor(private readonly cues: readonly Cue[] = CUES) {}

  /** Must be called from a click. Creates at most one context. */
  ensure() {
    if (this.ctx) return
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return
      const ctx = new Ctor()
      this.ctx = ctx
      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -10
      limiter.connect(ctx.destination)
      const master = ctx.createGain()
      master.gain.value = this.muted ? 0 : 0.85
      master.connect(limiter)
      this.master = master
      const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      this.noise = noise
      const src = ctx.createBufferSource()
      src.buffer = noise
      src.loop = true
      const band = ctx.createBiquadFilter()
      band.type = "bandpass"
      band.frequency.value = 1400
      band.Q.value = 0.4
      const air = ctx.createGain()
      air.gain.value = 0.012
      src.connect(band).connect(air).connect(master)
      src.start()
      this.air = air
    } catch {
      this.ctx = null
    }
  }

  setMuted(m: boolean) {
    this.muted = m
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.12)
  }

  /** The clock moved backward or jumped: drop what is ringing and fire nothing that was skipped. */
  seek(t: number) {
    for (const s of this.sources) {
      try { s.stop() } catch { /* already ended */ }
    }
    this.sources = []
    const i = this.cues.findIndex(c => c.t >= t)
    this.next = i < 0 ? this.cues.length : i
  }

  /** Called as story time moves forward; each cue fires once. */
  update(t: number) {
    const ctx = this.ctx
    if (!ctx) return
    while (this.next < this.cues.length && this.cues[this.next].t <= t) {
      const c = this.cues[this.next++]
      const when = ctx.currentTime + 0.01
      if (c.kind === "note") this.note(when, pitch(c.n))
      else if (c.kind === "bell") this.bell(when)
      else this.door(when)
    }
  }

  pause() { void this.ctx?.suspend().catch(() => undefined) }
  resume() {
    window.clearTimeout(this.fadeTimer)
    if (this.ctx && this.air) this.air.gain.setTargetAtTime(0.012, this.ctx.currentTime, 0.4)
    void this.ctx?.resume().catch(() => undefined)
  }
  /** Reading begins: the sound fades to silence and stays there. */
  fadeOut(seconds = 1) {
    const ctx = this.ctx
    if (!ctx) return
    this.air?.gain.setTargetAtTime(0, ctx.currentTime, seconds / 3)
    window.clearTimeout(this.fadeTimer)
    this.fadeTimer = window.setTimeout(() => { void ctx.suspend().catch(() => undefined) }, seconds * 3000)
  }
  dispose() {
    window.clearTimeout(this.fadeTimer)
    void this.ctx?.close().catch(() => undefined)
    this.ctx = null
    this.sources = []
  }

  private track(s: AudioScheduledSourceNode) {
    this.sources.push(s)
    s.onended = () => { this.sources = this.sources.filter(x => x !== s) }
  }
  private voice(when: number, freq: number, level: number, tail: number, type: OscillatorType = "sine") {
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.value = freq
    const v = ctx.createGain()
    v.gain.setValueAtTime(0, when)
    v.gain.linearRampToValueAtTime(level, when + 0.012)
    v.gain.exponentialRampToValueAtTime(0.0001, when + tail)
    o.connect(v).connect(this.master!)
    o.start(when)
    o.stop(when + tail + 0.05)
    this.track(o)
  }
  /** A soft, piano-like note. */
  private note(when: number, f: number) {
    if (!this.master) return
    this.voice(when, f, 0.08, 2.6)
    this.voice(when, f * 2, 0.022, 1.5)
    this.voice(when, f * 3.01, 0.008, 0.8)
  }
  /** One restrained, distant bell. */
  private bell(when: number) {
    if (!this.master) return
    for (const [r, g, tail] of [[1, 0.045, 5], [2.01, 0.022, 3.6], [2.76, 0.012, 2.4], [5.4, 0.005, 1.2]]) this.voice(when, 392 * r, g, tail)
  }
  /** Timber doors moving with weight. */
  private door(when: number) {
    const ctx = this.ctx
    if (!ctx || !this.master || !this.noise) return
    const s = ctx.createBufferSource()
    s.buffer = this.noise
    const f = ctx.createBiquadFilter()
    f.type = "lowpass"
    f.frequency.value = 240
    const v = ctx.createGain()
    v.gain.setValueAtTime(0, when)
    v.gain.linearRampToValueAtTime(0.16, when + 0.5)
    v.gain.exponentialRampToValueAtTime(0.0001, when + 2.6)
    s.connect(f).connect(v).connect(this.master)
    s.start(when, Math.random(), 2.7)
    this.track(s)
  }
}
