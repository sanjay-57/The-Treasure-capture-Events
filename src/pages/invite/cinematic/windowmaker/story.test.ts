import { describe, expect, it } from "vitest"
import { decodeInvite, encodeInvite, isPremium, themeOpen, toTheme, type Invite } from "../../../../lib/invite"
import {
  CUT,
  FILM_LENGTH,
  HOLD_END,
  HOLD_START,
  LAYOUTS,
  LETTER,
  PLANES,
  SOUND_CUES,
  buildRig,
  crossOutline,
  cutDelta,
  deckle,
  finalPose,
  layoutFor,
  panelPieces,
  polygonArea,
  progressAt,
  projectToScreen,
  seamX,
  storyAt,
  toPlane,
  type Handoff,
  type Layout,
  type Pt,
} from "./story"

const layouts: Layout[] = [LAYOUTS.wide, LAYOUTS.tall]
const handoff: Record<Layout["name"], Handoff> = {
  wide: { rect: { x: 400, y: 60, width: 480, height: 660 }, vw: 1280, vh: 800 },
  tall: { rect: { x: 16, y: 70, width: 358, height: 500 }, vw: 390, vh: 844 },
}
const rigFor = (l: Layout) => buildRig(l, handoff[l.name], 5.6)
const pose = () => ({ pos: [0, 0, 0], look: [0, 0, 0], up: [0, 0, 0] })

describe("perspective alignment", () => {
  for (const l of layouts) {
    it(`${l.name}: glass corners project onto the screen-space cross exactly`, () => {
      const { near, mid } = panelPieces(l)
      const ref = (p: Pt) => projectToScreen(l, [l.camera[0] + p[0], l.camera[1] + p[1], PLANES.far])
      for (const [poly, z] of [[near, PLANES.near], [mid, PLANES.mid]] as const) {
        for (const p of poly) {
          const [x, y] = toPlane(l, p, z)
          const seen = projectToScreen(l, [x, y, z])
          const want = ref(p)
          expect(seen[0]).toBeCloseTo(want[0], 10)
          expect(seen[1]).toBeCloseTo(want[1], 10)
        }
      }
    })

    it(`${l.name}: the two nearer panels exactly fill the window apart from the cross`, () => {
      const { near, mid } = panelPieces(l)
      const window = 4 * l.W * l.H
      expect(polygonArea(near) + polygonArea(mid) + polygonArea(crossOutline(l))).toBeCloseTo(window, 8)
    })

    it(`${l.name}: panels are separate works away from the sightline`, () => {
      // Half a unit to the side, the near piece's channel edge moves well off the cross on screen.
      const { near } = panelPieces(l)
      const [x, y] = toPlane(l, near[1], PLANES.near)
      const shifted: Layout = { ...l, camera: [l.camera[0] + 0.5, l.camera[1], l.camera[2]] }
      const seen = projectToScreen(shifted, [x, y, PLANES.near])
      const aligned = projectToScreen(l, [x, y, PLANES.near])
      expect(Math.abs(seen[0] - aligned[0])).toBeGreaterThan(0.05)
    })

    it(`${l.name}: the camera holds still and upright at the exact alignment position`, () => {
      const rig = rigFor(l)
      for (const t of [HOLD_START + 0.001, 8.5, HOLD_END - 0.001]) {
        const p = rig(t, pose())
        p.pos.forEach((v, c) => expect(v).toBeCloseTo(l.camera[c], 2))
        expect(p.look[0]).toBeCloseTo(l.camera[0], 2)
        expect(p.look[1]).toBeCloseTo(l.camera[1], 2)
        expect(p.up[1]).toBeCloseTo(1, 4)
      }
    })

    it(`${l.name}: the horizon stays level through the lateral move`, () => {
      const rig = rigFor(l)
      for (let t = 0; t <= HOLD_START; t += 0.1) {
        const p = rig(t, pose())
        // Upright with no roll: the look may pitch, but the camera never tilts sideways.
        expect(p.up).toEqual([0, 1, 0])
      }
    })

    it(`${l.name}: the glide never lurches or stops early, and decelerates into the hold`, () => {
      const rig = rigFor(l)
      const speed: number[] = []
      let prev = rig(0, pose()).pos.slice()
      for (let t = 1 / 60; t <= HOLD_START; t += 1 / 60) {
        const p = rig(t, pose()).pos
        speed.push(Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]))
        prev = p.slice()
      }
      for (let i = 1; i < speed.length; i++) expect(Math.abs(speed[i] - speed[i - 1])).toBeLessThan(0.004)
      expect(speed[0]).toBeGreaterThan(speed[speed.length - 1] * 20)
    })

    it(`${l.name}: the match cut changes position by one fixed translation and nothing else`, () => {
      const rig = rigFor(l)
      const dl = cutDelta(l)
      const a = rig(CUT - 0.0005, pose())
      const b = rig(CUT + 0.0005, pose())
      for (let c = 0; c < 3; c++) {
        expect(b.pos[c] - a.pos[c]).toBeCloseTo(dl[c], 1)
        expect(b.look[c] - a.look[c]).toBeCloseTo(dl[c], 1)
        expect(b.up[c] - a.up[c]).toBeCloseTo(0, 2)
      }
      // The seam and the letter's edge are the same line after that translation.
      expect(seamX(l) + dl[0]).toBeCloseTo(LETTER.cx - LETTER.width / 2, 8)
      expect(dl[1]).toBe(0)
    })

    it(`${l.name}: outside the cut the camera never jumps`, () => {
      const rig = rigFor(l)
      let prev = rig(0, pose()).pos.slice()
      for (let t = 0.02; t <= FILM_LENGTH; t += 0.02) {
        const p = rig(t, pose()).pos
        const step = Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2])
        if (!(t - 0.02 < CUT && t >= CUT)) expect(step).toBeLessThan(0.42)
        prev = p.slice()
      }
    })

    it(`${l.name}: the last frame lands the sheet on the HTML letter`, () => {
      const h = handoff[l.name]
      const H = 5.6
      const rig = rigFor(l)
      const p = rig(FILM_LENGTH, pose())
      const end = finalPose(l, h, H)
      p.pos.forEach((v, c) => expect(v).toBeCloseTo(end.pos[c], 3))
      const tan = Math.tan((l.fov * Math.PI) / 360)
      const pxPerUnit = h.vh / (2 * p.pos[1] * tan)
      expect(H * pxPerUnit).toBeCloseTo(h.rect.height, 2)
      const centreY = h.vh / 2 + (LETTER.cz - p.pos[2]) * pxPerUnit
      const centreX = h.vw / 2 + (LETTER.cx - p.pos[0]) * pxPerUnit
      expect(centreY).toBeCloseTo(h.rect.y + h.rect.height / 2, 2)
      expect(centreX).toBeCloseTo(h.rect.x + h.rect.width / 2, 2)
    })
  }

  it("chooses a separate portrait target", () => {
    expect(layoutFor(0.46).name).toBe("tall")
    expect(layoutFor(1.6).name).toBe("wide")
  })
})

