import * as THREE from "three"
import type { Quality } from "../../madurai/timeline"
import {
  type VignetteWorld, type WorldCopy, canvas, casts, clamp01, disposeScene, easeBack, easeInOut, fitDistance, gold, grain, mix,
  normalMap, petalGeometry, seeded, shadows, span, studio, texture,
} from "../kit"

/*
 * MANGALYAM: the three knots.
 *
 * A gold thali rests on maroon Kanjivaram silk. Its turmeric thread draws itself out
 * from the pendant, both ways at once, and closes at the top, where three knots tie in
 * turn. Then akshathai, rice coloured with turmeric, falls in blessing with a few rose
 * petals, as the camera rises from the pendant's glint to the whole necklace.
 *
 *   0.00–0.10  close on the pendant, light sweeping its face
 *   0.04–0.48  the thread draws out to either side
 *   0.46–0.58  the two ends meet at the top
 *   0.56–0.84  three knots, one after another
 *   0.58–1.00  rice and petals fall; the camera settles overhead
 */

const R_THREAD = 0.0068
const CENTER_Z = -0.1
const RX = 0.62
const RZ = 0.68
const PENDANT_Z = CENTER_Z + RZ
const TOP_Z = CENTER_Z - RZ * 0.955

/** The silk's height: gentle undulation everywhere, deeper folds away from the necklace. */
function silk(x: number, z: number) {
  const d = Math.hypot(x, (z - CENTER_Z) * 0.95)
  const calm = 0.3 + 0.7 * clamp01((d - 0.9) / 0.9)
  const ripple = 0.026 * Math.sin(1.15 * x + 0.6 * z + 0.5) + 0.016 * Math.sin(2.4 * z - 0.9 * x)
  const fold = 0.11 * Math.exp(-((x * 0.8 + z * 0.6 - 2.0) ** 2) * 5) + 0.08 * Math.exp(-((x * 0.55 - z * 0.85 + 2.1) ** 2) * 4)
  return ripple * calm + fold
}

function silkMaterial() {
  const S = 2048
  const toV = (z: number) => (1 - (3.5 - z) / 7) * S // canvas y for a world z
  const toU = (x: number) => ((x + 3.5) / 7) * S
  const borderTop = toV(-1.3)
  const borderBottom = toV(-1.04)
  const motif = (g: CanvasRenderingContext2D, x: number, y: number, s: number) => {
    // A mango (paisley) butta.
    g.save()
    g.translate(x, y)
    g.scale(s, s)
    g.beginPath()
    g.moveTo(0, 10)
    g.bezierCurveTo(-9, 8, -10, -6, 0, -10)
    g.bezierCurveTo(6, -12, 9, -6, 6, -2)
    g.bezierCurveTo(4, 2, 7, 6, 0, 10)
    g.fill()
    g.restore()
  }
  const draw = (g: CanvasRenderingContext2D, zari: string, body: string | null) => {
    if (body) {
      const grad = g.createRadialGradient(S / 2, S * 0.55, 0, S / 2, S * 0.55, S * 0.7)
      grad.addColorStop(0, "#5C0C16")
      grad.addColorStop(1, body)
      g.fillStyle = grad
    } else g.fillStyle = "#000"
    g.fillRect(0, 0, S, S)
    g.fillStyle = zari
    g.strokeStyle = zari
    // The border: a wide zari band between fine lines, filled with mango buttas.
    g.fillRect(0, borderTop, S, borderBottom - borderTop)
    g.fillStyle = body ? "#5E0C17" : "#000"
    g.fillRect(0, borderTop + 16, S, borderBottom - borderTop - 32)
    g.fillStyle = zari
    for (let x = 18; x < S; x += 44) motif(g, x, (borderTop + borderBottom) / 2, 1.9)
    g.lineWidth = 3
    for (const y of [borderTop - 18, borderBottom + 18]) {
      g.beginPath()
      g.moveTo(0, y)
      g.lineTo(S, y)
      g.stroke()
    }
    // Scattered gold buttas across the body.
    const r = seeded(11)
    for (let i = 0; i < 160; i++) {
      const x = r() * S
      const y = r() * S
      if (y > borderTop - 60 && y < borderBottom + 60) continue
      const wx = (x / S) * 7 - 3.5
      const wz = 3.5 - (1 - y / S) * 7
      if (Math.hypot(wx, (wz - CENTER_Z) * 0.95) < 0.95) continue
      g.beginPath()
      g.arc(x, y, 3 + r() * 2, 0, Math.PI * 2)
      g.fill()
    }
    void toU
  }
  const color = texture(canvas(S, S, g => draw(g, "#D9A64A", "#2E040A")), { aniso: 12 })
  const metal = texture(canvas(S, S, g => draw(g, "#ffffff", null)), { srgb: false })
  // Roughness: silk body satin (0.5), zari polished (about 0.3); green channel is read.
  const rough = texture(canvas(S, S, g => {
    g.fillStyle = "#808080"
    g.fillRect(0, 0, S, S)
    g.fillStyle = "#4c4c4c"
    g.fillRect(0, borderTop - 22, S, borderBottom - borderTop + 44)
  }), { srgb: false })
  const weave = grain(256, 5, (g, rr) => {
    for (let y = 0; y < 256; y += 2) {
      g.fillStyle = `rgba(255,255,255,${0.12 + rr() * 0.1})`
      g.fillRect(0, y, 256, 1)
    }
    for (let x = 0; x < 256; x += 3) {
      g.fillStyle = `rgba(0,0,0,${0.08 + rr() * 0.08})`
      g.fillRect(x, 0, 1, 256)
    }
  })
  return new THREE.MeshPhysicalMaterial({
    map: color,
    metalnessMap: metal,
    metalness: 1,
    roughnessMap: rough,
    roughness: 1,
    normalMap: normalMap(weave, 1.6, [36, 36]),
    normalScale: new THREE.Vector2(0.35, 0.35),
    sheen: 0.45,
    sheenColor: new THREE.Color("#c4553f"),
    sheenRoughness: 0.34,
    envMapIntensity: 0.32,
  })
}

