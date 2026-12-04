import * as THREE from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import type { Quality } from "../../madurai/timeline"
import {
  type VignetteWorld, type WorldCopy, canvas, disposeScene, easeBack, easeInOut, frameOn, glowTexture, gold, grain, mix,
  normalMap, petalGeometry, seeded, shadows, span, studio, texture,
} from "../kit"

/*
 * THORANAM: the doorway.
 *
 * Morning at a carved wooden door, a kolam freshly drawn on the step. As the guest
 * scrolls, a toran of mango leaves flips down into place across the lintel, leaf after
 * leaf from the middle outward, between strings of marigolds; then the doors swing open
 * on warm lamplight inside, and the guest is welcomed in.
 *
 *   0.00–0.08  the closed door in morning sun
 *   0.06–0.50  the mango leaves flip down, centre outward
 *   0.50–0.90  the doors open; warm light spills out onto the kolam
 */

const OPEN_W = 1.3
const OPEN_H = 2.2
const LEAVES = 15

function wood(seed: number, base: string) {
  const r = seeded(seed)
  return canvas(512, 1024, (g, w, h) => {
    g.fillStyle = base
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 120; i++) {
      const x = r() * w
      g.strokeStyle = `rgba(${r() < 0.5 ? "30,14,4" : "120,70,30"},${0.15 + r() * 0.25})`
      g.lineWidth = 1 + r() * 3
      g.beginPath()
      g.moveTo(x, 0)
      g.bezierCurveTo(x + (r() - 0.5) * 30, h * 0.3, x + (r() - 0.5) * 30, h * 0.7, x + (r() - 0.5) * 16, h)
      g.stroke()
    }
  })
}

