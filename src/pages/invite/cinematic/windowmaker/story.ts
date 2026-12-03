/*
 * "The Windowmaker's Letter": geometry, scroll mapping and camera rig, free of React and Three.js.
 *
 * The hero shot is built backwards from its alignment frame. A camera position is
 * chosen first and the cross is defined in screen space, as offsets from the lens
 * axis on a reference plane. Every coloured piece is then projected onto its own
 * glass plane along that camera's sightlines. From exactly one position the channels
 * close into a cross; from anywhere else they are separate works of glass.
 */

export const FILM_LENGTH = 20
export const HOLD_START = 8
export const HOLD_END = 9
/** The match cut from the ruby seam on the table to the letter's edge. */
export const CUT = 11.2

export const COLOR = {
  ground: "#F7F2E8",
  paper: "#FFFDF8",
  blush: "#F3E4E1",
  sage: "#DCE4D0",
  honey: "#F1E6CC",
  brass: "#DABB78",
  charcoal: "#29262A",
  muted: "#6F696C",
  ruby: "#AA1027",
  line: "rgba(41,38,42,0.16)",
} as const

export type Vec3 = [number, number, number]
export type Pt = [number, number]

export interface Layout {
  name: "wide" | "tall"
  /** The alignment camera: it looks straight down -z, so verticals stay upright. */
  camera: Vec3
  fov: number
  /** Half-width and half-height of the whole window on the reference plane. */
  W: number
  H: number
  /** Cross, on the reference plane: shaft half-width, arm half-width, half-height, bar centre, bar half-height. */
  shaft: number
  arm: number
  tall: number
  barY: number
  bar: number
  /** Screen-steady width of the lead lines, on the reference plane. */
  lead: number
  /** Start of the lateral move, as an offset from the alignment camera. */
  startOffset: Vec3
  startLook: Vec3
  /** How far below eye level the opening looks. */
  startPitch: number
  bow: number
}

/** The three glass planes, far to near. */
export const PLANES = { far: -1.6, mid: 0, near: 1.4 } as const

export const LAYOUTS: Record<Layout["name"], Layout> = {
  wide: {
    name: "wide",
    camera: [1.2, 1.95, 8.4],
    fov: 30,
    W: 2.15,
    H: 1.68,
    shaft: 0.19,
    arm: 1.02,
    tall: 1.48,
    barY: 0.42,
    bar: 0.19,
    lead: 0.026,
    startOffset: [-4.15, -0.58, -2.5],
    startLook: [0.9, 0, 0.2],
    startPitch: 0.78,
    bow: -0.3,
  },
  // Designed separately: a taller assembly, a higher sightline and a shorter sideways travel,
  // so that the panels stay distinct in a narrow frame and the whole cross fits at the hold.
  tall: {
    name: "tall",
    camera: [1.2, 2.9, 8.4],
    fov: 46,
    W: 1.52,
    H: 2.62,
    shaft: 0.17,
    arm: 0.92,
    tall: 2.32,
    barY: 0.82,
    bar: 0.17,
    lead: 0.03,
    startOffset: [-2.9, -1.6, -2.1],
    startLook: [0.95, 0, 0.2],
    startPitch: 0.6,
    bow: -0.2,
  },
}

export const layoutFor = (aspect: number): Layout => (aspect < 0.85 ? LAYOUTS.tall : LAYOUTS.wide)

/** How much smaller the window appears on a plane nearer the camera. */
export const planeScale = (l: Layout, z: number) => (l.camera[2] - z) / (l.camera[2] - PLANES.far)

/** Reference-plane offset to world position on glass plane `z`, along the alignment camera's sightline. */
export const toPlane = (l: Layout, p: Pt, z: number): Pt => {
  const k = planeScale(l, z)
  return [l.camera[0] + p[0] * k, l.camera[1] + p[1] * k]
}

