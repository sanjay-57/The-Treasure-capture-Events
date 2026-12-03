import * as THREE from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"
import type { Materials } from "./materials"

/*
 * Geometry for the film, authored in code (no Blender is available here). It is
 * an original artistic interpretation inspired by Tamil stone architecture, not
 * a reconstruction of any real building. Units are metres at human scale. The
 * gateway stands at the origin facing +z; the mandapam and courtyard run to -z.
 */

const unitBox = new THREE.BoxGeometry(1, 1, 1)
const octagon = new THREE.CylinderGeometry(1, 1, 1, 8)

/** Collects transforms per geometry + material pair and turns them into one InstancedMesh each. */
class Kit {
  private rows = new Map<string, { geo: THREE.BufferGeometry; mat: THREE.Material; items: { m: THREE.Matrix4; c: number }[] }>()
  private ids = new Map<object, number>()
  private id(o: object) {
    if (!this.ids.has(o)) this.ids.set(o, this.ids.size)
    return this.ids.get(o)!
  }
  put(geo: THREE.BufferGeometry, mat: THREE.Material, p: [number, number, number], s: [number, number, number], ry = 0, shade = 1, rx = 0, rz = 0) {
    const key = `${this.id(geo)}:${this.id(mat)}`
    if (!this.rows.has(key)) this.rows.set(key, { geo, mat, items: [] })
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...p),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(...s),
    )
    this.rows.get(key)!.items.push({ m, c: shade })
  }
  box(mat: THREE.Material, cx: number, cy: number, cz: number, w: number, h: number, d: number, shade = 1) {
    this.put(unitBox, mat, [cx, cy, cz], [w, h, d], 0, shade)
  }
  build(shadow: boolean) {
    const g = new THREE.Group()
    const col = new THREE.Color()
    for (const r of this.rows.values()) {
      const mesh = new THREE.InstancedMesh(r.geo, r.mat, r.items.length)
      r.items.forEach((it, i) => {
        mesh.setMatrixAt(i, it.m)
        mesh.setColorAt(i, col.setScalar(it.c))
      })
      mesh.castShadow = shadow
      mesh.receiveShadow = shadow
      mesh.frustumCulled = false
      g.add(mesh)
    }
    return g
  }
}

// ─── Reusable carved forms ───────────────────────────────────────────────────

/** A horseshoe dormer in the spirit of a kudu arch, extruded so it catches light. */
function dormerGeometry() {
  const s = new THREE.Shape()
  s.moveTo(-0.5, 0)
  s.lineTo(-0.5, 0.42)
  s.absarc(0, 0.46, 0.5, Math.PI, 0, true)
  s.lineTo(0.5, 0)
  s.lineTo(0.3, 0)
  s.lineTo(0.3, 0.44)
  s.absarc(0, 0.46, 0.3, 0, Math.PI, false)
  s.lineTo(-0.3, 0)
  s.closePath()
  return new THREE.ExtrudeGeometry(s, { depth: 0.28, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 8 })
}

/** An original nonliteral bracket: a stepped scroll that reads as a mythic-beast corbel without depicting one. */
function corbelGeometry() {
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.lineTo(0, 1)
  s.lineTo(1.25, 1)
  s.quadraticCurveTo(1.5, 0.98, 1.42, 0.72)
  s.quadraticCurveTo(1.34, 0.56, 1.14, 0.62)
  s.quadraticCurveTo(0.98, 0.66, 1, 0.5)
  s.lineTo(0.72, 0.5)
  s.quadraticCurveTo(0.66, 0.3, 0.46, 0.34)
  s.lineTo(0.34, 0.16)
  s.lineTo(0.16, 0.16)
  s.lineTo(0.12, 0)
  s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.56, bevelEnabled: false, curveSegments: 8 })
  g.translate(0, 0, -0.28)
  return g
}

/** A sculptural lotus: two rings of lifted petals round a hanging boss. */
function rosetteGeometry() {
  const parts: THREE.BufferGeometry[] = []
  for (const [count, r, tilt, size] of [[12, 0.78, 0.5, 0.42], [8, 0.42, 0.95, 0.34]] as const) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2
      const p = new THREE.SphereGeometry(1, 8, 5)
      p.scale(size * 0.5, 0.07, size)
      p.rotateX(-tilt)
      p.rotateY(a)
      p.translate(Math.sin(a) * r, -tilt * 0.2, Math.cos(a) * r)
      parts.push(p)
    }
  }
  const boss = new THREE.SphereGeometry(0.2, 12, 8)
  boss.translate(0, -0.32, 0)
  parts.push(boss)
  return mergeGeometries(parts)!
}

