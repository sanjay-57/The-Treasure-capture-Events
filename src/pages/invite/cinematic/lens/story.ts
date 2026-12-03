import { cameraAt, type CameraKey } from "../madurai/timeline"

/*
 * "Love, Through the Lens": the film in story time, free of React and Three.js.
 *
 * One normalised timeline drives everything. Scroll progress p (0–1 over the pinned
 * track) maps linearly to story time t = p × LENS_LANDED, so each chapter's share of
 * the scroll is exactly the share written in CHAPTERS. Every pose, light and overlay
 * is a pure function of t: any position can be jumped to, replayed or scrolled back.
 *
 * One world, one continuous camera:
 *   a lens floating in a dark studio → through its glass, iris and shutter → a flash →
 *   a print in the dark → a gallery of framed prints → a filmstrip → an album on a
 *   gallery plinth → the album's last page, which becomes the invitation's page.
 */

/** Story time when the album page fills the screen; the HTML invitation then rises over it. */
export const LENS_LANDED = 36
export const LENS_DURATION = 36.8

export const COLOR = {
  charcoal: "#111112",
  black: "#08090B",
  champagne: "#D6C1A0",
  ivory: "#F4F0E8",
  silver: "#B7B5B1",
  bronze: "#98764E",
  /** Darker bronze for text and buttons on ivory, where #98764E is too light to read. */
  deepBronze: "#6E5233",
  muted: "#6B6862",
  blush: "#E9CFC4",
  line: "rgba(152,118,78,0.42)",
} as const

export type ChapterId = "darkroom" | "capture" | "frozen" | "gallery" | "filmstrip" | "album" | "reveal"
export interface Chapter {
  id: ChapterId
  /** Share of the scroll track, 0–1. */
  from: number
  to: number
  label: { en: string; ta: string }
  /** The chapter's line, shown as HTML over the film. Absent: the image carries it alone. */
  title?: { en: string; ta: string }
}

export const CHAPTERS: readonly Chapter[] = [
  { id: "darkroom", from: 0, to: 0.1, label: { en: "The Darkroom", ta: "இருட்டறை" }, title: { en: "Every moment begins with a frame.", ta: "ஒவ்வொரு தருணமும் ஒரு சட்டகத்தில் தொடங்குகிறது." } },
  { id: "capture", from: 0.1, to: 0.23, label: { en: "Capturing the Moment", ta: "தருணத்தைப் படம்பிடித்தல்" }, title: { en: "One moment. A lifetime of memories.", ta: "ஒரு தருணம். வாழ்நாள் முழுதும் நினைவுகள்." } },
  { id: "frozen", from: 0.23, to: 0.38, label: { en: "The Frozen Moment", ta: "உறைந்த தருணம்" }, title: { en: "The beauty of a moment is that it never has to end.", ta: "ஒரு தருணத்தின் அழகு, அது ஒருபோதும் முடிய வேண்டியதில்லை என்பதே." } },
  { id: "gallery", from: 0.38, to: 0.54, label: { en: "Walking Through Memories", ta: "நினைவுகளின் வழியே" }, title: { en: "Every frame holds a story.", ta: "ஒவ்வொரு சட்டகமும் ஒரு கதையைச் சுமக்கிறது." } },
  { id: "filmstrip", from: 0.54, to: 0.69, label: { en: "The Filmstrip", ta: "படச்சுருள்" } },
  { id: "album", from: 0.69, to: 0.85, label: { en: "The Wedding Album", ta: "திருமண ஆல்பம்" }, title: { en: "Two stories. One beautiful beginning.", ta: "இரு கதைகள். ஓர் அழகிய தொடக்கம்." } },
  { id: "reveal", from: 0.85, to: 1, label: { en: "The Invitation", ta: "அழைப்பிதழ்" } },
]

export const TAGLINE = { en: "Every Love Story Deserves to Be Captured.", ta: "ஒவ்வொரு காதல் கதையும் படம்பிடிக்கப்பட வேண்டியதே." } as const

