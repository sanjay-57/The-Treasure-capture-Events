import * as THREE from "three"
import type { Quality } from "../../madurai/timeline"
import {
  type VignetteWorld, type WorldCopy, bokeh, canvas, clamp01, disposeScene, easeInOut, frameOn, gold, mix, shadows, span,
  starTexture, studio, texture,
} from "../kit"

/*
 * VALAYAL: bangles.
 *
 * A velvet bangle stand, bare. On a tap glass bangles in ruby, emerald and gold drop over
 * it one after another, each landing with a little bounce and a chime of a wobble, until
 * the stack is built; last of all a heavy gold kada falls into place on top, the couple's
 * names engraved round it, and turns once to show them.
 *
 *   0.02–0.66  ten glass bangles drop and stack
 *   0.66–0.86  the gold kada lands
 *   0.80–1.00  it turns to show the names; a glint
 */

const COUNT = 10
const R = 0.37
const TUBE = 0.026
const STEP = 0.058
const BASE = 0.13
const COLORS = ["#c3122f", "#0e7a4c", "#e2b04f", "#c3122f", "#7a1fa2", "#0e7a4c", "#c3122f", "#e2b04f", "#0e7a4c", "#c3122f"]

const bounce = (x: number) => {
  const t = clamp01(x)
  if (t < 0.55) return (t / 0.55) ** 2
  if (t < 0.82) { const u = (t - 0.685) / 0.135; return 1 - 0.09 * (1 - u * u) }
  const u = (t - 0.91) / 0.09
  return 1 - 0.025 * (1 - u * u)
}

