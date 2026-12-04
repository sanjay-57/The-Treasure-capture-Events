import * as THREE from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import type { Quality } from "../../madurai/timeline"
import {
  type VignetteWorld, type WorldCopy, bokeh, clamp01, disposeScene, easeInOut, frameOn, gold, mix, monogramCard,
  petalGeometry, seeded, shadows, span, studio,
} from "../kit"

/*
 * PANNEER: the rosewater welcome.
 *
 * A silver panneer sombu stands beside a tray with the card on it, as at the door of every
 * Tamil wedding hall. As the guest scrolls it tips forward and sprinkles; the droplets
 * catch the light, turn into rose petals in the air, and drift down around the card.
 *
 *   0.00–0.25  the sprinkler tips toward the guest
 *   0.20–0.85  the spray: droplets become petals and fall
 *   0.70–1.00  it rights itself; the petals settle round the card
 */

const TRAY_Y = 0.05
const SPRAY = 70

export function buildPanneer(gl: THREE.WebGLRenderer, quality: Quality, copy: WorldCopy): VignetteWorld {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color("#f5e3e0")
  scene.fog = new THREE.Fog("#f5e3e0", 4, 10)
  scene.environment = studio(gl)
  scene.environmentIntensity = 0.9

  const key = new THREE.SpotLight("#fff4ee", 11, 12, 0.55, 0.8, 1.3)
  key.position.set(-1.8, 3.8, 2.2)
  key.target.position.set(0, 0.2, 0)
  shadows(gl, key, quality)
  scene.add(key, key.target)
  scene.add(new THREE.HemisphereLight("#fff8f6", "#d2a9a6", 0.9))
  scene.add(bokeh(quality === "low" ? 12 : 24, 41, ["#ffd2d6", "#fff1dc", "#f7b9c2"], { x: 0, y: 1.3, z: -4, spread: 7 }))

  const table = new THREE.Mesh(new THREE.CircleGeometry(10, 48), new THREE.MeshStandardMaterial({ color: "#ead1cc", roughness: 0.85 }))
  table.rotation.x = -Math.PI / 2
  table.receiveShadow = true
  scene.add(table)

  // A silver tray with the card on it.
  const silver = new THREE.MeshPhysicalMaterial({ color: "#e4e4ea", metalness: 1, roughness: 0.16, clearcoat: 0.3, envMapIntensity: 1.2 })
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.9, TRAY_Y, 96), silver)
  tray.position.y = TRAY_Y / 2
  tray.receiveShadow = true
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.02, 10, 128).rotateX(Math.PI / 2), silver)
  lip.position.y = TRAY_Y
  scene.add(tray, lip)
  const card = new THREE.Mesh(
    new RoundedBoxGeometry(0.66, 0.012, 0.88, 2, 0.004),
    [null, null, null, null, null, null].map((_, i) =>
      i === 2
        ? new THREE.MeshStandardMaterial({ map: monogramCard(copy.initials, { paper: "#fff8f5", ink: "#4a2028", gold: "#b98a5a" }), roughness: 0.7 })
        : new THREE.MeshStandardMaterial({ color: "#f8eee8", roughness: 0.7 })),
  )
  card.rotation.y = 0.08
  card.position.set(-0.12, TRAY_Y + 0.006, 0.12)
  card.castShadow = true
  card.receiveShadow = true
  scene.add(card)

  // The sombu: a round body, a long neck, a pierced cap. Pivots at its foot.
  const profile = [
    [0, 0], [0.12, 0], [0.13, 0.015], [0.1, 0.04], [0.16, 0.1], [0.2, 0.2], [0.19, 0.3], [0.13, 0.38], [0.06, 0.44], [0.045, 0.5],
    [0.035, 0.7], [0.03, 0.9], [0.045, 0.94], [0.06, 0.99], [0.05, 1.04], [0.025, 1.08], [0.012, 1.12], [0, 1.13],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  const sombu = new THREE.Group()
  sombu.position.set(0.62, TRAY_Y, -0.42)
  scene.add(sombu)
  const vessel = new THREE.Mesh(new THREE.LatheGeometry(profile, 64), silver)
  vessel.castShadow = true
  sombu.add(vessel)
  for (const [y, rad] of [[0.2, 0.2], [0.44, 0.062], [0.92, 0.04]] as const) {
    const b = new THREE.Mesh(new THREE.TorusGeometry(rad + 0.004, 0.006, 8, 64).rotateX(Math.PI / 2), gold("#d8ad62", 0.25))
    b.position.y = y
    sombu.add(b)
  }
  const nozzleLocal = new THREE.Vector3(0, 1.13, 0)

  // Droplets and petals.
  const r = seeded(77)
  const drops = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.012, 10, 8),
    new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.02, transmission: quality === "low" ? 0 : 0.9, thickness: 0.02, transparent: true, opacity: 0.8, envMapIntensity: 2 }),
    SPRAY,
  )
  const petalMat = new THREE.MeshPhysicalMaterial({ roughness: 0.55, sheen: 0.7, sheenColor: new THREE.Color("#fff0f2"), side: THREE.DoubleSide })
  const petals = new THREE.InstancedMesh(petalGeometry(0.085, 0.105, 0.45), petalMat, SPRAY)
  const pal = ["#e0607a", "#ea8197", "#c9405e", "#f4a6b6"].map(c => new THREE.Color(c))
  petals.castShadow = true
  drops.frustumCulled = false
  petals.frustumCulled = false
  scene.add(drops, petals)
  const parts = Array.from({ length: SPRAY }, (_, i) => {
    petals.setColorAt(i, pal[i % pal.length])
    // Where it lands: round the card, on the tray and a few just past it.
    const a = r() * Math.PI * 2
    const rad = 0.52 + r() * 0.45
    return {
      birth: 0.2 + r() * 0.42,
      spread: new THREE.Vector3((r() - 0.5) * 0.5, r() * 0.25, (r() - 0.5) * 0.5),
      land: new THREE.Vector3(Math.cos(a) * rad * 0.95 - 0.1, TRAY_Y + 0.008 + r() * 0.004, Math.sin(a) * rad * 0.85 + 0.12),
      spin: new THREE.Vector3(r() * 9, r() * 9, r() * 9),
      rest: r() * Math.PI * 2,
      phase: r() * Math.PI * 2,
    }
  })
  if (petals.instanceColor) petals.instanceColor.needsUpdate = true

  const o = new THREE.Object3D()
  const nozzle = new THREE.Vector3()
  const aim = new THREE.Vector3()
  const pos = new THREE.Vector3()
  const apex = new THREE.Vector3()
  const look = new THREE.Vector3()
  const from = new THREE.Vector3()
  return {
    scene,
    apply(p, camera, aspect, time) {
      const tip = easeInOut(span(p, 0, 0.25)) * (1 - easeInOut(span(p, 0.72, 0.95)))
      sombu.rotation.set(tip * 0.32, 0, tip * 0.58)
      sombu.updateWorldMatrix(true, true)
      nozzle.copy(nozzleLocal).applyMatrix4(sombu.matrixWorld)
      aim.set(0, 1.13, 0).applyMatrix4(sombu.matrixWorld).sub(new THREE.Vector3(0, 0.9, 0).applyMatrix4(sombu.matrixWorld)).normalize()

      parts.forEach((q, i) => {
        const a = clamp01((p - q.birth) / 0.34)
        if (a <= 0) {
          o.position.set(0, -10, 0)
          o.scale.setScalar(0)
          o.updateMatrix()
          drops.setMatrixAt(i, o.matrix)
          petals.setMatrixAt(i, o.matrix)
          return
        }
        // Out of the nozzle in an arc, then a fluttering fall to where it lands.
        apex.copy(nozzle).addScaledVector(aim, 0.35).add(q.spread)
        const u = a
        pos.set(0, 0, 0)
          .addScaledVector(nozzle, (1 - u) * (1 - u))
          .addScaledVector(apex, 2 * u * (1 - u))
          .addScaledVector(q.land, u * u)
        const flutter = Math.sin(u * Math.PI) * 0.05
        pos.x += Math.sin(time * 2.2 + q.phase) * flutter
        pos.z += Math.cos(time * 1.7 + q.phase) * flutter

        const drop = 1 - span(a, 0.12, 0.3)
        o.position.copy(pos)
        o.rotation.set(0, 0, 0)
        o.scale.setScalar(drop)
        o.updateMatrix()
        drops.setMatrixAt(i, o.matrix)

        const bloom = span(a, 0.12, 0.32)
        const settle = span(a, 0.85, 1)
        o.rotation.set(
          mix(q.spin.x * u, -Math.PI / 2, settle),
          mix(q.spin.y * u, q.rest, settle),
          mix(q.spin.z * u, 0, settle),
        )
        o.scale.setScalar(Math.max(0.0001, bloom))
        o.updateMatrix()
        petals.setMatrixAt(i, o.matrix)
      })
      drops.instanceMatrix.needsUpdate = true
      petals.instanceMatrix.needsUpdate = true

      const k = easeInOut(p)
      look.set(mix(0.25, -0.05, k), mix(0.55, -0.32, k), mix(-0.2, 0.3, k))
      from.set(mix(0.3, 0.05, k), mix(0.55, 1.25, k), 1)
      frameOn(camera, aspect, look, mix(1.1, 1.3, k), from)
    },
    dispose() {
      disposeScene(scene)
    },
  }
}