/** A jasmine blossom in five low-poly petals. */
export function blossomGeometry() {
  const parts: THREE.BufferGeometry[] = []
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    const p = new THREE.SphereGeometry(1, 10, 6)
    p.scale(0.3, 0.12, 0.56)
    p.rotateX(0.2)
    p.rotateY(a)
    p.translate(Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5)
    parts.push(p)
  }
  return mergeGeometries(parts)!
}

/** A kuthuvilakku-inspired standing lamp, height 1: spun profile with rim spouts. Returns the lamp and its flame positions. */
export function buildLamp(mats: Materials, shadow: boolean) {
  const pts = ([
    [0, 0], [0.26, 0], [0.27, 0.02], [0.2, 0.05], [0.09, 0.09], [0.05, 0.14], [0.08, 0.17], [0.045, 0.2], [0.036, 0.36],
    [0.07, 0.39], [0.036, 0.42], [0.034, 0.58], [0.06, 0.6], [0.09, 0.62], [0.24, 0.66], [0.27, 0.69], [0.24, 0.695], [0.09, 0.67], [0.03, 0.7],
    [0.03, 0.8], [0.055, 0.83], [0.025, 0.87], [0.05, 0.92], [0.02, 0.97], [0, 1],
  ] as const).map(([x, y]) => new THREE.Vector2(x, y))
  const g = new THREE.Group()
  const body = new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(120), 40), mats.brass)
  body.castShadow = shadow
  g.add(body)
  const flames: THREE.Vector3[] = []
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3
    const spout = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), mats.bronzeDark)
    spout.scale.set(1.4, 0.5, 1)
    spout.position.set(Math.cos(a) * 0.27, 0.692, Math.sin(a) * 0.27)
    g.add(spout)
    flames.push(new THREE.Vector3(Math.cos(a) * 0.27, 0.74, Math.sin(a) * 0.27))
  }
  return { group: g, flames }
}

// ─── Gateway ─────────────────────────────────────────────────────────────────

export interface Gateway {
  group: THREE.Group
  /** Tier groups, bottom first, with their heights: raised telescopically during assembly. */
  tiers: { group: THREE.Group; height: number }[]
  doors: [THREE.Group, THREE.Group]
}

