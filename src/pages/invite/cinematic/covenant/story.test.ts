import { describe, expect, it } from "vitest"
import { decodeInvite, encodeInvite, isPremium, themeOpen, toTheme, type Invite } from "../../../../lib/invite"
import { MasterClock } from "../madurai/timeline"
import { COVENANT_DURATION, COVENANT_LANDED, CUES, VERSE, covenantCamera } from "./story"

describe("A Covenant in Light", () => {
  it("is a premium theme whose links round-trip", () => {
    const invite: Invite = { en: ["A", "B"], ta: ["அ", "ஆ"], date: "2027-02-14", time: "06:30", venue: "V", theme: "covenant" }
    expect(toTheme("covenant")).toBe("covenant")
    expect(isPremium("covenant")).toBe(true)
    expect(themeOpen("covenant", false)).toBe(false)
    expect(decodeInvite(encodeInvite(invite))!.theme).toBe("covenant")
  })

  it("keeps the verse exactly as checked", () => {
    expect(VERSE.en.text).toBe("What therefore God hath joined together, let not man put asunder.")
    expect(VERSE.en.ref).toBe("Mark 10:9")
    expect(VERSE.ta.text).toBe("ஆகையால், தேவன் இணைத்ததை மனுஷன் பிரிக்காதிருக்கக்கடவன் என்றார்.")
    expect(VERSE.ta.ref).toBe("மாற்கு 10:9")
  })

  it("has a camera path with no jumps that stays on the aisle indoors", () => {
    const out = { pos: [0, 0, 0], look: [0, 0, 0], roll: 0 }
    let prev: number[] | null = null
    let prevStep = 0
    let worst = 0
    let worstChange = 0
    for (let t = 0; t <= COVENANT_DURATION; t += 1 / 30) {
      covenantCamera(t, out)
      if (prev) {
        const step = Math.hypot(out.pos[0] - prev[0], out.pos[1] - prev[1], out.pos[2] - prev[2])
        worst = Math.max(worst, step)
        worstChange = Math.max(worstChange, Math.abs(step - prevStep))
        prevStep = step
      }
      prev = [...out.pos]
      expect(Math.abs(out.roll)).toBeLessThan(0.03)
      // Inside the nave the camera must stay within the aisle, clear of the pews.
      if (out.pos[2] < 0) expect(Math.abs(out.pos[0])).toBeLessThan(1)
      // It must fit through the doorway.
      if (Math.abs(out.pos[2]) < 1.5) expect(out.pos[1]).toBeLessThan(5)
    }
    expect(worst).toBeLessThan(0.5)
    // Speed changes gradually: no lurch anywhere on the path.
    expect(worstChange).toBeLessThan(0.05)
  })

  it("orders its sound cues and ends after landing", () => {
    for (let i = 1; i < CUES.length; i++) expect(CUES[i].t).toBeGreaterThan(CUES[i - 1].t)
    expect(COVENANT_LANDED).toBeLessThan(COVENANT_DURATION)
  })

  it("the clock honours this film's own length", () => {
    const c = new MasterClock(COVENANT_DURATION)
    c.seek(99)
    expect(c.time).toBe(COVENANT_DURATION)
  })
})
