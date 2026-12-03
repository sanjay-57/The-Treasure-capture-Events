import * as THREE from "three"
import type { Quality } from "../../madurai/timeline"
import {
  type VignetteWorld, type WorldCopy, canvas, clamp01, disposeScene, easeBack, easeInOut, fitDistance, glowTexture, gold, grain, mix,
  normalMap, petalGeometry, seeded, shadows, span, studio, texture,
} from "../kit"

/*
 * MADAL: the sealed letter.
 *
 * An ivory cotton envelope on dark linen, a candle burning beside it and a brass seal
 * waiting over a pool of red wax. On a tap the seal presses down and lifts away, leaving
 * the couple's monogram in the wax; the flap opens on its lining and the card slides out,
 * rising to face the guest.
 *
 *   0.00–0.22  the seal presses into the wax
 *   0.22–0.40  it lifts away; the impression is left behind
 *   0.36–0.60  the flap opens
 *   0.52–0.76  the card slides out of the envelope
 *   0.72–1.00  the card rises and turns to the guest; the camera settles overhead
 */

const W = 1.6
const H = 1.1
const FLAP_TIP = 0.66 // how far the flap reaches from its hinge
const SEAL = new THREE.Vector3(0, 0, -H / 2 + FLAP_TIP - 0.08)

const paperMaterial = (color: string, seed: number) => {
  const fibres = grain(256, seed, (g, r) => {
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = r() < 0.5 ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.18)"
      g.lineWidth = 1
      g.beginPath()
      const x = r() * 256
      const y = r() * 256
      g.moveTo(x, y)
      g.quadraticCurveTo(x + (r() - 0.5) * 20, y + (r() - 0.5) * 20, x + (r() - 0.5) * 30, y + (r() - 0.5) * 30)
      g.stroke()
    }
  })
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.86, sheen: 0.4, sheenColor: new THREE.Color("#ffffff"), sheenRoughness: 0.6, normalMap: normalMap(fibres, 1.2, [3, 3]), normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 0.35, side: THREE.DoubleSide })
}

function linerMaterial() {
  const tex = texture(canvas(512, 512, (g, w, h) => {
    g.fillStyle = "#6e1418"
    g.fillRect(0, 0, w, h)
    g.fillStyle = "#c89a4c"
    g.strokeStyle = "#c89a4c"
    for (let y = 0; y < h; y += 64) {
      for (let x = (y / 64) % 2 ? 32 : 0; x < w; x += 64) {
        g.save()
        g.translate(x + 16, y + 16)
        g.beginPath()
        g.moveTo(0, 10)
        g.bezierCurveTo(-9, 8, -10, -6, 0, -10)
        g.bezierCurveTo(6, -12, 9, -6, 6, -2)
        g.bezierCurveTo(4, 2, 7, 6, 0, 10)
        g.fill()
        g.restore()
      }
    }
  }), { repeat: [3, 3] })
  return new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.6, metalness: 0.1, sheen: 0.5, sheenColor: new THREE.Color("#ffd6a0"), envMapIntensity: 0.5, side: THREE.DoubleSide })
}