export function buildGateway(mats: Materials, shadow: boolean, detail: number): Gateway {
  const root = new THREE.Group()
  const tiers: Gateway["tiers"] = []
  const dormer = dormerGeometry()
  const W0 = 19
  const D0 = 9.4

  // Tier 0: the granite body and its carved stone door frame.
  const base = new Kit()
  const baseH = 9.4
  for (const sx of [-1, 1]) {
    base.box(mats.granite, sx * 6.05, 4.7, 0, 7.1, 9.4, D0, 1)
    base.box(mats.graniteDark, sx * 6.05, 0.35, 0, 7.5, 0.7, D0 + 0.5)
    base.box(mats.granite, sx * 6.05, 0.95, 0, 7.3, 0.5, D0 + 0.3, 0.92)
    base.box(mats.graniteDark, sx * 6.05, 8.9, 0, 7.5, 0.5, D0 + 0.4)
    for (let i = 0; i < detail + 2; i++) {
      const x = sx * (3.2 + (i * 5.7) / (detail + 1))
      base.box(mats.granite, x, 4.9, D0 / 2 + 0.1, 0.55, 7.4, 0.2, 1.1)
      base.box(mats.granite, x, 8.45, D0 / 2 + 0.2, 0.85, 0.3, 0.3, 1.05)
    }
    // A shallow empty niche between pilasters: relief without figures.
    base.box(mats.graniteDark, sx * 6.05, 4.8, D0 / 2 + 0.02, 1.5, 4.4, 0.05, 0.75)
    base.put(dormer, mats.granite, [sx * 6.05, 7, D0 / 2 + 0.02], [1.4, 1.3, 0.6])
    // Door jambs with stepped relief.
    for (let k = 0; k < 3; k++) base.box(mats.granite, sx * (2.72 + k * 0.28), 4.2, D0 / 2 + 0.08 + k * 0.03, 0.26, 8.4, 0.24, 1.1 - k * 0.08)
  }
  base.box(mats.granite, 0, 8.8, 0, 5.2, 1.2, D0, 1)
  for (let k = 0; k < 3; k++) base.box(mats.granite, 0, 8.45 + k * 0.28, D0 / 2 + 0.1 + k * 0.04, 5.9 + k * 0.4, 0.26, 0.26, 1.12 - k * 0.08)
  // Threshold and approach steps.
  for (let k = 0; k < 4; k++) base.box(mats.graniteDark, 0, 0.42 - k * 0.14, D0 / 2 + 0.6 + k * 0.7, 8 + k * 1.4, 0.14 + (3 - k) * 0.14, 0.72, 1.08 - k * 0.05)
  const baseGroup = base.build(shadow)

  // The doors: real thickness, framed panels, brass bosses, pivots at their hinges.
  const makeDoor = (side: -1 | 1) => {
    const hinge = new THREE.Group()
    hinge.position.set(side * 2.5, 0, 3.7)
    const k = new Kit()
    const w = 2.5
    const cx = -side * (w / 2)
    k.box(mats.timber, cx, 3.9, 0, w, 7.8, 0.34)
    k.box(mats.timber, -side * 0.12, 3.9, 0, 0.24, 7.8, 0.46, 0.8)
    k.box(mats.timber, -side * (w - 0.1), 3.9, 0, 0.2, 7.8, 0.44, 0.8)
    for (let r = 0; r < 5; r++) {
      const y = 0.5 + r * 1.72
      k.box(mats.timber, cx, y, 0, w, 0.2, 0.44, 0.74)
      for (let c = 0; c < 4; c++) {
        const sx = -side * (0.42 + c * 0.55)
        k.put(new THREE.SphereGeometry(1, 10, 6), mats.brass, [sx, y, 0.27], [0.09, 0.09, 0.09])
        k.put(new THREE.SphereGeometry(1, 10, 6), mats.brass, [sx, y, -0.27], [0.09, 0.09, 0.09])
      }
    }
    // Hinge pins stay visible at the pivot.
    k.put(octagon, mats.bronzeDark, [0, 3.9, 0.02], [0.09, 8.1, 0.09])
    hinge.add(k.build(shadow))
    return hinge
  }
  const doors: [THREE.Group, THREE.Group] = [makeDoor(-1), makeDoor(1)]
  baseGroup.add(doors[0], doors[1])
  tiers.push({ group: baseGroup, height: baseH })

  // The stepped superstructure. Each storey narrows; repeated shallow modules give a layered silhouette.
  const storeys = 5
  let w = W0 - 0.8
  let d = D0 - 0.4
  for (let s = 0; s < storeys; s++) {
    const h = 3.3 - s * 0.24
    const k = new Kit()
    const shade = 1 - s * 0.03
    k.box(mats.sandstone, 0, h / 2, 0, w, h - 0.5, d, shade * 0.88)
    k.box(mats.sandstone, 0, h - 0.34, 0, w + 0.9, 0.3, d + 0.9, shade * 1.02)
    k.box(mats.sandstone, 0, h - 0.1, 0, w + 0.5, 0.22, d + 0.5, shade * 0.92)
    k.box(mats.sandstone, 0, 0.18, 0, w + 0.3, 0.36, d + 0.3, shade * 0.82)
    const bays = Math.max(3, Math.round((w / 2.1) * (detail >= 2 ? 1 : 0.7)))
    for (let b = 0; b < bays; b++) {
      const x = -w / 2 + ((b + 0.5) / bays) * w
      const centre = Math.abs(x) < w / bays / 2 + 0.01
      for (const f of [1, -1]) {
        const z = (f * d) / 2
        k.box(mats.sandstone, x, h * 0.46, z + f * (centre ? 0.25 : 0.1), centre ? 1.5 : 1, h * 0.66, centre ? 0.5 : 0.2, shade * (centre ? 1.08 : 1))
        k.box(mats.graniteDark, x, h * 0.42, z + f * (centre ? 0.51 : 0.21), centre ? 0.8 : 0.42, h * 0.42, 0.04, 0.8)
        k.put(dormer, mats.sandstone, [x, h - 0.02, z - 0.1 + (f > 0 ? 0 : -0.2)], [centre ? 1.05 : 0.72, centre ? 0.9 : 0.66, 0.9], 0, shade)
      }
    }
    const sideBays = Math.max(2, Math.round(d / 2.6))
    for (let b = 0; b < sideBays; b++) {
      const z = -d / 2 + ((b + 0.5) / sideBays) * d
      for (const f of [1, -1]) k.box(mats.sandstone, (f * w) / 2 + f * 0.12, h * 0.46, z, 0.24, h * 0.66, 1, shade)
    }
    const group = k.build(shadow)
    tiers.push({ group, height: h })
    w -= 2.9
    d -= 0.92
  }

  // Crown: a barrel vault along the width, dormer ends and a row of brass finials.
  const crown = new Kit()
  const vaultLen = w + 2.8
  const vault = new THREE.CylinderGeometry(1, 1, 1, 18, 1, false, 0, Math.PI)
  vault.rotateZ(Math.PI / 2)
  vault.rotateX(Math.PI / 2 * 0)
  crown.put(vault, mats.sandstone, [0, 0.35, 0], [vaultLen, d * 0.46, 1.5], 0, 0.95, -Math.PI / 2)
  const crownCaps = new THREE.CircleGeometry(1, 18, 0, Math.PI)
  for (const f of [-1, 1]) crown.put(crownCaps, mats.sandstone, [f * (vaultLen / 2), 0.35, 0], [1.5, 1.5, 1], (f * Math.PI) / 2, 0.8)
  const finial = new THREE.LatheGeometry(([[0, 0], [0.22, 0.02], [0.32, 0.18], [0.14, 0.34], [0.2, 0.42], [0.07, 0.56], [0.1, 0.72], [0, 1.05]] as const).map(([x, y]) => new THREE.Vector2(x, y)), 10)
  for (let i = 0; i < 5; i++) crown.put(finial, mats.brass, [((i - 2) / 2) * (vaultLen / 2.5), 1.74, 0], [1, 1, 1])
  const crownGroup = crown.build(shadow)
  tiers.push({ group: crownGroup, height: 2.9 })

  for (const t of tiers) root.add(t.group)
  return { group: root, tiers, doors }
}

