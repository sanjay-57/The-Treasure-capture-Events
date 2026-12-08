/*
 * Background music for the story invite, made in the browser: a tanpura drone
 * (Pa, Sa, Sa, low Sa, round and round) under a veena-like pluck that wanders
 * through raga Mohanam (S R2 G3 P D2) in short phrases, ending each on Sa or Pa.
 * Birthday designs can play `birthday` instead: "Happy Birthday to You" (public
 * domain) on a music box, round and round with a breath between verses.
 * Nothing is downloaded or licensed. Browsers only allow sound after a tap, so
 * `start()` must be called from one (the opener's tap does this).
 * Kept free of React.
 */

const SA = 146.83 // D3: the drone; the melody plays an octave and two above
const MOHANAM = [0, 2, 4, 7, 9]
const BEAT = 60 / 74

const hz = (semis: number, base = SA) => base * Math.pow(2, semis / 12)

/** "Happy Birthday to You" as [semitones from C5, beats] in 3/4; the last entry is the breath before it comes round again. */
const C5 = 523.25
const HAPPY: [number | null, number][] = [
  [-5, 0.75], [-5, 0.25], [-3, 1], [-5, 1], [0, 1], [-1, 2],
  [-5, 0.75], [-5, 0.25], [-3, 1], [-5, 1], [2, 1], [0, 2],
  [-5, 0.75], [-5, 0.25], [7, 1], [4, 1], [0, 1], [-1, 1], [-3, 2],
  [5, 0.75], [5, 0.25], [4, 1], [0, 1], [2, 1], [0, 2],
  [null, 4],
]
const BOX_BEAT = 0.44

export type Tune = 'raga' | 'birthday'

export class RagaMusic {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private wet: AudioNode | null = null
  private timer = 0
  private nextDrone = 0
  private droneStep = 0
  private nextNote = 0
  private idx = 5
  private phrase = 0
  private step = 0
  playing = false

  private tune: Tune

  constructor(tune: Tune = 'raga') {
    this.tune = tune
  }

  start() {
    if (this.playing) return
    const AC = typeof window !== 'undefined' ? (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) : undefined
    if (!AC) return
    if (!this.ctx) {
      const ctx = new AC()
      const master = ctx.createGain()
      master.gain.value = 0
      master.connect(ctx.destination)
      // A little room: a filtered feedback echo.
      const delay = ctx.createDelay(1)
      delay.delayTime.value = 0.29
      const fb = ctx.createGain()
      fb.gain.value = 0.32
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 2200
      delay.connect(lp).connect(fb).connect(delay)
      lp.connect(master)
      this.ctx = ctx
      this.master = master
      this.wet = delay
    }
    const ctx = this.ctx
    void ctx.resume()
    const t = ctx.currentTime
    this.master!.gain.cancelScheduledValues(t)
    this.master!.gain.setValueAtTime(this.master!.gain.value, t)
    this.master!.gain.linearRampToValueAtTime(0.22, t + 2.5)
    this.nextDrone = Math.max(this.nextDrone, t + 0.05)
    this.nextNote = Math.max(this.nextNote, t + 1.6)
    this.playing = true
    this.timer = window.setInterval(() => this.schedule(), 90)
  }

  stop() {
    if (!this.playing || !this.ctx || !this.master) return
    const t = this.ctx.currentTime
    this.master.gain.cancelScheduledValues(t)
    this.master.gain.setValueAtTime(this.master.gain.value, t)
    this.master.gain.linearRampToValueAtTime(0, t + 0.6)
    window.clearInterval(this.timer)
    this.playing = false
    const ctx = this.ctx
    window.setTimeout(() => { if (!this.playing) void ctx.suspend() }, 700)
  }

  dispose() {
    this.stop()
    const ctx = this.ctx
    this.ctx = null
    window.setTimeout(() => void ctx?.close(), 800)
  }

