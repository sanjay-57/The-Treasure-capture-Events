import { cameraAt, type CameraKey } from "../madurai/timeline"

/*
 * "Noor: A Nikah in Golden Light": the journey in story time, free of React and Three.js.
 * The same scroll-driven clock as Madurai and Covenant: scroll position sets story time
 * and the camera glides just behind it.
 *
 * The place is original: a red-sandstone gateway, a charbagh garden with a long
 * reflecting pool, and a white marble pavilion under an onion dome, at golden hour.
 * Decoration is geometric and floral only, as is customary; no figures.
 */

export const NIKAH_DURATION = 24
/** Story time when the folio's page fills the screen and the invitation starts to rise over it. */
export const NIKAH_LANDED = 23.2

export const COLOR = {
  ivory: "#FBF8F2",
  pearl: "#FFFFFF",
  sand: "#F1E7D6",
  mint: "#E3EDE6",
  gold: "#C6A15B",
  deepGold: "#9C7A3C",
  emerald: "#0F5A4A",
  charcoal: "#24252A",
  muted: "#6F6E72",
  line: "rgba(198,161,91,0.5)",
} as const

/**
 * The opening words, shown in Arabic with a translation. The Tamil is the rendering
 * in common use on Tamil Muslim invitations. Keep all three exactly as they are.
 */
export const BISMILLAH = {
  ar: "بِسْمِ ٱللَّٰهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ",
  en: "In the name of Allah, the Most Gracious, the Most Merciful",
  ta: "அளவற்ற அருளாளனும் நிகரற்ற அன்புடையோனுமாகிய அல்லாஹ்வின் திருப்பெயரால்",
} as const

/**
 * A composed journey: rise from the card on the gate's marble bench, pass beneath the
 * cusped arch, walk the garden beside the pool as its candles catch, climb onto the
 * terrace, enter the pavilion through its central arch, and come to rest at the folio.
 */
export const NIKAH_CAMERA: readonly CameraKey[] = [
  { t: 0, pos: [-1.64, 2.5, 30.8], look: [-1.58, 0.92, 29.97] },
  { t: 2.2, pos: [-1.3, 2.15, 31.9], look: [-1.5, 1.05, 29.6] },
  { t: 4, pos: [-0.6, 1.75, 33], look: [0, 3.6, 0] },
  { t: 6.4, pos: [0, 1.7, 27.6], look: [0, 4.2, 0] },
  { t: 8.2, pos: [-0.6, 1.66, 21.2], look: [0, 4.4, -14] },
  { t: 9.6, pos: [-2.5, 1.65, 15.6], look: [-0.3, 4.5, -18] },
  { t: 11, pos: [-2.6, 1.65, 9], look: [-0.3, 4.8, -20] },
  { t: 12.6, pos: [-2.6, 1.66, 0.5], look: [0, 5.2, -22] },
  { t: 14, pos: [-2.2, 1.95, -6.6], look: [0, 4.2, -24] },
  { t: 14.9, pos: [-1.2, 2.85, -10], look: [0, 3.8, -24.5] },
  { t: 15.6, pos: [-0.4, 2.85, -11.6], look: [0, 3.5, -25] },
  { t: 17.1, pos: [0.45, 2.85, -17.4], look: [0.2, 3.05, -25] },
  { t: 18.7, pos: [0, 2.95, -20.3], look: [0, 3.15, -25] },
  { t: 20.4, pos: [0, 3.15, -21], look: [0, 3.15, -25] },
  { t: 24, pos: [0, 3.15, -21.2], look: [0, 3.15, -25] },
]

/** The scene's fixed places, shared by the scene and the tests. */
export const PLACE = {
  /** The gateway's front face; its arch is 4.4 m wide. */
  gateZ: 24,
  /** The reflecting pool, |x| < POOL_HALF, between these z. */
  poolFrom: 15,
  poolTo: -6,
  poolHalf: 1.5,
  /** The terrace: top at y = 1.2 from the top step (z = -10) back. */
  terraceY: 1.2,
  terraceFront: -10,
  folioZ: -25,
  folioY: 3.15,
} as const

const SAMPLES = 720
const COLUMNS = 7 // position, look, roll
let path: Float32Array | null = null

/** The keyed path run through a triple moving average, so curvature changes gently. */
function buildPath() {
  const end = NIKAH_CAMERA[NIKAH_CAMERA.length - 1].t
  const out = { pos: [0, 0, 0], look: [0, 0, 0] }
  let cur = new Float32Array((SAMPLES + 1) * COLUMNS)
  for (let i = 0; i <= SAMPLES; i++) {
    cameraAt((i / SAMPLES) * end, out, NIKAH_CAMERA)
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
export function nikahCamera(t: number, out: { pos: number[]; look: number[]; roll: number }) {
  path ??= buildPath()
  const end = NIKAH_CAMERA[NIKAH_CAMERA.length - 1].t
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

/**
 * Sound beats in story time. Original synthesis only: soft plucked notes on a Hijaz-coloured
 * scale and the air of the gate. No recitation, call to prayer, songs or recordings.
 */
export const NIKAH_CUES = [
  { t: 0.4, kind: "note", n: 7 },
  { t: 3.2, kind: "note", n: 8 },
  { t: 6.2, kind: "door" },
  { t: 7.6, kind: "note", n: 11 },
  { t: 9.8, kind: "note", n: 12 },
  { t: 12, kind: "note", n: 15 },
  { t: 14.2, kind: "note", n: 13 },
  { t: 16.4, kind: "note", n: 12 },
  { t: 18.2, kind: "note", n: 7 },
  { t: 20.8, kind: "note", n: 12 },
  { t: 21.1, kind: "note", n: 15 },
  { t: 21.4, kind: "note", n: 19 },
] as const