describe("scroll mapping", () => {
  it("runs the whole film from the top of the track to the bottom", () => {
    expect(storyAt(0)).toBe(0)
    expect(storyAt(1)).toBeCloseTo(FILM_LENGTH, 8)
    expect(storyAt(-1)).toBe(0)
    expect(storyAt(2)).toBeCloseTo(FILM_LENGTH, 8)
  })

  it("only ever moves forward as the page scrolls down, with no jumps", () => {
    let prev = storyAt(0)
    for (let p = 0.001; p <= 1; p += 0.001) {
      const t = storyAt(p)
      expect(t).toBeGreaterThan(prev)
      expect(t - prev).toBeLessThan(0.05)
      prev = t
    }
  })

  it("is exactly reversible, so scrolling back retraces the same path", () => {
    for (let t = 0; t <= FILM_LENGTH; t += 0.25) expect(storyAt(progressAt(t))).toBeCloseTo(t, 8)
  })

  it("gives the cross more scroll than the same length of film elsewhere", () => {
    const hold = progressAt(HOLD_END) - progressAt(HOLD_START)
    const before = progressAt(HOLD_START) - progressAt(HOLD_START - (HOLD_END - HOLD_START))
    expect(hold).toBeCloseTo(before * 3, 8)
  })

  it("keeps sound on the hold", () => {
    const note = SOUND_CUES.find(c => c.kind === "note")!
    expect(note.t).toBeGreaterThanOrEqual(HOLD_START)
    expect(note.t).toBeLessThan(HOLD_END)
  })
})

describe("theme and page", () => {
  it("is a premium theme whose links round-trip", () => {
    const invite: Invite = { en: ["A", "B"], ta: ["அ", "ஆ"], date: "2027-02-14", time: "06:30", venue: "V", theme: "windowmaker" }
    expect(toTheme("windowmaker")).toBe("windowmaker")
    expect(isPremium("windowmaker")).toBe(true)
    expect(themeOpen("windowmaker", false)).toBe(false)
    expect(decodeInvite(encodeInvite(invite))!.theme).toBe("windowmaker")
  })

  it("has a deckled outline inside the page", () => {
    for (const [x, y] of deckle()) {
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThanOrEqual(1)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y).toBeLessThanOrEqual(1)
    }
  })
})