/** The clear cross, on the reference plane. */
export function crossOutline(l: Layout): Pt[] {
  const { shaft: a, arm: w, tall: h, barY: y, bar: b } = l
  return [
    [-a, -h], [a, -h], [a, y - b], [w, y - b], [w, y + b], [a, y + b], [a, h], [-a, h], [-a, y + b], [-w, y + b], [-w, y - b], [-a, y - b],
  ]
}

/**
 * The window minus the cross, divided so neither panel alone reads as a cross. The
 * near panel holds the left side and the cap above the cross; the middle panel holds
 * the right side and the cap below. Each gives only half of the shape's edge.
 */
export function panelPieces(l: Layout) {
  const { W, H, shaft: a, arm: w, tall: h, barY: y, bar: b } = l
  const near: Pt[] = [[-W, -H], [-a, -H], [-a, y - b], [-w, y - b], [-w, y + b], [-a, y + b], [-a, h], [a, h], [a, H], [-W, H]]
  const mid: Pt[] = [[W, H], [a, H], [a, y + b], [w, y + b], [w, y - b], [a, y - b], [a, -h], [-a, -h], [-a, -H], [W, -H]]
  // The far panel: a wide blush field with two clear bands, generous enough that the nearer panels set the true edges.
  const bandX = a * 2.5
  const bandY = b * 2.5
  const FW = W * 0.97
  const FH = H * 0.97
  const tile = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
  const far: Pt[][] = [
    tile(-FW, y + bandY, -bandX, FH),
    tile(bandX, y + bandY, FW, FH),
    tile(-FW, -FH, -bandX, y - bandY),
    tile(bandX, -FH, FW, y - bandY),
  ]
  return { near, mid, far }
}

export function polygonArea(p: Pt[]) {
  let s = 0
  for (let i = 0; i < p.length; i++) {
    const [x0, y0] = p[i]
    const [x1, y1] = p[(i + 1) % p.length]
    s += x0 * y1 - x1 * y0
  }
  return Math.abs(s) / 2
}

/** Pinhole projection for a camera looking along -z: the check that the alignment is exact. */
export function projectToScreen(l: Layout, world: Vec3): Pt {
  const d = l.camera[2] - world[2]
  return [(world[0] - l.camera[0]) / d, (world[1] - l.camera[1]) / d]
}

// ─── The letter ──────────────────────────────────────────────────────────────

export const LETTER = { width: 4, cx: 1.2, cz: 6.4 } as const
export const LETTER_ASPECT = 0.74

/** A deckled outline in 0–1 page coordinates, shared by the 3D sheet and the HTML page. */
export function deckle(aspect = LETTER_ASPECT): Pt[] {
  const pts: Pt[] = []
  const wob = (i: number, k: number) => (Math.sin(i * 12.9898 + k) * 43758.5453) % 1
  const rough = (i: number, k: number) => Math.abs(wob(i, k)) * 0.5 + Math.abs(Math.sin(i * 1.7 + k)) * 0.5
  const X = 0.0085
  const Y = X * aspect
  const N = 34
  const M = Math.round(N / aspect)
  for (let i = 0; i < N; i++) pts.push([i / N, Y * rough(i, 1)])
  for (let i = 0; i < M; i++) pts.push([1 - X * rough(i, 2), i / M])
  for (let i = 0; i < N; i++) pts.push([1 - i / N, 1 - Y * rough(i, 3)])
  for (let i = 0; i < M; i++) pts.push([X * rough(i, 4), 1 - i / M])
  return pts
}

/** The blind-embossed olive branch, in page fractions, ordered from the margin up toward the names. */
export function oliveBranch(aspect: number) {
  const P = (u: number): Pt => [0.075 + 0.11 * Math.sin(u * 1.5) + 0.03 * Math.sin(u * 5), 0.93 - 0.62 * u]
  const leaves: { x: number; y: number; angle: number; length: number; order: number }[] = []
  const COUNT = 12
  for (let i = 0; i < COUNT; i++) {
    const u = (i + 0.7) / (COUNT + 0.5)
    const [x, y] = P(u)
    const side = i % 2 ? 1 : -1
    leaves.push({ x, y, angle: -1.2 + side * 0.72 + u * 0.5, length: 0.105 - u * 0.025, order: (i + 1) / COUNT })
  }
  const stem: Pt[] = Array.from({ length: 25 }, (_, i) => P(i / 24))
  return { leaves, stem, aspect }
}

