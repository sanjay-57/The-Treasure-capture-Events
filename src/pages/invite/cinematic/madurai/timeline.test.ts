import { describe, expect, it, vi } from "vitest"
import { CAMERA, CHAPTERS, DURATION, MasterClock, cameraAt, chapterAt, detectQuality, span } from "./timeline"

describe("Madurai master clock", () => {
  const running = () => {
    vi.stubGlobal("requestAnimationFrame", () => 1)
    vi.stubGlobal("cancelAnimationFrame", () => undefined)
    vi.stubGlobal("performance", { now: () => 0 })
    const c = new MasterClock()
    c.load()
    c.ready()
    return c
  }

  it("walks idle, loading, playing, and does not move by itself", () => {
    const c = new MasterClock()
    expect(c.state).toBe("idle")
    c.load()
    expect(c.state).toBe("loading")
    c.ready()
    expect(c.state).toBe("playing")
    c.step(1000)
    expect(c.time).toBe(0)
  })

  it("glides toward the scroll target and settles exactly on it", () => {
    const c = running()
    c.scrub(10)
    c.step(16)
    expect(c.time).toBeGreaterThan(0)
    expect(c.time).toBeLessThan(10)
    for (let i = 0; i < 200; i++) c.step(16)
    expect(c.time).toBe(10)
    vi.unstubAllGlobals()
  })

  it("scrubs backward as well as forward", () => {
    const c = running()
    c.seek(20)
    c.scrub(5)
    for (let i = 0; i < 200; i++) c.step(16)
    expect(c.time).toBe(5)
    vi.unstubAllGlobals()
  })

  it("repeated scrubbing never starts a second loop", () => {
    const raf = vi.fn(() => 1)
    vi.stubGlobal("requestAnimationFrame", raf)
    vi.stubGlobal("cancelAnimationFrame", () => undefined)
    vi.stubGlobal("performance", { now: () => 0 })
    const c = new MasterClock()
    c.load()
    c.ready()
    c.scrub(1)
    c.scrub(2)
    c.scrub(3)
    expect(raf).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })

  it("a throttled frame never overshoots", () => {
    const c = running()
    c.scrub(4)
    c.step(60000)
    expect(c.time).toBeLessThanOrEqual(4)
    vi.unstubAllGlobals()
  })

  it("seek and scrub clamp to the film", () => {
    const c = running()
    c.seek(-4)
    expect(c.time).toBe(0)
    c.seek(400)
    expect(c.time).toBe(DURATION)
    c.scrub(900)
    expect(c.target).toBe(DURATION)
    vi.unstubAllGlobals()
  })
})

describe("Madurai timeline", () => {
  it("has five chapters in order and lasts 35 to 45 seconds", () => {
    expect(CHAPTERS).toHaveLength(5)
    expect(DURATION).toBeGreaterThanOrEqual(35)
    expect(DURATION).toBeLessThanOrEqual(45)
    expect(chapterAt(0)).toBe(0)
    expect(chapterAt(7)).toBe(1)
    expect(chapterAt(24.9)).toBe(2)
    expect(chapterAt(34)).toBe(4)
  })

  it("the camera passes through every key and never jumps", () => {
    const out = { pos: [0, 0, 0], look: [0, 0, 0] }
    for (const k of CAMERA) {
      cameraAt(k.t, out)
      out.pos.forEach((v, i) => expect(v).toBeCloseTo(k.pos[i], 5))
    }
    let prev: number[] | null = null
    let worst = 0
    for (let t = 0; t <= DURATION; t += 1 / 30) {
      cameraAt(t, out)
      if (prev) worst = Math.max(worst, Math.hypot(out.pos[0] - prev[0], out.pos[1] - prev[1], out.pos[2] - prev[2]))
      prev = [...out.pos]
    }
    expect(worst).toBeLessThan(1.2)
  })

  it("stays on the middle aisle through the hall, clear of the columns", () => {
    const out = { pos: [0, 0, 0], look: [0, 0, 0] }
    for (let t = 19; t <= 25; t += 0.05) {
      cameraAt(t, out)
      expect(Math.abs(out.pos[0])).toBeLessThan(3)
      expect(out.pos[1]).toBeGreaterThan(1)
      expect(out.pos[1]).toBeLessThan(6)
    }
  })

  it("span is a clamped ease", () => {
    expect(span(0, 1, 2)).toBe(0)
    expect(span(3, 1, 2)).toBe(1)
    expect(span(1.5, 1, 2)).toBeCloseTo(0.5)
  })

  it("picks a lighter tier on constrained devices", () => {
    expect(detectQuality({ hardwareConcurrency: 4, deviceMemory: 2 })).toBe("low")
    expect(detectQuality({ hardwareConcurrency: 8, deviceMemory: 8, userAgent: "iPhone" })).toBe("medium")
    expect(detectQuality({ hardwareConcurrency: 12, deviceMemory: 8, userAgent: "Windows" })).toBe("high")
  })
})
