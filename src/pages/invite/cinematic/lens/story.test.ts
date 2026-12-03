import { describe, expect, it } from "vitest"
import { decodeInvite, encodeInvite, isPremium, themeOpen, toTheme, type Invite } from "../../../../lib/invite"
import { MasterClock } from "../madurai/timeline"
import { BEAT, CHAPTERS, LENS_CAMERA, LENS_CUES, LENS_DURATION, LENS_LANDED, PLACE, TAGLINE, at, chapterAt, fillDistance, lensCamera } from "./story"

describe("Love, Through the Lens", () => {
  it("is a premium theme whose links round-trip", () => {
    const invite: Invite = { en: ["A", "B"], ta: ["அ", "ஆ"], date: "2027-02-14", time: "07:30", venue: "V", theme: "lens" }
    expect(toTheme("lens")).toBe("lens")
    expect(isPremium("lens")).toBe(true)
    expect(themeOpen("lens", false)).toBe(false)
    expect(decodeInvite(encodeInvite(invite))!.theme).toBe("lens")
  })

  it("splits the scroll into the seven chapters, in order, with no gaps", () => {
    expect(CHAPTERS.map(c => c.id)).toEqual(["darkroom", "capture", "frozen", "gallery", "filmstrip", "album", "reveal"])
    expect(CHAPTERS[0].from).toBe(0)
    expect(CHAPTERS[CHAPTERS.length - 1].to).toBe(1)
    for (let i = 1; i < CHAPTERS.length; i++) expect(CHAPTERS[i].from).toBe(CHAPTERS[i - 1].to)
    expect(CHAPTERS.map(c => c.from)).toEqual([0, 0.1, 0.23, 0.38, 0.54, 0.69, 0.85])
    expect(chapterAt(0)).toBe(0)
    expect(chapterAt(at(0.5))).toBe(3)
    expect(chapterAt(LENS_LANDED)).toBe(6)
    expect(TAGLINE.en).toBe("Every Love Story Deserves to Be Captured.")
    for (const c of CHAPTERS) if (c.title) expect(c.title.ta.length).toBeGreaterThan(0)
  })

  it("places each mechanical beat inside its own chapter", () => {
    const within = (t: number, id: string) => expect(CHAPTERS[chapterAt(t)].id).toBe(id)
    within(BEAT.irisTo, "darkroom")
    within(BEAT.flash, "capture")
    within(BEAT.printsFrom, "frozen")
    within(BEAT.galleryFrom, "gallery")
    within(BEAT.lightFrom, "filmstrip")
    within(BEAT.foldTo, "filmstrip")
    within(BEAT.pagesFrom + 2 * BEAT.pageGap + BEAT.pageEach, "album")
    within(BEAT.wordsFadeTo, "reveal")
  })

  it("has a smooth camera that flies down the lens axis and keeps inside the gallery", () => {
    const out = { pos: [0, 0, 0], look: [0, 0, 0], roll: 0 }
    let prev: number[] | null = null
    let worst = 0
    for (let t = 0; t <= LENS_DURATION; t += 1 / 60) {
      lensCamera(t, out)
      const [x, y, z] = out.pos
      if (prev) worst = Math.max(worst, Math.hypot(x - prev[0], y - prev[1], z - prev[2]))
      prev = [...out.pos]
      expect(Math.abs(out.roll)).toBeLessThan(0.03)
      // Through the glass and the shutter, on the axis: the barrel's narrowest opening is 0.6 m.
      if (z < PLACE.lensFront + 0.3 && z > PLACE.shutterZ - 0.2) expect(Math.hypot(x, y)).toBeLessThan(0.25)
      // In the gallery: between its walls, under its ceiling, above its floor.
      if (z < PLACE.galleryEntrance && z > PLACE.galleryEnd) {
        expect(Math.abs(x)).toBeLessThan(PLACE.galleryHalf - 0.5)
        expect(y).toBeLessThan(PLACE.galleryCeiling - 0.4)
        expect(y).toBeGreaterThan(PLACE.floorY + 1)
      }
      // Never inside the plinth.
      if (Math.abs(z - PLACE.plinthZ) < PLACE.plinthD / 2 && Math.abs(x) < 1.9) expect(y).toBeGreaterThan(PLACE.plinthTop + 0.3)
    }
    // At 60 steps a second of story time, no jump larger than a stride: the gallery is a brisk
    // fly-through (about 50 m in under one screen of scrolling), nothing faster.
    expect(worst).toBeLessThan(0.26)
  })

  it("keys the camera in time order and ends over the album page", () => {
    for (let i = 1; i < LENS_CAMERA.length; i++) expect(LENS_CAMERA[i].t).toBeGreaterThan(LENS_CAMERA[i - 1].t)
    const out = { pos: [0, 0, 0], look: [0, 0, 0], roll: 0 }
    lensCamera(LENS_LANDED, out)
    expect(out.pos[1] - PLACE.pageTop).toBeGreaterThan(0.3)
    expect(Math.abs(out.pos[2] - PLACE.plinthZ)).toBeLessThan(0.2)
  })

  it("fills any screen shape with the end photograph", () => {
    for (const [fov, aspect] of [[38, 16 / 9], [38, 1], [58, 9 / 19.5], [58, 0.75]]) {
      const d = fillDistance(PLACE.heroW, PLACE.heroH, fov, aspect)
      const tan = Math.tan((fov * Math.PI) / 360)
      expect(d * tan).toBeLessThanOrEqual(PLACE.heroH / 2)
      expect(d * tan * aspect).toBeLessThanOrEqual(PLACE.heroW / 2)
    }
  })

  it("orders its sound cues within the film", () => {
    for (let i = 1; i < LENS_CUES.length; i++) expect(LENS_CUES[i].t).toBeGreaterThanOrEqual(LENS_CUES[i - 1].t)
    expect(LENS_CUES[LENS_CUES.length - 1].t).toBeLessThan(LENS_LANDED)
  })

  it("the clock honours this film's own length", () => {
    const c = new MasterClock(LENS_DURATION)
    c.seek(99)
    expect(c.time).toBe(LENS_DURATION)
  })
})