/** The card's face: heavy ivory stock, gold border and corners, the couple's monogram. */
function cardFace(initials: [string, string]) {
  const draw = (g: CanvasRenderingContext2D, w: number, h: number) => {
    const bg = g.createLinearGradient(0, 0, w, h)
    bg.addColorStop(0, "#fbf7ee")
    bg.addColorStop(1, "#f1e8d6")
    g.fillStyle = bg
    g.fillRect(0, 0, w, h)
    g.strokeStyle = "#b28a45"
    g.lineWidth = 4
    g.strokeRect(46, 46, w - 92, h - 92)
    g.lineWidth = 1.5
    g.strokeRect(62, 62, w - 124, h - 124)
    // Corner flourishes.
    for (const [x, y, sx, sy] of [[62, 62, 1, 1], [w - 62, 62, -1, 1], [62, h - 62, 1, -1], [w - 62, h - 62, -1, -1]]) {
      g.save()
      g.translate(x, y)
      g.scale(sx, sy)
      g.beginPath()
      g.moveTo(0, 70)
      g.bezierCurveTo(10, 30, 30, 10, 70, 0)
      g.moveTo(14, 46)
      g.bezierCurveTo(24, 30, 32, 24, 46, 14)
      g.stroke()
      g.beginPath()
      g.arc(24, 24, 6, 0, Math.PI * 2)
      g.fillStyle = "#b28a45"
      g.fill()
      g.restore()
    }
    // A small ornament above the monogram.
    g.fillStyle = "#b28a45"
    g.save()
    g.translate(w / 2, h * 0.26)
    for (const s of [-1, 1]) {
      g.beginPath()
      g.moveTo(0, 0)
      g.bezierCurveTo(s * 40, -30, s * 90, -10, s * 120, 0)
      g.bezierCurveTo(s * 90, 10, s * 40, 30, 0, 0)
      g.fill()
    }
    g.beginPath()
    g.arc(0, 0, 10, 0, Math.PI * 2)
    g.fill()
    g.restore()
    g.textAlign = "center"
    g.textBaseline = "middle"
    g.fillStyle = "#8a6a32"
    g.font = "italic 500 220px 'Cormorant Garamond', Georgia, serif"
    g.fillText(initials[0], w / 2 - 130, h * 0.52)
    g.fillText(initials[1], w / 2 + 130, h * 0.52)
    g.font = "italic 400 110px 'Cormorant Garamond', Georgia, serif"
    g.fillText("&", w / 2, h * 0.56)
    g.strokeStyle = "#b28a45"
    g.lineWidth = 2
    g.beginPath()
    g.moveTo(w / 2 - 160, h * 0.76)
    g.lineTo(w / 2 + 160, h * 0.76)
    g.stroke()
  }
  const c = canvas(1420, 940, draw)
  const tex = texture(c, { aniso: 12 })
  void document.fonts?.load("italic 500 220px 'Cormorant Garamond'").then(() => {
    draw(c.getContext("2d")!, c.width, c.height)
    tex.needsUpdate = true
  }).catch(() => undefined)
  return new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.8, sheen: 0.4, sheenColor: new THREE.Color("#ffffff"), envMapIntensity: 0.35 })
}

/** The wax impression: a ring border and the couple's initials, pressed in. */
function sealNormal(initials: [string, string]) {
  const draw = (g: CanvasRenderingContext2D, w: number) => {
    g.fillStyle = "#909090"
    g.fillRect(0, 0, w, w)
    // The pressed disc sits low; a raised rim of displaced wax round it.
    const rim = g.createRadialGradient(w / 2, w / 2, w * 0.3, w / 2, w / 2, w * 0.5)
    rim.addColorStop(0, "#606060")
    rim.addColorStop(0.75, "#606060")
    rim.addColorStop(0.86, "#d0d0d0")
    rim.addColorStop(1, "#909090")
    g.fillStyle = rim
    g.fillRect(0, 0, w, w)
    g.strokeStyle = "#c8c8c8"
    g.lineWidth = 8
    g.beginPath()
    g.arc(w / 2, w / 2, w * 0.34, 0, Math.PI * 2)
    g.stroke()
    g.fillStyle = "#c8c8c8"
    g.textAlign = "center"
    g.textBaseline = "middle"
    g.font = `italic 600 ${Math.round(w * 0.3)}px 'Cormorant Garamond', Georgia, serif`
    g.fillText(`${initials[0]}${initials[1]}`, w / 2, w / 2 + w * 0.02)
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2
      g.beginPath()
      g.arc(w / 2 + Math.cos(a) * w * 0.405, w / 2 + Math.sin(a) * w * 0.405, 5, 0, Math.PI * 2)
      g.fill()
    }
  }
  const h = canvas(512, 512, g => draw(g, 512))
  return { make: () => normalMap(h, 5), redraw: () => draw(h.getContext("2d")!, 512) }
}

function waxDisc(r: () => number) {
  const geo = new THREE.CylinderGeometry(0.16, 0.168, 0.022, 64, 1)
  const p = geo.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const a = Math.atan2(v.z, v.x)
    const k = 1 + 0.06 * Math.sin(a * 5 + 1) + 0.04 * Math.sin(a * 11 + r() * 0.2)
    if (Math.hypot(v.x, v.z) > 0.1) {
      v.x *= k
      v.z *= k
    }
    p.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return geo
}

function sealStamp(brass: THREE.Material) {
  const g = new THREE.Group()
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 64), brass)
  head.position.y = 0.03
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 0.06, 48), brass)
  collar.position.y = 0.09
  const wood = new THREE.MeshPhysicalMaterial({ color: "#3a1f12", roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.5 })
  const prof = [[0.0001, 0], [0.05, 0], [0.042, 0.08], [0.034, 0.2], [0.05, 0.3], [0.07, 0.36], [0.06, 0.41], [0.0001, 0.42]].map(([x, y]) => new THREE.Vector2(x, y))
  const handle = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), wood)
  handle.position.y = 0.12
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.008, 12, 40).rotateX(Math.PI / 2), brass)
  ring.position.y = 0.13
  g.add(head, collar, handle, ring)
  g.traverse(o => { if ((o as THREE.Mesh).isMesh) o.castShadow = true })
  return g
}

