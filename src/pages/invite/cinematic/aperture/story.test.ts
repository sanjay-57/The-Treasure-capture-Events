import { describe, expect, it } from "vitest"
import { decodeInvite, encodeInvite, isPremium, themeOpen, toTheme, type Invite } from "../../../../lib/invite"
import {
  BEATS,
  CHOSEN_FRAME,
  FILM_LENGTH,
  IRIS,
  LAND_END,
  LAYOUTS,
  PRINT,
  PRINT_H,
  SHEET,
  SOUND_CUES,
  TABLE,
  buildRig,
  fStop,
  finalPose,
  frameCentre,
  frameCounter,
  irisRadius,
  layoutFor,
  progressAt,
  scrollMap,
  storyAt,
  type Handoff,
  type Layout,
  type Pose,
} from "./story"

const layouts: Layout[] = [LAYOUTS.wide, LAYOUTS.tall]
const handoff: Record<Layout["name"], Handoff> = {
  wide: { rect: { x: 400, y: 60, width: 480, height: 650 }, vw: 1280, vh: 800 },
  tall: { rect: { x: 16, y: 80, width: 358, height: 484 }, vw: 390, vh: 844 },
}
const pose = (): Pose => ({ pos: [0, 0, 0], look: [0, 0, 0], up: [0, 0, 0], fov: 0, roll: 0 })

describe("scroll mapping", () => {
  it("tiles the film end to end", () => {
    expect(BEATS[0][0]).toBe(0)
    for (let i = 1; i < BEATS.length; i++) expect(BEATS[i][0]).toBe(BEATS[i - 1][1])
    expect(BEATS[BEATS.length - 1][1]).toBe(FILM_LENGTH)
  })
  it("runs the whole film top to bottom, only forward, with no jumps", () => {
    expect(storyAt(0)).toBe(0)
    expect(storyAt(1)).toBeCloseTo(FILM_LENGTH, 8)
    let prev = 0
    for (let p = 0.001; p <= 1; p += 0.001) {
      const t = storyAt(p)
      expect(t).toBeGreaterThan(prev)
      expect(t - prev).toBeLessThan(0.05)
      prev = t
    }
  })
  it("is exactly reversible, so scrolling back retraces the path", () => {
    for (let t = 0; t <= FILM_LENGTH; t += 0.25) expect(storyAt(progressAt(t))).toBeCloseTo(t, 8)
  })
  it("gives a heavier beat more scroll", () => {
    const { progressAt: pa } = scrollMap([[0, 1, 1], [1, 2, 3]])
    expect(pa(2) - pa(1)).toBeCloseTo(0.75, 8)
  })
})

describe("the iris", () => {
  it("opens from a pinhole to a wide aperture, and reads as real f-stops", () => {
    expect(irisRadius(0)).toBeLessThan(IRIS.R * 0.25)
    expect(irisRadius(3.2)).toBeCloseTo(IRIS.R, 1)
    expect(fStop(0)).toBe("22")
    expect(fStop(3.4)).toBe("1.8")
  })
})

