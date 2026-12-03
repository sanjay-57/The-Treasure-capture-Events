/*
 * The film's position, outside React: the controller moves it, the canvas and the HTML
 * overlay read it on every frame. `value` chases `target` at no more than one film-length
 * per `duration` seconds, so a slow scroll scrubs and a flick plays at the film's own pace.
 */

export class Progress {
  value = 0
  target = 0
  private subs = new Set<(p: number) => void>()

  constructor(readonly duration: number) {}

  subscribe(fn: (p: number) => void) {
    this.subs.add(fn)
    return () => { this.subs.delete(fn) }
  }

  /** Advance by dt seconds of wall time. Returns whether it is still moving. */
  step(dt: number) {
    const d = this.target - this.value
    if (Math.abs(d) < 1e-4) {
      if (this.value !== this.target) this.value = this.target
      return false
    }
    const max = dt / this.duration
    this.value += Math.sign(d) * Math.min(Math.abs(d), max)
    return true
  }

  jump(p: number) {
    this.value = this.target = p
    this.emit()
  }

  emit() {
    for (const fn of this.subs) fn(this.value)
  }
}
