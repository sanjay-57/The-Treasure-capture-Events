import * as THREE from "three"
import type { Quality } from "../../madurai/timeline"
import {
  type VignetteWorld, type WorldCopy, disposeScene, easeBack, easeInOut, frameOn, glowTexture, gold, mix, seeded, span,
  starTexture, studio,
} from "../kit"

/*
 * CELESTE: the celestial reveal.
 *
 * A brass armillary sphere stands under a midnight sky, its rings turning idly. On a tap
 * they spin up, then slow and lock into true, one after another, with a small overshoot
 * like a mechanism finding its click; the star at the centre ignites and lines draw
 * between the stars behind, joining two constellations.
 *
 *   0.00–0.10  the rings spin up
 *   0.10–0.72  each ring slows and locks into place
 *   0.60–0.85  the centre star ignites
 *   0.70–1.00  the constellations draw
 */

interface Spin { obj: THREE.Object3D; speed: number; angle: number; target: number | null; from: number; to: number }

export function buildCeleste(gl: THREE.WebGLRenderer, quality: Quality, _copy: WorldCopy): VignetteWorld {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color("#070b1f")
  scene.fog = new THREE.Fog("#070b1f", 6, 16)
  scene.environment = studio(gl)
  scene.environmentIntensity = 0.55

  scene.add(new THREE.HemisphereLight("#7d8ccc", "#0a0c18", 0.5))
  const key = new THREE.DirectionalLight("#ffe2b0", 2.2)
  key.position.set(-2, 3, 3)
  scene.add(key)
  const rimLight = new THREE.DirectionalLight("#8aa2ff", 1.4)
  rimLight.position.set(2.5, 1, -3)
  scene.add(rimLight)
  const core = new THREE.PointLight("#ffd896", 0, 4, 1.6)
  scene.add(core)

  // The sky: a field of stars, and two constellations to be joined.
  const r = seeded(9)
  const COUNT = quality === "low" ? 260 : 520
  const starPos = new Float32Array(COUNT * 3)
  for (let i = 0; i < COUNT; i++) {
    const th = r() * Math.PI * 2
    const ph = Math.acos(mix(-0.3, 1, r()))
    const rad = 10 + r() * 3
    starPos.set([Math.sin(ph) * Math.cos(th) * rad, Math.cos(ph) * rad * 0.8 - 1, -Math.abs(Math.sin(ph) * Math.sin(th) * rad) - 2], i * 3)
  }
  const starGeo = new THREE.BufferGeometry()
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3))
  const starMat = new THREE.PointsMaterial({ map: glowTexture(0.25), color: "#dfe6ff", size: 0.09, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85, fog: false })
  scene.add(new THREE.Points(starGeo, starMat))

  const shapes: [number, number][][] = [
    [[-2.6, 2.1], [-1.9, 2.6], [-1.2, 2.3], [-0.9, 1.6], [-1.5, 1.2], [-2.2, 1.4], [-2.6, 2.1]],
    [[0.9, 2.5], [1.5, 2.0], [2.2, 2.2], [2.8, 1.7], [2.4, 1.1], [1.7, 1.3]],
  ]
  const segs: number[] = []
  const nodes: number[] = []
  for (const s of shapes) {
    for (let i = 0; i < s.length - 1; i++) segs.push(s[i][0], s[i][1], -4, s[i + 1][0], s[i + 1][1], -4)
    for (const [x, y] of s) nodes.push(x, y, -4)
  }
  const lineGeo = new THREE.BufferGeometry()
  lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(segs, 3))
  const lineMat = new THREE.LineBasicMaterial({ color: "#e6c98a", transparent: true, opacity: 0.75, fog: false })
  const lines = new THREE.LineSegments(lineGeo, lineMat)
  scene.add(lines)
  const nodeGeo = new THREE.BufferGeometry()
  nodeGeo.setAttribute("position", new THREE.Float32BufferAttribute(nodes, 3))
  const nodeMat = new THREE.PointsMaterial({ map: starTexture(), color: "#fff1cc", size: 0.32, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5, fog: false })
  scene.add(new THREE.Points(nodeGeo, nodeMat))

  // The armillary sphere.
  const brass = gold("#d3a65c", 0.26)
  const darkBrass = gold("#a87a3c", 0.38)
  const sphere = new THREE.Group()
  scene.add(sphere)

  const ticks = (radius: number, n: number) => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, 0.03, 0.03), darkBrass, n)
    const o = new THREE.Object3D()
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      o.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0)
      o.rotation.set(0, 0, a)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    }
    return m
  }
  const ring = (radius: number, tube: number, tickCount: number) => {
    const g = new THREE.Group()
    g.add(new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 12, 160), brass))
    if (tickCount) g.add(ticks(radius, tickCount))
    // Knobs where it turns on its axis.
    for (const s of [-1, 1]) {
      const k = new THREE.Mesh(new THREE.SphereGeometry(tube * 1.9, 12, 10), darkBrass)
      k.position.x = s * radius
      g.add(k)
    }
    return g
  }
  // Each ring sits in a gimbal holding its final angle; the ring turns about a diameter.
  const spins: Spin[] = []
  const mount = (obj: THREE.Object3D, final: THREE.Euler, speed: number, from: number, to: number) => {
    const gimbal = new THREE.Group()
    gimbal.rotation.copy(final)
    gimbal.add(obj)
    sphere.add(gimbal)
    spins.push({ obj, speed, angle: r() * Math.PI, target: null, from, to })
  }
  mount(ring(0.66, 0.016, 48), new THREE.Euler(0, 0.55, 0), 1.6, 0.12, 0.45)
  mount(ring(0.6, 0.014, 36), new THREE.Euler(Math.PI / 2, 0, 0), -2.1, 0.2, 0.55)
  // The ecliptic: a broad band, tilted.
  const band = new THREE.Group()
  band.add(new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.028, 4, 160), darkBrass))
  band.add(ring(0.54, 0.01, 24))
  mount(band, new THREE.Euler(Math.PI / 2 - 0.41, 0, 0.3), 2.6, 0.28, 0.64)
  mount(ring(0.32, 0.01, 0), new THREE.Euler(0.9, -0.4, 0), -3.2, 0.36, 0.72)
  // The polar axis, fixed.
  const axis = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.6, 8), darkBrass)
  axis.rotation.z = 0.41
  sphere.add(axis)

  // The centre star.
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(0.12), color: "#ffd98c", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }))
  const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), color: "#fff6dc", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }))
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 18), new THREE.MeshStandardMaterial({ color: "#3a3020", emissive: "#ffd27a", emissiveIntensity: 0, roughness: 0.3 }))
  sphere.add(glow, star, pearl)

  // The stand: a turned brass column on a round foot.
  const profile = [
    [0, -1.3], [0.42, -1.3], [0.42, -1.25], [0.3, -1.2], [0.12, -1.12], [0.07, -1.0], [0.1, -0.92], [0.05, -0.85], [0.045, -0.7], [0.08, -0.66], [0, -0.64],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  const stand = new THREE.Mesh(new THREE.LatheGeometry(profile, 64), brass)
  scene.add(stand)
  const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.014, 8, 96, Math.PI), darkBrass)
  cradle.rotation.z = Math.PI
  cradle.position.y = 0.06
  scene.add(cradle)

  let last = -1
  const look = new THREE.Vector3()
  const from = new THREE.Vector3()
  return {
    scene,
    apply(p, camera, aspect, time) {
      const dt = last < 0 ? 0 : Math.min(0.05, Math.max(0, time - last))
      last = time
      const kick = 1 + 3 * span(p, 0, 0.08)
      for (const s of spins) {
        const lock = span(p, s.from, s.to)
        s.angle += s.speed * dt * kick * (1 - lock)
        if (lock <= 0) s.target = null
        else if (s.target === null) s.target = (s.speed > 0 ? Math.ceil(s.angle / Math.PI) + 1 : Math.floor(s.angle / Math.PI) - 1) * Math.PI
        s.obj.rotation.x = s.target === null ? s.angle : mix(s.angle, s.target, easeBack(lock, 1.1))
      }
      sphere.rotation.y = Math.sin(time * 0.25) * 0.08

      const ignite = span(p, 0.6, 0.85)
      const pulse = 1 + 0.06 * Math.sin(time * 2.2)
      glow.material.opacity = ignite * 0.75
      glow.scale.setScalar((0.2 + 0.62 * ignite) * pulse)
      star.material.opacity = ignite
      star.scale.setScalar(0.15 + 0.5 * ignite)
      star.material.rotation = time * 0.2
      ;(pearl.material as THREE.MeshStandardMaterial).emissiveIntensity = ignite * 1.4
      core.intensity = ignite * 3 * pulse

      const draw = span(p, 0.7, 1)
      lineGeo.setDrawRange(0, Math.floor((segs.length / 3) * draw / 2) * 2)
      nodeMat.opacity = 0.35 + 0.6 * draw
      starMat.opacity = 0.7 + 0.15 * Math.sin(time * 0.8)

      const k = easeInOut(p)
      look.set(0, mix(0.15, 0.62, k), 0)
      from.set(mix(0.5, 0.18, k), mix(0.4, 0.05, k), 1)
      frameOn(camera, aspect, look, mix(1.25, 1.65, k), from)
    },
    dispose() {
      disposeScene(scene)
    },
  }
}