/** Story time at a share of the scroll. */
export const at = (p: number) => p * LENS_LANDED
export const chapterAt = (t: number) => {
  const p = t / LENS_LANDED
  for (let i = CHAPTERS.length - 1; i > 0; i--) if (p >= CHAPTERS[i].from) return i
  return 0
}

/** The mechanical beats, in story time. Scene, sound and tests all read these. */
export const BEAT = {
  /** The iris opens from f/16 to wide open. */
  irisFrom: 0.5,
  irisTo: 3.3,
  /** The camera reaches the front element and passes through the glass. */
  frontGlass: 5.3,
  /** The first shutter curtain drops. */
  shutterFrom: 5.95,
  shutterTo: 6.25,
  /** The flash fires. */
  flash: 6.32,
  /** The print develops out of the flash's white. */
  developTo: 8.2,
  /** More prints come out of the dark. */
  printsFrom: 11.1,
  printsTo: 13.5,
  /** The gallery's lights come on, one by one. */
  galleryFrom: 13.7,
  galleryTo: 15.6,
  /** The end photograph fills the screen; the frame becomes a frame of film. */
  fill: 19.3,
  /** Frames light up along the strip. */
  lightFrom: 20.4,
  lightTo: 22.6,
  /** The strip folds into a stack on the plinth. */
  foldFrom: 22.6,
  foldTo: 24.6,
  /** The film becomes paper; the cover closes over the block. */
  paperFrom: 24.4,
  paperTo: 25.2,
  coverCloseFrom: 24.9,
  coverCloseTo: 25.9,
  /** The cover opens again and the pages turn. */
  coverOpenFrom: 26.7,
  coverOpenTo: 27.7,
  pagesFrom: 27.5,
  pageEach: 0.95,
  pageGap: 0.68,
  /** Warm light rises; the last page's words fade as the page fills the screen. */
  warmFrom: 30.6,
  warmTo: 32.8,
  wordsFadeFrom: 33.2,
  wordsFadeTo: 34.4,
} as const

export const PAGE_TURNS = 3

/** The world's fixed places, shared by the scene and the tests. Metres; the floor is y = −1.6. */
export const PLACE = {
  floorY: -1.6,
  /** The lens: centre of its front element on the z axis. */
  lensFront: 0.12,
  lensRear: -2.35,
  irisZ: -0.82,
  shutterZ: -2.72,
  /** The first print, upright, facing +z. */
  print: [0, 0, -14] as const,
  /** The gallery: walls at |x| = halfWidth from z = entrance to the end wall. */
  galleryEntrance: -22,
  galleryEnd: -62,
  galleryHalf: 3.5,
  galleryCeiling: 2.8,
  /** The end photograph's centre, on the end wall. */
  heroY: 0.2,
  heroW: 1.5,
  heroH: 1,
  /** The plinth the album rests on. */
  plinthZ: -58.2,
  plinthTop: -0.6,
  plinthW: 3.2,
  plinthD: 1.7,
  /** The album's page, as it lies open. */
  pageW: 1.2,
  pageD: 1.0667,
  /** Height of the open page's surface. */
  pageTop: -0.48,
} as const

const P = PLACE
const look = (x: number, y: number, z: number) => [x, y, z] as const

/**
 * The camera, keyed in story time. Within the lens, along the axis; in the gallery,
 * at eye height (y = 0 is 1.6 m above the floor); over the album, looking down.
 */
