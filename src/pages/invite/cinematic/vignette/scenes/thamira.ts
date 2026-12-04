import * as THREE from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import type { Quality } from "../../madurai/timeline"
import {
  type VignetteWorld, type WorldCopy, canvas, disposeScene, easeBack, easeInOut, frameOn, glowTexture, gold, grain, mix,
  normalMap, seeded, shadows, span, studio, texture,
} from "../kit"

/*
 * THAMIRA: the living heritage.
 *
 * Copper plates, the way the Cholas wrote down a grant that was meant to last: a bundle
 * strung on a bronze ring and closed with a seal, lying on dark wood by a lit diya. As
 * the guest scrolls the plates fan open on the ring, and on the top plate, among lines of
 * old script, the couple's initials catch the lamplight and glow as if freshly cut.
 *
 *   0.00–0.15  the closed bundle in lamplight
 *   0.12–0.70  the plates fan open on their ring
 *   0.62–1.00  the engraved initials kindle
 */

const N = 5
const PW = 1.3
const PD = 0.4
const PT = 0.022
const HOLE = -PW / 2 + 0.09

function inscription(seed: number, initials: [string, string] | null) {
  const w = 1300
  const h = 400
  const r = seeded(seed)
  return canvas(w, h, (g) => {
    const base = g.createLinearGradient(0, 0, w, h)
    base.addColorStop(0, "#c98552")
    base.addColorStop(0.5, "#b06a3e")
    base.addColorStop(1, "#c47a4a")
    g.fillStyle = base
    g.fillRect(0, 0, w, h)
    // Patina, in blotches.
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? "90,50,28" : "220,160,110"},${0.05 + r() * 0.08})`
      g.beginPath()
      g.ellipse(r() * w, r() * h, 20 + r() * 80, 10 + r() * 40, r() * 3, 0, Math.PI * 2)
      g.fill()
    }
    g.strokeStyle = "rgba(60,26,10,0.55)"
    g.lineWidth = 4
    g.strokeRect(22, 22, w - 44, h - 44)
    // Rows of incised script: small loops, ticks and bars, like Grantha seen from afar.
    const rows = 5
    const skip = initials ? [w * 0.33, w * 0.67] : null
    for (let row = 0; row < rows; row++) {
      const y = 70 + row * ((h - 120) / (rows - 1))
      let x = 140
      while (x < w - 60) {
        if (skip && x > skip[0] && x < skip[1] && row > 0 && row < rows - 1) { x = skip[1]; continue }
        const kind = r()
        g.strokeStyle = "rgba(58,24,8,0.7)"
        g.lineWidth = 3
        g.beginPath()
        if (kind < 0.35) g.arc(x, y, 7 + r() * 4, Math.PI * (0.2 + r()), Math.PI * (1.6 + r()))
        else if (kind < 0.6) { g.moveTo(x - 6, y - 10); g.quadraticCurveTo(x + 8, y, x - 4, y + 10) }
        else if (kind < 0.8) { g.moveTo(x - 8, y); g.lineTo(x + 8, y); g.moveTo(x, y - 10); g.lineTo(x, y + 6) }
        else { g.ellipse(x, y, 9, 6, 0, 0, Math.PI * 2) }
        g.stroke()
        // A bright edge on each cut, where the light catches the copper.
        g.strokeStyle = "rgba(255,214,170,0.22)"
        g.lineWidth = 1.2
        g.stroke()
        x += 20 + r() * 12
        if (r() < 0.08) x += 22
      }
    }
    if (initials) {
      g.textAlign = "center"
      g.textBaseline = "middle"
      g.font = "italic 500 170px 'Cormorant Garamond', Georgia, serif"
      g.fillStyle = "rgba(58,22,6,0.85)"
      g.fillText(`${initials[0]} & ${initials[1]}`, w / 2, h / 2 + 8)
      g.fillStyle = "rgba(255,210,160,0.25)"
      g.fillText(`${initials[0]} & ${initials[1]}`, w / 2 - 2, h / 2 + 6)
    }
  })
}

/** The initials alone, light on black: what kindles in the lamplight. */
function kindle(initials: [string, string]) {
  return canvas(1300, 400, (g, w, h) => {
    g.fillStyle = "#000"
    g.fillRect(0, 0, w, h)
    g.textAlign = "center"
    g.textBaseline = "middle"
    g.font = "italic 500 170px 'Cormorant Garamond', Georgia, serif"
    g.shadowColor = "#ffb060"
    g.shadowBlur = 18
    g.fillStyle = "#ffd9a0"
    g.fillText(`${initials[0]} & ${initials[1]}`, w / 2, h / 2 + 8)
  })
}

export function buildThamira(gl: THREE.WebGLRenderer, quality: Quality, copy: WorldCopy): VignetteWorld {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color("#120a06")
  scene.fog = new THREE.Fog("#120a06", 3, 8)
  scene.environment = studio(gl)
  scene.environmentIntensity = 0.35

  scene.add(new THREE.HemisphereLight("#ffcf9a", "#1a0c06", 0.35))
  const lamp = new THREE.SpotLight("#ffae5c", 22, 8, 0.75, 0.9, 1.4)
  lamp.position.set(1.15, 0.75, -0.55)
  lamp.target.position.set(-0.1, 0, 0.05)
  shadows(gl, lamp, quality)
  scene.add(lamp, lamp.target)
  const flameLight = new THREE.PointLight("#ff9a40", 1.6, 3, 1.8)
  flameLight.position.set(1.15, 0.3, -0.55)
  scene.add(flameLight)
  const front = new THREE.DirectionalLight("#ffd2a8", 0.35)
  front.position.set(-1, 2, 3)
  scene.add(front)

  // Dark wood.
  const woodCanvas = canvas(1024, 512, (g, w, h) => {
    const r = seeded(5)
    g.fillStyle = "#2a160b"
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 160; i++) {
      const y = r() * h
      g.strokeStyle = `rgba(${r() < 0.5 ? "16,8,3" : "70,38,18"},${0.2 + r() * 0.3})`
      g.lineWidth = 1 + r() * 3
      g.beginPath()
      g.moveTo(0, y)
      g.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 20, w * 0.7, y + (r() - 0.5) * 20, w, y + (r() - 0.5) * 10)
      g.stroke()
    }
  })
  const table = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 8),
    new THREE.MeshPhysicalMaterial({ map: texture(woodCanvas, { repeat: [2, 4] }), roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
  )
  table.rotation.x = -Math.PI / 2
  table.receiveShadow = true
  scene.add(table)

  // The diya: a clay bowl with a flame.
  const clay = new THREE.MeshStandardMaterial({ color: "#8a4a26", roughness: 0.85 })
  const bowl = new THREE.Mesh(
    new THREE.LatheGeometry([[0, 0], [0.08, 0.005], [0.13, 0.04], [0.15, 0.08], [0.14, 0.085], [0.11, 0.06], [0, 0.05]].map(([x, y]) => new THREE.Vector2(x, y)), 48),
    clay,
  )
  bowl.position.set(1.15, 0, -0.55)
  bowl.castShadow = true
  scene.add(bowl)
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(0.3), color: "#ffb35a", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
  flame.position.set(1.15, 0.17, -0.55)
  flame.scale.set(0.08, 0.16, 1)
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(0.1), color: "#ff8a30", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 }))
  halo.position.copy(flame.position)
  halo.scale.setScalar(0.7)
  scene.add(flame, halo)

  // The plates, strung on a ring through their left ends.
  const pivot = new THREE.Group()
  pivot.position.set(HOLE - 0.05, 0, 0.05)
  pivot.rotation.y = 0.12
  scene.add(pivot)
  const copperBump = normalMap(grain(256, 13), 1.6, [4, 2])
  const plateGeo = new RoundedBoxGeometry(PW, PT, PD, 2, 0.008)
  const plates: THREE.Mesh[] = []
  let kindleMat: THREE.MeshPhysicalMaterial | null = null
  for (let i = 0; i < N; i++) {
    const top = i === 0
    const mat = new THREE.MeshPhysicalMaterial({
      map: texture(inscription(40 + i, top ? copy.initials : null)), metalness: 0.85, roughness: 0.36,
      normalMap: copperBump, normalScale: new THREE.Vector2(0.15, 0.15), clearcoat: 0.2, envMapIntensity: 0.8,
    })
    if (top) {
      mat.emissiveMap = texture(kindle(copy.initials))
      mat.emissive = new THREE.Color("#ffb060")
      mat.emissiveIntensity = 0
      kindleMat = mat
    }
    // Only the top face carries the engraving; edges and underside are plain copper.
    const plain = new THREE.MeshPhysicalMaterial({ color: "#a8613a", metalness: 0.85, roughness: 0.4, normalMap: copperBump, normalScale: new THREE.Vector2(0.15, 0.15) })
    const mesh = new THREE.Mesh(plateGeo, [plain, plain, mat, plain, plain, plain])
    mesh.castShadow = true
    mesh.receiveShadow = true
    pivot.add(mesh)
    plates.push(mesh)
  }

  // The bronze ring and its seal.
  const bronze = gold("#9c6a34", 0.34)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 12, 64), bronze)
  ring.position.set(0.05, 0.12, 0)
  ring.rotation.y = Math.PI / 2
  pivot.add(ring)
  const sealFace = canvas(256, 256, (g, w) => {
    g.fillStyle = "#8c5c2c"
    g.fillRect(0, 0, w, w)
    g.strokeStyle = "#4a2a10"
    g.lineWidth = 6
    g.beginPath()
    g.arc(w / 2, w / 2, w * 0.42, 0, Math.PI * 2)
    g.stroke()
    // A sun with rays, and a fish below: an old royal seal, simplified.
    g.lineWidth = 5
    g.beginPath()
    g.arc(w / 2, w * 0.4, 26, 0, Math.PI * 2)
    g.stroke()
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      g.beginPath()
      g.moveTo(w / 2 + Math.cos(a) * 34, w * 0.4 + Math.sin(a) * 34)
      g.lineTo(w / 2 + Math.cos(a) * 50, w * 0.4 + Math.sin(a) * 50)
      g.stroke()
    }
    g.beginPath()
    g.ellipse(w / 2, w * 0.72, 40, 14, 0, 0, Math.PI * 2)
    g.moveTo(w / 2 + 40, w * 0.72)
    g.lineTo(w / 2 + 58, w * 0.72 - 12)
    g.lineTo(w / 2 + 58, w * 0.72 + 12)
    g.closePath()
    g.stroke()
  })
  const seal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.035, 48),
    [new THREE.MeshPhysicalMaterial({ color: "#8c5c2c", metalness: 0.9, roughness: 0.4 }), new THREE.MeshPhysicalMaterial({ map: texture(sealFace), metalness: 0.9, roughness: 0.42, normalMap: normalMap(sealFace, 3), normalScale: new THREE.Vector2(0.6, 0.6) }), bronze],
  )
  seal.rotation.set(0, 0, 0)
  seal.position.set(0.05, 0.26, 0)
  pivot.add(seal)

  const look = new THREE.Vector3()
  const from = new THREE.Vector3()
  return {
    scene,
    apply(p, camera, aspect, time) {
      const flicker = 1 + 0.08 * Math.sin(time * 13) + 0.05 * Math.sin(time * 7.3 + 1)
      lamp.intensity = 22 * flicker
      flameLight.intensity = 1.6 * flicker
      flame.scale.set(0.08 * (2 - flicker), 0.16 * flicker, 1)
      halo.material.opacity = 0.45 * flicker

      // The bundle lifts a touch as it opens, and the plates fan on the ring.
      const fan = span(p, 0.12, 0.7)
      plates.forEach((m, i) => {
        const k = easeBack(span(p, 0.12 + i * 0.05, 0.5 + i * 0.05), 1.0)
        const a = k * i * 0.3
        m.position.set(-HOLE + 0.05, PT / 2 + (N - 1 - i) * (PT + 0.004) + fan * 0.01, 0)
        m.position.applyAxisAngle(THREE.Object3D.DEFAULT_UP, a)
        m.rotation.y = a
      })
      seal.rotation.z = mix(0, -0.6, easeInOut(fan))
      seal.position.y = mix(0.26, 0.2, fan)

      const glow = span(p, 0.62, 0.95)
      if (kindleMat) kindleMat.emissiveIntensity = glow * (1.1 + 0.15 * Math.sin(time * 3))

      const k = easeInOut(p)
      look.set(mix(0.15, 0.05, k), mix(0.25, -0.05, k), mix(0.1, 0.25, k))
      from.set(mix(0.6, 0.0, k), mix(0.9, 1.6, k), 1)
      frameOn(camera, aspect, look, mix(1.25, 0.95, k), from)
    },
    dispose() {
      disposeScene(scene)
    },
  }
}