  private schedule() {
    const ctx = this.ctx
    if (!ctx) return
    const ahead = ctx.currentTime + 0.35
    if (this.tune === 'birthday') {
      while (this.nextNote < ahead) {
        const [semis, beats] = HAPPY[this.step % HAPPY.length]
        if (semis !== null) this.chime(C5 * Math.pow(2, semis / 12), this.nextNote)
        this.nextNote += beats * BOX_BEAT
        this.step++
      }
      return
    }
    while (this.nextDrone < ahead) {
      const string = [7 - 12, 0, 0, -12][this.droneStep % 4]
      this.drone(hz(string), this.nextDrone)
      this.nextDrone += BEAT * 1.5
      this.droneStep++
    }
    while (this.nextNote < ahead) this.nextNote += this.melody(this.nextNote)
  }

  /** One tanpura string: a buzzy, slowly fading tone. */
  private drone(f: number, t: number) {
    const ctx = this.ctx!
    const g = ctx.createGain()
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(1600, t)
    lp.frequency.exponentialRampToValueAtTime(500, t + 3)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.07, t + 0.04)
    g.gain.exponentialRampToValueAtTime(0.0008, t + 3.6)
    for (const [mult, type] of [[1, 'sawtooth'], [2.002, 'triangle']] as const) {
      const o = ctx.createOscillator()
      o.type = type
      o.frequency.value = f * mult
      o.connect(lp)
      o.start(t)
      o.stop(t + 3.7)
    }
    lp.connect(g).connect(this.master!)
  }

  /** The next note of the melody; returns how long until the one after. */
  private melody(t: number): number {
    // Every few phrases, a breath.
    if (this.phrase >= 7 + Math.floor(Math.random() * 4)) {
      this.phrase = 0
      return BEAT * (2 + Math.floor(Math.random() * 2))
    }
    const steps = [-2, -1, -1, 1, 1, 2, 0]
    this.idx = Math.min(10, Math.max(0, this.idx + steps[Math.floor(Math.random() * steps.length)]))
    this.phrase++
    // Phrases close on Sa or Pa.
    if (this.phrase >= 7) this.idx = this.idx >= 5 ? (this.idx >= 8 ? 8 : 5) : 3
    const semis = 12 + MOHANAM[this.idx % 5] + 12 * Math.floor(this.idx / 5)
    this.pluck(hz(semis), t, Math.random() < 0.35)
    const lens = [1, 0.5, 0.5, 1, 1.5, 1, 2]
    return BEAT * lens[Math.floor(Math.random() * lens.length)]
  }

  /** A music-box tine: a bright strike that rings off quickly, with a faint octave above. */
  private chime(f: number, t: number) {
    const ctx = this.ctx!
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.14, t + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0006, t + 1.4)
    for (const [mult, level] of [[1, 1], [2, 0.28], [4.2, 0.08]] as const) {
      const o = ctx.createOscillator()
      const og = ctx.createGain()
      o.type = 'sine'
      o.frequency.setValueAtTime(f * mult, t)
      og.gain.value = level
      o.connect(og).connect(g)
      o.start(t)
      o.stop(t + 1.5)
    }
    g.connect(this.master!)
    g.connect(this.wet!)
  }

  /** A plucked string, sometimes sliding up into the note (a small gamaka). */
  private pluck(f: number, t: number, slide: boolean) {
    const ctx = this.ctx!
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.16, t + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0006, t + 1.9)
    const tone = ctx.createBiquadFilter()
    tone.type = 'lowpass'
    tone.frequency.setValueAtTime(3200, t)
    tone.frequency.exponentialRampToValueAtTime(900, t + 1.2)
    for (const [mult, type, level] of [[1, 'triangle', 1], [2, 'sine', 0.35], [3.01, 'sine', 0.12]] as const) {
      const o = ctx.createOscillator()
      const og = ctx.createGain()
      o.type = type
      og.gain.value = level
      if (slide) {
        o.frequency.setValueAtTime(f * mult * 0.944, t)
        o.frequency.exponentialRampToValueAtTime(f * mult, t + 0.09)
      } else o.frequency.setValueAtTime(f * mult, t)
      o.connect(og).connect(tone)
      o.start(t)
      o.stop(t + 2)
    }
    tone.connect(g)
    g.connect(this.master!)
    g.connect(this.wet!)
  }
}
