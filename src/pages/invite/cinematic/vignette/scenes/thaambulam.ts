import * as THREE from "three"
import type { Quality } from "../../madurai/timeline"
import {
  type VignetteWorld, type WorldCopy, canvas, casts, clamp01, disposeScene, easeBack, easeInOut, easeOut, fitDistance, glowTexture, gold,
  grain, mix, normalMap, petalGeometry, seeded, shadows, span, studio, texture,
} from "../kit"

/*
 * THAAMBULAM: the seer plate.
 *
 * An engraved brass plate on dark teak, beside a lit clay lamp. As the guest scrolls,
 * the plate is set: betel leaves fan open, the coconut is placed at the centre, then
 * bananas and areca nuts, bowls of kumkum and turmeric, marigolds, and a string of
 * jasmine that runs round the rim. Petals fall as the camera rises over the plate.
 *
 *   0.00–0.12  low along the plate's rim, the lamp's light on the brass
 *   0.06–0.30  the betel leaves fan open
 *   0.22–0.40  the coconut
 *   0.32–0.56  bananas, then areca nuts
 *   0.48–0.64  kumkum and turmeric
 *   0.58–0.82  marigolds; the jasmine runs round the rim
 *   0.72–1.00  petals fall; the camera rises overhead
 */

const TOP = 0.034 // the plate's floor
const RIM = 0.9

function brassPlate() {
  // A closed profile: floor, sloping wall, rolled lip, and back underneath.
  const pts = [
    [0.0001, TOP], [0.72, TOP], [0.8, 0.055], [0.87, 0.095], [0.905, 0.112], [0.93, 0.108], [0.935, 0.094],
    [0.915, 0.086], [0.86, 0.07], [0.78, 0.03], [0.7, 0.004], [0.0001, 0.004],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  const geo = new THREE.LatheGeometry(pts, 160)
  // Engraving: concentric rings and a border of lotus petals, read as a normal map.
  const height = canvas(2048, 256, (g, w, h) => {
    g.fillStyle = "#808080"
    g.fillRect(0, 0, w, h)
    g.strokeStyle = "#2a2a2a"
    g.lineWidth = 3
    // v runs along the profile: rings on the floor (low v) and the wall.
    for (const v of [0.3, 0.315, 0.62, 0.64]) {
      g.beginPath()
      g.moveTo(0, v * h)
      g.lineTo(w, v * h)
      g.stroke()
    }
    // Lotus petals between two rings.
    for (let i = 0; i < 64; i++) {
      const x = (i + 0.5) * (w / 64)
      g.beginPath()
      g.moveTo(x - 12, 0.62 * h)
      g.quadraticCurveTo(x, 0.5 * h, x + 12, 0.62 * h)
      g.stroke()
    }
  })
  const n = normalMap(height, 4)
  n.wrapS = THREE.RepeatWrapping
  const mat = gold("#c99437", 0.3)
  mat.normalMap = n
  mat.normalScale.set(0.6, 0.6)
  mat.clearcoat = 0.15
  return new THREE.Mesh(geo, mat)
}

function teak() {
  const r = seeded(4)
  const draw = (g: CanvasRenderingContext2D, w: number, h: number, base: string | null) => {
    g.fillStyle = base ?? "#808080"
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 220; i++) {
      const y0 = r() * h
      const amp = 4 + r() * 14
      const dark = r()
      g.strokeStyle = base ? `rgba(${dark < 0.5 ? "20,10,4" : "90,52,26"},${0.12 + r() * 0.25})` : `rgba(0,0,0,${0.1 + r() * 0.2})`
      g.lineWidth = 1 + r() * 3
      g.beginPath()
      for (let x = 0; x <= w; x += 16) g.lineTo(x, y0 + Math.sin(x * 0.006 + i) * amp)
      g.stroke()
    }
  }
  const color = texture(canvas(1024, 1024, (g, w, h) => draw(g, w, h, "#3a2112")), { repeat: [2, 2] })
  const n = normalMap(canvas(512, 512, (g, w, h) => draw(g, w, h, null)), 1.2, [4, 4])
  return new THREE.MeshPhysicalMaterial({ map: color, normalMap: n, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.48, clearcoat: 0.35, clearcoatRoughness: 0.35, envMapIntensity: 0.4 })
}

