/*
 * "Aperture: The Perfect Frame": the standard wedding-photography invitation.
 * Geometry, scroll mapping and camera rig, free of React and Three.js.
 *
 * The story: you scroll in through a camera's iris, which opens onto a darkroom
 * lightbox lit by a ruby safelight. The camera cranes round the table, rolls down
 * onto a contact sheet where one frame is circled, slides to a print that develops,
 * and locks overhead on the finished print, which is the real HTML invitation.
 * Scroll position is the only clock, and every move runs both ways.
 */

export const FILM_LENGTH = 22
export const REVEAL_FROM = 20.5
export const REVEAL_TO = 21.3
/** From here the camera has landed exactly on the printed invitation. */
export const LAND_END = 20.1

/** The site's own tokens (index.css), so the invitation belongs to the same brand. */
export const COLOR = {
  ink: "#0a0a0b",
  ink2: "#141416",
  ink3: "#1f1f22",
  paper: "#ffffff",
  mist: "#f4f4f5",
  smoke: "#e7e7e9",
  ruby: "#9b111e",
  rubyDeep: "#6e0b1a",
  rubyBright: "#c41e3a",
  rubySoft: "#fbe9eb",
  gold: "#a8791c",
  goldBright: "#d9b26a",
  goldSoft: "#fbf3df",
  muted: "#5f5b60",
  line: "rgba(10,10,11,0.14)",
} as const

export type Vec3 = [number, number, number]
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const smooth = (u: number) => u * u * (3 - 2 * u)
export const ease = (t: number, a: number, b: number) => smooth(clamp01((t - a) / (b - a)))

// ─── Scroll sets the story ───────────────────────────────────────────────────

/** How many screens of scrolling the whole sequence takes. */
export const TRACK_SCREENS = 5

export type Beat = readonly [from: number, to: number, weight: number]

/** Beats tile the film end to end; a heavier weight gives that stretch more scroll. */
export const BEATS: readonly Beat[] = [
  [0, 3.4, 1.5], // the iris opens
  [3.4, 9.4, 1.0], // the crane round the table
  [9.4, 14.2, 1.1], // the roll onto the contact sheet, one frame circled
  [14.2, LAND_END, 1.0], // the slide to the print, which develops
  [LAND_END, FILM_LENGTH, 0.9], // the lock
]

export function scrollMap(beats: readonly Beat[]) {
  const total = beats.reduce((s, [a, b, w]) => s + (b - a) * w, 0)
  const end = beats[beats.length - 1][1]
  const storyAt = (p: number) => {
    let u = clamp01(p) * total
    for (const [a, b, w] of beats) {
      const len = (b - a) * w
      if (u <= len) return a + u / w
      u -= len
    }
    return end
  }
  const progressAt = (t: number) => {
    const x = Math.min(end, Math.max(0, t))
    let acc = 0
    for (const [a, b, w] of beats) {
      if (x <= b) return (acc + (x - a) * w) / total
      acc += (b - a) * w
    }
    return 1
  }
  return { storyAt, progressAt, total }
}
export const { storyAt, progressAt } = scrollMap(BEATS)

// ─── The world ───────────────────────────────────────────────────────────────

/** The lightbox top is y = 0. One unit is a few centimetres of table. */
export const TABLE = { w: 24, d: 13 }
export const PRINT_ASPECT = 0.74
/** Corner radius of the print, as a fraction of its width. Shared with the HTML page. */
export const PRINT_RADIUS = 0.03
export const PRINT = { cx: 4.2, cz: 0.4, width: 4.2, y: 0.03 }
export const PRINT_H = PRINT.width / PRINT_ASPECT
export const SHEET = { cx: -5.4, cz: 0.2, w: 7.6, h: 4.9, cols: 6, rows: 4, margin: 0.4, chosen: { col: 3, row: 1 } }

/** World position of a frame's centre on the contact sheet. */
export function frameCentre(col: number, row: number): [number, number] {
  const cw = (SHEET.w - SHEET.margin * 2) / SHEET.cols
  const ch = (SHEET.h - SHEET.margin * 2) / SHEET.rows
  return [SHEET.cx - SHEET.w / 2 + SHEET.margin + (col + 0.5) * cw, SHEET.cz - SHEET.h / 2 + SHEET.margin + (row + 0.5) * ch]
}
export const CHOSEN_FRAME = SHEET.chosen.row * SHEET.cols + SHEET.chosen.col + 1