// ─── Mandapam and courtyard ──────────────────────────────────────────────────

const COLUMN_ROWS = [-9, -15.5, -22, -28.5, -35]

export function buildMandapam(mats: Materials, shadow: boolean, tier: Materials["tier"]) {
  const k = new Kit()
  const H = 6.5
  const corbel = corbelGeometry()
  const rosette = rosetteGeometry()
  const column = (x: number, z: number, inward: number) => {
    k.box(mats.graniteDark, x, 0.16, z, 1.5, 0.32, 1.5)
    k.box(mats.granite, x, 0.62, z, 1.14, 0.62, 1.14, 1.05)
    k.put(octagon, mats.granite, [x, 1.95, z], [0.42, 2.06, 0.42], Math.PI / 8)
    k.box(mats.granite, x, 3.3, z, 0.98, 0.66, 0.98, 1.1)
    k.put(octagon, mats.granite, [x, 4.5, z], [0.4, 1.74, 0.4], Math.PI / 8, 0.96)
    k.box(mats.granite, x, 5.5, z, 0.82, 0.28, 0.82, 1.08)
    k.put(corbel, mats.granite, [x + inward * 0.32, H - 0.98, z], [0.8, 0.98, 1], inward > 0 ? 0 : Math.PI, 1.05)
    k.put(corbel, mats.granite, [x - inward * 0.32, H - 0.98, z], [0.6, 0.98, 1], inward > 0 ? Math.PI : 0, 0.98)
  }
  const xs = tier === "low" ? [4.3] : [4.3, 9.6]
  for (const z of COLUMN_ROWS) {
    for (const x of xs) {
      column(x, z, -1)
      column(-x, z, 1)
    }
  }
  // Beams, ceiling and bays with rosettes.
  for (const x of [-9.6, -4.3, 4.3, 9.6]) k.box(mats.granite, x, H + 0.28, -22, 1, 0.56, 33, 0.96)
  for (const z of COLUMN_ROWS) k.box(mats.granite, 0, H + 0.22, z, 21, 0.44, 0.9, 0.92)
  k.box(mats.graniteDark, 0, H + 1.05, -22, 22, 0.3, 34, 0.68)
  k.box(mats.graniteDark, 0, H + 1.7, -22, 24, 1.1, 35.4, 0.9)
  k.box(mats.sandstone, 0, H + 2.34, -22, 22, 0.3, 33.4, 0.9)
  for (let i = 0; i < COLUMN_ROWS.length - 1; i++) {
    const z = (COLUMN_ROWS[i] + COLUMN_ROWS[i + 1]) / 2
    k.put(rosette, mats.granite, [0, H + 0.76, z], [1.6, 1, 1.6], 0, 1.2)
    k.box(mats.graniteDark, 0, H + 0.86, z, 4.6, 0.08, 4.6, 1.1)
    k.box(mats.granite, 0, H + 0.84, z, 3.5, 0.1, 3.5, 0.92)
  }
  // Dark outer walls keep the hall from reading as a floating structure.
  for (const f of [-1, 1]) k.box(mats.graniteDark, f * 12.2, 3.6, -22, 0.8, 7.4, 33, 0.72)
  // Enclosure wall either side of the gateway.
  for (const f of [-1, 1]) {
    k.box(mats.granite, f * 58, 3.6, 0, 80, 7.2, 3, 0.86)
    k.box(mats.graniteDark, f * 58, 7.4, 0, 80.8, 0.4, 3.5)
  }
  return k.build(shadow)
}