/** Half of the necklace, from the pendant (s = 0) to just short of the top. */
function halfPoints(side: 1 | -1, n = 48) {
  const pts: THREE.Vector3[] = []
  const end = Math.PI - 0.27
  for (let i = 0; i <= n; i++) {
    const f = (i / n) * end
    // A touch wider at the shoulders, as a thread lies when dropped.
    const x = side * RX * Math.sin(f) * (1 + 0.06 * Math.sin(f * 1.6))
    const z = CENTER_Z + RZ * Math.cos(f)
    pts.push(new THREE.Vector3(x, silk(x, z) + R_THREAD * 0.9, z))
  }
  return pts
}

function threadMaterial() {
  const twist = canvas(64, 256, g => {
    g.fillStyle = "#777"
    g.fillRect(0, 0, 64, 256)
    g.strokeStyle = "#fff"
    g.lineWidth = 7
    for (let i = -8; i < 16; i++) {
      g.beginPath()
      g.moveTo(-20, i * 24)
      g.lineTo(84, i * 24 + 52)
      g.stroke()
    }
  })
  const n = normalMap(twist, 3.5)
  n.wrapS = n.wrapT = THREE.RepeatWrapping
  n.repeat.set(1, 1)
  return new THREE.MeshPhysicalMaterial({ color: "#E9B12A", roughness: 0.78, normalMap: n, normalScale: new THREE.Vector2(0.9, 0.9), sheen: 0.6, sheenColor: new THREE.Color("#ffd27a"), sheenRoughness: 0.5, envMapIntensity: 0.6 })
}

function tube(points: THREE.Vector3[], segments: number, mat: THREE.Material) {
  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal")
  const geo = new THREE.TubeGeometry(curve, segments, R_THREAD, 8, false)
  // Twist pattern runs along the thread at a fixed pitch, whatever its length.
  const len = curve.getLength()
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len * 55, uv.getY(i))
  const mesh = new THREE.Mesh(geo, mat)
  mesh.userData.indexPerSegment = 8 * 6
  mesh.userData.segments = segments
  return mesh
}

const reveal = (mesh: THREE.Mesh, k: number) => {
  const segs = mesh.userData.segments as number
  const n = Math.floor(clamp01(k) * segs)
  mesh.geometry.setDrawRange(0, n * (mesh.userData.indexPerSegment as number))
  mesh.visible = n > 0
}