/** One leaf as an SVG path, in page-width units with y already scaled by the page's aspect. */
export function leafPath(x: number, y: number, angle: number, length: number) {
  const dx = Math.cos(angle)
  const dy = Math.sin(angle)
  const nx = -dy
  const ny = dx
  const w = length * 0.3
  const tip: Pt = [x + dx * length, y + dy * length]
  const mid: Pt = [x + dx * length * 0.5, y + dy * length * 0.5]
  const f = (n: number) => n.toFixed(4)
  return `M${f(x)} ${f(y)}Q${f(mid[0] + nx * w)} ${f(mid[1] + ny * w)} ${f(tip[0])} ${f(tip[1])}Q${f(mid[0] - nx * w)} ${f(mid[1] - ny * w)} ${f(x)} ${f(y)}Z`
}

// ─── Scroll sets the story ───────────────────────────────────────────────────

/** How many screens of scrolling the whole sequence takes. */
export const TRACK_SCREENS = 4.6
/** The hold takes this many times its share of scroll, so the guest can rest on the cross. */
const HOLD_WEIGHT = 3

const SCROLL_TOTAL = HOLD_START + (HOLD_END - HOLD_START) * HOLD_WEIGHT + (FILM_LENGTH - HOLD_END)

/** Scroll progress (0 to 1) through the pinned track, to story time. Continuous and strictly reversible. */
export function storyAt(progress: number) {
  const u = Math.min(1, Math.max(0, progress)) * SCROLL_TOTAL
  if (u <= HOLD_START) return u
  const hold = (HOLD_END - HOLD_START) * HOLD_WEIGHT
  if (u <= HOLD_START + hold) return HOLD_START + (u - HOLD_START) / HOLD_WEIGHT
  return HOLD_END + (u - HOLD_START - hold)
}

/** The inverse: where on the track a story time lives. */
export function progressAt(t: number) {
  const x = Math.min(FILM_LENGTH, Math.max(0, t))
  if (x <= HOLD_START) return x / SCROLL_TOTAL
  if (x <= HOLD_END) return (HOLD_START + (x - HOLD_START) * HOLD_WEIGHT) / SCROLL_TOTAL
  return (HOLD_START + (HOLD_END - HOLD_START) * HOLD_WEIGHT + (x - HOLD_END)) / SCROLL_TOTAL
}

// ─── One camera rig ──────────────────────────────────────────────────────────

/** Where the HTML letter sits on screen, so the last frame can land on it exactly. */
export interface Handoff {
  rect: { x: number; y: number; width: number; height: number }
  vw: number
  vh: number
}

export interface RigPose {
  pos: number[]
  look: number[]
  up: number[]
}

interface Key {
  t: number
  pos: Vec3
  look: Vec3
  up: Vec3
}

const smooth = (u: number) => u * u * (3 - 2 * u)
/** Starts already moving, and decelerates with no visible stop into the sightline. */
const glideIn = (u: number) => {
  const x = Math.min(1, Math.max(0, u))
  return 1 - Math.pow(1 - x, 3)
}

/** Reads the seam's position: the foot of the ruby edge on the near panel. */
export const seamX = (l: Layout) => toPlane(l, [-l.shaft, 0], PLANES.near)[0] - 0.03
export const SEAM_Z = 2.5

/** The translation across the cut: both lines lie on the table and run along z, so this match is exact. */
export const cutDelta = (l: Layout): Vec3 => [LETTER.cx - LETTER.width / 2 - seamX(l), 0, LETTER.cz + 0.6 - SEAM_Z]

