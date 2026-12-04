import * as THREE from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import type { Quality } from "../../madurai/timeline"
import {
  type VignetteWorld, type WorldCopy, bokeh, casts, clamp01, disposeScene, easeInOut, frameOn, gold, grain, mix, monogramCard,
  normalMap, shadows, span, starTexture, studio,
} from "../kit"

/*
 * AURA: the silk unveiling.
 *
 * A card lies on a marble plinth under a sheet of ivory silk, the way a gift is covered
 * before it is shown. On a tap the silk lifts from the near corner, ripples as the air
 * takes it, peels back and floats up out of the light, and the card beneath tilts up to
 * the guest with a glint along its gilt edge.
 *
 *   0.00–0.10  covered; the silk breathes
 *   0.08–0.72  the corner lifts, the sheet peels back and floats away
 *   0.55–0.90  the card rises and turns to face the guest
 *   0.86–1.00  a glint runs along the gilt edge
 */

const SILK = 2.6
const SEG = 44
const CARD_W = 0.9
const CARD_H = 1.2
const TOP = 0.3

export function buildAura(gl: THREE.WebGLRenderer, quality: Quality, copy: WorldCopy): VignetteWorld {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color("#e8ddcf")
  scene.fog = new THREE.Fog("#e8ddcf", 4, 11)
  scene.environment = studio(gl)
  scene.environmentIntensity = 0.7

  const key = new THREE.SpotLight("#fff3e2", 16, 14, 0.5, 0.8, 1.4)
  key.position.set(-2.2, 4.2, 2.4)
  key.target.position.set(0, 0.2, 0)
  shadows(gl, key, quality)
  scene.add(key, key.target)
  scene.add(new THREE.HemisphereLight("#fffaf2", "#bfae98", 0.9))
  const rim = new THREE.DirectionalLight("#ffd9b0", 1.2)
  rim.position.set(2.5, 2, -3)
  scene.add(rim)

  const floor = new THREE.Mesh(new THREE.CircleGeometry(12, 48), new THREE.MeshStandardMaterial({ color: "#dccfbe", roughness: 0.9 }))
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)
  scene.add(bokeh(quality === "low" ? 12 : 22, 21, ["#fff1d8", "#ffe2c2", "#f6d6b8"], { x: 0, y: 1.4, z: -4.5, spread: 7 }))

  // The plinth: pale veined marble with a brass band.
  const marble = new THREE.MeshPhysicalMaterial({
    color: "#f3eee6", roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.2,
    normalMap: normalMap(grain(256, 5), 0.6, [3, 3]), normalScale: new THREE.Vector2(0.1, 0.1), envMapIntensity: 0.5,
  })
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.45, TOP, 96), marble)
  plinth.position.y = TOP / 2
  const band = new THREE.Mesh(new THREE.TorusGeometry(1.405, 0.012, 8, 128).rotateX(Math.PI / 2), gold("#d4ac6a", 0.25))
  band.position.y = TOP - 0.02
  scene.add(plinth, band)
  casts(plinth, true, true)

  // The card, gilt-edged, on a pivot along its near edge so its face tilts up to the guest.
  const pivot = new THREE.Group()
  pivot.position.set(0, TOP + 0.012, CARD_H / 2)
  scene.add(pivot)
  const card = new THREE.Group()
  card.position.z = -CARD_H / 2
  pivot.add(card)
  const body = new THREE.Mesh(new RoundedBoxGeometry(CARD_W, 0.022, CARD_H, 2, 0.008), gold("#d9b36e", 0.3))
  card.add(body)
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(CARD_W - 0.03, CARD_H - 0.03),
    new THREE.MeshPhysicalMaterial({ map: monogramCard(copy.initials, { paper: "#fbf6ee", ink: "#2a1f18", gold: "#b48a4e" }), roughness: 0.55, sheen: 0.3, sheenColor: new THREE.Color("#fff8ec") }),
  )
  face.rotation.x = -Math.PI / 2
  face.position.y = 0.0115
  card.add(face)
  casts(card, true, true)

  // The silk: a sheet whose every vertex is placed each frame.
  const geo = new THREE.PlaneGeometry(SILK, SILK, SEG, SEG)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const rest = Float32Array.from(pos.array as Float32Array)
  const silk = new THREE.Mesh(
    geo,
    new THREE.MeshPhysicalMaterial({
      color: "#f7f0e4", roughness: 0.5, sheen: 1, sheenColor: new THREE.Color("#ffffff"), sheenRoughness: 0.32,
      side: THREE.DoubleSide, transparent: true, opacity: 0.95,
      normalMap: normalMap(grain(256, 8), 1.4, [10, 10]), normalScale: new THREE.Vector2(0.12, 0.12), envMapIntensity: 0.6,
    }),
  )
  silk.castShadow = true
  silk.receiveShadow = true
  scene.add(silk)

  const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), color: "#fff3d6", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }))
  scene.add(glint)

  /** Where the silk rests over the card and the plinth, hanging over its edge. */
  const drape = (x: number, z: number, t: number) => {
    const out = Math.max(Math.abs(x) - CARD_W / 2, Math.abs(z) - CARD_H / 2, 0)
    let y = TOP + 0.012 + 0.04 * Math.exp(-out * 14)
    const r = Math.hypot(x, z)
    if (r > 1.36) y -= (r - 1.36) * 1.5
    return y + 0.01 * Math.sin(x * 9 + z * 5 + t * 1.2) + 0.006 * Math.sin(z * 13 - t)
  }

  const look = new THREE.Vector3()
  const from = new THREE.Vector3()
  const corner = new THREE.Vector2(SILK / 2, SILK / 2)
  const diag = SILK * Math.SQRT2
  return {
    scene,
    apply(p, camera, aspect, time) {
      const s = span(p, 0.08, 0.72)
      const away = span(p, 0.5, 0.95)
      for (let i = 0; i < pos.count; i++) {
        const x = rest[i * 3]
        const z = rest[i * 3 + 2]
        const y0 = drape(x, z, time)
        // The near corner goes first; the far side follows.
        const d = Math.hypot(x - corner.x, z - corner.y) / diag
        const k = easeInOut(clamp01(s * 1.9 - d * 0.95))
        const ripple = Math.sin(d * 11 - time * 3.2 - s * 9) * 0.07 * k * (1 - k) * 4
        pos.setXYZ(
          i,
          x - k * 0.5 - away * 0.6,
          y0 + k * (1.1 + d * 0.8) + ripple + away * away * 3.2,
          z - k * (2.1 - d * 0.6) - away * 1.2,
        )
      }
      pos.needsUpdate = true
      geo.computeVertexNormals()
      ;(silk.material as THREE.MeshPhysicalMaterial).opacity = 0.95 * (1 - span(p, 0.82, 0.98))

      // The card rises and turns to the guest.
      const up = easeInOut(span(p, 0.55, 0.9))
      pivot.position.y = TOP + 0.012 + up * 0.12
      pivot.rotation.x = up * 1.15
      pivot.rotation.z = Math.sin(time * 0.6) * 0.012 * up

      // A glint runs along the gilt edge, then settles to a twinkle.
      const run = span(p, 0.86, 1)
      card.updateWorldMatrix(true, false)
      const edge = new THREE.Vector3(mix(-CARD_W / 2, CARD_W / 2, run), 0.02, -CARD_H / 2 + 0.01).applyMatrix4(card.matrixWorld)
      glint.position.copy(edge)
      glint.scale.setScalar(0.16 + 0.1 * Math.sin(time * 2))
      glint.material.opacity = run > 0 ? Math.sin(Math.PI * run) * 0.9 + 0.25 * run * Math.max(0, Math.sin(time * 1.7)) : 0
      glint.material.rotation = time * 0.3

      // Camera: high over the covered plinth, settling lower and nearer to the card.
      const k = easeInOut(p)
      look.set(0, mix(TOP + 0.1, TOP + 0.9, k), mix(0, 0.25, k))
      from.set(mix(0.25, 0.05, k), mix(1.25, 0.3, k), 1)
      frameOn(camera, aspect, look, mix(1.7, 1.35, k), from)
    },
    dispose() {
      disposeScene(scene)
    },
  }
}