/** The thali: a pointed, rounded pendant with a raised inner field, granulated border and a ruby. */
function thali(goldMat: THREE.Material) {
  const g = new THREE.Group()
  const outline = (s: number) => {
    const sh = new THREE.Shape()
    sh.moveTo(0, 0.11 * s)
    sh.bezierCurveTo(0.05 * s, 0.07 * s, 0.09 * s, 0.02 * s, 0.085 * s, -0.035 * s)
    sh.bezierCurveTo(0.08 * s, -0.085 * s, 0.035 * s, -0.11 * s, 0, -0.11 * s)
    sh.bezierCurveTo(-0.035 * s, -0.11 * s, -0.08 * s, -0.085 * s, -0.085 * s, -0.035 * s)
    sh.bezierCurveTo(-0.09 * s, 0.02 * s, -0.05 * s, 0.07 * s, 0, 0.11 * s)
    return sh
  }
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(outline(1), { depth: 0.01, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 4, curveSegments: 40 }), goldMat)
  g.add(body)
  const inner = new THREE.Mesh(new THREE.ExtrudeGeometry(outline(0.66), { depth: 0.006, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3, curveSegments: 32 }), goldMat)
  inner.position.set(0, -0.008, 0.014)
  g.add(inner)
  // Granulation: tiny beads following the outline, just inside the edge.
  const pts = outline(0.86).getSpacedPoints(46)
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0052, 10, 8), goldMat, pts.length)
  const m = new THREE.Matrix4()
  pts.forEach((p, i) => beads.setMatrixAt(i, m.makeTranslation(p.x, p.y, 0.017)))
  g.add(beads)
  const ruby = new THREE.Mesh(
    new THREE.SphereGeometry(0.017, 24, 16),
    new THREE.MeshPhysicalMaterial({ color: "#7c0614", roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, ior: 1.77, specularIntensity: 1, envMapIntensity: 1.6 }),
  )
  ruby.scale.set(1, 1, 0.55)
  ruby.position.set(0, -0.012, 0.024)
  g.add(ruby)
  const setting = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0035, 8, 32), goldMat)
  setting.position.set(0, -0.012, 0.021)
  g.add(setting)
  // The bale the thread runs through.
  const bale = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0055, 12, 32), goldMat)
  bale.rotation.y = Math.PI / 2
  bale.position.set(0, 0.125, 0.01)
  g.add(bale)
  // Lying face up, pointed end toward the thread.
  g.rotation.x = -Math.PI / 2
  return g
}

