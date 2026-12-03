import * as THREE from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import type { Quality } from "../../madurai/timeline"
import {
  type VignetteWorld, type WorldCopy, bokeh, canvas, casts, clamp01, disposeScene, easeBack, easeInOut, fitDistance, gold, grain, mix,
  normalMap, shadows, span, starTexture, studio, texture,
} from "../kit"

/*
 * MOTHIRAM: the ring box.
 *
 * A wine velvet box on a dark lacquered table. On a tap the lid swings open on its brass
 * hinge, light rises from the satin, and two rings lift from the cushion: the solitaire
 * first, then the plain band, which tilts and rises through it from below, so they hang
 * linked. The diamond catches the light.
 *
 *   0.00–0.06  closed, a slow glint along the lid
 *   0.04–0.42  the lid opens; warm light rises from inside
 *   0.34–0.60  the solitaire lifts to its place
 *   0.46–0.88  the band tilts and rises through it
 *   0.86–1.00  linked; the diamond flashes; they turn slowly
 */

const R = 0.205 // ring radius, centre of the band
const BOX_W = 1.3
const BOX_D = 1.1
const BASE_H = 0.5
const LID_H = 0.3
const LIFT = 1.18 // height of the linked pair

/** A comfort-fit band: a rounded section swept round the ring's axis (z). */
function bandGeometry(width: number, thick: number) {
  const pts: THREE.Vector2[] = []
  const n = 24
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2
    // A superellipse section: flat-ish sides, rounded edges.
    const c = Math.cos(a)
    const s = Math.sin(a)
    const x = Math.sign(c) * Math.abs(c) ** 0.6 * thick * 0.5
    const y = Math.sign(s) * Math.abs(s) ** 0.6 * width * 0.5
    pts.push(new THREE.Vector2(R + x, y))
  }
  const geo = new THREE.LatheGeometry(pts, 128)
  geo.rotateX(Math.PI / 2) // axis along z: the ring stands in the xy plane
  geo.computeVertexNormals()
  return geo
}

/** A round brilliant: crown, girdle and pavilion, flat-shaded so each facet catches light. */
function diamondGeometry(size: number) {
  const s = size
  const pts = [
    new THREE.Vector2(0.0001, -0.86 * s),
    new THREE.Vector2(1.0 * s, -0.02 * s),
    new THREE.Vector2(1.0 * s, 0.03 * s),
    new THREE.Vector2(0.58 * s, 0.33 * s),
    new THREE.Vector2(0.0001, 0.33 * s),
  ]
  return new THREE.LatheGeometry(pts, 16)
}

function velvet(color: string, sheen: string) {
  const n = grain(256, 3)
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.92,
    sheen: 1,
    sheenColor: new THREE.Color(sheen),
    sheenRoughness: 0.42,
    normalMap: normalMap(n, 1.2, [6, 6]),
    normalScale: new THREE.Vector2(0.25, 0.25),
    envMapIntensity: 0.35,
  })
}

function lining(initials: [string, string]) {
  const draw = (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = "#efe3d3"
    g.fillRect(0, 0, w, h)
    // Quilted satin: a soft diamond lattice.
    g.strokeStyle = "rgba(150,120,95,0.28)"
    g.lineWidth = 3
    for (let i = -h; i < w + h; i += 96) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke()
      g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke()
    }
    const glow = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.6)
    glow.addColorStop(0, "rgba(255,250,240,0.6)")
    glow.addColorStop(1, "rgba(200,170,140,0.2)")
    g.fillStyle = glow
    g.fillRect(0, 0, w, h)
    // A gold-foil monogram from the couple's initials.
    g.fillStyle = "#b88a4a"
    g.strokeStyle = "#b88a4a"
    g.textAlign = "center"
    g.textBaseline = "middle"
    g.font = "italic 500 170px 'Cormorant Garamond', Georgia, serif"
    g.fillText(`${initials[0]}`, w / 2 - 110, h / 2 - 6)
    g.fillText(`${initials[1]}`, w / 2 + 110, h / 2 - 6)
    g.font = "italic 400 90px 'Cormorant Garamond', Georgia, serif"
    g.fillText("&", w / 2, h / 2 + 8)
    g.lineWidth = 3
    g.beginPath()
    g.ellipse(w / 2, h / 2, 250, 150, 0, 0, Math.PI * 2)
    g.stroke()
  }
  const c = canvas(1024, 880, draw)
  const tex = texture(c)
  // Draw again once the serif face has loaded, so the monogram is set in it.
  void document.fonts?.load("italic 500 170px 'Cormorant Garamond'").then(() => {
    draw(c.getContext("2d")!, c.width, c.height)
    tex.needsUpdate = true
  }).catch(() => undefined)
  return new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.42, sheen: 0.4, sheenColor: new THREE.Color("#fff6ea"), sheenRoughness: 0.3, envMapIntensity: 0.3 })
}