/** A glossy betel leaf: heart-shaped, with a pale midrib and curving veins. */
function betelLeaf() {
  const path = (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.beginPath()
    g.moveTo(w / 2, h * 0.97)
    g.bezierCurveTo(w * 0.1, h * 0.86, -w * 0.04, h * 0.5, w * 0.16, h * 0.3)
    g.bezierCurveTo(w * 0.3, h * 0.12, w * 0.45, h * 0.06, w / 2, h * 0.02)
    g.bezierCurveTo(w * 0.55, h * 0.06, w * 0.7, h * 0.12, w * 0.84, h * 0.3)
    g.bezierCurveTo(w * 1.04, h * 0.5, w * 0.9, h * 0.86, w / 2, h * 0.97)
    g.closePath()
  }
  const veins = (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.beginPath()
    g.moveTo(w / 2, h * 0.97)
    g.lineTo(w / 2, h * 0.05)
    for (const s of [-1, 1]) {
      for (const k of [0.82, 0.62, 0.42]) {
        g.moveTo(w / 2, h * k)
        g.quadraticCurveTo(w / 2 + s * w * 0.22, h * (k - 0.1), w / 2 + s * w * 0.32, h * (k - 0.32))
      }
    }
    g.stroke()
  }
  const S = 512
  const color = texture(canvas(S, S, (g, w, h) => {
    path(g, w, h)
    const grad = g.createLinearGradient(0, 0, w, h)
    grad.addColorStop(0, "#5e8f2c")
    grad.addColorStop(0.6, "#3f7420")
    grad.addColorStop(1, "#2f5c17")
    g.fillStyle = grad
    g.fill()
    g.save()
    path(g, w, h)
    g.clip()
    g.strokeStyle = "rgba(190,220,140,0.55)"
    g.lineWidth = 5
    veins(g, w, h)
    g.restore()
  }))
  const bump = canvas(S, S, (g, w, h) => {
    g.fillStyle = "#808080"
    g.fillRect(0, 0, w, h)
    g.strokeStyle = "#ffffff"
    g.lineWidth = 7
    veins(g, w, h)
  })
  return new THREE.MeshPhysicalMaterial({
    map: color, alphaTest: 0.5, side: THREE.DoubleSide, normalMap: normalMap(bump, 2.5), normalScale: new THREE.Vector2(0.6, 0.6),
    roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.6,
  })
}

function leafGeometry() {
  const w = 0.34
  const h = 0.44
  const geo = new THREE.PlaneGeometry(w, h, 12, 14)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / w
    const y = p.getY(i) / h + 0.5 // 0 at the stem, 1 at the tip
    // Cupped across the midrib; the tip lifts a little.
    p.setZ(i, x * x * 0.16 * w + y * y * 0.05)
  }
  geo.translate(0, h / 2, 0) // stem at the origin
  geo.computeVertexNormals()
  return geo
}

/** A banana: a five-sided tube along an arc, tapering, with darker ends. */
function banana(r: () => number) {
  const len = 0.3 + r() * 0.05
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(len / 2, 0.07, 0), new THREE.Vector3(len, 0.02, 0))
  const seg = 40
  const radial = 5
  const geo = new THREE.TubeGeometry(curve, seg, 0.036, radial, false)
  const pos = geo.attributes.position
  const colors = new Float32Array(pos.count * 3)
  const c = new THREE.Color()
  const center = new THREE.Vector3()
  const v = new THREE.Vector3()
  for (let i = 0; i <= seg; i++) {
    const u = i / seg
    curve.getPointAt(u, center)
    const taper = Math.max(0.18, Math.sin(Math.PI * Math.min(1, u * 1.08)) ** 0.42)
    const end = Math.max(1 - u / 0.08, (u - 0.93) / 0.07, 0)
    c.set("#e9c54b").lerp(new THREE.Color("#5b4a1c"), clamp01(end))
    if (u < 0.05) c.set("#6b7d2c")
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j
      v.fromBufferAttribute(pos, k).sub(center).multiplyScalar(taper).add(center)
      pos.setXYZ(k, v.x, v.y, v.z)
      colors.set([c.r, c.g, c.b], k * 3)
    }
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}