describe("the camera", () => {
  for (const l of layouts) {
    const rig = buildRig(l, handoff[l.name])

    it(`${l.name}: passes through the iris while it is wide open`, () => {
      let tCross = 0
      for (let t = 0; t < 4; t += 0.005) {
        if (rig(t, pose()).pos[2] <= IRIS.z) {
          tCross = t
          break
        }
      }
      expect(tCross).toBeGreaterThan(1)
      const p = rig(tCross, pose())
      const off = Math.hypot(p.pos[0], p.pos[1] - IRIS.y)
      expect(irisRadius(tCross)).toBeGreaterThan(off + 1.2)
    })

    it(`${l.name}: starts on the pinhole and keeps within sensible lens and roll limits`, () => {
      const s = rig(0, pose())
      expect(s.pos).toEqual([0, 6.63, 28].map(v => expect.closeTo(v, 4)))
      expect(s.fov).toBeCloseTo(l.fovStart, 4)
      for (let t = 0; t <= FILM_LENGTH; t += 0.05) {
        const p = rig(t, pose())
        expect(p.fov).toBeGreaterThan(18)
        expect(p.fov).toBeLessThan(61)
        expect(Math.abs(p.roll)).toBeLessThan(0.25)
      }
    })

    it(`${l.name}: never gets below the table or leaves the studio`, () => {
      for (let t = 0; t <= FILM_LENGTH; t += 0.05) {
        const p = rig(t, pose())
        expect(p.pos[1]).toBeGreaterThan(1.2)
        expect(Math.abs(p.pos[0])).toBeLessThan(TABLE.w)
        // The camera starts inside the lens barrel, a few units behind the iris.
        expect(p.pos[2]).toBeLessThan(29)
      }
    })

    it(`${l.name}: speeds change gradually, with no lurch`, () => {
      let prev = rig(0, pose()).pos.slice()
      let prevStep = 0
      let worst = 0
      for (let t = 1 / 60; t <= FILM_LENGTH; t += 1 / 60) {
        const q = rig(t, pose()).pos
        const step = Math.hypot(q[0] - prev[0], q[1] - prev[1], q[2] - prev[2])
        worst = Math.max(worst, Math.abs(step - prevStep))
        expect(step).toBeLessThan(0.28)
        prevStep = step
        prev = q.slice()
      }
      expect(worst).toBeLessThan(0.02)
    })

    it(`${l.name}: lands the print exactly on the HTML letter and then holds`, () => {
      const h = handoff[l.name]
      const end = finalPose(l.fovEnd, h)
      for (const t of [LAND_END, 21, FILM_LENGTH]) {
        const p = rig(t, pose())
        p.pos.forEach((v, c) => expect(v).toBeCloseTo(end.pos[c], 3))
        expect(p.fov).toBeCloseTo(l.fovEnd, 4)
        expect(p.roll).toBeCloseTo(0, 6)
        expect(p.up).toEqual([0, 0, -1].map(v => expect.closeTo(v, 4)))
      }
      const tan = Math.tan((l.fovEnd * Math.PI) / 360)
      const px = h.vh / (2 * end.pos[1] * tan)
      expect(PRINT_H * px).toBeCloseTo(h.rect.height, 2)
      expect(h.vw / 2 + (PRINT.cx - end.pos[0]) * px).toBeCloseTo(h.rect.x + h.rect.width / 2, 2)
      expect(h.vh / 2 + (PRINT.cz - end.pos[2]) * px).toBeCloseTo(h.rect.y + h.rect.height / 2, 2)
    })

    it(`${l.name}: looks straight down onto the circled frame`, () => {
      const [fx, fz] = frameCentre(SHEET.chosen.col, SHEET.chosen.row)
      const p = rig(14.2, pose())
      expect(p.look[1]).toBeCloseTo(0, 1)
      expect(Math.abs(p.look[0] - fx)).toBeLessThan(SHEET.w / 2)
      expect(Math.abs(p.look[2] - fz)).toBeLessThan(SHEET.h / 2)
    })
  }

  it("chooses a separate portrait layout", () => {
    expect(layoutFor(0.46).name).toBe("tall")
    expect(layoutFor(1.6).name).toBe("wide")
  })
})

describe("the contact sheet", () => {
  it("keeps every frame on the sheet, and the viewfinder counter stops on the chosen one", () => {
    for (let r = 0; r < SHEET.rows; r++) {
      for (let c = 0; c < SHEET.cols; c++) {
        const [x, z] = frameCentre(c, r)
        expect(Math.abs(x - SHEET.cx)).toBeLessThan(SHEET.w / 2)
        expect(Math.abs(z - SHEET.cz)).toBeLessThan(SHEET.h / 2)
      }
    }
    expect(frameCounter(0)).toBe(1)
    expect(frameCounter(14)).toBe(CHOSEN_FRAME)
  })
  it("keeps sound on its beats", () => {
    for (let i = 1; i < SOUND_CUES.length; i++) expect(SOUND_CUES[i].t).toBeGreaterThan(SOUND_CUES[i - 1].t)
  })
})

describe("theme", () => {
  it("is a premium theme whose links round-trip", () => {
    const invite: Invite = { en: ["A", "B"], ta: ["அ", "ஆ"], date: "2027-02-14", time: "06:30", venue: "V", theme: "aperture" }
    expect(toTheme("aperture")).toBe("aperture")
    expect(isPremium("aperture")).toBe(true)
    expect(themeOpen("aperture", false)).toBe(false)
    expect(decodeInvite(encodeInvite(invite))!.theme).toBe("aperture")
  })
})
