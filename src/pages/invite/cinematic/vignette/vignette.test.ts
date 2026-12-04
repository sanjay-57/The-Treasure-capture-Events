import { describe, expect, it } from "vitest"
import { THEME_META, decodeInvite, encodeInvite, isPremium, toTheme, type Invite } from "../../../../lib/invite"
import { CINEMATIC_META, isCinematicTheme } from "../types"
import { VIGNETTES } from "./defs"
import { Progress } from "./progress"

const IDS = Object.keys(VIGNETTES) as (keyof typeof VIGNETTES)[]

describe("short 3D invitations", () => {
  it("are premium cinematic themes whose links round-trip", () => {
    expect(IDS).toEqual(["aura", "solenne", "petalia", "celeste", "thamira", "mangalyam", "mothiram", "thaambulam", "madal", "valayal", "thoranam", "padam", "pallanguzhi", "panneer"])
    for (const id of IDS) {
      const invite: Invite = { en: ["A", "B"], ta: ["அ", "ஆ"], date: "2027-02-14", time: "07:30", venue: "V", theme: id }
      expect(toTheme(id)).toBe(id)
      expect(isPremium(id)).toBe(true)
      expect(isCinematicTheme(id)).toBe(true)
      expect(THEME_META[id].name.ta.length).toBeGreaterThan(0)
      expect(CINEMATIC_META[id].blurb.en.length).toBeGreaterThan(0)
      expect(decodeInvite(encodeInvite(invite))!.theme).toBe(id)
    }
  })

  it("each film runs two to four seconds and says how to begin in both languages", () => {
    for (const id of IDS) {
      const d = VIGNETTES[id]
      expect(d.duration).toBeGreaterThanOrEqual(2)
      expect(d.duration).toBeLessThanOrEqual(4)
      expect(["scroll", "tap"]).toContain(d.mode)
      for (const k of ["title", "kicker", "hint", "tagline"] as const) {
        expect(d[k].en.length).toBeGreaterThan(0)
        expect(d[k].ta.length).toBeGreaterThan(0)
      }
    }
    // Half are tapped, half scrolled.
    expect(IDS.filter(id => VIGNETTES[id].mode === "tap").length).toBe(7)
  })

  it("a flick plays at the film's own pace, and scrolling back rewinds", () => {
    const p = new Progress(3)
    p.target = 1
    let t = 0
    while (p.step(1 / 60)) t += 1 / 60
    expect(p.value).toBe(1)
    expect(t).toBeGreaterThan(2.9)
    expect(t).toBeLessThan(3.1)
    p.target = 0.5
    for (let i = 0; i < 30; i++) p.step(1 / 60)
    expect(p.value).toBeCloseTo(1 - 30 / 60 / 3, 5)
    p.jump(0.2)
    expect(p.value).toBe(0.2)
    expect(p.target).toBe(0.2)
  })

  it("a slow scroll scrubs: the film keeps up with a target that moves slower than it", () => {
    const p = new Progress(3)
    for (let i = 1; i <= 600; i++) {
      p.target = i / 600 // ten seconds to scroll through
      p.step(1 / 60)
      expect(Math.abs(p.value - p.target)).toBeLessThan(1e-3)
    }
  })
})
