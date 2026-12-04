import * as THREE from "three"
import type { Quality } from "../../madurai/timeline"
import {
  type VignetteWorld, type WorldCopy, bokeh, disposeScene, easeBack, easeInOut, frameOn, gold, mix, monogramCard,
  petalGeometry, seeded, shadows, span, starTexture, studio,
} from "../kit"

/*
 * PETALIA: a garden in motion.
 *
 * A single blush bud in soft garden light. As the guest scrolls it blooms ring by ring,
 * outer petals first, opening on a crown of gold stamens; from the heart of the flower a
 * small gilt medallion rises with the couple's initials and turns to the guest.
 *
 *   0.00–0.10  the closed bud, breathing
 *   0.06–0.70  three rings of petals open, outer first
 *   0.40–0.80  the stamens unfurl
 *   0.62–1.00  the medallion rises and faces the guest
 */

interface Ring { n: number; w: number; h: number; closed: number; open: number; from: number; to: number; tip: string; base: string }

const RINGS: Ring[] = [
  { n: 9, w: 0.46, h: 0.62, closed: -0.05, open: 1.38, from: 0.06, to: 0.5, tip: "#f9d9d3", base: "#e7a3a6" },
  { n: 7, w: 0.4, h: 0.54, closed: -0.12, open: 1.0, from: 0.16, to: 0.6, tip: "#f6c6c3", base: "#de8e95" },
  { n: 5, w: 0.32, h: 0.44, closed: -0.2, open: 0.62, from: 0.26, to: 0.7, tip: "#efaeb0", base: "#cf7682" },
]

