import { chapterAt } from "./timeline"

/*
 * An original soundscape, synthesised in the browser with Web Audio: there are
 * no recordings, no chants, no film music and no files to fail to load. Layers:
 * low outdoor ambience, a quiet two-note drone, soft manuscript rustle, metal
 * resonance, timber movement, sparse plucked notes and a resolving phrase.
 * Starts only from a guest's click. If Web Audio is missing it stays silent.
 */

type Cue = { t: number; play: (e: MaduraiAudio, when: number) => void }

const SA = 146.83 // the tonal centre, D3
const note = (st: number) => SA * 2 ** (st / 12)

const CUES: Cue[] = [
  { t: 0.6, play: (e, w) => e.metal(w, 0.05) },
  { t: 4.2, play: (e, w) => e.rustle(w, 1.2) },
  { t: 6.0, play: (e, w) => e.pluck(w, note(12), 0.08) },
  { t: 7.4, play: (e, w) => e.rustle(w, 1.6) },
  { t: 9.2, play: (e, w) => e.timber(w, 0.14) },
  { t: 10.0, play: (e, w) => e.pluck(w, note(7), 0.09) },
  { t: 11.4, play: (e, w) => e.timber(w, 0.12) },
  { t: 12.6, play: (e, w) => e.pluck(w, note(9), 0.09) },
  { t: 14.2, play: (e, w) => e.pluck(w, note(12), 0.1) },
  { t: 17.2, play: (e, w) => e.timber(w, 0.3) },
  { t: 20.4, play: (e, w) => e.metal(w, 0.04) },
  { t: 22.0, play: (e, w) => e.pluck(w, note(4), 0.08) },
  { t: 26.0, play: (e, w) => e.pluck(w, note(7), 0.09) },
  { t: 28.6, play: (e, w) => e.pluck(w, note(9), 0.08) },
  { t: 31.2, play: (e, w) => e.pluck(w, note(14), 0.08) },
  { t: 34.6, play: (e, w) => e.rustle(w, 1) },
  { t: 36.4, play: (e, w) => e.pluck(w, note(7), 0.1) },
  { t: 37.0, play: (e, w) => e.pluck(w, note(12), 0.11) },
  { t: 37.7, play: (e, w) => e.pluck(w, note(16), 0.1) },
  { t: 38.6, play: (e, w) => e.pluck(w, note(19), 0.12) },
  { t: 38.7, play: (e, w) => e.metal(w, 0.035) },
]

/** Ambience and drone level per chapter: [ambience, drone]. They resolve downward at the end. */
const BED: [number, number][] = [
  [0.035, 0.02],
  [0.04, 0.035],
  [0.07, 0.04],
  [0.06, 0.04],
  [0.012, 0.022],
]

