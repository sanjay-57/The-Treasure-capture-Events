import { MAYIL_AUDIO_CUES } from "./story"

/*
 * Quiet atmospheric garden soundscape for MAYIL:
 * Warm mellow wooden-flute & muted morning string pad in E-pentatonic,
 * triggered gently on user unmute with zero external audio fetches.
 */

const GARDEN_NOTES = [329.63, 392.0, 440.0, 493.88, 659.25] // E4, G4, A4, B4, E5

export class MayilAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private padGain: GainNode | null = null
  private muted = true
  private nextCue = 0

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

      const lpf = ctx.createBiquadFilter()
      lpf.type = "lowpass"
      lpf.frequency.value = 480

      const padGain = ctx.createGain()
      padGain.gain.value = 0.03
      lpf.connect(padGain).connect(master)
      this.padGain = padGain

      // Soft warm emerald-forest drone (E3 + B3)
      for (const hz of [164.81, 246.94]) {
        const osc = ctx.createOscillator()
        osc.type = "sine"
        osc.frequency.value = hz
        osc.connect(lpf)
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
      this.master.gain.setTargetAtTime(m ? 0 : 0.72, this.ctx.currentTime, 0.2)
    }
  }

  reset(t = 0): void {
    const idx = MAYIL_AUDIO_CUES.findIndex((c) => c >= t)
    this.nextCue = idx < 0 ? MAYIL_AUDIO_CUES.length : idx
  }

  update(t: number): void {
    if (!this.ctx || this.muted) return
    while (this.nextCue < MAYIL_AUDIO_CUES.length && MAYIL_AUDIO_CUES[this.nextCue] <= t) {
      const hz = GARDEN_NOTES[this.nextCue % GARDEN_NOTES.length]
      this.nextCue++
      this.pluck(hz)
    }
  }

  fadeDown(): void {
    if (!this.ctx || !this.padGain) return
    this.padGain.gain.setTargetAtTime(0.012, this.ctx.currentTime, 1.4)
  }

  dispose(): void {
    void this.ctx?.close().catch(() => undefined)
    this.ctx = null
  }

  private pluck(hz: number): void {
    const ctx = this.ctx
    const master = this.master
    if (!ctx || !master) return
    const now = ctx.currentTime + 0.02
    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.type = "sine"
    osc.frequency.value = hz
    osc.connect(env).connect(master)

    env.gain.setValueAtTime(0.0001, now)
    env.gain.linearRampToValueAtTime(0.068, now + 0.12)
    env.gain.exponentialRampToValueAtTime(0.0001, now + 3.8)
    osc.start(now)
    osc.stop(now + 3.9)
  }
}