export function buildCourtyard(mats: Materials, shadow: boolean, tier: Materials["tier"]) {
  const k = new Kit()
  const step = tier === "low" ? 8 : 5.2
  const column = (x: number, z: number) => {
    k.box(mats.graniteDark, x, 0.2, z, 1.1, 0.4, 1.1)
    k.put(octagon, mats.granite, [x, 2.4, z], [0.3, 4, 0.3], Math.PI / 8)
    k.box(mats.granite, x, 4.5, z, 0.8, 0.4, 0.8, 1.08)
  }
  for (let z = -44; z >= -92; z -= step) {
    for (const f of [-1, 1]) column(f * 21, z)
  }
  for (let x = -15.6; x <= 16; x += step) column(x, -94)
  for (const f of [-1, 1]) {
    k.box(mats.granite, f * 21, 4.95, -68, 1.4, 0.5, 54, 0.95)
    k.box(mats.graniteDark, f * 23.5, 3, -68, 2.2, 6.4, 55, 0.74)
  }
  k.box(mats.granite, 0, 4.95, -94, 44, 0.5, 1.4, 0.95)
  k.box(mats.graniteDark, 0, 3, -97, 49, 6.4, 3, 0.74)
  // The keepsake rests on a plain ceremonial stone, not on an altar.
  k.box(mats.graniteDark, 0, 0.1, -83.8, 7, 0.2, 3.4, 1.05)
  k.box(mats.granite, 0, 0.3, -83.9, 5.2, 0.28, 2.4, 1.05)
  return k.build(shadow)
}

/** A garland as a string of instanced blossoms and buds along a curve, with sparse mango leaves. */
export function buildStrand(mats: Materials, curve: THREE.Curve<THREE.Vector3>, count: number, scale: number, leaves = 0) {
  const g = new THREE.Group()
  const flowers = new THREE.InstancedMesh(blossomGeometry(), mats.petal, count)
  const bud = new THREE.SphereGeometry(1, 6, 5)
  bud.scale(0.2, 0.42, 0.2)
  const buds = new THREE.InstancedMesh(bud, mats.bud, count)
  const placed: { m: THREE.Matrix4; b: THREE.Matrix4 }[] = []
  const v = new THREE.Vector3()
  const q = new THREE.Quaternion()
  const up = new THREE.Vector3(0, 1, 0)
  for (let i = 0; i < count; i++) {
    const u = i / (count - 1 || 1)
    curve.getPoint(u, v)
    const a = i * 2.4
    const tangent = curve.getTangent(u).normalize()
    q.setFromUnitVectors(up, new THREE.Vector3(Math.cos(a) * 0.65, 0.6, Math.sin(a) * 0.65).add(tangent.multiplyScalar(0.2)).normalize())
    const jitter = new THREE.Vector3(Math.cos(a), Math.sin(a * 1.3), Math.sin(a)).multiplyScalar(scale * 0.34)
    const s = scale * (0.8 + ((i * 7) % 5) * 0.08)
    const m = new THREE.Matrix4().compose(v.clone().add(jitter), q.clone(), new THREE.Vector3(s, s, s))
    const b = new THREE.Matrix4().compose(v.clone().sub(jitter), q.clone(), new THREE.Vector3(s, s, s))
    placed.push({ m, b })
    flowers.setMatrixAt(i, m)
    buds.setMatrixAt(i, b)
  }
  flowers.frustumCulled = buds.frustumCulled = false
  g.add(flowers, buds)
  if (leaves) {
    const shape = new THREE.Shape()
    shape.moveTo(0, 0)
    shape.quadraticCurveTo(0.3, 0.5, 0, 1.6)
    shape.quadraticCurveTo(-0.3, 0.5, 0, 0)
    const lm = new THREE.InstancedMesh(new THREE.ShapeGeometry(shape, 6), mats.leaf, leaves)
    for (let i = 0; i < leaves; i++) {
      curve.getPoint((i + 0.5) / leaves, v)
      const m = new THREE.Matrix4().compose(
        v.clone(),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI - 0.3 + (i % 3) * 0.2, i * 1.1, (i % 2 ? -1 : 1) * 0.4)),
        new THREE.Vector3(scale * 1.1, scale * 1.1, 1),
      )
      lm.setMatrixAt(i, m)
    }
    lm.frustumCulled = false
    g.add(lm)
  }
  /** Reveal the first `k` (0–1) of the strand, so it can travel across a composition. */
  const reveal = (k: number) => {
    const n = Math.round(count * k)
    flowers.count = n
    buds.count = n
  }
  return { group: g, reveal, placed }
}

