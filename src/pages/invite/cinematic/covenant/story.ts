import { cameraAt, type CameraKey } from "../madurai/timeline"

/*
 * "A Covenant in Light": the journey in story time, free of React and Three.js.
 * The film uses the same scroll-driven clock as Madurai: scroll position sets story
 * time and the camera glides just behind it. Colours are the theme's own palette.
 */

export const COVENANT_DURATION = 24
/** Story time when the folio's page fills the screen and the invitation starts to rise over it. */
export const COVENANT_LANDED = 23.2

export const COLOR = {
  ivory: "#FCF8F4",
  porcelain: "#FFFFFF",
  blush: "#F3E8E9",
  sage: "#DCE4DA",
  champagne: "#C9B58A",
  charcoal: "#29262A",
  muted: "#777174",
  ruby: "#AA1027",
  line: "rgba(201,181,138,0.55)",
} as const

/**
 * The theme's marriage verse, requested for this design in place of family wording.
 * English: King James Version (public domain). Tamil: Tamil Bible O.V. (BSI), as
 * printed on bible.com, version TAOVBSI. Keep both exactly as they are; never paraphrase.
 */
export const VERSE = {
  en: { text: "What therefore God hath joined together, let not man put asunder.", ref: "Mark 10:9" },
  ta: { text: "ஆகையால், தேவன் இணைத்ததை மனுஷன் பிரிக்காதிருக்கக்கடவன் என்றார்.", ref: "மாற்கு 10:9" },
} as const

/**
 * A composed journey: lift off the card and turn to find the chapel across the lawn,
 * cross the path low while looking up at the gable, walk in along a slow S through the
 * nave with the cross ahead, drift close to the rings, then arc round to face the folio.
 */
export const COVENANT_CAMERA: readonly CameraKey[] = [
  { t: 0, pos: [-3.46, 2.5, 26.55], look: [-3.4, 0.92, 25.72] },
  { t: 2.2, pos: [-3.1, 2.15, 27.7], look: [-3.3, 1.05, 25.4] },
  { t: 4, pos: [-1.5, 1.75, 31.5], look: [-0.5, 2.9, 10] },
  { t: 6.2, pos: [1.05, 1.5, 25], look: [0, 4.4, 0] },
  { t: 8.2, pos: [0.5, 1.6, 14], look: [0, 3.9, -6] },
  { t: 10, pos: [0, 1.65, 4.5], look: [0, 3.3, -14] },
  { t: 11.4, pos: [-0.4, 1.6, -4], look: [0.3, 3.8, -20] },
  { t: 13, pos: [0.4, 1.6, -11], look: [-0.2, 3.7, -30] },
  { t: 15, pos: [0.72, 1.45, -19.5], look: [1.05, 1.5, -26.2] },
  { t: 16.4, pos: [0.42, 1.5, -24], look: [1.22, 1.42, -26.2] },
  { t: 18, pos: [-0.25, 1.75, -23.4], look: [0, 1.95, -27] },
  { t: 20.4, pos: [0, 1.95, -22.6], look: [0, 1.95, -27] },
  { t: 24, pos: [0, 1.95, -23], look: [0, 1.95, -27] },
]

const SAMPLES = 720
const COLUMNS = 7 // position, look, roll
let path: Float32Array | null = null

/** The keyed path run through a triple moving average: curvature changes gently, and there are no corners to feel. */
function buildPath() {
  const end = COVENANT_CAMERA[COVENANT_CAMERA.length - 1].t
  const out = { pos: [0, 0, 0], look: [0, 0, 0] }
  let cur = new Float32Array((SAMPLES + 1) * COLUMNS)
  for (let i = 0; i <= SAMPLES; i++) {
    cameraAt((i / SAMPLES) * end, out, COVENANT_CAMERA)
    cur.set([...out.pos, ...out.look, 0], i * COLUMNS)
  }
  const radius = Math.round((0.34 / end) * SAMPLES)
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
    const a = Math.max(0, i - 6)
    const b = Math.min(SAMPLES, i + 6)
    const vx = ((cur[b * COLUMNS] - cur[a * COLUMNS]) / ((b - a) / SAMPLES)) / end
    cur[i * COLUMNS + 6] = Math.max(-0.022, Math.min(0.022, -vx * 0.012))
  }
  return cur
}

/** Where the camera is at story time `t`. */
export function covenantCamera(t: number, out: { pos: number[]; look: number[]; roll: number }) {
  path ??= buildPath()
  const end = COVENANT_CAMERA[COVENANT_CAMERA.length - 1].t
  const x = (Math.min(end, Math.max(0, t)) / end) * SAMPLES
  const i = Math.min(SAMPLES - 1, Math.floor(x))
  const k = x - i
  const at = (c: number) => path![i * COLUMNS + c] * (1 - k) + path![(i + 1) * COLUMNS + c] * k
  out.pos[0] = at(0)
  out.pos[1] = at(1)
  out.pos[2] = at(2)
  out.look[0] = at(3)
  out.look[1] = at(4)
  out.look[2] = at(5)
  out.roll = at(6)
  return out
}

/** Sound beats in story time. Original synthesis only: no hymns, choirs or recordings. */
export const CUES = [
  { t: 0.4, kind: "note", n: 12 },
  { t: 3.4, kind: "note", n: 7 },
  { t: 5.7, kind: "door" },
  { t: 7, kind: "note", n: 9 },
  { t: 9.6, kind: "note", n: 4 },
  { t: 11.4, kind: "bell" },
  { t: 13.4, kind: "note", n: 12 },
  { t: 15.4, kind: "note", n: 16 },
  { t: 18, kind: "note", n: 7 },
  { t: 20.8, kind: "note", n: 12 },
  { t: 21.1, kind: "note", n: 16 },
  { t: 21.4, kind: "note", n: 19 },
] as const
