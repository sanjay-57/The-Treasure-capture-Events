import { LENS_CUES, type LensCue } from "./story"

/*
 * The camera's own sounds, synthesised in the browser: a quiet room tone, the focus motor,
 * aperture detents, a two-curtain shutter, the flash's pop and recharge whine, film
 * advancing, the album's leather cover and its pages, and a few soft notes. No recordings
 * and no music, so nothing to license and nothing to fail to load. Starts only from a
 * guest's click; silent if Web Audio is missing. Scrolling back rewinds the cues but never
 * plays sound in reverse.
 */

const ROOT = 196 // G3
const pitch = (n: number) => ROOT * 2 ** (n / 12)

export class LensAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private room: GainNode | null = null
  private noise: AudioBuffer | null = null
  private sources: AudioScheduledSourceNode[] = []
  private muted = true
  private next = 0
  private fadeTimer = 0

  constructor(private readonly cues: readonly LensCue[] = LENS_CUES) {}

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
      // Room tone: a low, dark hush.
      const src = ctx.createBufferSource()
      src.buffer = noise
      src.loop = true
      const low = ctx.createBiquadFilter()
      low.type = "lowpass"
      low.frequency.value = 320
      const room = ctx.createGain()
      room.gain.value = 0.02
      src.connect(low).connect(room).connect(master)
      src.start()
      this.room = room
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
    if (!ctx || !this.master) return
    while (this.next < this.cues.length && this.cues[this.next].t <= t) {
      const c = this.cues[this.next++]
      const when = ctx.currentTime + 0.01
      switch (c.kind) {
        case "note": this.note(when, pitch(c.n)); break
        case "whirr": this.whirr(when); break
        case "click": this.tick(when, 2600, 0.05, 0.03); break
        case "shutter": this.shutter(when); break
        case "flash": this.flash(when); break
        case "film": this.film(when); break
        case "cover": this.cover(when); break
        case "page": this.page(when); break
        case "lights": for (let i = 0; i < 7; i++) this.tick(when + i * 0.16, 900, 0.07, 0.05); break
      }
    }
  }

  pause() { void this.ctx?.suspend().catch(() => undefined) }
  resume() {
    window.clearTimeout(this.fadeTimer)
    if (this.ctx && this.room) this.room.gain.setTargetAtTime(0.02, this.ctx.currentTime, 0.4)
    void this.ctx?.resume().catch(() => undefined)
  }
  /** Reading begins: the sound fades to silence and stays there. */
  fadeOut(seconds = 1) {
    const ctx = this.ctx
    if (!ctx) return
    this.room?.gain.setTargetAtTime(0, ctx.currentTime, seconds / 3)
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
  private voice(when: number, freq: number, level: number, tail: number, type: OscillatorType = "sine", glideTo?: number) {
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(freq, when)
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, when + tail)
    const v = ctx.createGain()
    v.gain.setValueAtTime(0, when)
    v.gain.linearRampToValueAtTime(level, when + 0.01)
    v.gain.exponentialRampToValueAtTime(0.0001, when + tail)
    o.connect(v).connect(this.master!)
    o.start(when)
    o.stop(when + tail + 0.05)
    this.track(o)
  }
  /** Filtered noise with an envelope: the raw material of every mechanical sound here. */
  private burst(when: number, type: BiquadFilterType, freq: number, q: number, level: number, attack: number, tail: number) {
    const ctx = this.ctx!
    const s = ctx.createBufferSource()
    s.buffer = this.noise
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    f.Q.value = q
    const v = ctx.createGain()
    v.gain.setValueAtTime(0, when)
    v.gain.linearRampToValueAtTime(level, when + attack)
    v.gain.exponentialRampToValueAtTime(0.0001, when + attack + tail)
    s.connect(f).connect(v).connect(this.master!)
    s.start(when, Math.random() * 2, attack + tail + 0.05)
    this.track(s)
  }
  private tick(when: number, freq: number, level: number, tail: number) {
    this.burst(when, "bandpass", freq, 6, level, 0.001, tail)
  }
  private note(when: number, f: number) {
    this.voice(when, f, 0.07, 2.6)
    this.voice(when, f * 2, 0.02, 1.5)
    this.voice(when, f * 3.01, 0.007, 0.8)
  }
  /** The focus motor: a soft, rising whirr. */
  private whirr(when: number) {
    this.voice(when, 180, 0.018, 1.2, "sawtooth", 260)
    this.burst(when, "bandpass", 1800, 2, 0.035, 0.2, 1.0)
  }
  /** Two curtains: a sharp first clack, a softer second, and the mirror's thud between. */
  private shutter(when: number) {
    this.burst(when, "highpass", 2400, 0.7, 0.22, 0.001, 0.05)
    this.burst(when + 0.012, "lowpass", 380, 1, 0.16, 0.002, 0.09)
    this.burst(when + 0.09, "bandpass", 3200, 1.4, 0.12, 0.001, 0.04)
  }
  /** The flash: a dry pop, then the capacitor recharging in a thin, rising whine. */
  private flash(when: number) {
    this.burst(when, "bandpass", 1400, 0.8, 0.2, 0.001, 0.08)
    this.voice(when + 0.25, 2800, 0.006, 1.6, "sine", 7200)
  }
  /** Film advancing: a run of ratchet clicks. */
  private film(when: number) {
    for (let i = 0; i < 9; i++) this.tick(when + i * 0.045, 3400 - i * 60, 0.06, 0.02)
  }
  /** A heavy leather cover settling. */
  private cover(when: number) {
    this.burst(when, "lowpass", 260, 0.8, 0.22, 0.01, 0.25)
    this.burst(when + 0.004, "bandpass", 1100, 1, 0.04, 0.005, 0.12)
  }
  /** A thick page turning: a paper swish that rises and falls. */
  private page(when: number) {
    this.burst(when, "bandpass", 2600, 0.6, 0.06, 0.28, 0.35)
  }
}