function coconutMaterial() {
  const r = seeded(8)
  const color = texture(canvas(1024, 512, (g, w, h) => {
    g.fillStyle = "#6b4325"
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 900; i++) {
      const x = r() * w
      g.strokeStyle = `rgba(${r() < 0.5 ? "40,22,10" : "150,100,60"},${0.15 + r() * 0.3})`
      g.lineWidth = 1 + r() * 2
      g.beginPath()
      g.moveTo(x, 0)
      g.bezierCurveTo(x + (r() - 0.5) * 40, h * 0.3, x + (r() - 0.5) * 40, h * 0.7, x + (r() - 0.5) * 30, h)
      g.stroke()
    }
    // Turmeric smeared on its face, with a dot of kumkum.
    const tx = w * 0.25
    const ty = h * 0.5
    const t = g.createRadialGradient(tx, ty, 0, tx, ty, 120)
    t.addColorStop(0, "rgba(236,170,24,0.95)")
    t.addColorStop(0.7, "rgba(226,160,20,0.8)")
    t.addColorStop(1, "rgba(226,160,20,0)")
    g.fillStyle = t
    g.fillRect(tx - 130, ty - 130, 260, 260)
    g.fillStyle = "#b0101a"
    g.beginPath()
    g.arc(tx, ty, 22, 0, Math.PI * 2)
    g.fill()
  }))
  const fibres = grain(256, 9, (g, rr) => {
    for (let i = 0; i < 200; i++) {
      g.strokeStyle = rr() < 0.5 ? "#fff" : "#000"
      g.globalAlpha = 0.3
      g.beginPath()
      const x = rr() * 256
      g.moveTo(x, 0)
      g.lineTo(x + (rr() - 0.5) * 20, 256)
      g.stroke()
    }
    g.globalAlpha = 1
  })
  return new THREE.MeshPhysicalMaterial({ map: color, normalMap: normalMap(fibres, 2, [3, 2]), normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.85, envMapIntensity: 0.4 })
}

function marigoldGeometry() {
  const geo = new THREE.IcosahedronGeometry(0.058, 4)
  const p = geo.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const n = v.clone().normalize()
    // Ruffled petals: a fine, irregular ripple over the dome.
    const ruffle = Math.abs(Math.sin(n.x * 23) * Math.sin(n.y * 19 + 1) * Math.sin(n.z * 21 + 2))
    v.multiplyScalar(0.84 + 0.2 * ruffle)
    v.y *= v.y < 0 ? 0.35 : 0.8
    p.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return geo
}

function bowl(mat: THREE.Material, powder: string) {
  const g = new THREE.Group()
  const outer = [[0.0001, 0], [0.07, 0], [0.105, 0.03], [0.118, 0.062], [0.112, 0.066], [0.098, 0.035], [0.06, 0.012], [0.0001, 0.012]].map(([x, y]) => new THREE.Vector2(x, y))
  const b = new THREE.Mesh(new THREE.LatheGeometry(outer, 64), mat)
  g.add(b)
  const mound = [[0.0001, 0.085], [0.03, 0.08], [0.07, 0.06], [0.1, 0.045], [0.104, 0.03], [0.0001, 0.03]].map(([x, y]) => new THREE.Vector2(x, y))
  const m = new THREE.Mesh(new THREE.LatheGeometry(mound, 48), new THREE.MeshStandardMaterial({ color: powder, roughness: 1, envMapIntensity: 0.2 }))
  g.add(m)
  return g
}

function clayLamp() {
  const g = new THREE.Group()
  const prof = [[0.0001, 0], [0.07, 0], [0.11, 0.025], [0.13, 0.055], [0.118, 0.06], [0.09, 0.036], [0.0001, 0.03]].map(([x, y]) => new THREE.Vector2(x, y))
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), new THREE.MeshPhysicalMaterial({ color: "#9a4a22", roughness: 0.8, envMapIntensity: 0.3 }))
  body.scale.set(1, 1, 0.82)
  g.add(body)
  const oil = new THREE.Mesh(new THREE.CircleGeometry(0.095, 32), new THREE.MeshPhysicalMaterial({ color: "#3b2408", roughness: 0.08, clearcoat: 1 }))
  oil.rotation.x = -Math.PI / 2
  oil.position.y = 0.045
  oil.scale.set(1, 0.82, 1)
  g.add(oil)
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.05, 8), new THREE.MeshStandardMaterial({ color: "#2a1a10", roughness: 1 }))
  wick.position.set(0.09, 0.06, 0)
  wick.rotation.z = -0.6
  g.add(wick)
  const glow = glowTexture(0.3)
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: "#ffcf7a", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
  flame.position.set(0.105, 0.115, 0)
  flame.scale.set(0.05, 0.11, 1)
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: "#fff4d6", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
  core.position.set(0.105, 0.1, 0)
  core.scale.set(0.022, 0.05, 1)
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: "#ff9a3a", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.35 }))
  halo.position.set(0.105, 0.11, 0)
  halo.scale.set(0.38, 0.38, 1)
  g.add(flame, core, halo)
  const light = new THREE.PointLight("#ffb055", 1.2, 4, 1.6)
  light.position.set(0.105, 0.16, 0)
  g.add(light)
  return { group: g, flame, core, halo, light }
}