export function buildPetalia(gl: THREE.WebGLRenderer, quality: Quality, copy: WorldCopy): VignetteWorld {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color("#f3e7e1")
  scene.fog = new THREE.Fog("#f3e7e1", 3.5, 9)
  scene.environment = studio(gl)
  scene.environmentIntensity = 0.65

  const key = new THREE.SpotLight("#fff1e4", 14, 12, 0.55, 0.8, 1.3)
  key.position.set(-1.8, 3.6, 2.2)
  shadows(gl, key, quality)
  scene.add(key, key.target)
  scene.add(new THREE.HemisphereLight("#fff8f2", "#9fb59a", 1.0))
  const back = new THREE.DirectionalLight("#ffd6dc", 1.6)
  back.position.set(1.5, 1.6, -2.5)
  scene.add(back)

  const garden = bokeh(quality === "low" ? 14 : 28, 33, ["#cfe3c2", "#f7d4d6", "#fff0d8", "#b9d6b0"], { x: 0, y: 0.8, z: -3.2, spread: 6 })
  scene.add(garden)

  const flower = new THREE.Group()
  flower.rotation.x = 0.42
  scene.add(flower)

  // Petals, coloured from a deeper base to a pale tip.
  const petalMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.55, sheen: 0.8, sheenColor: new THREE.Color("#fff4f2"), sheenRoughness: 0.45,
    side: THREE.DoubleSide, envMapIntensity: 0.5,
  })
  const petals: { mesh: THREE.Mesh; ring: Ring; phase: number; lag: number }[] = []
  const r = seeded(17)
  RINGS.forEach((ring, ri) => {
    const geo = petalGeometry(ring.w, ring.h, 0.45)
    geo.translate(0, ring.h / 2, 0)
    geo.rotateY(Math.PI)
    const pos = geo.attributes.position
    const cols = new Float32Array(pos.count * 3)
    const a = new THREE.Color(ring.base)
    const b = new THREE.Color(ring.tip)
    const c = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      c.copy(a).lerp(b, Math.min(1, Math.pow(Math.max(0, pos.getY(i) / ring.h), 0.7)))
      c.toArray(cols, i * 3)
    }
    geo.setAttribute("color", new THREE.BufferAttribute(cols, 3))
    for (let i = 0; i < ring.n; i++) {
      const pivot = new THREE.Group()
      pivot.rotation.y = (i / ring.n) * Math.PI * 2 + ri * 0.45
      const mesh = new THREE.Mesh(geo, petalMat)
      mesh.position.set(0, 0.02 * ri, 0.04 - ri * 0.012)
      mesh.castShadow = true
      mesh.receiveShadow = true
      pivot.add(mesh)
      flower.add(pivot)
      petals.push({ mesh, ring, phase: r() * Math.PI * 2, lag: r() * 0.08 })
    }
  })

  // The green calyx and stem beneath.
  const green = new THREE.MeshStandardMaterial({ color: "#6f9466", roughness: 0.7, side: THREE.DoubleSide })
  const sepal = petalGeometry(0.18, 0.34, 0.3)
  sepal.translate(0, 0.17, 0)
  for (let i = 0; i < 5; i++) {
    const pivot = new THREE.Group()
    pivot.rotation.y = (i / 5) * Math.PI * 2 + 0.3
    const m = new THREE.Mesh(sepal, green)
    m.rotation.x = 1.9
    pivot.add(m)
    flower.add(pivot)
  }
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 3, 12), green)
  stem.position.y = -1.5
  flower.add(stem)

  // The stamens: gold threads with tipped heads.
  const stamens = new THREE.Group()
  flower.add(stamens)
  const thread = new THREE.MeshStandardMaterial({ color: "#e9c77a", roughness: 0.5 })
  const anther = gold("#e8b75a", 0.3)
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2
    const s = new THREE.Group()
    s.rotation.set(0.35 + (i % 3) * 0.12, a, 0, "YXZ")
    const len = 0.13 + (i % 4) * 0.02
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.005, len, 5), thread)
    t.position.y = len / 2
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), anther)
    head.scale.set(1, 1.6, 1)
    head.position.y = len
    s.add(t, head)
    s.userData.len = len
    stamens.add(s)
  }

  // The medallion: initials on a gilt-rimmed disc.
  const medal = new THREE.Group()
  scene.add(medal)
  const face = new THREE.Mesh(
    new THREE.CircleGeometry(0.2, 64),
    new THREE.MeshStandardMaterial({ map: monogramCard(copy.initials, { paper: "#fff8f3", ink: "#5a2a32", gold: "#b98a4e", w: 512, h: 512, frame: false }), roughness: 0.6 }),
  )
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.012, 10, 96), gold("#dcae66", 0.22))
  const backing = new THREE.Mesh(new THREE.CircleGeometry(0.205, 64), gold("#c9974f", 0.35))
  backing.rotation.y = Math.PI
  backing.position.z = -0.004
  medal.add(face, rim, backing)

  const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), color: "#fff1d8", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }))
  scene.add(glint)

  const look = new THREE.Vector3()
  const from = new THREE.Vector3()
  const centre = new THREE.Vector3()
  return {
    scene,
    apply(p, camera, aspect, time) {
      for (const { mesh, ring, phase, lag } of petals) {
        const k = easeBack(span(p, ring.from + lag, ring.to + lag), 0.9)
        mesh.rotation.x = mix(ring.closed, ring.open, k) + Math.sin(time * 0.9 + phase) * 0.02
      }
      const unfurl = span(p, 0.4, 0.8)
      stamens.children.forEach((s, i) => {
        s.scale.setScalar(0.25 + 0.75 * unfurl)
        s.rotation.x = mix(0.05, 0.35 + (i % 3) * 0.12, unfurl)
      })
      flower.rotation.z = Math.sin(time * 0.5) * 0.015

      // The medallion rises from the heart and turns to the guest.
      const rise = easeInOut(span(p, 0.62, 0.95))
      flower.updateWorldMatrix(true, false)
      centre.set(0, 0.06, 0).applyMatrix4(flower.matrixWorld)
      medal.position.set(centre.x, centre.y + rise * 0.46 + Math.sin(time * 1.1) * 0.01 * rise, centre.z + rise * 0.12)
      medal.scale.setScalar(Math.max(0.001, span(p, 0.6, 0.72)))
      medal.rotation.set(mix(-Math.PI / 2, -0.05, rise), mix(1.2, 0, rise) + Math.sin(time * 0.7) * 0.04 * rise, 0)

      const shine = span(p, 0.9, 1)
      glint.position.set(medal.position.x + 0.15, medal.position.y + 0.13, medal.position.z + 0.02)
      glint.scale.setScalar(0.18 + 0.05 * Math.sin(time * 2.4))
      glint.material.opacity = shine * (0.55 + 0.35 * Math.sin(time * 1.8))
      glint.material.rotation = time * 0.4

      const k = easeInOut(p)
      look.set(0, mix(0.12, 0.32, k), 0)
      from.set(mix(-0.35, 0.15, k), mix(0.85, 0.35, k), 1)
      frameOn(camera, aspect, look, mix(0.95, 0.85, k), from)
    },
    dispose() {
      disposeScene(scene)
    },
  }
}
