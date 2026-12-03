import { AUDIO_CUES } from "./story"

/*
 * Delicate Web Audio soundscape for MALLIGAI:
 * A gentle warm dawn tanpura drone (Sa–Pa fifth) paired with soft harp-like
 * pentatonic harmonics triggered synchronously at scenes 1..5. Zero external audio assets.
 */

const FREQS = [293.66, 369.99, 440.0, 587.33, 659.25] // Warm D-major / pentatonic dawn notes

export class MalligaiAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private droneGain: GainNode | null = null
  private muted = true
  private nextCue = 0

  /** Initializes Web Audio graph cleanly from user interaction or toggle. */
  ensure(): void {
    if (this.ctx) return
    try {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return
      const ctx = new Ctor()
      this.ctx = ctx

      const master = ctx.createGain()
      master.gain.value = this.muted ? 0 : 0.72
      master.connect(ctx.destination)
      this.master = master

      // Soft warm low-pass filtered drone (D3 + A3) evoking peaceful South Indian dawn air
      const filter = ctx.createBiquadFilter()
      filter.type = "lowpass"
      filter.frequency.value = 520

      const droneGain = ctx.createGain()
      droneGain.gain.value = 0.032
      filter.connect(droneGain).connect(master)
      this.droneGain = droneGain

      for (const hz of [146.83, 220.0]) {
        const osc = ctx.createOscillator()
        osc.type = "sine"
        osc.frequency.value = hz
        osc.connect(filter)
        osc.start()
      }
    } catch {
      this.ctx = null
    }
  }

  setMuted(m: boolean): void {
    this.muted = m
    if (!m) {
      this.ensure()
      void this.ctx?.resume().catch(() => undefined)
    }
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.72, this.ctx.currentTime, 0.18)
    }
  }

  reset(time = 0): void {
    const idx = AUDIO_CUES.findIndex((c) => c >= time)
    this.nextCue = idx < 0 ? AUDIO_CUES.length : idx
  }

  update(time: number): void {
    if (!this.ctx || this.muted) return
    while (this.nextCue < AUDIO_CUES.length && AUDIO_CUES[this.nextCue] <= time) {
      const freq = FREQS[this.nextCue % FREQS.length]
      this.nextCue++
      this.chime(freq)
    }
  }

  fadeDown(): void {
    if (!this.ctx || !this.droneGain) return
    this.droneGain.gain.setTargetAtTime(0.012, this.ctx.currentTime, 1.2)
  }

  dispose(): void {
    void this.ctx?.close().catch(() => undefined)
    this.ctx = null
  }

  private chime(freq: number): void {
    const ctx = this.ctx
    const master = this.master
    if (!ctx || !master) return
    const now = ctx.currentTime + 0.02
    const osc = ctx.createOscillator()
    const harmonic = ctx.createOscillator()
    const env = ctx.createGain()

    osc.type = "sine"
    osc.frequency.value = freq
    harmonic.type = "triangle"
    harmonic.frequency.value = freq * 2

    const hGain = ctx.createGain()
    hGain.gain.value = 0.08
    harmonic.connect(hGain).connect(env)
    osc.connect(env).connect(master)

    env.gain.setValueAtTime(0.0001, now)
    env.gain.linearRampToValueAtTime(0.075, now + 0.08)
    env.gain.exponentialRampToValueAtTime(0.0001, now + 3.4)

    osc.start(now)
    harmonic.start(now)
    osc.stop(now + 3.5)
    harmonic.stop(now + 3.5)
  }
}