/** The overhead camera whose image of the sheet coincides with the HTML letter. */
export function finalPose(l: Layout, h: Handoff, letterHeight: number): { pos: Vec3; look: Vec3 } {
  const tan = Math.tan((l.fov * Math.PI) / 360)
  const d = letterHeight / (h.rect.height / h.vh) / (2 * tan)
  const visH = 2 * d * tan
  const unit = visH / h.vh
  const offX = (h.rect.x + h.rect.width / 2 - h.vw / 2) * unit
  const offY = (h.rect.y + h.rect.height / 2 - h.vh / 2) * unit
  const x = LETTER.cx - offX
  const z = LETTER.cz - offY
  return { pos: [x, d, z], look: [x, 0, z] }
}

const COLS = 9
const SAMPLES = 1000

/** Builds the whole camera move for one layout and one landing position. */
export function buildRig(l: Layout, h: Handoff, letterHeight: number) {
  const C = l.camera
  const dl = cutDelta(l)
  const sx = seamX(l)
  const lean = (35 * Math.PI) / 180
  const seamUp: Vec3 = [Math.sin(lean), 0, -Math.cos(lean)]
  const up: Vec3 = [0, 1, 0]
  const end = finalPose(l, h, letterHeight)
  /** Keys after the cut are authored where the camera really is, then expressed before the cut's translation. */
  const after = (p: Vec3): Vec3 => [p[0] - dl[0], p[1] - dl[1], p[2] - dl[2]]
  const keys: Key[] = [
    { t: HOLD_END, pos: [...C], look: [C[0], C[1], C[2] - 10], up },
    { t: 10.1, pos: [C[0] + 0.7, C[1] * 0.74, C[2] - 2], look: [C[0] + 0.2, 0.25, 0.6], up: [0.1, 0.9, -0.42] },
    { t: CUT, pos: [sx + 0.24, 0.92, SEAM_Z + 0.62], look: [sx, 0, SEAM_Z], up: seamUp },
    { t: 12.1, pos: [sx + 0.56, 0.86, SEAM_Z + 1.2], look: [sx + 0.26, 0, SEAM_Z + 0.68], up: seamUp },
    { t: 13.2, pos: after([LETTER.cx - 1.75, 0.66, LETTER.cz + 3.35]), look: after([LETTER.cx - 1.3, 0.02, LETTER.cz + 1.2]), up: [0.08, 0.9, -0.42] },
    { t: 15.1, pos: after([LETTER.cx - 1.25, 0.7, LETTER.cz + 3.05]), look: after([LETTER.cx - 0.98, 0.02, LETTER.cz + 0.35]), up: [0.03, 0.92, -0.38] },
    { t: 17, pos: after([LETTER.cx - 0.3, 0.92, LETTER.cz + 3.05]), look: after([LETTER.cx - 0.08, 0.02, LETTER.cz - 0.55]), up: [0, 0.9, -0.42] },
    { t: 18.3, pos: after([(LETTER.cx + end.pos[0]) / 2 + 0.3, end.pos[1] * 0.62, LETTER.cz + 2]), look: after([end.look[0], 0.02, end.look[2] - 0.1]), up: [0, 0.32, -0.95] },
    { t: 19.5, pos: after(end.pos), look: after(end.look), up: [0, 0, -1] },
    { t: FILM_LENGTH, pos: after(end.pos), look: after(end.look), up: [0, 0, -1] },
  ]

  const table = new Float32Array((SAMPLES + 1) * COLS)
  const fields = ["pos", "look", "up"] as const
  const hermite = (t: number, out: number[]) => {
    let i = 0
    while (i < keys.length - 2 && t >= keys[i + 1].t) i++
    const a = keys[i]
    const b = keys[i + 1]
    const prev = keys[Math.max(0, i - 1)]
    const next = keys[Math.min(keys.length - 1, i + 2)]
    const span = b.t - a.t
    const u = Math.min(1, Math.max(0, (t - a.t) / span))
    const u2 = u * u
    const u3 = u2 * u
    fields.forEach((f, fi) => {
      for (let c = 0; c < 3; c++) {
        const m0 = i === 0 ? 0 : (b[f][c] - prev[f][c]) / (b.t - prev.t)
        const m1 = i + 2 >= keys.length ? 0 : (next[f][c] - a[f][c]) / (next.t - a.t)
        out[fi * 3 + c] = (2 * u3 - 3 * u2 + 1) * a[f][c] + (u3 - 2 * u2 + u) * span * m0 + (-2 * u3 + 3 * u2) * b[f][c] + (u3 - u2) * span * m1
      }
    })
  }

  // Sections up to the hold are an explicit function, so the alignment is mathematically exact.
  const row = new Array(9).fill(0)
  for (let s = 0; s <= SAMPLES; s++) {
    const t = (s / SAMPLES) * FILM_LENGTH
    if (t <= HOLD_END) {
      const e = glideIn(t / HOLD_START)
      const rest = 1 - e
      const x = C[0] + l.startOffset[0] * rest
      const y = C[1] + l.startOffset[1] * rest * rest
      const z = C[2] + l.startOffset[2] * rest + l.bow * Math.sin(Math.PI * e) * rest
      // No roll, so the horizon stays level; a slight pitch that resolves to zero at the hold keeps the letter in view.
      const lx = C[0] + (l.startLook[0] - C[0]) * rest
      const lz = C[2] - 10 + (l.startLook[2] - (C[2] - 10)) * rest
      row.splice(0, 9, x, y, z, lx, y - l.startPitch * rest, lz, 0, 1, 0)
    } else {
      hermite(t, row)
    }
    table.set(row, s * COLS)
  }

  // Soften only the keyed part, narrowing the window toward the hold and the landing so both stay exact.
  const startS = Math.round((HOLD_END / FILM_LENGTH) * SAMPLES)
  const endS = Math.round((19.5 / FILM_LENGTH) * SAMPLES)
  const R = Math.round((0.3 / FILM_LENGTH) * SAMPLES)
  let cur = table
  for (let pass = 0; pass < 3; pass++) {
    const next = cur.slice()
    for (let s = startS + 1; s < endS; s++) {
      const r = Math.min(R, s - startS, endS - s)
      for (let c = 0; c < COLS; c++) {
        let sum = 0
        for (let k = -r; k <= r; k++) sum += cur[(s + k) * COLS + c]
        next[s * COLS + c] = sum / (2 * r + 1)
      }
    }
    cur = next
  }
  const cutS = CUT / FILM_LENGTH

  /** Pose at film time `t`. Everything after the cut gains one fixed translation, which is the match cut. */
  return (t: number, out: RigPose) => {
    const x = (Math.min(FILM_LENGTH, Math.max(0, t)) / FILM_LENGTH) * SAMPLES
    const i = Math.min(SAMPLES - 1, Math.floor(x))
    const k = x - i
    const v = (c: number) => cur[i * COLS + c] * (1 - k) + cur[(i + 1) * COLS + c] * k
    const shift = t / FILM_LENGTH >= cutS
    for (let c = 0; c < 3; c++) {
      out.pos[c] = v(c) + (shift ? dl[c] : 0)
      out.look[c] = v(3 + c) + (shift ? dl[c] : 0)
      out.up[c] = v(6 + c)
    }
    return out
  }
}

export { smooth }

/** Sound beats. Original synthesis only: one soft note lands on the hold. */
export const SOUND_CUES = [
  { t: 0.5, kind: "glass" },
  { t: HOLD_START + 0.05, kind: "note" },
  { t: CUT, kind: "glass" },
  { t: 13.4, kind: "paper" },
  { t: 19.3, kind: "resolve" },
] as const