export const LENS_CAMERA: readonly CameraKey[] = [
  { t: 0, pos: [2.7, 0.95, 5.4], look: look(0, 0, -0.4) },
  { t: 1.8, pos: [2.0, 0.62, 5.0], look: look(0, 0, -0.4) },
  { t: 3.6, pos: [0.7, 0.2, 4.4], look: look(0, 0, -0.8) },
  { t: 4.6, pos: [0.08, 0.02, 2.4], look: look(0, 0, -6) },
  { t: BEAT.frontGlass, pos: [0, 0, 0.55], look: look(0, 0, -8) },
  { t: 6.1, pos: [0, 0, -1.7], look: look(0, 0, -10) },
  { t: 6.7, pos: [0, 0.02, -3.6], look: look(0, 0, -14) },
  { t: 8.3, pos: [0, 0.12, -9.3], look: look(0, 0, -14) },
  { t: 9.8, pos: [-2.6, 0.7, -10.9], look: look(0, 0, -14) },
  { t: 11.3, pos: [-3.7, 1.05, -14.9], look: look(0, 0.05, -14.2) },
  { t: 12.6, pos: [-0.8, 0.9, -8.4], look: look(0.3, 0.2, -16) },
  { t: 13.7, pos: [0.5, 0.45, -10.2], look: look(0, 0.1, -24) },
  { t: 15.1, pos: [0.15, 0.1, -20.5], look: look(-0.4, 0, -40) },
  { t: 16.6, pos: [0.55, 0, -32], look: look(-0.6, 0.1, -50) },
  { t: 18.1, pos: [-0.2, 0.08, -46], look: look(0, P.heroY, -62) },
  { t: BEAT.fill, pos: [0, P.heroY, -60.6], look: look(0, P.heroY, -62) },
  { t: 20.4, pos: [0.15, 0.42, -56.4], look: look(0, 0.12, -61.8) },
  { t: 21.4, pos: [-2.3, 0.42, -56.4], look: look(-2.3, 0.15, -61.4) },
  { t: 22.6, pos: [2.2, 0.62, -56.2], look: look(2.0, 0.1, -61.3) },
  { t: 23.7, pos: [0.9, 1.35, -54.8], look: look(0, -0.3, -59.4) },
  { t: 24.8, pos: [0.35, 1.2, -55.6], look: look(0, -0.5, P.plinthZ) },
  { t: 25.9, pos: [1.45, 0.25, -56.3], look: look(0, -0.5, P.plinthZ) },
  { t: 26.8, pos: [0.65, 0.85, -56.1], look: look(0, -0.52, P.plinthZ) },
  { t: 27.8, pos: [0, 1.3, -56.55], look: look(0, -0.55, P.plinthZ - 0.1) },
  { t: 29.8, pos: [0, 1.35, -56.85], look: look(0, -0.58, P.plinthZ - 0.1) },
  { t: 30.8, pos: [0.12, 1.15, -57.15], look: look(0.25, -0.6, P.plinthZ - 0.08) },
  { t: 32.6, pos: [0.5, 0.55, -57.85], look: look(0.6, -0.6, P.plinthZ - 0.02) },
  { t: 34.6, pos: [0.6, 0.0, -58.13], look: look(0.6, -0.6, P.plinthZ - 0.01) },
  { t: LENS_DURATION, pos: [0.6, -0.02, -58.14], look: look(0.6, -0.6, P.plinthZ - 0.01) },
]

const SAMPLES = 1440
const COLUMNS = 7 // position, look, roll
let path: Float32Array | null = null

/**
 * The keyed path through a short moving average. Its radius is small so the precise
 * moments (passing the glass, the photograph filling the screen) stay where they are keyed.
 */
