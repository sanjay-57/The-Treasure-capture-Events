import { describe, expect, it } from "vitest"
import { chapterForProgress, computeChapterWeights, ScrollClock, TOTAL_TIMELINE_SECONDS } from "./ScrollClock"

describe("ScrollClock (5-phase 0–10s timeline)", () => {
  it("progresses deterministically through all five 2-second phases", () => {
    const clock = new ScrollClock(0.12)
    expect(clock.progress).toBe(0)
    expect(clock.timeSec).toBe(0)
    expect(chapterForProgress(0.08)).toBe("establishment")

    // Phase 2 (2–4s): Main visual transformation
    clock.scrub(0.3)
    for (let i = 0; i < 40; i++) clock.step(30)
    expect(clock.progress).toBeCloseTo(0.3, 2)
    expect(clock.timeSec).toBeCloseTo(TOTAL_TIMELINE_SECONDS * 0.3, 1)
    expect(clock.snapshot().phase).toBe("transformation")
    expect(computeChapterWeights(0.3).transformation).toBeGreaterThan(0.9)

    // Phase 3 (4–6s): Couple introduction
    clock.scrub(0.5)
    for (let i = 0; i < 40; i++) clock.step(30)
    expect(clock.snapshot().phase).toBe("couple")
    expect(clock.snapshot().weights.couple).toBeGreaterThan(0.9)
    expect(clock.snapshot().reveal.coupleMask).toBeGreaterThan(0.9)

    // Phase 4 (6–8s): Event information
    clock.scrub(0.7)
    for (let i = 0; i < 40; i++) clock.step(30)
    expect(clock.snapshot().phase).toBe("event")
    expect(clock.snapshot().weights.event).toBeGreaterThan(0.9)

    // Phase 5 (8–10s): Final invitation landing
    clock.scrub(0.95)
    for (let i = 0; i < 40; i++) clock.step(30)
    expect(clock.snapshot().phase).toBe("landing")
    expect(clock.snapshot().atLanding).toBe(true)

    clock.dispose()
  })

  it("reverses cleanly when scrolling back up without broken state", () => {
    const clock = new ScrollClock(0.1)
    clock.seek(0.95)
    expect(clock.snapshot().phase).toBe("landing")

    // Scroll back up to couple intro, then establishment
    clock.scrub(0.48)
    for (let i = 0; i < 40; i++) clock.step(30)
    expect(clock.snapshot().phase).toBe("couple")
    expect(clock.snapshot().atLanding).toBe(false)

    clock.scrub(0.05)
    for (let i = 0; i < 45; i++) clock.step(30)
    expect(clock.snapshot().phase).toBe("establishment")
    expect(clock.snapshot().weights.establishment).toBeGreaterThan(0.95)
    clock.dispose()
  })

  it("clamps out-of-range progress cleanly", () => {
    const clock = new ScrollClock()
    clock.seek(1.5)
    expect(clock.progress).toBe(1)
    expect(clock.timeSec).toBe(10)
    clock.seek(-0.4)
    expect(clock.progress).toBe(0)
    clock.dispose()
  })
})
