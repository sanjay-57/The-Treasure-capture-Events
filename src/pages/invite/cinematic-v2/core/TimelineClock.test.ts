import { describe, expect, it } from "vitest"
import { computeResponsiveFraming } from "../responsive/framing"
import { V2_THEMES, V2_THEME_ORDER } from "./designTokens"
import { TimelineClock } from "./TimelineClock"

describe("TimelineClock (5s Cinematic v2)", () => {
  it("clamps single-frame spikes and transitions cleanly through phases over 5.0 seconds", () => {
    const clock = new TimelineClock()
    expect(clock.duration).toBe(5.0)
    expect(clock.phase).toBe("intro")
    expect(clock.handoff).toBe(0)

    clock.play()
    // Single large delta (e.g. tab backgrounded) is clamped to 80ms
    clock.step(1500)
    expect(clock.time).toBeCloseTo(0.08, 4)
    expect(clock.phase).toBe("intro")

    // Step smoothly at ~50ms/frame to 1.5s -> focus
    for (let i = 0; i < 29; i++) clock.step(50)
    expect(clock.time).toBeGreaterThanOrEqual(1.4)
    expect(clock.phase).toBe("focus")
    expect(clock.handoff).toBe(0)

    // Step to ~4.2s -> handoff
    for (let i = 0; i < 54; i++) clock.step(50)
    expect(clock.phase).toBe("handoff")
    expect(clock.handoff).toBeGreaterThan(0)
    expect(clock.handoff).toBeLessThan(1)

    // Step past 5.0s -> settled
    for (let i = 0; i < 25; i++) clock.step(50)
    expect(clock.time).toBe(5.0)
    expect(clock.phase).toBe("settled")
    expect(clock.settled).toBe(true)
    expect(clock.running).toBe(false)
    expect(clock.handoff).toBe(1)
  })

  it("supports skip and replay cleanly", () => {
    const clock = new TimelineClock()
    clock.skip()
    expect(clock.time).toBe(5.0)
    expect(clock.phase).toBe("settled")

    clock.replay()
    expect(clock.time).toBe(0)
    expect(clock.phase).toBe("intro")
    expect(clock.running).toBe(true)
    clock.dispose()
  })
})

describe("V2 shared visual language configurations", () => {
  it("defines all five distinct theme identities with restrained lighting & materials", () => {
    expect(V2_THEME_ORDER).toEqual(["aura", "solenne", "petalia", "celeste", "thamira"])
    for (const id of V2_THEME_ORDER) {
      const cfg = V2_THEMES[id]
      expect(cfg.id).toBe(id)
      expect(cfg.transition.totalDuration).toBe(5.0)
      expect(cfg.material.fresnelIntensity).toBeLessThanOrEqual(0.35)
      expect(cfg.lighting.toneMappingExposure).toBeGreaterThanOrEqual(0.9)
      expect(cfg.lighting.toneMappingExposure).toBeLessThanOrEqual(1.1)
      expect(cfg.name.en.length).toBeGreaterThan(0)
      expect(cfg.name.ta.length).toBeGreaterThan(0)
    }
  })

  it("computes responsive FOV and DPR limits for mobile and desktop", () => {
    const cam = V2_THEMES.aura.camera
    const mobile = computeResponsiveFraming(390, 844, cam, "medium")
    const desktop = computeResponsiveFraming(1440, 900, cam, "high")

    expect(mobile.isPortrait).toBe(true)
    expect(mobile.fov).toBe(cam.fovMobile)
    expect(mobile.distanceScale).toBeGreaterThan(1)
    expect(mobile.dpr).toEqual([1, 1.5])

    expect(desktop.isPortrait).toBe(false)
    expect(desktop.fov).toBe(cam.fovDesktop)
    expect(desktop.distanceScale).toBe(1)
    expect(desktop.dpr).toEqual([1, 2])
  })
})