function buildPath() {
  const end = LENS_CAMERA[LENS_CAMERA.length - 1].t
  const out = { pos: [0, 0, 0], look: [0, 0, 0] }
  let cur = new Float32Array((SAMPLES + 1) * COLUMNS)
  for (let i = 0; i <= SAMPLES; i++) {
    cameraAt((i / SAMPLES) * end, out, LENS_CAMERA)
    cur.set([...out.pos, ...out.look, 0], i * COLUMNS)
  }
  const radius = Math.round((0.22 / end) * SAMPLES)
  for (let pass = 0; pass < 3; pass++) {
    const next = new Float32Array(cur.length)
    for (let i = 0; i <= SAMPLES; i++) {
      for (let c = 0; c < COLUMNS; c++) {
        let sum = 0
        let n = 0
        for (let k = -radius; k <= radius; k++) {
          const j = Math.min(SAMPLES, Math.max(0, i + k))
          sum += cur[j * COLUMNS + c]
          n++
        }
        next[i * COLUMNS + c] = sum / n
      }
    }
    cur = next
  }
  // A whisper of banking into sideways movement, as a hand-guided camera would have.
  for (let i = 0; i <= SAMPLES; i++) {
    const a = Math.max(0, i - 8)
    const b = Math.min(SAMPLES, i + 8)
    const vx = ((cur[b * COLUMNS] - cur[a * COLUMNS]) / ((b - a) / SAMPLES)) / end
    cur[i * COLUMNS + 6] = Math.max(-0.02, Math.min(0.02, -vx * 0.01))
  }
  return cur
}

/** Where the camera is at story time `t`. */
export function lensCamera(t: number, out: { pos: number[]; look: number[]; roll: number }) {
  path ??= buildPath()
  const end = LENS_CAMERA[LENS_CAMERA.length - 1].t
  const x = (Math.min(end, Math.max(0, t)) / end) * SAMPLES
  const i = Math.min(SAMPLES - 1, Math.floor(x))
  const k = x - i
  const v = (c: number) => path![i * COLUMNS + c] * (1 - k) + path![(i + 1) * COLUMNS + c] * k
  out.pos[0] = v(0)
  out.pos[1] = v(1)
  out.pos[2] = v(2)
  out.look[0] = v(3)
  out.look[1] = v(4)
  out.look[2] = v(5)
  out.roll = v(6)
  return out
}

/**
 * Distance from a w × h picture at which it just fills a camera of this vertical field
 * of view and aspect, with a little to spare at the edges.
 */
export function fillDistance(w: number, h: number, fovDeg: number, aspect: number) {
  const tan = Math.tan((fovDeg * Math.PI) / 360)
  return Math.min(h / 2 / tan, w / 2 / (tan * aspect)) * 0.94
}

export type LensCue =
  | { readonly t: number; readonly kind: "whirr" | "click" | "shutter" | "flash" | "film" | "page" | "cover" | "lights" }
  | { readonly t: number; readonly kind: "note"; readonly n: number }

/**
 * Sound beats in story time, all synthesised: the focus ring, the iris detents, the
 * shutter, the flash, a film advance, the album's cover and pages, and a few soft notes.
 */
export const LENS_CUES: readonly LensCue[] = [
  { t: 0.3, kind: "note", n: 7 },
  { t: BEAT.irisFrom + 0.1, kind: "whirr" },
  { t: 1.2, kind: "click" },
  { t: 2.0, kind: "click" },
  { t: 2.8, kind: "click" },
  { t: 4.2, kind: "note", n: 12 },
  { t: BEAT.shutterFrom, kind: "shutter" },
  { t: BEAT.flash, kind: "flash" },
  { t: 9.2, kind: "note", n: 14 },
  { t: 11.4, kind: "note", n: 11 },
  { t: BEAT.galleryFrom + 0.1, kind: "lights" },
  { t: 16.8, kind: "note", n: 9 },
  { t: BEAT.fill + 0.2, kind: "note", n: 7 },
  { t: BEAT.lightFrom, kind: "film" },
  { t: BEAT.foldFrom + 0.4, kind: "film" },
  { t: BEAT.coverCloseTo - 0.08, kind: "cover" },
  { t: BEAT.coverOpenFrom + 0.1, kind: "cover" },
  { t: BEAT.pagesFrom + 0.2, kind: "page" },
  { t: BEAT.pagesFrom + BEAT.pageGap + 0.2, kind: "page" },
  { t: BEAT.pagesFrom + 2 * BEAT.pageGap + 0.2, kind: "page" },
  { t: 30.9, kind: "note", n: 12 },
  { t: 31.2, kind: "note", n: 16 },
  { t: 31.5, kind: "note", n: 19 },
]