export function buildValayal(gl: THREE.WebGLRenderer, quality: Quality, copy: WorldCopy): VignetteWorld {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color("#24121b")
  scene.fog = new THREE.Fog("#24121b", 4, 10)
  scene.environment = studio(gl)
  scene.environmentIntensity = 1.0

  const key = new THREE.SpotLight("#fff0e2", 18, 12, 0.5, 0.75, 1.3)
  key.position.set(-1.8, 3.4, 2.4)
  key.target.position.set(0, 0.5, 0)
  shadows(gl, key, quality)
  scene.add(key, key.target)
  scene.add(new THREE.HemisphereLight("#ffe7ef", "#2a1018", 0.5))
  const rim = new THREE.DirectionalLight("#ffb8c8", 2)
  rim.position.set(2, 1.5, -2.5)
  scene.add(rim)
  scene.add(bokeh(quality === "low" ? 12 : 24, 8, ["#ff9fb5", "#ffd59a", "#c58cff"], { x: 0, y: 1.2, z: -4, spread: 7 }))

  const floor = new THREE.Mesh(new THREE.CircleGeometry(10, 48), new THREE.MeshStandardMaterial({ color: "#2e1520", roughness: 0.5 }))
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)

  // The stand: a velvet cone on a round foot, with a gilt finial.
  const velvet = new THREE.MeshPhysicalMaterial({ color: "#3e0b20", roughness: 0.95, sheen: 1, sheenColor: new THREE.Color("#a33d62"), sheenRoughness: 0.5 })
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.1, 64), velvet)
  foot.position.y = 0.05
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(R - TUBE - 0.018, R - TUBE - 0.004, 1.05, 64), velvet)
  rod.position.y = 0.1 + 0.525
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.07, 24, 16), gold("#dcae5e", 0.2))
  finial.position.y = 1.2
  const footBand = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.01, 8, 96).rotateX(Math.PI / 2), gold("#dcae5e", 0.25))
  footBand.position.y = 0.1
  scene.add(foot, rod, finial, footBand)
  for (const m of [foot, rod, finial]) { m.castShadow = true; m.receiveShadow = true }

  // Glass bangles. Transmission where the device can afford it, plain gloss where not.
  const glass = (color: string) =>
    quality === "low"
      ? new THREE.MeshPhysicalMaterial({ color, roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.85 })
      : new THREE.MeshPhysicalMaterial({
        color, roughness: 0.06, transmission: 0.92, thickness: 0.05, ior: 1.52, attenuationColor: new THREE.Color(color), attenuationDistance: 0.06,
        clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.4,
      })
  const bangleGeo = new THREE.TorusGeometry(R, TUBE, 18, 120).rotateX(Math.PI / 2)
  const bangles = COLORS.map((c, i) => {
    const m = new THREE.Mesh(bangleGeo, c === "#e2b04f" ? gold("#e2b04f", 0.18) : glass(c))
    m.castShadow = true
    // A thin gold line pressed into the glass, as on real bangles.
    if (i % 2 === 0) {
      const line = new THREE.Mesh(new THREE.TorusGeometry(R + TUBE * 0.92, 0.003, 6, 120).rotateX(Math.PI / 2), gold("#f0c878", 0.2))
      m.add(line)
    }
    scene.add(m)
    return m
  })

  // The kada: a deep gold band with the names engraved round it.
  const names = `${copy.names[0]}  ✦  ${copy.names[1]}  ✦  `
  const band = canvas(2048, 160, (g, w, h) => {
    const sheen = g.createLinearGradient(0, 0, 0, h)
    sheen.addColorStop(0, "#f2cf86")
    sheen.addColorStop(0.5, "#c79a45")
    sheen.addColorStop(1, "#e8bf6e")
    g.fillStyle = sheen
    g.fillRect(0, 0, w, h)
    g.fillStyle = "rgba(90,56,10,0.85)"
    g.font = `italic 500 ${Math.round(h * 0.52)}px 'Cormorant Garamond', Georgia, serif`
    g.textBaseline = "middle"
    g.textAlign = "left"
    const tw = g.measureText(names).width
    for (let x = 0; x < w; x += tw) g.fillText(names, x, h / 2 + 4)
    g.strokeStyle = "rgba(90,56,10,0.6)"
    g.lineWidth = 4
    for (const y of [16, h - 16]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke() }
  })
  const kada = new THREE.Group()
  const kadaMat = new THREE.MeshPhysicalMaterial({ map: texture(band), metalness: 1, roughness: 0.24, clearcoat: 0.4, envMapIntensity: 1.3 })
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.03, R + 0.03, 0.16, 160, 1, true), kadaMat)
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.005, R + 0.005, 0.16, 96, 1, true), gold("#c8974a", 0.3))
  inner.material.side = THREE.BackSide
  kada.add(outer, inner)
  for (const y of [-0.08, 0.08]) {
    const lip = new THREE.Mesh(new THREE.TorusGeometry(R + 0.018, 0.016, 10, 120).rotateX(Math.PI / 2), gold("#e6bb68", 0.2))
    lip.position.y = y
    kada.add(lip)
  }
  casts(kada)
  scene.add(kada)

  const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), color: "#fff2d0", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }))
  scene.add(glint)

  const look = new THREE.Vector3()
  const from = new THREE.Vector3()
  const top = BASE + COUNT * STEP
  return {
    scene,
    apply(p, camera, aspect, time) {
      bangles.forEach((m, i) => {
        const t0 = 0.02 + i * 0.058
        const local = clamp01((p - t0) / 0.15)
        const rest = BASE + i * STEP
        m.visible = local > 0
        m.position.y = mix(rest + 2.4, rest, bounce(local))
        // A tilt on the way down, a wobble once it lands, settling flat.
        const after = clamp01((local - 0.55) / 0.45)
        const wob = Math.sin(after * 18) * 0.05 * (1 - after)
        m.rotation.set(mix(0.35, 0, Math.min(1, local / 0.55)) + wob, i * 0.7 + local * 1.2, wob * 0.6)
      })

      const k0 = clamp01((p - 0.66) / 0.2)
      kada.visible = k0 > 0
      kada.position.y = mix(top + 0.09 + 2.4, top + 0.09, bounce(k0))
      const turn = easeInOut(span(p, 0.8, 1))
      const after = clamp01((k0 - 0.55) / 0.45)
      kada.rotation.set(Math.sin(after * 14) * 0.04 * (1 - after), -Math.PI / 2 - 0.6 + turn * 0.6 + Math.sin(time * 0.4) * 0.02 * turn, 0)

      const shine = span(p, 0.86, 1)
      glint.position.set(R * 0.75, top + 0.16, R * 0.75)
      glint.scale.setScalar(0.22 + 0.06 * Math.sin(time * 2.6))
      glint.material.opacity = shine * (0.6 + 0.3 * Math.sin(time * 1.9))
      glint.material.rotation = time * 0.3

      const k = easeInOut(p)
      look.set(0, mix(1.05, 1.15, k), 0)
      from.set(mix(0.35, 0.1, k), mix(0.55, 0.32, k), 1)
      frameOn(camera, aspect, look, mix(1.25, 1.05, k), from)
    },
    dispose() {
      disposeScene(scene)
    },
  }
}

function casts(o: THREE.Object3D) {
  o.traverse(c => { if ((c as THREE.Mesh).isMesh) c.castShadow = true })
}