function candle() {
  const g = new THREE.Group()
  const brass = gold("#cfa04a", 0.26)
  const dish = new THREE.Mesh(new THREE.LatheGeometry([[0.0001, 0], [0.16, 0], [0.18, 0.02], [0.17, 0.03], [0.06, 0.03], [0.05, 0.08], [0.0001, 0.08]].map(([x, y]) => new THREE.Vector2(x, y)), 48), brass)
  const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.42, 40), new THREE.MeshPhysicalMaterial({ color: "#f3ead8", roughness: 0.5, transmission: 0.15, thickness: 0.1, sheen: 0.4, envMapIntensity: 0.3 }))
  wax.position.y = 0.08 + 0.21
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.03, 6), new THREE.MeshStandardMaterial({ color: "#1a120c" }))
  wick.position.y = 0.51
  const glow = glowTexture(0.3)
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: "#ffcf7a", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
  flame.position.y = 0.56
  flame.scale.set(0.05, 0.12, 1)
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: "#ff9a3a", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.3 }))
  halo.position.y = 0.55
  halo.scale.set(0.5, 0.5, 1)
  const light = new THREE.PointLight("#ffb862", 1.4, 5, 1.5)
  light.position.y = 0.6
  dish.castShadow = wax.castShadow = true
  g.add(dish, wax, wick, flame, halo, light)
  return { group: g, flame, halo, light }
}