export class MaduraiAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private ambient: GainNode | null = null
  private drone: GainNode | null = null
  private noise: AudioBuffer | null = null
  private sources: AudioScheduledSourceNode[] = []
  private muted = true
  private cueIndex = 0
  private chapter = -1
  private fadeTimer = 0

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
      limiter.ratio.value = 8
      limiter.connect(ctx.destination)
      const master = ctx.createGain()
      master.gain.value = this.muted ? 0 : 0.9
      master.connect(limiter)
      this.master = master

      const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      this.noise = noise

      const air = ctx.createBufferSource()
      air.buffer = noise
      air.loop = true
      const low = ctx.createBiquadFilter()
      low.type = "lowpass"
      low.frequency.value = 420
      const ambient = ctx.createGain()
      ambient.gain.value = 0
      air.connect(low).connect(ambient).connect(master)
      air.start()
      this.ambient = ambient

      const drone = ctx.createGain()
      drone.gain.value = 0
      const soft = ctx.createBiquadFilter()
      soft.type = "lowpass"
      soft.frequency.value = 700
      soft.connect(drone).connect(master)
      for (const [f, g] of [[SA / 2, 1], [SA / 2 + 0.4, 0.7], [SA * 0.75, 0.6], [SA, 0.35]]) {
        const o = ctx.createOscillator()
        o.type = "sawtooth"
        o.frequency.value = f
        const v = ctx.createGain()
        v.gain.value = g * 0.3
        o.connect(v).connect(soft)
        o.start()
      }
      this.drone = drone
    } catch {
      this.ctx = null
    }
  }

  setMuted(m: boolean) {
    this.muted = m
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.12)
  }

  /** Clock moved to `t`: move the cue pointer without firing anything skipped, and drop what is ringing. */
  seek(t: number) {
    for (const s of this.sources) {
      try { s.stop() } catch { /* already ended */ }
    }
    this.sources = []
    this.cueIndex = CUES.findIndex(c => c.t >= t)
    if (this.cueIndex < 0) this.cueIndex = CUES.length
    this.chapter = -1
    this.update(t)
  }

  /** Called on every tick while playing; fires each cue exactly once. */
  update(t: number) {
    const ctx = this.ctx
    if (!ctx) return
    const ch = chapterAt(t)
    if (ch !== this.chapter && this.ambient && this.drone) {
      this.chapter = ch
      this.ambient.gain.setTargetAtTime(BED[ch][0], ctx.currentTime, 0.9)
      this.drone.gain.setTargetAtTime(BED[ch][1], ctx.currentTime, 1.1)
    }
    while (this.cueIndex < CUES.length && CUES[this.cueIndex].t <= t) {
      CUES[this.cueIndex].play(this, ctx.currentTime + 0.01)
      this.cueIndex++
    }
  }

  pause() { void this.ctx?.suspend().catch(() => undefined) }
  resume() {
    window.clearTimeout(this.fadeTimer)
    void this.ctx?.resume().catch(() => undefined)
  }

  /** Fade out and go quiet: skip, completion, leaving the page. */
  fadeOut(seconds = 0.6) {
    const ctx = this.ctx
    if (!ctx) return
    this.ambient?.gain.setTargetAtTime(0, ctx.currentTime, seconds / 3)
    this.drone?.gain.setTargetAtTime(0, ctx.currentTime, seconds / 3)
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

  /** A plucked string: a bright attack that darkens as it decays. */
  pluck(when: number, freq: number, level: number) {
    const ctx = this.ctx
    if (!ctx || !this.master) return
    const v = ctx.createGain()
    v.gain.setValueAtTime(0, when)
    v.gain.linearRampToValueAtTime(level, when + 0.006)
    v.gain.exponentialRampToValueAtTime(0.0001, when + 3.2)
    const f = ctx.createBiquadFilter()
    f.type = "lowpass"
    f.frequency.setValueAtTime(freq * 7, when)
    f.frequency.exponentialRampToValueAtTime(freq * 1.5, when + 1.6)
    f.connect(v).connect(this.master)
    for (const [mult, g, type] of [[1, 0.8, "sawtooth"], [2.003, 0.2, "triangle"]] as const) {
      const o = ctx.createOscillator()
      o.type = type
      o.frequency.value = freq * mult
      const a = ctx.createGain()
      a.gain.value = g
      o.connect(a).connect(f)
      o.start(when)
      o.stop(when + 3.3)
      this.track(o)
    }
  }

  /** Restrained metal resonance: quiet inharmonic partials with a long tail. */
  metal(when: number, level: number) {
    const ctx = this.ctx
    if (!ctx || !this.master) return
    for (const [ratio, g, tail] of [[1, 1, 4.5], [2.76, 0.45, 3], [5.4, 0.18, 1.8]]) {
      const o = ctx.createOscillator()
      o.frequency.value = 523.25 * ratio
      const v = ctx.createGain()
      v.gain.setValueAtTime(0, when)
      v.gain.linearRampToValueAtTime(level * g, when + 0.015)
      v.gain.exponentialRampToValueAtTime(0.0001, when + tail)
      o.connect(v).connect(this.master)
      o.start(when)
      o.stop(when + tail + 0.05)
      this.track(o)
    }
  }

  private burst(when: number, dur: number, type: BiquadFilterType, freq: number, level: number) {
    const ctx = this.ctx
    if (!ctx || !this.master || !this.noise) return
    const s = ctx.createBufferSource()
    s.buffer = this.noise
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    const v = ctx.createGain()
    v.gain.setValueAtTime(0, when)
    v.gain.linearRampToValueAtTime(level, when + dur * 0.25)
    v.gain.exponentialRampToValueAtTime(0.0001, when + dur)
    s.connect(f).connect(v).connect(this.master)
    s.start(when, Math.random() * 2, dur + 0.05)
    this.track(s)
  }
  /** Soft manuscript handling. */
  rustle(when: number, dur: number) { this.burst(when, dur, "bandpass", 3400, 0.03) }
  /** Timber and stone settling. */
  timber(when: number, level: number) {
    this.burst(when, 0.5, "lowpass", 180, level)
    this.burst(when + 0.03, 0.9, "bandpass", 420, level * 0.25)
  }
}
