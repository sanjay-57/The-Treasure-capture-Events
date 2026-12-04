import * as THREE from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import type { Quality } from "../../madurai/timeline"
import {
  type VignetteWorld, type WorldCopy, canvas, disposeScene, easeInOut, frameOn, glowTexture, gold, mix, monogramCard,
  seeded, shadows, span, studio, texture,
} from "../kit"

/*
 * PALLANGUZHI: the seed board.
 *
 * A rosewood pallanguzhi board, the game every Tamil grandmother taught, on linen in
 * soft daylight. On a tap the seeds are sown the way the game is played: lifted from the
 * store and dropped one into each pit, round the board, each landing with a tiny bounce;
 * the last seed lands, its pit glows, and the brass cartouche between the rows lights
 * with the couple's initials.
 *
 *   0.00–0.75  fourteen seeds sown pit by pit
 *   0.72–0.88  the last pit glows
 *   0.80–1.00  the cartouche lights
 */

const COLS = 7
const PITX = 0.27
const ROWZ = 0.33
const TOP = 0.16

export function buildPallanguzhi(gl: THREE.WebGLRenderer, quality: Quality, copy: WorldCopy): VignetteWorld {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color("#ece0cc")
  scene.fog = new THREE.Fog("#ece0cc", 4, 10)
  scene.environment = studio(gl)
  scene.environmentIntensity = 0.6

  const key = new THREE.DirectionalLight("#fff3e0", 2.6)
  key.position.set(-2.5, 4, 2)
  shadows(gl, key, quality, 4)
  scene.add(key, key.target)
  scene.add(new THREE.HemisphereLight("#fffaf0", "#b8a27e", 1.0))

  // Linen.
  const linen = canvas(512, 512, (g, w) => {
    const r = seeded(3)
    g.fillStyle = "#e6d8c0"
    g.fillRect(0, 0, w, w)
    for (let i = 0; i < w; i += 2) {
      g.fillStyle = `rgba(120,96,60,${0.03 + r() * 0.05})`
      g.fillRect(i, 0, 1, w)
      g.fillRect(0, i, w, 1)
    }
  })
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial({ map: texture(linen, { repeat: [8, 8] }), roughness: 0.95 }))
  cloth.rotation.x = -Math.PI / 2
  cloth.receiveShadow = true
  scene.add(cloth)

  // The board: rosewood with a brass edge.
  const grainTex = canvas(1024, 512, (g, w, h) => {
    const r = seeded(12)
    g.fillStyle = "#5b2c18"
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 140; i++) {
      const y = r() * h
      g.strokeStyle = `rgba(${r() < 0.5 ? "30,10,4" : "140,70,36"},${0.15 + r() * 0.3})`
      g.lineWidth = 1 + r() * 2.5
      g.beginPath()
      g.moveTo(0, y)
      g.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 24, w * 0.7, y + (r() - 0.5) * 24, w, y)
      g.stroke()
    }
  })
  const rosewood = new THREE.MeshPhysicalMaterial({ map: texture(grainTex), roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.25 })
  const board = new THREE.Mesh(new RoundedBoxGeometry(2.5, TOP, 1.12, 4, 0.04), rosewood)
  board.position.y = TOP / 2
  board.castShadow = true
  board.receiveShadow = true
  scene.add(board)

  // Pits: a shaded hollow drawn into the top, each with a fine brass rim.
  const hollow = texture(canvas(128, 128, (g, w) => {
    const r = g.createRadialGradient(w * 0.46, w * 0.44, 0, w / 2, w / 2, w / 2)
    r.addColorStop(0, "rgba(18,6,2,0.95)")
    r.addColorStop(0.7, "rgba(40,14,6,0.85)")
    r.addColorStop(0.92, "rgba(110,52,26,0.6)")
    r.addColorStop(1, "rgba(110,52,26,0)")
    g.fillStyle = r
    g.fillRect(0, 0, w, w)
  }))
  const brass = gold("#d4a656", 0.28)
  const pits: THREE.Vector3[] = []
  const pitGlow: THREE.Sprite[] = []
  const addPit = (x: number, z: number, rx: number, rz: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2), new THREE.MeshStandardMaterial({ map: hollow, transparent: true, roughness: 0.8, depthWrite: false }))
    m.rotation.x = -Math.PI / 2
    m.position.set(x, TOP + 0.001, z)
    scene.add(m)
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 48).rotateX(Math.PI / 2), brass)
    rim.scale.set(rx * 0.95, 1, rz * 0.95)
    rim.position.set(x, TOP + 0.002, z)
    scene.add(rim)
  }
  for (let row = 0; row < 2; row++)
    for (let c = 0; c < COLS; c++) {
      const x = (c - (COLS - 1) / 2) * PITX
      const z = row === 0 ? ROWZ : -ROWZ
      addPit(x, z, 0.1, 0.1)
      // Sowing goes along the near row left to right, then back along the far row.
      pits.push(new THREE.Vector3(row === 0 ? x : -x, TOP + 0.02, z))
    }
  const STORE = new THREE.Vector3(-1.08, TOP + 0.02, 0)
  addPit(STORE.x, 0, 0.1, 0.3)
  addPit(-STORE.x, 0, 0.1, 0.3)
  for (const p of pits) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(0.2), color: "#ffcf7a", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }))
    s.position.copy(p).setY(TOP + 0.04)
    s.scale.setScalar(0.32)
    scene.add(s)
    pitGlow.push(s)
  }
  const lastLight = new THREE.PointLight("#ffbf60", 0, 1.5, 1.6)
  lastLight.position.copy(pits[pits.length - 1]).setY(TOP + 0.12)
  scene.add(lastLight)

  // The cartouche between the rows.
  const cartTex = monogramCard(copy.initials, { paper: "#2a140a", ink: "#f3d79a", gold: "#d4a656", w: 1024, h: 300 })
  const cartMat = new THREE.MeshStandardMaterial({ map: cartTex, emissiveMap: cartTex, emissive: "#ffd08a", emissiveIntensity: 0, roughness: 0.5 })
  const cart = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.35), cartMat)
  cart.rotation.x = -Math.PI / 2
  cart.position.set(0, TOP + 0.0075, 0)
  scene.add(cart)
  const cartFrame = new THREE.Mesh(new RoundedBoxGeometry(1.26, 0.012, 0.41, 2, 0.004), brass)
  cartFrame.position.set(0, TOP - 0.002, 0)
  scene.add(cartFrame)

  // The seeds: gold-brown kazhanji seeds, a pile in the store and one for each pit.
  const r = seeded(31)
  const seedGeo = new THREE.SphereGeometry(0.03, 16, 12).scale(1, 0.8, 1.15)
  const seedMat = new THREE.MeshPhysicalMaterial({ color: "#c89a52", roughness: 0.3, clearcoat: 0.8, metalness: 0.15 })
  const sown = pits.map(() => {
    const m = new THREE.Mesh(seedGeo, seedMat)
    m.castShadow = true
    scene.add(m)
    return { m, jitter: new THREE.Vector3((r() - 0.5) * 0.06, 0, (r() - 0.5) * 0.06), spin: r() * 6 }
  })
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(seedGeo, seedMat)
    m.position.set(STORE.x + (r() - 0.5) * 0.08, TOP + 0.02 + (i > 5 ? 0.03 : 0), (r() - 0.5) * 0.36)
    m.rotation.y = r() * 6
    m.castShadow = true
    scene.add(m)
  }
  const pile = sown.map(() => new THREE.Vector3(STORE.x + (r() - 0.5) * 0.08, TOP + 0.05, (r() - 0.5) * 0.3))

  const look = new THREE.Vector3()
  const from = new THREE.Vector3()
  return {
    scene,
    apply(p, camera, aspect, time) {
      sown.forEach(({ m, jitter, spin }, i) => {
        const t0 = 0.02 + i * 0.05
        const hop = span(p, t0, t0 + 0.08)
        const start = pile[i]
        const end = pits[i]
        m.position.lerpVectors(start, end, hop).add(jitter.clone().multiplyScalar(hop))
        m.position.y += Math.sin(hop * Math.PI) * (0.28 + 0.02 * i)
        // A tiny bounce on landing.
        const land = span(p, t0 + 0.08, t0 + 0.11)
        m.position.y += Math.sin(land * Math.PI) * 0.025
        m.rotation.set(hop * spin, spin, hop * 3)
        const ping = span(p, t0 + 0.07, t0 + 0.09) * (1 - span(p, t0 + 0.09, t0 + 0.16))
        pitGlow[i].material.opacity = i === pits.length - 1 ? 0 : ping * 0.5
      })
      const last = span(p, 0.72, 0.86)
      const pulse = 1 + 0.08 * Math.sin(time * 3)
      pitGlow[pits.length - 1].material.opacity = last * 0.85 * pulse
      pitGlow[pits.length - 1].scale.setScalar(0.32 + last * 0.25)
      lastLight.intensity = last * 3 * pulse

      cartMat.emissiveIntensity = span(p, 0.8, 1) * (0.7 + 0.06 * Math.sin(time * 2))

      const k = easeInOut(p)
      look.set(mix(-0.25, 0, k), mix(0.35, 0.55, k), mix(0.1, 0.05, k))
      from.set(mix(-0.35, 0, k), mix(1.0, 1.45, k), 1)
      frameOn(camera, aspect, look, mix(1.15, 1.35, k), from)
    },
    dispose() {
      disposeScene(scene)
    },
  }
}