/** The camera iris, in the xy plane facing +z. Blades pivot on a ring of radius R. */
export const IRIS = { z: 19, y: 4.5, R: 3.2, blades: 9 }
export const irisOpen = (t: number) => ease(t, 0.35, 3.0)
/** Blade tilt: 0 is wide open, near 1.4 is nearly shut. The aperture's inradius is R·cos(β). */
export const irisBeta = (t: number) => mix(1.37, 0, irisOpen(t))
export const irisRadius = (t: number) => IRIS.R * Math.cos(irisBeta(t))

/** Standard stops, so the viewfinder reads like a real one. */
export const STOPS = ["22", "16", "11", "8", "5.6", "4", "2.8", "2", "1.8"] as const
export const fStop = (t: number) => STOPS[Math.min(STOPS.length - 1, Math.floor(irisOpen(t) * STOPS.length))]

/** The viewfinder's frame counter: it winds along the contact sheet and stops on the chosen frame. */
export const frameCounter = (t: number) => Math.max(1, Math.round(mix(1, CHOSEN_FRAME, ease(t, 9.6, 13.2))))
/** How far the circle around the chosen frame has been drawn. */
export const circleDraw = (t: number) => ease(t, 12.2, 14.4)
/** How far the print has developed. */
export const developAmount = (t: number) => ease(t, 15.2, 19.3)
/** Autofocus: 0 hunting, 1 locked on the names. */
export const autofocus = (t: number) => ease(t, 19.5, 20.3)

// ─── Camera rig ──────────────────────────────────────────────────────────────

export interface Layout {
  name: "wide" | "tall"
  fovStart: number
  fovEnd: number
}
export const LAYOUTS: Record<Layout["name"], Layout> = {
  wide: { name: "wide", fovStart: 20, fovEnd: 34 },
  tall: { name: "tall", fovStart: 26, fovEnd: 44 },
}
export const layoutFor = (aspect: number): Layout => (aspect < 0.85 ? LAYOUTS.tall : LAYOUTS.wide)

export interface Handoff {
  rect: { x: number; y: number; width: number; height: number }
  vw: number
  vh: number
}
export interface Pose {
  pos: number[]
  look: number[]
  up: number[]
  fov: number
  roll: number
}

/** The overhead camera whose image of the print coincides with the HTML letter. */
export function finalPose(fov: number, h: Handoff) {
  const tan = Math.tan((fov * Math.PI) / 360)
  const d = PRINT_H / (h.rect.height / h.vh) / (2 * tan)
  const unit = (2 * d * tan) / h.vh
  const offX = (h.rect.x + h.rect.width / 2 - h.vw / 2) * unit
  const offY = (h.rect.y + h.rect.height / 2 - h.vh / 2) * unit
  const x = PRINT.cx - offX
  const z = PRINT.cz - offY
  return { pos: [x, d, z] as Vec3, look: [x, 0, z] as Vec3, d }
}

interface Key {
  t: number
  pos: Vec3
  look: Vec3
  up?: Vec3
  fov: number
  roll?: number
}
const UP: Vec3 = [0, 1, 0]
const DOWN_UP: Vec3 = [0, 0, -1]
const COLS = 11
const SAMPLES = 1100

/**
 * Builds the whole move for one layout and one landing. Five different camera moves, none repeated
 * from the earlier invitations: a dolly-zoom through the iris, a crane orbit round the table,
 * a rolling dive to overhead, a slide across the table, and a descent into the exact landing.
 */