export function buildThaambulam(gl: THREE.WebGLRenderer, quality: Quality, copy: WorldCopy): VignetteWorld {
  void copy
  const scene = new THREE.Scene()
  scene.background = new THREE.Color("#0c0804")
  scene.fog = new THREE.FogExp2("#0c0804", 0.14)
  scene.environment = studio(gl)
  scene.environmentIntensity = 0.55

  const key = new THREE.DirectionalLight("#ffe2b8", 1.9)
  key.position.set(-2.6, 3.6, 1.4)
  key.target.position.set(0, 0, 0)
  shadows(gl, key, quality, 3.4)
  scene.add(key, key.target)
  scene.add(new THREE.HemisphereLight("#ffe6c4", "#1c0e06", 0.25))
  const rim = new THREE.SpotLight("#ffd29a", 6, 10, 0.6, 0.8, 1.6)
  rim.position.set(1.6, 1.8, -2.6)
  rim.target.position.set(0, 0.1, 0)
  scene.add(rim, rim.target)

  const table = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), teak())
  table.rotation.x = -Math.PI / 2
  table.receiveShadow = true
  scene.add(table)

  const plate = brassPlate()
  plate.castShadow = true
  plate.receiveShadow = true
  scene.add(plate)

  const lamp = clayLamp()
  lamp.group.position.set(1.18, 0, 0.62)
  lamp.group.rotation.y = 2.6
  scene.add(lamp.group)

  const r = seeded(17)

  // Betel leaves: a stack that fans open across the back of the plate.
  const leafMat = betelLeaf()
  const leafGeo = leafGeometry()
  const LEAVES = 9
  const leaves = Array.from({ length: LEAVES }, (_, i) => {
    const pivot = new THREE.Group()
    pivot.position.set(0, TOP + 0.004 + i * 0.0035, 0.02)
    const leaf = new THREE.Mesh(leafGeo, leafMat)
    leaf.rotation.x = -Math.PI / 2 + 0.06
    leaf.position.z = -0.1
    leaf.castShadow = true
    leaf.receiveShadow = true
    // Ambient occlusion would shade the whole quad, not the cut-out leaf.
    leaf.userData.noOcclusion = true
    pivot.add(leaf)
    scene.add(pivot)
    // Tip pointing back (-z), fanned across the back half.
    const angle = (i / (LEAVES - 1) - 0.5) * 2.7
    return { pivot, leaf, angle }
  })

  const coconut = new THREE.Mesh(new THREE.SphereGeometry(0.15, 64, 48), coconutMaterial())
  coconut.scale.set(1, 0.92, 1.18)
  coconut.rotation.y = 0.1
  coconut.castShadow = coconut.receiveShadow = true
  scene.add(coconut)
  const COCONUT_REST = new THREE.Vector3(0, TOP + 0.13, -0.12)

  // Bananas: a hand of four on the right.
  const bananaMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5, envMapIntensity: 0.5 })
  const bananas = new THREE.Group()
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(banana(r), bananaMat)
    b.position.set(0, i * 0.03, (i - 1.5) * 0.068)
    b.rotation.set(0, (i - 1.5) * 0.12, (i % 2) * 0.12)
    b.castShadow = true
    bananas.add(b)
  }
  scene.add(bananas)
  const BANANA_REST = new THREE.Vector3(0.28, TOP + 0.035, 0.18)

  // Areca nuts, a small heap on the left.
  const nutGeo = new THREE.IcosahedronGeometry(0.04, 3)
  {
    const p = nutGeo.attributes.position
    const v = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      v.multiplyScalar(1 + Math.sin(v.x * 90) * 0.04 + Math.sin(v.z * 70) * 0.04)
      v.y *= 0.85
      p.setXYZ(i, v.x, v.y, v.z)
    }
    nutGeo.computeVertexNormals()
  }
  const nutMat = new THREE.MeshPhysicalMaterial({ color: "#8a5426", roughness: 0.62, clearcoat: 0.3, envMapIntensity: 0.45 })
  const nuts = Array.from({ length: 9 }, (_, i) => {
    const m = new THREE.Mesh(nutGeo, nutMat)
    const a = (i / 9) * Math.PI * 2 + r()
    const d = i === 0 ? 0 : 0.055 + r() * 0.04
    m.userData.rest = new THREE.Vector3(-0.38 + Math.cos(a) * d, TOP + 0.034 + (i === 0 ? 0.04 : 0), 0.2 + Math.sin(a) * d)
    m.userData.t = 0.42 + i * 0.012
    m.rotation.set(r() * 3, r() * 3, r() * 3)
    m.castShadow = true
    scene.add(m)
    return m
  })

  // Kumkum and turmeric.
  const brass = gold("#cfa04a", 0.26)
  const kumkum = bowl(brass, "#b3121b")
  const turmeric = bowl(brass, "#e3a21a")
  kumkum.userData.rest = new THREE.Vector3(-0.15, TOP, 0.5)
  turmeric.userData.rest = new THREE.Vector3(0.15, TOP, 0.5)
  for (const b of [kumkum, turmeric]) {
    casts(b)
    scene.add(b)
  }

  // Marigolds round the front.
  const marigoldMat = new THREE.MeshPhysicalMaterial({ color: "#f39a12", roughness: 0.72, sheen: 0.8, sheenColor: new THREE.Color("#ffd27a"), envMapIntensity: 0.4 })
  const marigoldGeo = marigoldGeometry()
  const marigolds = [[-0.6, 0.32], [-0.5, 0.48], [0.52, 0.44], [0.62, 0.26], [0, 0.66], [-0.32, 0.6], [0.34, 0.6], [-0.66, -0.06], [0.68, -0.1]].map(([x, z], i) => {
    const m = new THREE.Mesh(marigoldGeo, marigoldMat)
    m.userData.rest = new THREE.Vector3(x, TOP + 0.03, z)
    m.userData.t = 0.58 + i * 0.016
    m.rotation.y = r() * 6
    m.castShadow = true
    scene.add(m)
    return m
  })

  // Jasmine round the rim.
  const JASMINE = quality === "low" ? 110 : 170
  const jasmine = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.016, 12, 8),
    new THREE.MeshPhysicalMaterial({ color: "#efe9da", roughness: 0.55, sheen: 0.5, sheenColor: new THREE.Color("#ffffff"), envMapIntensity: 0.4 }),
    JASMINE,
  )
  {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    for (let i = 0; i < JASMINE; i++) {
      // Start at the front and run round both ways at once.
      const k = i / JASMINE
      const side = i % 2 === 0 ? 1 : -1
      const a = Math.PI / 2 + side * k * Math.PI
      const rr = RIM + (r() - 0.5) * 0.02
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.8, a, Math.PI / 2 + (r() - 0.5) * 0.6))
      m.compose(new THREE.Vector3(Math.cos(a) * rr, 0.125, Math.sin(a) * rr), q, new THREE.Vector3(1, 1.9, 1))
      jasmine.setMatrixAt(i, m)
    }
  }
  jasmine.castShadow = true
  jasmine.frustumCulled = false
  scene.add(jasmine)

  // Petals: rose and marigold.
  const petalGeo = petalGeometry(0.055, 0.07, 0.45)
  const petalMats = [
    new THREE.MeshPhysicalMaterial({ color: "#a8102a", roughness: 0.55, sheen: 1, sheenColor: new THREE.Color("#ff7090"), side: THREE.DoubleSide, envMapIntensity: 0.4 }),
    new THREE.MeshPhysicalMaterial({ color: "#f29a16", roughness: 0.6, sheen: 1, sheenColor: new THREE.Color("#ffd07a"), side: THREE.DoubleSide, envMapIntensity: 0.4 }),
  ]
  const petals = Array.from({ length: quality === "low" ? 18 : 30 }, (_, i) => {
    const mesh = new THREE.Mesh(petalGeo, petalMats[i % 2])
    const a = r() * Math.PI * 2
    const d = 0.3 + r() * 1.0
    const x = Math.cos(a) * d * 1.2
    const z = Math.sin(a) * d
    const inside = Math.hypot(x, z) < RIM - 0.05
    mesh.userData = { rest: new THREE.Vector3(x, inside ? TOP + 0.05 : 0.006, z), from: new THREE.Vector3(x + (r() - 0.5) * 0.6, 1.4 + r() * 0.9, z - 0.3), t0: 0.72 + r() * 0.18, phase: r() * 6, yaw: r() * 6 }
    mesh.castShadow = quality !== "low"
    scene.add(mesh)
    return mesh
  })

  const look = new THREE.Vector3()
  const drop = (o: THREE.Object3D, rest: THREE.Vector3, t: number, dur = 0.12, height = 0.5) => {
    const k = clamp01((p_ - t) / dur)
    o.visible = k > 0
    o.position.set(rest.x, rest.y + (1 - easeBack(k, 1.1)) * height, rest.z)
    return k
  }
  let p_ = 0

  return {
    scene,
    apply(p, camera, aspect, time) {
      p_ = p
      // Leaves fan open, one after another.
      const fan = easeInOut(span(p, 0.06, 0.3))
      leaves.forEach((l, i) => {
        const own = clamp01(fan * 1.25 - (i / LEAVES) * 0.25)
        l.pivot.rotation.y = mix(0, l.angle, own)
        l.pivot.visible = p > 0.02
        l.pivot.scale.setScalar(mix(0.85, 1, span(p, 0.02, 0.1)))
      })

      const c = drop(coconut, COCONUT_REST, 0.22, 0.16, 0.7)
      coconut.rotation.x = (1 - c) * 1.2
      drop(bananas, BANANA_REST, 0.32, 0.14, 0.6)
      bananas.rotation.set(0, -0.5, 0)
      nuts.forEach(n => {
        const k = drop(n, n.userData.rest, n.userData.t, 0.1, 0.45)
        n.rotation.y = (1 - k) * 4
      })
      drop(kumkum, kumkum.userData.rest, 0.48, 0.12, 0.4)
      drop(turmeric, turmeric.userData.rest, 0.53, 0.12, 0.4)
      marigolds.forEach(m => {
        const k = clamp01((p - m.userData.t) / 0.1)
        m.visible = k > 0
        m.position.copy(m.userData.rest)
        m.scale.setScalar(easeBack(k, 1.6))
      })
      jasmine.count = Math.floor(JASMINE * easeOut(span(p, 0.62, 0.84)))

      petals.forEach(pt => {
        const d = pt.userData
        const k = clamp01((p - d.t0) / 0.24)
        pt.visible = p > d.t0
        const flutter = Math.sin(k * 7 + d.phase) * (1 - k)
        pt.position.set(mix(d.from.x, d.rest.x, k) + flutter * 0.1, mix(d.from.y, d.rest.y, 1 - (1 - k) ** 2), mix(d.from.z, d.rest.z, k))
        pt.rotation.set(-Math.PI / 2 + flutter * 1.2, d.yaw + k * 2, flutter * 0.8)
      })

      // The lamp breathes.
      const f = 0.9 + 0.07 * Math.sin(time * 9.1) + 0.05 * Math.sin(time * 13.7 + 1) + 0.03 * Math.sin(time * 23.3)
      lamp.light.intensity = 1.25 * f
      lamp.flame.scale.set(0.05 * (0.95 + 0.05 * f), 0.11 * f, 1)
      lamp.core.scale.set(0.022, 0.05 * f, 1)
      lamp.halo.material.opacity = 0.3 * f

      // Camera: low along the rim, rising to look down over the plate.
      const k = easeInOut(span(p, 0.0, 1.0))
      const portrait = aspect < 0.8
      const far = fitDistance(portrait ? 0.98 : 1.1, camera.fov, aspect)
      const breathe = Math.sin(time * 0.4) * 0.01
      camera.position.set(mix(-0.55, 0, k) + breathe, mix(0.36, far * 0.88, k), mix(1.55, 0.32 + far * 0.5, k))
      look.set(mix(-0.05, 0, k), mix(0.08, 0, k), mix(0, portrait ? 0.5 : 0.52, k))
      camera.up.set(0, 1, 0)
      camera.lookAt(look)
    },
    dispose() {
      disposeScene(scene)
    },
  }
}
