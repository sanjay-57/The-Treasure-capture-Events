import { describe, expect, it } from "vitest"
import { evaluateNilavuTimeline, NILAVU_DURATION, sceneAtNilavuTime } from "./story"

describe("Nilavu 12s full-moon jasmine film timeline", () => {
  it("maps elapsed playback across all five compact night scenes", () => {
    expect(NILAVU_DURATION).toBe(12)
    expect(sceneAtNilavuTime(0)).toBe("moonlight")
    expect(sceneAtNilavuTime(2.3)).toBe("moonlight")
    expect(sceneAtNilavuTime(2.4)).toBe("jasmine-passage")
    expect(sceneAtNilavuTime(4.9)).toBe("jasmine-passage")
    expect(sceneAtNilavuTime(5.0)).toBe("moonlit-invitation")
    expect(sceneAtNilavuTime(7.7)).toBe("moonlit-invitation")
    expect(sceneAtNilavuTime(7.8)).toBe("event-details")
    expect(sceneAtNilavuTime(10.1)).toBe("event-details")
    expect(sceneAtNilavuTime(10.2)).toBe("final-composition")
    expect(sceneAtNilavuTime(12.0)).toBe("final-composition")
  })

  it("progresses moonlight, passage, full-moon emergence, details, and action dock cleanly", () => {
    const s1 = evaluateNilavuTimeline(1.4)
    const s2 = evaluateNilavuTimeline(3.8)
    const s3 = evaluateNilavuTimeline(6.8)
    const s4 = evaluateNilavuTimeline(9.5)
    const s5 = evaluateNilavuTimeline(12.0)

    expect(s1.moonGlow).toBeGreaterThan(0.75)
    expect(s1.cardReveal).toBe(0)
    expect(s2.passageFocus).toBeGreaterThan(0.8)
    expect(s2.namesReveal).toBe(0)
    expect(s3.cardReveal).toBeGreaterThan(0.7)
    expect(s3.namesReveal).toBeGreaterThan(0.4)
    expect(s4.detailsReveal).toBeGreaterThan(0.8)
    expect(s5.finaleSettle).toBe(1)
    expect(s5.dockReveal).toBe(1)
  })
})