// ─── The ceremonial textile: authored deformation, not a cloth simulation ────

export function buildTextile(path: THREE.CatmullRomCurve3, width: number, segLong: number, segWide: number, front: THREE.Material, back: THREE.Material) {
  const verts = (segLong + 1) * (segWide + 1)
  const pos = new Float32Array(verts * 3)
  const uv = new Float32Array(verts * 2)
  const index: number[] = []
  for (let i = 0; i <= segLong; i++) {
    for (let j = 0; j <= segWide; j++) {
      const n = i * (segWide + 1) + j
      uv[n * 2] = (i / segLong) * 22
      uv[n * 2 + 1] = j / segWide
      if (i < segLong && j < segWide) index.push(n, n + segWide + 1, n + 1, n + 1, n + segWide + 1, n + segWide + 2)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3))
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2))
  geo.setIndex(index)
  const group = new THREE.Group()
  const a = new THREE.Mesh(geo, front)
  const b = new THREE.Mesh(geo, back)
  a.frustumCulled = b.frustumCulled = false
  a.castShadow = true
  group.add(a, b)

  const centres = path.getSpacedPoints(segLong)
  const across: THREE.Vector3[] = []
  const lift: THREE.Vector3[] = []
  const up = new THREE.Vector3(0, 1, 0)
  for (let i = 0; i <= segLong; i++) {
    const t = path.getTangentAt(i / segLong)
    const side = new THREE.Vector3().crossVectors(t, up).normalize()
    // The cloth rolls slowly along its length, like a ribbon carried through the air.
    side.applyAxisAngle(t, Math.sin((i / segLong) * Math.PI * 2.2) * 0.42 + 1.12)
    across.push(side)
    lift.push(new THREE.Vector3().crossVectors(side, t).normalize())
  }
  /** `time` is story time, so the fold pattern is the same at any seek position. */
  const update = (time: number, grow: number) => {
    const end = Math.round(segLong * grow)
    geo.setDrawRange(0, Math.max(0, end) * segWide * 6)
    const v = new THREE.Vector3()
    for (let i = 0; i <= segLong; i++) {
      const u = i / segLong
      const taper = Math.min(1, u * 30 + 0.45, (1 - u) * 30 + 0.45)
      for (let j = 0; j <= segWide; j++) {
        const w = j / segWide - 0.5
        const fold = Math.sin(w * 9 + u * 30 + time * 0.55) * 0.13 + Math.sin(w * 4 - u * 12 + time * 0.3) * 0.09
        const bellow = Math.sin(u * 16 + time * 0.42) * 0.3 * Math.cos(w * Math.PI)
        v.copy(centres[i]).addScaledVector(across[i], w * width * taper).addScaledVector(lift[i], (fold + bellow) * taper)
        v.y += Math.sin(u * 9 + time * 0.36) * 0.16
        const n = (i * (segWide + 1) + j) * 3
        pos[n] = v.x
        pos[n + 1] = v.y
        pos[n + 2] = v.z
      }
    }
    geo.attributes.position.needsUpdate = true
    geo.computeVertexNormals()
  }
  return { group, update }
}