export function buildMadal(gl: THREE.WebGLRenderer, quality: Quality, copy: WorldCopy): VignetteWorld {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color("#120d0a")
  scene.fog = new THREE.FogExp2("#120d0a", 0.12)
  scene.environment = studio(gl)
  scene.environmentIntensity = 0.55

  const key = new THREE.DirectionalLight("#ffe6c4", 1.9)
  key.position.set(-2.4, 3.6, 1.8)
  key.target.position.set(0, 0, 0)
  shadows(gl, key, quality, 3.6)
  scene.add(key, key.target)
  scene.add(new THREE.HemisphereLight("#fff0dc", "#1e140e", 0.28))

  // Dark linen.
  const weave = grain(256, 12, (g, r) => {
    for (let y = 0; y < 256; y += 3) {
      g.fillStyle = `rgba(255,255,255,${0.1 + r() * 0.12})`
      g.fillRect(0, y, 256, 1.5)
    }
    for (let x = 0; x < 256; x += 3) {
      g.fillStyle = `rgba(0,0,0,${0.1 + r() * 0.12})`
      g.fillRect(x, 0, 1.5, 256)
    }
  })
  const linen = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshPhysicalMaterial({ color: "#2a211b", roughness: 0.9, sheen: 0.6, sheenColor: new THREE.Color("#7a6656"), normalMap: normalMap(weave, 1.6, [24, 24]), normalScale: new THREE.Vector2(0.5, 0.5), envMapIntensity: 0.2 }),
  )
  linen.rotation.x = -Math.PI / 2
  linen.receiveShadow = true
  scene.add(linen)

  const paper = paperMaterial("#f2eadb", 3)
  const liner = linerMaterial()
  const env = new THREE.Group()
  env.rotation.y = -0.06
  scene.add(env)

  // Inside of the envelope (seen once the card has left), then the card, then the pocket.
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.02, H - 0.02), liner)
  inside.rotation.x = -Math.PI / 2
  inside.position.y = 0.002
  inside.receiveShadow = true
  env.add(inside)

  const card = new THREE.Group()
  const cardEdge = new THREE.MeshStandardMaterial({ color: "#efe6d4", roughness: 0.9 })
  const cardBox = new THREE.Mesh(new THREE.BoxGeometry(W - 0.16, H - 0.16, 0.01), [cardEdge, cardEdge, cardEdge, cardEdge, cardFace(copy.initials), paperMaterial("#f4ecdd", 6)])
  cardBox.castShadow = cardBox.receiveShadow = true
  card.add(cardBox)
  env.add(card)

  // The pocket: the envelope's back, with a V opening under the flap.
  const pocketShape = new THREE.Shape()
  pocketShape.moveTo(-W / 2, H / 2)
  pocketShape.lineTo(0, -0.02)
  pocketShape.lineTo(W / 2, H / 2)
  pocketShape.lineTo(W / 2, -H / 2)
  pocketShape.lineTo(-W / 2, -H / 2)
  pocketShape.closePath()
  const pocketGeo = new THREE.ShapeGeometry(pocketShape, 24)
  // Planar UVs for the paper grain.
  const pocket = new THREE.Mesh(pocketGeo, paper)
  pocket.rotation.x = -Math.PI / 2
  pocket.position.y = 0.016
  pocket.castShadow = pocket.receiveShadow = true
  env.add(pocket)
  // Fold lines where the side flaps meet the bottom flap.
  const foldMat = new THREE.LineBasicMaterial({ color: "#cbbd9f", transparent: true, opacity: 0.7 })
  const fold = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-W / 2, 0.0175, H / 2), new THREE.Vector3(-0.12, 0.0175, 0.05),
    new THREE.Vector3(W / 2, 0.0175, H / 2), new THREE.Vector3(0.12, 0.0175, 0.05),
  ])
  env.add(new THREE.LineSegments(fold, foldMat))

  // The flap, hinged along the top edge: paper outside, lining inside.
  const flapShape = new THREE.Shape()
  flapShape.moveTo(-W / 2, 0)
  flapShape.lineTo(W / 2, 0)
  flapShape.lineTo(0.08, -FLAP_TIP + 0.03)
  flapShape.quadraticCurveTo(0, -FLAP_TIP - 0.01, -0.08, -FLAP_TIP + 0.03)
  flapShape.closePath()
  const flapGeo = new THREE.ShapeGeometry(flapShape, 24)
  const pivot = new THREE.Group()
  pivot.position.set(0, 0.02, -H / 2)
  env.add(pivot)
  const flapOut = new THREE.Mesh(flapGeo, paper)
  flapOut.rotation.x = -Math.PI / 2
  flapOut.position.y = 0.0012
  const flapIn = new THREE.Mesh(flapGeo, liner)
  flapIn.rotation.x = -Math.PI / 2
  flapOut.castShadow = flapOut.receiveShadow = true
  pivot.add(flapOut, flapIn)

  // Wax: a smooth pool before the press, the impression after; both ride on the flap.
  const sealLocal = new THREE.Vector3(0, 0.004, FLAP_TIP - 0.08)
  const r = seeded(31)
  const waxMat = new THREE.MeshPhysicalMaterial({ color: "#8a1a1c", roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2, sheen: 0.3, sheenColor: new THREE.Color("#ff8a7a"), envMapIntensity: 0.8 })
  const pool = new THREE.Mesh(new THREE.SphereGeometry(0.15, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), waxMat)
  pool.scale.set(1, 0.22, 1)
  pool.position.copy(sealLocal)
  const impression = sealNormal(copy.initials)
  const pressedMat = waxMat.clone()
  pressedMat.normalMap = impression.make()
  pressedMat.normalScale.set(2.2, 2.2)
  void document.fonts?.load("italic 600 150px 'Cormorant Garamond'").then(() => {
    impression.redraw()
    const old = pressedMat.normalMap
    pressedMat.normalMap = impression.make()
    old?.dispose()
  }).catch(() => undefined)
  const pressed = new THREE.Mesh(waxDisc(r), [waxMat, pressedMat, waxMat])
  pressed.position.copy(sealLocal).add(new THREE.Vector3(0, 0.008, 0))
  pressed.rotation.y = 0.3
  pool.castShadow = pressed.castShadow = true
  pivot.add(pool, pressed)

  const brass = gold("#cf9f52", 0.22)
  const stamp = sealStamp(brass)
  scene.add(stamp)

  const lamp = candle()
  lamp.group.position.set(1.25, 0, -0.85)
  scene.add(lamp.group)

  // A sprig of jasmine and a few petals beside the letter.
  const buds = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 12, 8), new THREE.MeshPhysicalMaterial({ color: "#eee8d8", roughness: 0.55, sheen: 0.5, envMapIntensity: 0.4 }), 22)
  {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    for (let i = 0; i < 22; i++) {
      const k = i / 21
      const x = -1.18 + k * 0.5 + (r() - 0.5) * 0.05
      const z = 0.62 + Math.sin(k * 3) * 0.12 + (r() - 0.5) * 0.05
      q.setFromEuler(new THREE.Euler(r(), r() * 6, Math.PI / 2 + (r() - 0.5)))
      m.compose(new THREE.Vector3(x, 0.018, z), q, new THREE.Vector3(1, 1.9, 1))
      buds.setMatrixAt(i, m)
    }
  }
  buds.castShadow = true
  buds.frustumCulled = false
  scene.add(buds)
  const petalMat = new THREE.MeshPhysicalMaterial({ color: "#9e1430", roughness: 0.55, sheen: 1, sheenColor: new THREE.Color("#ff7090"), side: THREE.DoubleSide, envMapIntensity: 0.4 })
  const petalGeo = petalGeometry(0.07, 0.09, 0.45)
  for (const [x, z, a] of [[0.98, 0.58, 0.4], [1.08, 0.42, 2.2], [-0.95, -0.7, 1.2]]) {
    const pt = new THREE.Mesh(petalGeo, petalMat)
    pt.position.set(x, 0.008, z)
    pt.rotation.set(-Math.PI / 2, 0, a)
    pt.castShadow = true
    scene.add(pt)
  }

  const look = new THREE.Vector3()
  const sealWorld = new THREE.Vector3()
  const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0))
  const facing = new THREE.Quaternion()
  const tmp = new THREE.Object3D()
  const finalCam = new THREE.Vector3()

  return {
    scene,
    apply(p, camera, aspect, time) {
      // The press.
      const down = easeInOut(span(p, 0.04, 0.2))
      const up = easeInOut(span(p, 0.24, 0.42))
      const away = easeInOut(span(p, 0.3, 0.5))
      const pressedNow = p > 0.19
      pool.visible = !pressedNow
      pressed.visible = pressedNow
      pressed.scale.set(1, 1 - 0.4 * (1 - span(p, 0.19, 0.26)), 1)
      env.updateMatrixWorld(true)
      sealWorld.copy(SEAL).applyMatrix4(env.matrixWorld)
      const hover = 0.34 + Math.sin(time * 1.4) * 0.008 * (1 - down)
      stamp.position.set(sealWorld.x + away * 0.9, mix(hover, 0.036, down) + up * 0.5 + away * 0.25, sealWorld.z - away * 0.4)
      stamp.rotation.set(0, 0.4 + away * 0.6, away * -0.35)
      stamp.visible = away < 0.999

      // The flap opens.
      const open = easeBack(span(p, 0.36, 0.6), 0.8)
      pivot.rotation.x = -open * (Math.PI - 0.32)

      // The card: out through the opening, then up to face the guest.
      const slide = easeInOut(span(p, 0.52, 0.76))
      const rise = easeInOut(span(p, 0.72, 1.0))
      const portrait = aspect < 0.8
      const far = fitDistance(portrait ? 0.9 : 1.1, camera.fov, aspect)
      finalCam.set(0, far * 0.9, far * 0.44 + 0.05)
      const cardRest = new THREE.Vector3(0, 0.009, 0.02)
      const cardOut = new THREE.Vector3(0, 0.16, -0.36)
      const cardUp = new THREE.Vector3(0, 0.62, -0.1)
      const pos = cardRest.clone().lerp(cardOut, slide).lerp(cardUp, rise)
      card.position.copy(pos)
      tmp.position.copy(pos).applyMatrix4(env.matrixWorld)
      tmp.lookAt(finalCam)
      // Express the facing direction in the envelope's frame.
      facing.copy(env.quaternion).invert().multiply(tmp.quaternion)
      card.quaternion.copy(flat).slerp(facing, rise)
      card.rotateX(-0.06 * slide * (1 - rise))

      // The candle.
      const f = 0.9 + 0.07 * Math.sin(time * 8.7) + 0.05 * Math.sin(time * 14.3 + 1) + 0.03 * Math.sin(time * 21.1)
      lamp.light.intensity = 1.4 * f
      lamp.flame.scale.set(0.05, 0.12 * f, 1)
      lamp.halo.material.opacity = 0.28 * f

      // Camera: close on the seal, then up over the letter as the card rises.
      const k = easeInOut(span(p, 0.0, 1.0))
      const breathe = Math.sin(time * 0.4) * 0.01
      camera.position.set(mix(0.55, 0, k) + breathe, mix(0.95, finalCam.y, k), mix(sealWorld.z + 1.3, finalCam.z, k))
      look.set(mix(sealWorld.x, 0, k), mix(0.14, 0.3, k), mix(sealWorld.z - 0.08, portrait ? 0.26 : 0.2, k))
      camera.up.set(0, 1, 0)
      camera.lookAt(look)
      void clamp01
    },
    dispose() {
      disposeScene(scene)
    },
  }
}
