import { describe, expect, it } from "vitest"
import { decodeInvite, encodeInvite, isPremium, themeOpen, toTheme, type Invite } from "../../../../lib/invite"
import { MasterClock } from "../madurai/timeline"
import { BISMILLAH, NIKAH_CUES, NIKAH_DURATION, NIKAH_LANDED, PLACE, nikahCamera } from "./story"

describe("Noor: A Nikah in Golden Light", () => {
  it("is a premium theme whose links round-trip", () => {
    const invite: Invite = { en: ["A", "B"], ta: ["அ", "ஆ"], date: "2027-02-14", time: "18:30", venue: "V", theme: "nikah" }
    expect(toTheme("nikah")).toBe("nikah")
    expect(isPremium("nikah")).toBe(true)
    expect(themeOpen("nikah", false)).toBe(false)
    expect(decodeInvite(encodeInvite(invite))!.theme).toBe("nikah")
  })

  it("keeps the opening words exactly as checked", () => {
    expect(BISMILLAH.ar).toBe("بِسْمِ ٱللَّٰهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ")
    expect(BISMILLAH.en).toBe("In the name of Allah, the Most Gracious, the Most Merciful")
    expect(BISMILLAH.ta).toBe("அளவற்ற அருளாளனும் நிகரற்ற அன்புடையோனுமாகிய அல்லாஹ்வின் திருப்பெயரால்")
  })

  it("has a smooth camera path that keeps off the water, clears the arches and climbs the steps", () => {
    const out = { pos: [0, 0, 0], look: [0, 0, 0], roll: 0 }
    let prev: number[] | null = null
    let prevStep = 0
    let worst = 0
    let worstChange = 0
    for (let t = 0; t <= NIKAH_DURATION; t += 1 / 30) {
      nikahCamera(t, out)
      const [x, y, z] = out.pos
      if (prev) {
        const step = Math.hypot(x - prev[0], y - prev[1], z - prev[2])
        worst = Math.max(worst, step)
        worstChange = Math.max(worstChange, Math.abs(step - prevStep))
        prevStep = step
      }
      prev = [...out.pos]
      expect(Math.abs(out.roll)).toBeLessThan(0.03)
      // Never walking on the pool.
      if (z < PLACE.poolFrom + 0.3 && z > PLACE.poolTo - 0.3) expect(Math.abs(x)).toBeGreaterThan(PLACE.poolHalf + 0.25)
      // Through the gateway's arch (4.4 m wide, springing at 4.6 m).
      if (Math.abs(z - PLACE.gateZ) < 2) {
        expect(Math.abs(x)).toBeLessThan(1.6)
        expect(y).toBeLessThan(4.4)
      }
      // At eye height above every step, and on the terrace once past its edge.
      // Six steps of 0.2 m between z = -8 and the terrace edge, each a third of a metre deep.
      if (z < -8 && z > PLACE.terraceFront) expect(y).toBeGreaterThan(1.4 + Math.min(PLACE.terraceY, (Math.floor((-8 - z) * 3) + 1) * 0.2))
      if (z < PLACE.terraceFront) expect(y).toBeGreaterThan(PLACE.terraceY + 1.4)
      // Through the pavilion's central arch (4 m wide).
      if (z < -15.5 && z > -17.2) expect(Math.abs(x)).toBeLessThan(1.3)
    }
    expect(worst).toBeLessThan(0.5)
    expect(worstChange).toBeLessThan(0.05)
  })

  it("orders its sound cues and ends after landing", () => {
    for (let i = 1; i < NIKAH_CUES.length; i++) expect(NIKAH_CUES[i].t).toBeGreaterThan(NIKAH_CUES[i - 1].t)
    expect(NIKAH_LANDED).toBeLessThan(NIKAH_DURATION)
  })

  it("the clock honours this film's own length", () => {
    const c = new MasterClock(NIKAH_DURATION)
    c.seek(99)
    expect(c.time).toBe(NIKAH_DURATION)
  })
})