export function buildRig(layout: Layout, handoff: Handoff) {
  const end = finalPose(layout.fovEnd, handoff)
  const [cx, , cz] = [SHEET.cx, 0, SHEET.cz]
  const top = Math.max(9, end.d * 0.8)
  const fe = layout.fovEnd
  const fs = layout.fovStart
  const keys: Key[] = [
    // Through the lens: dolly forward while the lens widens, so the table seems to open up around us.
    { t: 0, pos: [0, 6.63, 28], look: [0, -2.0, 0], fov: fs },
    { t: 2.2, pos: [0, 4.7, 19.6], look: [0, 0.5, -2], fov: Math.min(60, fs * 1.5) },
    { t: 3.4, pos: [0, 5.2, 16.2], look: [0, 0.3, 0], fov: Math.min(60, fe + 14) },
    { t: 4.6, pos: [0.8, 5.8, 12.5], look: [-0.2, 0.2, 0.6], fov: Math.min(60, fe + 12) },
    // Crane and orbit: a long arc, rising away and then sinking low to the table's edge.
    { t: 6.8, pos: [6.2, 4.0, 10.4], look: [-0.6, 0.2, 0.4], fov: fe + 10 },
    { t: 9.0, pos: [11.2, 1.9, 5.2], look: [-1.0, 0.35, 0.2], fov: fe + 6 },
    // A rolling dive onto the contact sheet, ending straight down.
    { t: 11.2, pos: [3.0, 5.6, 4.6], look: [-4.6, 0.1, 0.2], up: [0.0, 0.92, -0.38], fov: fe + 4, roll: -0.2 },
    { t: 13.0, pos: [cx + 0.8, top * 0.8, cz + 2.2], look: [cx, 0, cz], up: [0, 0.35, -0.94], fov: fe + 2, roll: -0.08 },
    { t: 14.2, pos: [cx, top, cz + 0.1], look: [cx, 0, cz + 0.1], up: DOWN_UP, fov: fe },
    // Across the table, then down onto the print.
    { t: 17.4, pos: [mix(cx, end.pos[0], 0.82), top * 0.97, mix(cz, end.pos[2], 0.82)], look: [mix(cx, end.pos[0], 0.82), 0, mix(cz, end.pos[2], 0.82)], up: DOWN_UP, fov: fe },
    { t: LAND_END - 0.5, pos: [end.pos[0], end.d * 1.03, end.pos[2]], look: end.look, up: DOWN_UP, fov: fe },
    { t: LAND_END, pos: end.pos, look: end.look, up: DOWN_UP, fov: fe },
    { t: FILM_LENGTH, pos: end.pos, look: end.look, up: DOWN_UP, fov: fe },
  ]
  const flat = keys.map(k => [...k.pos, ...k.look, ...(k.up ?? UP), k.fov, k.roll ?? 0])

  const table = new Float32Array((SAMPLES + 1) * COLS)
  const row = new Array(COLS).fill(0)
  for (let s = 0; s <= SAMPLES; s++) {
    const t = (s / SAMPLES) * FILM_LENGTH
    let i = 0
    while (i < keys.length - 2 && t >= keys[i + 1].t) i++
    const a = keys[i]
    const b = keys[i + 1]
    const span = b.t - a.t
    const u = clamp01((t - a.t) / span)
    const u2 = u * u
    const u3 = u2 * u
    const p = flat[Math.max(0, i - 1)]
    const n = flat[Math.min(keys.length - 1, i + 2)]
    const pk = keys[Math.max(0, i - 1)]
    const nk = keys[Math.min(keys.length - 1, i + 2)]
    for (let c = 0; c < COLS; c++) {
      // The first and last segments start and end at rest, so the final hold cannot overshoot.
      const m0 = i === 0 || i + 2 >= keys.length ? 0 : (flat[i + 1][c] - p[c]) / (b.t - pk.t)
      const m1 = i + 2 >= keys.length ? 0 : (n[c] - flat[i][c]) / (nk.t - a.t)
      row[c] = (2 * u3 - 3 * u2 + 1) * flat[i][c] + (u3 - 2 * u2 + u) * span * m0 + (-2 * u3 + 3 * u2) * flat[i + 1][c] + (u3 - u2) * span * m1
    }
    table.set(row, s * COLS)
  }
  // A triple moving average removes any corner the keys leave, narrowing to nothing at both ends,
  // so the opening frame and the landing frame stay exact.
  const endS = Math.round((LAND_END / FILM_LENGTH) * SAMPLES)
  const R = Math.round((0.34 / FILM_LENGTH) * SAMPLES)
  let cur = table
  for (let pass = 0; pass < 3; pass++) {
    const next = cur.slice()
    for (let s = 1; s < endS; s++) {
      const r = Math.min(R, s, endS - s)
      for (let c = 0; c < COLS; c++) {
        let sum = 0
        for (let k = -r; k <= r; k++) sum += cur[(s + k) * COLS + c]
        next[s * COLS + c] = sum / (2 * r + 1)
      }
    }
    cur = next
  }
  return (t: number, out: Pose): Pose => {
    const x = (Math.min(FILM_LENGTH, Math.max(0, t)) / FILM_LENGTH) * SAMPLES
    const i = Math.min(SAMPLES - 1, Math.floor(x))
    const k = x - i
    const v = (c: number) => cur[i * COLS + c] * (1 - k) + cur[(i + 1) * COLS + c] * k
    for (let c = 0; c < 3; c++) {
      out.pos[c] = v(c)
      out.look[c] = v(3 + c)
      out.up[c] = v(6 + c)
    }
    out.fov = v(9)
    out.roll = v(10)
    return out
  }
}

/** Sound beats. Original synthesis only: a soft shutter, a touch of glass, paper, one resolving note. */
export const SOUND_CUES = [
  { t: 0.7, kind: "shutter" },
  { t: 3.2, kind: "glass" },
  { t: 13.6, kind: "shutter" },
  { t: 16.2, kind: "paper" },
  { t: 20.1, kind: "note" },
  { t: 20.5, kind: "resolve" },
] as const
