import * as THREE from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import type { Quality } from "../../madurai/timeline"
import {
  type VignetteWorld, type WorldCopy, canvas, disposeScene, easeInOut, easeOut, frameOn, glowTexture, grain, mix,
  monogramCard, normalMap, shadows, span, studio, texture,
} from "../kit"

/*
 * PADAM: the instant photograph.
 *
 * A mint instant camera on a cream table, as at every wedding now. On a tap the shutter
 * button goes down, the flash fires, and a print slides out of the top; it drops onto the
 * table in front of the guest and, as instant prints do, develops out of murky brown into
 * the couple's monogram.
 *
 *   0.00–0.08  the button is pressed
 *   0.07–0.18  the flash
 *   0.16–0.40  the print slides out
 *   0.38–0.60  it falls and lands on the table
 *   0.50–1.00  it develops
 */

const BODY = { w: 1.0, h: 0.78, d: 0.5 }
const PRINT = { w: 0.54, h: 0.68 }

export function buildPadam(gl: THREE.WebGLRenderer, quality: Quality, copy: WorldCopy): VignetteWorld {
  const scene = new THREE.Scene()
  const bg = new THREE.Color("#e3eee6")
  scene.background = bg
  scene.fog = new THREE.Fog("#e3eee6", 9, 18)
  scene.environment = studio(gl)
  scene.environmentIntensity = 0.8

  const key = new THREE.SpotLight("#fff8ee", 16, 12, 0.6, 0.8, 1.3)
  key.position.set(-2, 3.6, 2.6)
  key.target.position.set(0, 0.3, 0.3)
  shadows(gl, key, quality)
  scene.add(key, key.target)
  scene.add(new THREE.HemisphereLight("#ffffff", "#c7d8cc", 1.0))
  const flashLight = new THREE.PointLight("#ffffff", 0, 6, 1.2)
  scene.add(flashLight)

  const table = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 12),
    new THREE.MeshStandardMaterial({ color: "#eadfc8", roughness: 0.85, normalMap: normalMap(grain(256, 6), 1, [10, 10]), normalScale: new THREE.Vector2(0.15, 0.15) }),
  )
  table.rotation.x = -Math.PI / 2
  table.receiveShadow = true
  scene.add(table)

  // The camera, turned a little to the guest.
  const cam = new THREE.Group()
  cam.position.set(0.15, 0, -0.55)
  cam.rotation.y = -0.32
  scene.add(cam)
  const mint = new THREE.MeshPhysicalMaterial({ color: "#9fd2bf", roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.3 })
  const cream = new THREE.MeshPhysicalMaterial({ color: "#f6f0e2", roughness: 0.5, clearcoat: 0.2 })
  const black = new THREE.MeshPhysicalMaterial({ color: "#1d1f1e", roughness: 0.35, clearcoat: 0.6 })
  const body = new THREE.Mesh(new RoundedBoxGeometry(BODY.w, BODY.h, BODY.d, 5, 0.1), mint)
  body.position.y = BODY.h / 2
  cam.add(body)
  // The cream face band and grip.
  const band = new THREE.Mesh(new RoundedBoxGeometry(BODY.w - 0.04, 0.2, 0.04, 3, 0.015), cream)
  band.position.set(0, BODY.h - 0.15, BODY.d / 2)
  cam.add(band)
  // The lens: barrel, rings and glass.
  const lens = new THREE.Group()
  lens.position.set(-0.06, BODY.h * 0.42, BODY.d / 2)
  cam.add(lens)
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.14, 64), cream)
  barrel.rotation.x = Math.PI / 2
  barrel.position.z = 0.07
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 12, 64), black)
  ring.position.z = 0.145
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 48, 24, 0, Math.PI * 2, 0, Math.PI / 4),
    new THREE.MeshPhysicalMaterial({ color: "#0d1418", roughness: 0.05, metalness: 0.2, clearcoat: 1, envMapIntensity: 2.2, iridescence: 0.6, iridescenceIOR: 1.6 }),
  )
  glass.rotation.x = Math.PI / 2
  glass.position.z = 0.02
  lens.add(barrel, ring, glass)
  // The flash window, the viewfinder, the shutter button.
  const flashMat = new THREE.MeshStandardMaterial({ color: "#e8eef0", emissive: "#ffffff", emissiveIntensity: 0, roughness: 0.2 })
  const flashWin = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.13, 0.03, 2, 0.01), flashMat)
  flashWin.position.set(0.3, BODY.h - 0.15, BODY.d / 2 + 0.03)
  const finder = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.09, 0.03, 2, 0.01), black)
  finder.position.set(-0.36, BODY.h - 0.15, BODY.d / 2 + 0.03)
  const button = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.05, 32), new THREE.MeshPhysicalMaterial({ color: "#e4563f", roughness: 0.35, clearcoat: 0.6 }))
  button.position.set(0.32, BODY.h + 0.02, 0.05)
  const slot = new THREE.Mesh(new THREE.BoxGeometry(PRINT.w + 0.04, 0.012, 0.04), black)
  slot.position.set(0, BODY.h + 0.002, -0.08)
  cam.add(flashWin, finder, button, slot)
  cam.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true } })

  const burst = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(0.25), color: "#ffffff", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }))
  scene.add(burst)

  // The print: a white frame, the image square set high, a wide foot.
  const print = new THREE.Group()
  scene.add(print)
  const frame = new THREE.Mesh(new RoundedBoxGeometry(PRINT.w, 0.008, PRINT.h, 2, 0.003), new THREE.MeshStandardMaterial({ color: "#fbfaf5", roughness: 0.6 }))
  frame.castShadow = true
  frame.receiveShadow = true
  print.add(frame)
  const photoMat = new THREE.MeshStandardMaterial({
    map: monogramCard(copy.initials, { paper: "#ead2b4", ink: "#24170f", gold: "#9c6630", w: 512, h: 512, frame: false }),
    color: "#2b2a24", roughness: 0.35,
  })
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(PRINT.w - 0.08, PRINT.w - 0.08), photoMat)
  photo.rotation.x = -Math.PI / 2
  photo.position.set(0, 0.0045, -(PRINT.h - PRINT.w) / 2 + 0.03)
  print.add(photo)
  // A soft wash over the image: the murk that clears as it develops.
  const murk = new THREE.Mesh(
    new THREE.PlaneGeometry(PRINT.w - 0.08, PRINT.w - 0.08),
    new THREE.MeshBasicMaterial({ map: texture(canvas(256, 256, (g, w) => {
      const r = g.createRadialGradient(w / 2, w / 2, w * 0.1, w / 2, w / 2, w * 0.7)
      r.addColorStop(0, "#5a4a3a")
      r.addColorStop(1, "#2a2420")
      g.fillStyle = r
      g.fillRect(0, 0, w, w)
    })), transparent: true, opacity: 1 }),
  )
  murk.rotation.x = -Math.PI / 2
  murk.position.copy(photo.position).y += 0.0008
  print.add(murk)

  const white = new THREE.Color("#ffffff")
  const dark = new THREE.Color("#2b2a24")
  const slotTop = new THREE.Vector3()
  const landed = new THREE.Vector3(-0.12, 0.004, 0.62)
  const look = new THREE.Vector3()
  const from = new THREE.Vector3()
  return {
    scene,
    apply(p, camera, aspect) {
      const press = span(p, 0, 0.05) * (1 - span(p, 0.1, 0.16))
      button.position.y = BODY.h + 0.02 - press * 0.03

      const flash = span(p, 0.07, 0.1) * (1 - span(p, 0.1, 0.2))
      flashMat.emissiveIntensity = flash * 6
      cam.updateWorldMatrix(true, true)
      burst.position.copy(flashWin.position).applyMatrix4(cam.matrixWorld).add(new THREE.Vector3(0, 0, 0.05))
      burst.scale.setScalar(0.3 + flash * 3.2)
      burst.material.opacity = flash
      flashLight.position.copy(burst.position)
      flashLight.intensity = flash * 30
      ;(scene.background as THREE.Color).copy(bg).lerp(white, flash * 0.7)

      // Out of the slot, then a short fall onto the table, turning to lie square to the guest.
      const out = easeOut(span(p, 0.16, 0.4))
      const fall = span(p, 0.38, 0.6)
      slotTop.set(0, BODY.h + 0.004 + out * PRINT.h * 0.55 - PRINT.h / 2, -0.08).applyMatrix4(cam.matrixWorld)
      print.visible = out > 0
      if (fall <= 0) {
        print.position.copy(slotTop)
        print.rotation.set(Math.PI / 2, -0.32, 0)
      } else {
        const f = easeInOut(fall)
        print.position.lerpVectors(slotTop, landed, f)
        print.position.y += Math.sin(f * Math.PI) * 0.35
        print.rotation.set(mix(Math.PI / 2, 0, f) + Math.sin(f * Math.PI) * 0.4, mix(-0.32, 0.12, f), Math.sin(f * Math.PI) * 0.25)
      }
      // Develops from murk into the picture.
      const dev = span(p, 0.5, 1)
      photoMat.color.copy(dark).lerp(white, dev)
      ;(murk.material as THREE.MeshBasicMaterial).opacity = 1 - span(p, 0.5, 0.92)

      const k = easeInOut(p)
      look.set(mix(0.05, -0.06, k), mix(0.5, 0.5, k), mix(-0.3, 0.3, k))
      from.set(mix(0.4, 0.05, k), mix(0.6, 1.35, k), 1)
      frameOn(camera, aspect, look, mix(1.15, 0.92, k), from)
    },
    dispose() {
      disposeScene(scene)
    },
  }
}