export function buildMangalyam(gl: THREE.WebGLRenderer, quality: Quality, copy: WorldCopy): VignetteWorld {
  void copy
  const scene = new THREE.Scene()
  scene.background = new THREE.Color("#140405")
  scene.environment = studio(gl)
  scene.environmentIntensity = 0.85

  const key = new THREE.DirectionalLight("#ffd9a8", 2.1)
  key.position.set(-2.2, 3.4, 1.8)
  key.target.position.set(0, 0, -0.1)
  shadows(gl, key, quality, 3.2)
  scene.add(key, key.target)
  scene.add(new THREE.HemisphereLight("#ffe4c8", "#3a0a10", 0.4))
  const glint = new THREE.SpotLight("#fff0d8", 0, 6, 0.32, 0.7, 1.5)
  glint.position.set(1.2, 1.4, 1.8)
  glint.target.position.set(0, 0, PENDANT_Z + 0.05)
  scene.add(glint, glint.target)

  // The silk.
  const sgeo = new THREE.PlaneGeometry(7, 7, quality === "low" ? 120 : 220, quality === "low" ? 120 : 220)
  const sp = sgeo.attributes.position
  for (let i = 0; i < sp.count; i++) sp.setZ(i, silk(sp.getX(i), -sp.getY(i)))
  sgeo.rotateX(-Math.PI / 2)
  sgeo.computeVertexNormals()
  const cloth = new THREE.Mesh(sgeo, silkMaterial())
  cloth.receiveShadow = true
  scene.add(cloth)

  const goldMat = gold("#E4B35C", 0.17)
  const threadMat = threadMaterial()

  // The thread: two halves from the pendant, then the closing piece across the top.
  const right = tube(halfPoints(1), 260, threadMat)
  const left = tube(halfPoints(-1), 260, threadMat)
  const endR = halfPoints(1).at(-1)!
  const endL = halfPoints(-1).at(-1)!
  const bridge = (from: THREE.Vector3) => {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 12; i++) {
      const k = i / 12
      const x = mix(from.x, 0, k)
      const z = mix(from.z, TOP_Z - 0.02, k) - Math.sin(k * Math.PI) * 0.01
      pts.push(new THREE.Vector3(x, silk(x, z) + R_THREAD * 0.9 + Math.sin(k * Math.PI) * 0.006, z))
    }
    return tube(pts, 60, threadMat)
  }
  const closeR = bridge(endR)
  const closeL = bridge(endL)
  scene.add(right, left, closeR, closeL)

  // Three knots: trefoils sitting on the closing thread.
  const knotGeo = new THREE.TorusKnotGeometry(0.019, 0.0062, 96, 10, 2, 3)
  const knots = [-0.075, 0, 0.075].map(x => {
    const k = new THREE.Mesh(knotGeo, threadMat)
    const z = TOP_Z - 0.02 + Math.abs(x) * 0.08
    k.position.set(x, silk(x, z) + 0.012, z)
    k.rotation.set(-Math.PI / 2 + 0.35, 0, x * 3)
    k.scale.setScalar(0)
    scene.add(k)
    return k
  })

  const pendant = thali(goldMat)
  pendant.position.set(0, silk(0, PENDANT_Z) + 0.012, PENDANT_Z + 0.115)
  scene.add(pendant)

  // Gold beads (kundu) and spacers on the thread beside the pendant.
  const beadGeo = new THREE.SphereGeometry(0.019, 28, 20)
  const spacerGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.018, 24)
  const beads: THREE.Mesh[] = []
  for (const side of [1, -1] as const) {
    for (const [f, geo] of [[0.32, beadGeo], [0.42, spacerGeo]] as const) {
      const x = side * RX * Math.sin(f)
      const z = CENTER_Z + RZ * Math.cos(f)
      const b = new THREE.Mesh(geo, goldMat)
      b.position.set(x, silk(x, z) + 0.016, z)
      b.rotation.z = Math.PI / 2
      b.rotation.y = -side * f
      scene.add(b)
      beads.push(b)
    }
  }

  // A string of jasmine buds laid along the lower left.
  const jasmine = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.02, 14, 10),
    new THREE.MeshPhysicalMaterial({ color: "#e9e2d0", roughness: 0.6, sheen: 0.4, sheenColor: new THREE.Color("#ffffff"), transmission: 0.08, thickness: 0.02, envMapIntensity: 0.5 }),
    46,
  )
  {
    const r = seeded(7)
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    for (let i = 0; i < 46; i++) {
      const k = i / 45
      const x = -1.75 + k * 0.85 + Math.sin(k * 5) * 0.06
      const z = -0.35 - k * 0.6 + Math.cos(k * 4) * 0.05
      const yaw = r() * Math.PI
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.6, yaw, Math.PI / 2 + (r() - 0.5) * 0.5))
      m.compose(new THREE.Vector3(x + (r() - 0.5) * 0.03, silk(x, z) + 0.017, z + (r() - 0.5) * 0.03), q, new THREE.Vector3(1, 1.9 + r() * 0.5, 1))
      jasmine.setMatrixAt(i, m)
    }
  }
  jasmine.frustumCulled = false
  scene.add(jasmine)

  // Akshathai: turmeric rice, a few grains reddened with kumkum.
  const RICE = quality === "low" ? 160 : 300
  const rice = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0085, 8, 6), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.62, envMapIntensity: 0.6 }), RICE)
  const grains: { rest: THREE.Vector3; from: THREE.Vector3; t0: number; dur: number; spin: THREE.Euler; yaw: number }[] = []
  {
    const r = seeded(23)
    const col = new THREE.Color()
    for (let i = 0; i < RICE; i++) {
      const a = r() * Math.PI * 2
      const d = Math.sqrt(r()) * 1.25
      const x = Math.cos(a) * d * 1.15
      const z = CENTER_Z + Math.sin(a) * d * 0.95
      const rest = new THREE.Vector3(x, silk(x, z) + 0.004, z)
      grains.push({
        rest,
        from: new THREE.Vector3(x + (r() - 0.5) * 0.5, 1.1 + r() * 1.4, z + (r() - 0.5) * 0.4 - 0.2),
        t0: 0.58 + r() * 0.26,
        dur: 0.12 + r() * 0.05,
        spin: new THREE.Euler(r() * 9, r() * 9, r() * 9),
        yaw: r() * Math.PI,
      })
      rice.setColorAt(i, col.set(r() < 0.12 ? "#b3241c" : r() < 0.5 ? "#e8b032" : "#f0c24a"))
    }
  }
  rice.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  rice.frustumCulled = false
  scene.add(rice)

  // Rose petals.
  const petalMat = new THREE.MeshPhysicalMaterial({ color: "#a3122c", roughness: 0.55, sheen: 1, sheenColor: new THREE.Color("#ff6f8a"), sheenRoughness: 0.4, side: THREE.DoubleSide, envMapIntensity: 0.5 })
  const petals: { mesh: THREE.Mesh; rest: THREE.Vector3; from: THREE.Vector3; t0: number; phase: number; yaw: number }[] = []
  {
    const r = seeded(41)
    const geo = petalGeometry(0.075, 0.095, 0.5)
    for (let i = 0; i < 16; i++) {
      const a = r() * Math.PI * 2
      const d = 0.5 + r() * 0.95
      const x = Math.cos(a) * d * 1.2
      const z = CENTER_Z + Math.sin(a) * d
      const mesh = new THREE.Mesh(geo, petalMat)
      mesh.castShadow = quality !== "low"
      scene.add(mesh)
      petals.push({ mesh, rest: new THREE.Vector3(x, silk(x, z) + 0.006, z), from: new THREE.Vector3(x + (r() - 0.5) * 0.8, 1.3 + r(), z - 0.3), t0: 0.6 + r() * 0.22, phase: r() * 6, yaw: r() * 6 })
    }
  }

  casts(pendant)
  for (const o of [right, left, closeR, closeL, ...knots, ...beads, jasmine]) o.castShadow = quality !== "low"
  rice.castShadow = false

  const look = new THREE.Vector3()
  const m4 = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const one = new THREE.Vector3(1, 1, 1)
  const ricePos = new THREE.Vector3()
  const riceScale = new THREE.Vector3(1, 0.42, 0.42)
  const hide = new THREE.Vector3(0, 0, 0)

  return {
    scene,
    apply(p, camera, aspect, time) {
      // The thread draws out, closes and knots.
      const draw = easeInOut(span(p, 0.04, 0.48) ** 0.85)
      reveal(right, draw)
      reveal(left, draw)
      const close = span(p, 0.46, 0.58)
      reveal(closeR, close)
      reveal(closeL, close)
      knots.forEach((k, i) => {
        const a = 0.56 + i * 0.09
        k.scale.setScalar(easeBack(clamp01((p - a) / 0.11)))
        k.rotation.z = (i - 1) * 0.3 + (1 - clamp01((p - a) / 0.11)) * 2.5
      })
      beads.forEach(b => { b.visible = draw > 0.6 })

      // Akshathai and petals.
      grains.forEach((g, i) => {
        const k = clamp01((p - g.t0) / g.dur)
        if (p <= g.t0) {
          m4.compose(hide, q.identity(), hide)
        } else {
          ricePos.set(mix(g.from.x, g.rest.x, k), mix(g.from.y, g.rest.y, k * k), mix(g.from.z, g.rest.z, k))
          if (k >= 1) q.setFromEuler(new THREE.Euler(0, g.yaw, 0))
          else q.setFromEuler(new THREE.Euler(g.spin.x * (1 - k), g.spin.y * (1 - k) + g.yaw, g.spin.z * (1 - k)))
          m4.compose(ricePos, q, riceScale)
        }
        rice.setMatrixAt(i, m4)
      })
      rice.instanceMatrix.needsUpdate = true
      petals.forEach(pt => {
        const k = clamp01((p - pt.t0) / 0.3)
        pt.mesh.visible = p > pt.t0
        const flutter = Math.sin(k * 7 + pt.phase) * (1 - k)
        pt.mesh.position.set(mix(pt.from.x, pt.rest.x, k) + flutter * 0.1, mix(pt.from.y, pt.rest.y, 1 - (1 - k) ** 2), mix(pt.from.z, pt.rest.z, k))
        pt.mesh.rotation.set(-Math.PI / 2 + flutter * 1.2, pt.yaw + k * 2, flutter * 0.8)
      })
      void one

      // A glint travels across the pendant's face at the start.
      glint.intensity = 14 * (1 - span(p, 0.12, 0.3)) + 4
      glint.position.set(mix(1.4, -0.6, span(p, 0, 0.25)), 1.4, 1.8)

      // Camera: close and low on the pendant, rising to the whole necklace overhead.
      const k = easeInOut(span(p, 0.0, 1.0))
      const portrait = aspect < 0.8
      const far = fitDistance(portrait ? 0.95 : 1.22, camera.fov, aspect)
      const breathe = Math.sin(time * 0.45) * 0.012
      const from = new THREE.Vector3(0.34, 0.26, PENDANT_Z + 0.78)
      // Overhead, tilted a little toward the guest; the necklace sits high so the names fit below.
      const to = new THREE.Vector3(0, far * 0.93, CENTER_Z + far * 0.36)
      camera.position.lerpVectors(from, to, k)
      camera.position.x += breathe
      look.set(0, 0, mix(PENDANT_Z + 0.08, CENTER_Z + (portrait ? 0.56 : 0.64), k))
      camera.up.set(0, 1, 0)
      camera.lookAt(look)
      camera.updateProjectionMatrix()
    },
    dispose() {
      disposeScene(scene)
    },
  }
}
