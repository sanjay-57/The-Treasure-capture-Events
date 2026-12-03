import { describe, expect, it } from "vitest"
import { evaluateMalligaiTimeline, MALLIGAI_DURATION, sceneAtTime } from "./story"

describe("MALLIGAI 20-second film timeline", () => {
  it("maps exact 0–20s timestamps onto the five cinematic scenes", () => {
    expect(MALLIGAI_DURATION).toBe(20)
    expect(sceneAtTime(0)).toBe("atmosphere")
    expect(sceneAtTime(3.9)).toBe("atmosphere")
    expect(sceneAtTime(4.0)).toBe("passage")
    expect(sceneAtTime(8.0)).toBe("couple")
    expect(sceneAtTime(13.0)).toBe("details")
    expect(sceneAtTime(17.0)).toBe("finale")
    expect(sceneAtTime(20.0)).toBe("finale")
  })

  it("progresses from macro morning white to champagne silk and couple + details typography", () => {
    const s1 = evaluateMalligaiTimeline(1.5)
    expect(s1.champagneWarmth).toBe(0)
    expect(s1.silkMix).toBe(0)
    expect(s1.layers.couple).toBe(0)

    const s2 = evaluateMalligaiTimeline(6.5)
    expect(s2.champagneWarmth).toBeGreaterThan(0.5)
    expect(s2.silkMix).toBeGreaterThan(0.5)
    expect(s2.layers.couple).toBe(0)

    const s3 = evaluateMalligaiTimeline(10.8)
    expect(s3.garlandPart).toBe(1)
    expect(s3.layers.couple).toBe(1)
    expect(s3.layers.details).toBe(0)

    const s4 = evaluateMalligaiTimeline(15.5)
    expect(s4.layers.couple).toBe(1)
    expect(s4.layers.details).toBe(1)

    const s5 = evaluateMalligaiTimeline(20.0)
    expect(s5.progress).toBe(1)
    expect(s5.layers.finale).toBe(1)
    expect(s5.layers.actions).toBe(1)
  })
})
