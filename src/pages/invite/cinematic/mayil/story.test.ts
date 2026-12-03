import { describe, expect, it } from "vitest"
import { evaluateMayilTimeline, MAYIL_DURATION, sceneAtMayilTime } from "./story"

describe("MAYIL 22-second film timeline", () => {
  it("maps 0–22s cleanly across the five cinematic scenes", () => {
    expect(MAYIL_DURATION).toBe(22)
    expect(sceneAtMayilTime(0)).toBe("feather")
    expect(sceneAtMayilTime(4.9)).toBe("feather")
    expect(sceneAtMayilTime(5.0)).toBe("garden")
    expect(sceneAtMayilTime(10.0)).toBe("frame")
    expect(sceneAtMayilTime(14.0)).toBe("details")
    expect(sceneAtMayilTime(18.0)).toBe("finale")
    expect(sceneAtMayilTime(22.0)).toBe("finale")
  })

  it("coordinates garden reveal, ornamental eye frame, and typography transitions", () => {
    const s1 = evaluateMayilTimeline(2.5)
    expect(s1.gardenReveal).toBe(0)
    expect(s1.layers.couple).toBe(0)

    const s2 = evaluateMayilTimeline(8.5)
    expect(s2.gardenReveal).toBeGreaterThan(0.85)
    expect(s2.mistDensity).toBeGreaterThan(0.6)
    expect(s2.layers.couple).toBe(0)

    const s3 = evaluateMayilTimeline(13.2)
    expect(s3.frameDraw).toBeGreaterThan(0.9)
    expect(s3.layers.couple).toBe(1)
    expect(s3.layers.details).toBe(0)

    const s4 = evaluateMayilTimeline(16.8)
    expect(s4.layers.details).toBe(1)
    expect(s4.layers.actions).toBe(0)

    const s5 = evaluateMayilTimeline(22.0)
    expect(s5.progress).toBe(1)
    expect(s5.layers.finale).toBe(1)
    expect(s5.layers.actions).toBe(1)
  })
})
