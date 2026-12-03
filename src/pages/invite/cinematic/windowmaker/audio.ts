import { SOUND_CUES } from "./story"

/*
 * Original, synthesised sound, and very little of it: a soft note on the hold, a
 * glass resonance, a touch of paper. No recordings, hymns or songs; no files to fail.
 * Only ever starts from a guest's click. Silent where Web Audio is missing.
 */

export class WindowmakerAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private sources: AudioScheduledSourceNode[] = []
  private muted = true
  private next = 0

  constructor(private readonly cues: readonly { t: number; kind: string }[] = SOUND_CUES) {}

  ensure() {
    if (this.ctx) return
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return
      const ctx = new Ctor()
      this.ctx = ctx
      const limiter = ctx.createDynamicsCompressor()
      limiter.connect(ctx.destination)
      const master = ctx.createGain()
      master.gain.value = this.muted ? 0 : 0.85
      master.connect(limiter)
      this.master = master
    } catch {
      this.ctx = null
    }
  }
  setMuted(m: boolean) {
    this.muted = m
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.1)
  }
  seek(t: number) {
    for (const s of this.sources) {
      try { s.stop() } catch { /* already ended */ }
    }
    this.sources = []
    const i = this.cues.findIndex(c => c.t >= t)
    this.next = i < 0 ? this.cues.length : i
  }
  update(t: number) {
    const ctx = this.ctx
    if (!ctx) return
    while (this.next < this.cues.length && this.cues[this.next].t <= t) {
      const c = this.cues[this.next++]
      const when = ctx.currentTime + 0.01
      if (c.kind === "note") this.note(when, 392, 0.1)
      else if (c.kind === "glass") this.glass(when)
      else if (c.kind === "shutter") this.shutter(when)
      else if (c.kind === "resolve") {
        this.note(when, 293.66, 0.06)
        this.note(when + 0.16, 392, 0.06)
      } else this.paper(when)
    }
  }
  pause() { void this.ctx?.suspend().catch(() => undefined) }
  resume() { void this.ctx?.resume().catch(() => undefined) }
  dispose() {
    void this.ctx?.close().catch(() => undefined)
    this.ctx = null
    this.sources = []
  }
  private track(s: AudioScheduledSourceNode) {
    this.sources.push(s)
    s.onended = () => { this.sources = this.sources.filter(x => x !== s) }
  }
  private voice(when: number, f: number, level: number, tail: number) {
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    o.frequency.value = f
    const v = ctx.createGain()
    v.gain.setValueAtTime(0, when)
    v.gain.linearRampToValueAtTime(level, when + 0.012)
    v.gain.exponentialRampToValueAtTime(0.0001, when + tail)
    o.connect(v).connect(this.master!)
    o.start(when)
    o.stop(when + tail + 0.05)
    this.track(o)
  }
  private note(when: number, f: number, level: number) {
    if (!this.master) return
    this.voice(when, f, level, 3.4)
    this.voice(when, f * 2, level * 0.26, 1.9)
    this.voice(when, f * 3.01, level * 0.08, 0.9)
  }
  private glass(when: number) {
    if (!this.master) return
    this.voice(when, 1760, 0.016, 2.2)
    this.voice(when, 2637, 0.008, 1.4)
  }
  /** A soft mechanical click: two short, filtered bursts. */
  private shutter(when: number) {
    const ctx = this.ctx
    if (!ctx || !this.master) return
    const n = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.2), ctx.sampleRate)
    const d = n.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    for (const [dt, f, level] of [[0, 2400, 0.05], [0.09, 1500, 0.035]] as const) {
      const s = ctx.createBufferSource()
      s.buffer = n
      const flt = ctx.createBiquadFilter()
      flt.type = "bandpass"
      flt.frequency.value = f
      const v = ctx.createGain()
      v.gain.setValueAtTime(0, when + dt)
      v.gain.linearRampToValueAtTime(level, when + dt + 0.004)
      v.gain.exponentialRampToValueAtTime(0.0001, when + dt + 0.07)
      s.connect(flt).connect(v).connect(this.master)
      s.start(when + dt)
      this.track(s)
    }
  }
  private paper(when: number) {
    const ctx = this.ctx
    if (!ctx || !this.master) return
    const n = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = n.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const s = ctx.createBufferSource()
    s.buffer = n
    const f = ctx.createBiquadFilter()
    f.type = "bandpass"
    f.frequency.value = 3200
    const v = ctx.createGain()
    v.gain.setValueAtTime(0, when)
    v.gain.linearRampToValueAtTime(0.018, when + 0.2)
    v.gain.exponentialRampToValueAtTime(0.0001, when + 0.9)
    s.connect(f).connect(v).connect(this.master)
    s.start(when)
    this.track(s)
  }
}