export function buildThoranam(gl: THREE.WebGLRenderer, quality: Quality, _copy: WorldCopy): VignetteWorld {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color("#f2e6cf")
  scene.fog = new THREE.Fog("#f2e6cf", 6, 14)
  scene.environment = studio(gl)
  scene.environmentIntensity = 0.5

  const sun = new THREE.DirectionalLight("#fff0d6", 2.6)
  sun.position.set(-3, 5, 4)
  sun.target.position.set(0, 1, 0)
  shadows(gl, sun, quality, 7)
  scene.add(sun, sun.target)
  scene.add(new THREE.HemisphereLight("#fff8ea", "#b89a74", 1.1))

  // Inside: warm lamplight, brightening as the doors open.
  const inside = new THREE.PointLight("#ffb466", 0, 6, 1.4)
  inside.position.set(0, 1.3, -1.2)
  scene.add(inside)
  const glowWall = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ color: "#ffcf8a", fog: false }))
  glowWall.position.set(0, 1.3, -2.4)
  scene.add(glowWall)
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.2), new THREE.MeshBasicMaterial({ map: glowTexture(0.2), color: "#ffb860", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }))
  spill.rotation.x = -Math.PI / 2
  spill.position.set(0, 0.012, 0.9)
  scene.add(spill)
  const innerFloor = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshStandardMaterial({ color: "#7a4a2a", roughness: 0.6 }))
  innerFloor.rotation.x = -Math.PI / 2
  innerFloor.position.set(0, 0.001, -1.4)
  scene.add(innerFloor)

  // The ground, a stone step and the kolam drawn on it.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), new THREE.MeshStandardMaterial({ color: "#cdb796", roughness: 0.95 }))
  ground.rotation.x = -Math.PI / 2
  ground.position.z = 4.6
  ground.receiveShadow = true
  scene.add(ground)
  const kolam = canvas(1024, 1024, (g, w) => {
    g.fillStyle = "#8b8378"
    g.fillRect(0, 0, w, w)
    g.strokeStyle = "#fbf7ef"
    g.fillStyle = "#fbf7ef"
    g.lineWidth = 7
    const n = 5
    const s = w / (n + 1)
    for (let i = 1; i <= n; i++) for (let j = 1; j <= n; j++) {
      g.beginPath(); g.arc(i * s, j * s, 7, 0, Math.PI * 2); g.fill()
      if ((i + j) % 2 === 0) { g.beginPath(); g.arc(i * s, j * s, s * 0.48, 0, Math.PI * 2); g.stroke() }
    }
    g.beginPath(); g.arc(w / 2, w / 2, w * 0.45, 0, Math.PI * 2); g.stroke()
    for (let a = 0; a < 16; a++) {
      const t = (a / 16) * Math.PI * 2
      g.beginPath(); g.arc(w / 2 + Math.cos(t) * w * 0.45, w / 2 + Math.sin(t) * w * 0.45, 22, 0, Math.PI * 2); g.stroke()
    }
  })
  const step = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 1.6), [
    ...Array(2).fill(new THREE.MeshStandardMaterial({ color: "#8b8378", roughness: 0.9 })),
    new THREE.MeshStandardMaterial({ map: texture(kolam), roughness: 0.9 }),
    ...Array(3).fill(new THREE.MeshStandardMaterial({ color: "#8b8378", roughness: 0.9 })),
  ])
  step.position.set(0, -0.06 + 0.001, 0.8)
  step.receiveShadow = true
  scene.add(step)
  ground.position.y = -0.002

  // The limewashed wall around the doorway.
  const plaster = new THREE.MeshStandardMaterial({ color: "#efe2c9", roughness: 0.95, normalMap: normalMap(grain(256, 3), 1.2, [4, 4]), normalScale: new THREE.Vector2(0.3, 0.3) })
  const wallPart = (w: number, h: number, x: number, y: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.3), plaster)
    m.position.set(x, y, -0.15)
    m.castShadow = m.receiveShadow = true
    scene.add(m)
  }
  wallPart(3, 4.4, -OPEN_W / 2 - 0.25 - 1.5, 2.2)
  wallPart(3, 4.4, OPEN_W / 2 + 0.25 + 1.5, 2.2)
  wallPart(OPEN_W + 0.5, 4.4 - OPEN_H - 0.3, 0, OPEN_H + 0.3 + (4.4 - OPEN_H - 0.3) / 2)
  // A red-and-white kavi band along the foot of the wall.
  const kavi = new THREE.Mesh(new THREE.BoxGeometry(10, 0.3, 0.31), new THREE.MeshStandardMaterial({ color: "#a2442c", roughness: 0.9 }))
  kavi.position.set(0, 0.15, -0.15)
  scene.add(kavi)

  // The carved frame: posts, a stepped lintel and a row of small turned balusters.
  const teak = new THREE.MeshStandardMaterial({ map: texture(wood(2, "#5a3218"), { repeat: [1, 1] }), roughness: 0.55 })
  const framePart = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.012), teak)
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = true
    scene.add(m)
  }
  for (const s of [-1, 1]) {
    framePart(0.16, OPEN_H + 0.16, 0.36, s * (OPEN_W / 2 + 0.08), (OPEN_H + 0.16) / 2, 0)
    framePart(0.06, OPEN_H, 0.4, s * (OPEN_W / 2 + 0.19), OPEN_H / 2, 0)
  }
  framePart(OPEN_W + 0.5, 0.14, 0.4, 0, OPEN_H + 0.07, 0)
  framePart(OPEN_W + 0.66, 0.06, 0.46, 0, OPEN_H + 0.17, 0)
  framePart(OPEN_W + 0.3, 0.05, 0.42, 0, OPEN_H + 0.42, 0)
  for (let i = 0; i < 11; i++) {
    const b = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.025, 0], [0.018, 0.05], [0.03, 0.1], [0.018, 0.16], [0.025, 0.2], [0, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)), 12), teak)
    b.position.set(-OPEN_W / 2 + (i / 10) * OPEN_W, OPEN_H + 0.2, 0.08)
    b.castShadow = true
    scene.add(b)
  }

  // The doors, hinged at their outer edges, with panels and brass studs.
  const doorMat = new THREE.MeshStandardMaterial({ map: texture(wood(7, "#6a3b1c")), roughness: 0.5 })
  const brass = gold("#d0a24f", 0.3)
  const studGeo = new THREE.SphereGeometry(0.018, 10, 8)
  const doors = [-1, 1].map(s => {
    const hinge = new THREE.Group()
    hinge.position.set(s * OPEN_W / 2, 0, 0.0)
    scene.add(hinge)
    const leaf = new THREE.Mesh(new RoundedBoxGeometry(OPEN_W / 2, OPEN_H, 0.07, 2, 0.01), doorMat)
    leaf.position.set(-s * OPEN_W / 4, OPEN_H / 2, 0)
    leaf.castShadow = leaf.receiveShadow = true
    hinge.add(leaf)
    for (const y of [0.5, 1.15, 1.8]) {
      const panel = new THREE.Mesh(new RoundedBoxGeometry(OPEN_W / 2 - 0.16, 0.5, 0.03, 2, 0.008), doorMat)
      panel.position.set(-s * OPEN_W / 4, y, 0.045)
      hinge.add(panel)
      for (const dx of [-0.16, 0, 0.16]) {
        const stud = new THREE.Mesh(studGeo, brass)
        stud.position.set(-s * OPEN_W / 4 + dx, y + 0.31, 0.04)
        hinge.add(stud)
      }
    }
    const ringPull = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 8, 32), brass)
    ringPull.position.set(-s * (OPEN_W / 2 - 0.08), 1.1, 0.06)
    hinge.add(ringPull)
    return { hinge, s }
  })

  // The toran: a cord across the lintel, mango leaves and strings of marigold.
  const cordY = OPEN_H + 0.04
  const cordZ = 0.24
  const leafGeo = petalGeometry(0.11, 0.34, 0.25)
  leafGeo.rotateZ(Math.PI)
  leafGeo.translate(0, -0.17, 0)
  const leafMat = new THREE.MeshStandardMaterial({ color: "#3f7a2e", roughness: 0.55, side: THREE.DoubleSide })
  const leafMat2 = new THREE.MeshStandardMaterial({ color: "#5e9a3a", roughness: 0.55, side: THREE.DoubleSide })
  const cordPts: THREE.Vector3[] = []
  for (let i = 0; i <= 20; i++) {
    const u = i / 20
    const x = mix(-OPEN_W / 2 - 0.2, OPEN_W / 2 + 0.2, u)
    cordPts.push(new THREE.Vector3(x, cordY - Math.sin(u * Math.PI) * 0.06, cordZ))
  }
  const cordCurve = new THREE.CatmullRomCurve3(cordPts)
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 40, 0.008, 6), new THREE.MeshStandardMaterial({ color: "#d8c49a" })))
  const leaves = Array.from({ length: LEAVES }, (_, i) => {
    const u = i / (LEAVES - 1)
    const at = cordCurve.getPoint(0.04 + u * 0.92)
    const pivot = new THREE.Group()
    pivot.position.copy(at)
    const m = new THREE.Mesh(leafGeo, i % 2 ? leafMat : leafMat2)
    m.castShadow = true
    pivot.add(m)
    scene.add(pivot)
    return { pivot, order: Math.abs(i - (LEAVES - 1) / 2) / ((LEAVES - 1) / 2), tilt: (i % 2 ? 1 : -1) * 0.06 }
  })
  const marigold = (color: string, seed: number) => {
    const geo = new THREE.IcosahedronGeometry(0.045, 3)
    const r = seeded(seed)
    const pos = geo.attributes.position
    const v = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i)
      v.multiplyScalar(1 + (r() - 0.5) * 0.28)
      pos.setXYZ(i, v.x, v.y, v.z)
    }
    geo.computeVertexNormals()
    return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.85 }))
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 9; j++) {
      const m = marigold(j % 2 ? "#f29a1a" : "#f5c021", s * 10 + j)
      m.position.set(s * (OPEN_W / 2 + 0.3), OPEN_H + 0.15 - j * 0.085, cordZ + 0.02)
      m.castShadow = true
      scene.add(m)
    }
  }
  for (let i = 0; i < LEAVES - 1; i += 2) {
    const at = cordCurve.getPoint(0.04 + ((i + 0.5) / (LEAVES - 1)) * 0.92)
    const m = marigold(i % 4 ? "#f29a1a" : "#f5c021", 50 + i)
    m.position.set(at.x, at.y - 0.03, at.z + 0.03)
    scene.add(m)
  }

  const look = new THREE.Vector3()
  const from = new THREE.Vector3()
  return {
    scene,
    apply(p, camera, aspect, time) {
      for (const { pivot, order, tilt } of leaves) {
        const t0 = 0.06 + order * 0.28
        const k = easeBack(span(p, t0, t0 + 0.14), 1.6)
        // Folded up behind the cord, then flipped down to hang.
        pivot.rotation.set(mix(-Math.PI * 0.92, -0.12, k) + Math.sin(time * 1.3 + order * 5) * 0.03 * k, 0, tilt)
      }
      const open = easeInOut(span(p, 0.5, 0.9))
      for (const { hinge, s } of doors) hinge.rotation.y = -s * open * 1.75
      inside.intensity = open * 9
      ;(spill.material as THREE.MeshBasicMaterial).opacity = open * 0.6

      const k = easeInOut(p)
      look.set(0, mix(2.0, 1.45, k), mix(0.2, -0.2, k))
      from.set(mix(0.4, 0.05, k), mix(0.05, 0.12, k), 1)
      frameOn(camera, aspect, look, mix(1.2, 1.7, k), from)
    },
    dispose() {
      disposeScene(scene)
    },
  }
}
