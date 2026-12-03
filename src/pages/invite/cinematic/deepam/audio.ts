import { DEEPAM_AUDIO_CUES } from "./story"

/**
 * Restrained D-drone & muted temple-brass Web Audio soundscape for Deepam.
 * Safe no-op when muted or when Web Audio is unavailable.
 */
export class DeepamAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private muted = true
  private fired = new Set<number>()

  setMuted(muted: boolean) {
    this.muted = muted
    if (muted) {
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.14)
      }
      return
    }
    this.ensureContext()
    if (this.ctx?.state === "suspended") {
      void this.ctx.resume()
    }
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(0.34, this.ctx.currentTime, 0.25)
    }
  }

  reset(currentTime = 0) {
    this.fired.clear()
    for (let i = 0; i < DEEPAM_AUDIO_CUES.length; i++) {
      if (DEEPAM_AUDIO_CUES[i].time < currentTime - 0.15) {
        this.fired.add(i)
      }
    }
    if (!this.muted && this.master && this.ctx) {
      this.master.gain.setTargetAtTime(0.34, this.ctx.currentTime, 0.2)
    }
  }

  update(elapsedSeconds: number) {
    if (this.muted) return
    this.ensureContext()
    if (!this.ctx || !this.master) return

    for (let i = 0; i < DEEPAM_AUDIO_CUES.length; i++) {
      if (this.fired.has(i)) continue
      const cue = DEEPAM_AUDIO_CUES[i]
      if (elapsedSeconds >= cue.time) {
        this.fired.add(i)
        const isBell = cue.freq > 350
        this.triggerTone(cue.freq, cue.gain, isBell ? 2.6 : 4.2, isBell ? "triangle" : "sine")
      }
    }
  }

  fadeDown() {
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(0.08, this.ctx.currentTime, 0.85)
    }
  }

  dispose() {
    try {
      if (this.ctx && this.ctx.state !== "closed") {
        void this.ctx.close()
      }
    } catch {
      // Ignore cleanup issues on teardown.
    }
    this.ctx = null
    this.master = null
  }

  private ensureContext() {
    if (this.ctx || typeof window === "undefined") return
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtor) return
    try {
      this.ctx = new AudioCtor()
      this.master = this.ctx.createGain()
      this.master.gain.value = this.muted ? 0 : 0.34
      this.master.connect(this.ctx.destination)
    } catch {
      this.ctx = null
      this.master = null
    }
  }

  private triggerTone(freq: number, peakGain: number, durationSec: number, type: OscillatorType) {
    if (!this.ctx || !this.master) return
    const now = this.ctx.currentTime
    const osc = this.ctx.createOscillator()
    const env = this.ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, now)

    env.gain.setValueAtTime(0.0001, now)
    env.gain.linearRampToValueAtTime(peakGain, now + 0.08)
    env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)

    osc.connect(env)
    env.connect(this.master)
    osc.start(now)
    osc.stop(now + durationSec + 0.06)
  }
}