export function buildMothiram(gl: THREE.WebGLRenderer, quality: Quality, copy: WorldCopy): VignetteWorld {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color("#0e080d")
  scene.fog = new THREE.FogExp2("#0e080d", 0.16)
  scene.environment = studio(gl)
  scene.environmentIntensity = 0.6

  const key = new THREE.SpotLight("#fff1e2", 11, 12, 0.42, 0.65, 1.6)
  key.position.set(1.9, 3.4, 2.6)
  key.target.position.set(0, 0.6, 0)
  shadows(gl, key, quality)
  scene.add(key, key.target)
  const rim = new THREE.SpotLight("#ffc3d6", 7, 10, 0.55, 0.8, 1.6)
  rim.position.set(-2.2, 2.2, -2.4)
  rim.target.position.set(0, 0.8, 0)
  scene.add(rim, rim.target)
  scene.add(new THREE.HemisphereLight("#ffe7ef", "#1a0a14", 0.18))
  const inner = new THREE.PointLight("#ffd9a8", 0, 2.2, 1.6)
  inner.position.set(0, BASE_H + 0.35, 0.15)
  scene.add(inner)
  const ringKey = new THREE.PointLight("#ffffff", 0, 3, 1.4)
  ringKey.position.set(0.6, LIFT + 0.6, 1.1)
  scene.add(ringKey)

  // The table: dark lacquer that holds a soft reflection.
  const table = new THREE.Mesh(
    new THREE.CircleGeometry(9, 64),
    new THREE.MeshPhysicalMaterial({ color: "#140a11", roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.14, envMapIntensity: 0.25 }),
  )
  table.rotation.x = -Math.PI / 2
  table.receiveShadow = true
  scene.add(table)

  scene.add(bokeh(quality === "low" ? 14 : 26, 9, ["#ffb9cc", "#ffd8a8", "#f4a2bd"], { x: 0, y: 1.6, z: -4.2, spread: 6.5 }))

  // The box.
  const wine = velvet("#4b0f27", "#d0708f")
  const satin = new THREE.MeshPhysicalMaterial({ color: "#eadccb", roughness: 0.36, sheen: 1, sheenColor: new THREE.Color("#fff5e8"), sheenRoughness: 0.28, envMapIntensity: 0.45 })
  const brass = gold("#d7ad6b", 0.24)
  const box = new THREE.Group()
  scene.add(box)
  const base = new THREE.Mesh(new RoundedBoxGeometry(BOX_W, BASE_H, BOX_D, 6, 0.09), wine)
  base.position.y = BASE_H / 2
  box.add(base)
  const tray = new THREE.Mesh(new RoundedBoxGeometry(BOX_W - 0.16, 0.05, BOX_D - 0.16, 4, 0.02), satin)
  tray.position.y = BASE_H + 0.005
  box.add(tray)
  // The cushion: two satin rolls with a slit between them.
  const roll = new THREE.CylinderGeometry(0.15, 0.15, BOX_W - 0.22, 48, 1)
  roll.rotateZ(Math.PI / 2)
  for (const z of [-0.165, 0.165]) {
    const c = new THREE.Mesh(roll, satin)
    c.position.set(0, BASE_H + 0.07, z)
    c.scale.set(1, 0.72, 1)
    box.add(c)
  }
  // Brass seam and clasp.
  const seam = new THREE.Mesh(new THREE.BoxGeometry(BOX_W + 0.006, 0.014, BOX_D + 0.006), brass)
  seam.position.y = BASE_H - 0.004
  box.add(seam)
  const clasp = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.08, 0.03, 3, 0.012), brass)
  clasp.position.set(0, BASE_H - 0.02, BOX_D / 2 + 0.01)
  box.add(clasp)
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.5, 16).rotateZ(Math.PI / 2), brass)
  hinge.position.set(0, BASE_H, -BOX_D / 2 - 0.01)
  box.add(hinge)

  // The lid, hinged along its back edge.
  const pivot = new THREE.Group()
  pivot.position.set(0, BASE_H, -BOX_D / 2)
  box.add(pivot)
  const lid = new THREE.Mesh(new RoundedBoxGeometry(BOX_W, LID_H, BOX_D, 6, 0.09), wine)
  lid.position.set(0, LID_H / 2 + 0.004, BOX_D / 2)
  pivot.add(lid)
  const liningMesh = new THREE.Mesh(new THREE.PlaneGeometry(BOX_W - 0.16, BOX_D - 0.16), lining(copy.initials))
  liningMesh.rotation.x = Math.PI / 2
  liningMesh.position.set(0, 0.002, BOX_D / 2)
  pivot.add(liningMesh)
  casts(box, true, true)
  liningMesh.castShadow = false

  // The rings: a yellow-gold solitaire and a rose-gold band.
  const yellow = gold("#e8bd63", 0.14)
  const rose = gold("#e4a585", 0.16)
  const solitaire = new THREE.Group()
  solitaire.add(new THREE.Mesh(bandGeometry(0.05, 0.03), yellow))
  const diamond = new THREE.Mesh(
    diamondGeometry(0.062),
    new THREE.MeshPhysicalMaterial({
      color: "#ffffff", metalness: 0, roughness: 0, transmission: quality === "low" ? 0 : 1, thickness: 0.12, ior: 2.42,
      dispersion: 3, specularIntensity: 1, envMapIntensity: 2.6, flatShading: true, clearcoat: 1, clearcoatRoughness: 0,
      transparent: quality === "low", opacity: quality === "low" ? 0.85 : 1,
    }),
  )
  diamond.position.set(0, R + 0.098, 0)
  solitaire.add(diamond)
  // Four prongs and a basket.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4
    const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.1, 10), yellow)
    prong.position.set(Math.cos(a) * 0.052, R + 0.07, Math.sin(a) * 0.052)
    prong.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25)
    solitaire.add(prong)
  }
  const basket = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 10, 32).rotateX(Math.PI / 2), yellow)
  basket.position.set(0, R + 0.06, 0)
  solitaire.add(basket)
  const band = new THREE.Mesh(bandGeometry(0.068, 0.034), rose)
  scene.add(solitaire, band)
  casts(solitaire)
  band.castShadow = true

  // Glints on the diamond and along the band.
  const star = starTexture()
  const glints = [0, 1, 2].map(i => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: star, color: i === 0 ? "#ffffff" : "#ffe6c8", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }))
    scene.add(s)
    return s
  })

  const look = new THREE.Vector3()
  const tmp = new THREE.Vector3()
  return {
    scene,
    apply(p, camera, aspect, time) {
      // Lid and inner light.
      const open = easeBack(span(p, 0.04, 0.42), 0.9)
      pivot.rotation.x = -open * 1.92
      inner.intensity = 0.55 * span(p, 0.1, 0.4)
      ringKey.intensity = 1.6 * span(p, 0.4, 0.8)

      // Solitaire: from its slot, standing, up to the pair's left place.
      const a = easeInOut(span(p, 0.34, 0.6))
      const idle = span(p, 0.86, 1)
      const bob = Math.sin(time * 1.1) * 0.012 * idle
      const turn = Math.sin(time * 0.35) * 0.14 * idle + 0.55 * easeInOut(span(p, 0.6, 0.95))
      solitaire.position.set(mix(-0.24, -R / 2, a), mix(BASE_H + 0.02, LIFT, a) + bob, mix(0, 0.22, a))
      solitaire.rotation.set(0, mix(0.25, 0, a) + turn, 0)
      solitaire.visible = open > 0.35

      // Band: up beside it, tilting flat, then rising through it from below.
      const b1 = easeInOut(span(p, 0.46, 0.7))
      const b2 = easeInOut(span(p, 0.66, 0.88))
      const bx = mix(0.24, R / 2, b1)
      const by = mix(BASE_H + 0.02, LIFT - 0.36, b1) + b2 * 0.36
      band.position.set(bx, by + bob, mix(0, 0.22, b1))
      band.rotation.order = "YXZ"
      band.rotation.set(mix(0, Math.PI / 2, b1), turn + (1 - b2) * 0.9, 0)
      band.visible = open > 0.35
      // Rotate the pair together about its centre at the end.
      if (turn !== 0) {
        for (const o of [solitaire, band]) {
          tmp.set(o.position.x, 0, o.position.z - 0.22).applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn)
          o.position.x = tmp.x
          o.position.z = tmp.z + 0.22
        }
      }

      // Glints: the diamond flashes as it settles, then twinkles.
      diamond.getWorldPosition(tmp)
      const flash = span(p, 0.84, 0.9) * (1 - span(p, 0.9, 0.98))
      const twinkle = idle * (0.35 + 0.35 * Math.max(0, Math.sin(time * 2.3)))
      glints[0].position.copy(tmp).add(new THREE.Vector3(0.01, 0.02, 0.04))
      glints[0].scale.setScalar(0.18 + flash * 0.35)
      glints[0].material.opacity = Math.max(flash, twinkle) * (open > 0.35 ? 1 : 0)
      glints[0].material.rotation = time * 0.2
      band.getWorldPosition(tmp)
      glints[1].position.copy(tmp).add(new THREE.Vector3(R * 0.7, R * 0.2, 0.05))
      glints[1].scale.setScalar(0.12)
      glints[1].material.opacity = idle * 0.5 * Math.max(0, Math.sin(time * 1.7 + 1))
      solitaire.getWorldPosition(tmp)
      glints[2].position.copy(tmp).add(new THREE.Vector3(-R * 0.75, -R * 0.4, 0.05))
      glints[2].scale.setScalar(0.1)
      glints[2].material.opacity = idle * 0.45 * Math.max(0, Math.sin(time * 1.3 + 2.4))
      // Before opening, a slow sheen runs along the closed lid.
      key.position.x = mix(1.9, 1.2, span(p, 0, 0.4)) + Math.sin(time * 0.3) * 0.1

      // Camera: three-quarter on the closed box, easing in and up to the rings.
      const k = easeInOut(span(p, 0.0, 1.0))
      const portrait = aspect < 0.8
      const near = fitDistance(portrait ? 0.8 : 0.95, camera.fov, aspect)
      const startD = fitDistance(portrait ? 0.82 : 1.05, camera.fov, aspect)
      camera.position.set(mix(0.55, 0.12, k), mix(1.55, LIFT + 0.62, k), mix(startD * 0.92, near * 1.08, k))
      look.set(0, mix(0.45, LIFT + (portrait ? 0.2 : 0.14), k), mix(0, 0.12, k))
      camera.up.set(0, 1, 0)
      camera.lookAt(look)
      void clamp01
    },
    dispose() {
      disposeScene(scene)
    },
  }
}
