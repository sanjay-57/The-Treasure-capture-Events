import { describe, expect, it } from "vitest"
import { DEEPAM_DURATION, evaluateDeepamTimeline, sceneAtDeepamTime } from "./story"

describe("Deepam 18s ceremony film timeline", () => {
  it("maps elapsed playback across all five sequential scenes", () => {
    expect(DEEPAM_DURATION).toBe(18)
    expect(sceneAtDeepamTime(0)).toBe("flame-in-darkness")
    expect(sceneAtDeepamTime(3.9)).toBe("flame-in-darkness")
    expect(sceneAtDeepamTime(4.0)).toBe("brass-reveal")
    expect(sceneAtDeepamTime(7.9)).toBe("brass-reveal")
    expect(sceneAtDeepamTime(8.0)).toBe("light-creates-invitation")
    expect(sceneAtDeepamTime(11.9)).toBe("light-creates-invitation")
    expect(sceneAtDeepamTime(12.0)).toBe("ceremony-details")
    expect(sceneAtDeepamTime(14.9)).toBe("ceremony-details")
    expect(sceneAtDeepamTime(15.0)).toBe("final-invitation")
    expect(sceneAtDeepamTime(18.0)).toBe("final-invitation")
  })

  it("progresses flame ignition, brass reveal, ivory sweep, details, and final dock monotonically", () => {
    const start = evaluateDeepamTimeline(0)
    const s1 = evaluateDeepamTimeline(2.4)
    const s2 = evaluateDeepamTimeline(6.5)
    const s3 = evaluateDeepamTimeline(10.8)
    const s4 = evaluateDeepamTimeline(14.2)
    const end = evaluateDeepamTimeline(18.0)

    expect(start.flameIgnite).toBeGreaterThan(0)
    expect(s1.flameIgnite).toBe(1)
    expect(s1.brassReveal).toBe(0)
    expect(s2.brassReveal).toBeGreaterThan(0.8)
    expect(s2.cardReveal).toBe(0)
    expect(s3.lightSweep).toBeGreaterThan(0.5)
    expect(s3.namesReveal).toBeGreaterThan(0.3)
    expect(s4.detailsReveal).toBeGreaterThan(0.8)
    expect(end.finaleReveal).toBe(1)
    expect(end.dockReveal).toBe(1)
  })
})
