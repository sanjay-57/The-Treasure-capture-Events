import * as THREE from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import type { Quality } from "../../madurai/timeline"
import {
  type VignetteWorld, type WorldCopy, canvas, disposeScene, easeInOut, frameOn, glowTexture, gold, grain, mix, monogramCard,
  normalMap, seeded, shadows, span, starTexture, studio, texture,
} from "../kit"

/*
 * SOLENNE: the golden arch.
 *
 * A quiet sandstone hall in the late afternoon. The low sun comes through an arched
 * window and lays an arch of light on the floor; as the guest scrolls, the sun sinks and
 * the patch of light walks across the stone until it finds the card lying there, and the
 * gilt frame catches and burns gold. Dust turns in the beam.
 *
 *   0.00–0.15  the hall in shade; the arch of light lies far off on the floor
 *   0.10–0.80  the light travels across the floor to the card
 *   0.70–1.00  the gilt frame ignites; a glint runs round it
 */

const WALL_Z = -1.5
const WIN = { x: -1.0, sill: 0.55, w: 0.95, h: 1.85 }
const CARD = new THREE.Vector3(0.35, 0.012, 0.55)
const CARD_W = 0.72
const CARD_H = 0.96

export function buildSolenne(gl: THREE.WebGLRenderer, quality: Quality, copy: WorldCopy): VignetteWorld {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color("#2b1a10")
  scene.fog = new THREE.Fog("#2b1a10", 5, 12)
  scene.environment = studio(gl)
  scene.environmentIntensity = 0.22

  scene.add(new THREE.HemisphereLight("#ffd2a0", "#2a160c", 0.55))
  const fill = new THREE.DirectionalLight("#ffc896", 0.35)
  fill.position.set(1.5, 2, 4)
  scene.add(fill)

  // The low sun, behind the wall: only what passes the window reaches the floor.
  const sun = new THREE.DirectionalLight("#ffbd6e", quality === "low" ? 1.4 : 7.5)
  shadows(gl, sun, quality, 9)
  scene.add(sun, sun.target)

  // Stone floor in large slabs.
  const slabs = canvas(1024, 1024, (g, w) => {
    const r = seeded(4)
    g.fillStyle = "#8d6a4c"
    g.fillRect(0, 0, w, w)
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        const v = 128 + (r() - 0.5) * 26
        g.fillStyle = `rgb(${v + 22},${v - 6},${v - 38})`
        g.fillRect(x * 256 + 3, y * 256 + 3, 250, 250)
      }
  })
  const floorMat = new THREE.MeshStandardMaterial({
    map: texture(slabs, { repeat: [3, 3] }), roughness: 0.62,
    normalMap: normalMap(grain(256, 9), 1.2, [9, 9]), normalScale: new THREE.Vector2(0.25, 0.25),
  })
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), floorMat)
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)

  // The wall, with the arched window cut through it.
  const shape = new THREE.Shape()
  shape.moveTo(-5, 0)
  shape.lineTo(5, 0)
  shape.lineTo(5, 4.6)
  shape.lineTo(-5, 4.6)
  shape.closePath()
  const archTop = WIN.sill + WIN.h - WIN.w / 2
  const hole = new THREE.Path()
  hole.moveTo(WIN.x - WIN.w / 2, WIN.sill)
  hole.lineTo(WIN.x + WIN.w / 2, WIN.sill)
  hole.lineTo(WIN.x + WIN.w / 2, archTop)
  hole.absarc(WIN.x, archTop, WIN.w / 2, 0, Math.PI, false)
  hole.lineTo(WIN.x - WIN.w / 2, WIN.sill)
  shape.holes.push(hole)
  const sandstone = new THREE.MeshStandardMaterial({
    color: "#b98a5e", roughness: 0.92,
    normalMap: normalMap(grain(256, 11), 2, [2, 2]), normalScale: new THREE.Vector2(0.5, 0.5),
  })
  const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.4, bevelEnabled: false, curveSegments: 32 }), sandstone)
  wall.position.z = WALL_Z - 0.4
  casts(wall)
  scene.add(wall)
  // A carved band along the arch, in a paler stone.
  const archLine = new THREE.Mesh(
    new THREE.TorusGeometry(WIN.w / 2 + 0.06, 0.035, 8, 48, Math.PI),
    new THREE.MeshStandardMaterial({ color: "#d6ae80", roughness: 0.8 }),
  )
  archLine.position.set(WIN.x, archTop, WALL_Z + 0.02)
  scene.add(archLine)

  // The card on the floor, in a gilt frame.
  const card = new THREE.Group()
  card.position.copy(CARD)
  card.rotation.y = -0.18
  scene.add(card)
  const paper = new THREE.Mesh(
    new THREE.PlaneGeometry(CARD_W, CARD_H),
    new THREE.MeshStandardMaterial({ map: monogramCard(copy.initials, { paper: "#f7ecdc", ink: "#3a2416", gold: "#b07a3a", frame: false }), roughness: 0.7 }),
  )
  paper.rotation.x = -Math.PI / 2
  paper.position.y = 0.006
  paper.receiveShadow = true
  card.add(paper)
  const gilt = gold("#e0a95a", 0.22)
  gilt.emissive = new THREE.Color("#ffb35c")
  gilt.emissiveIntensity = 0
  const bar = (w: number, d: number, x: number, z: number) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, 0.018, d, 2, 0.006), gilt)
    m.position.set(x, 0.009, z)
    m.castShadow = true
    card.add(m)
  }
  bar(CARD_W + 0.06, 0.03, 0, -CARD_H / 2)
  bar(CARD_W + 0.06, 0.03, 0, CARD_H / 2)
  bar(0.03, CARD_H, -CARD_W / 2, 0)
  bar(0.03, CARD_H, CARD_W / 2, 0)

  // The visible shaft of light: the window's outline swept down to the floor.
  const N = 48
  const outline: THREE.Vector3[] = []
  for (let i = 0; i <= N; i++) {
    const u = i / N
    // Up the right side, over the arch, down the left side.
    const sideH = archTop - WIN.sill
    const archLen = (Math.PI * WIN.w) / 2
    const total = sideH * 2 + archLen
    let d = u * total
    let x: number, y: number
    if (d < sideH) { x = WIN.x + WIN.w / 2; y = WIN.sill + d }
    else if ((d -= sideH) < archLen) { const a = d / (WIN.w / 2); x = WIN.x + Math.cos(a) * WIN.w / 2; y = archTop + Math.sin(a) * WIN.w / 2 }
    else { d -= archLen; x = WIN.x - WIN.w / 2; y = archTop - d }
    outline.push(new THREE.Vector3(x, y, WALL_Z))
  }
  const shaftGeo = new THREE.BufferGeometry()
  const shaftPos = new Float32Array(outline.length * 2 * 3)
  const shaftAlpha = new Float32Array(outline.length * 2)
  const idx: number[] = []
  for (let i = 0; i < outline.length; i++) {
    shaftAlpha[i * 2] = 1
    shaftAlpha[i * 2 + 1] = 0.15
    if (i < outline.length - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  shaftGeo.setAttribute("position", new THREE.BufferAttribute(shaftPos, 3))
  shaftGeo.setAttribute("alpha", new THREE.BufferAttribute(shaftAlpha, 1))
  shaftGeo.setIndex(idx)
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color("#ffc27a") }, strength: { value: 0.1 } },
    vertexShader: "attribute float alpha; varying float vA; void main(){ vA = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "uniform vec3 color; uniform float strength; varying float vA; void main(){ gl_FragColor = vec4(color * strength * vA, 1.0); }",
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  })
  const shaft = new THREE.Mesh(shaftGeo, shaftMat)
  shaft.frustumCulled = false
  scene.add(shaft)

  // Dust turning in the beam.
  const MOTES = quality === "low" ? 70 : 160
  const r = seeded(21)
  const seeds = Array.from({ length: MOTES }, () => [r(), r() - 0.5, r() - 0.5, r() * Math.PI * 2] as const)
  const moteGeo = new THREE.BufferGeometry()
  const motePos = new Float32Array(MOTES * 3)
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3))
  const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({
    map: glowTexture(0.3), color: "#ffd9a2", size: 0.03, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8,
  }))
  motes.frustumCulled = false
  scene.add(motes)

  const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), color: "#fff0c8", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }))
  scene.add(glint)

  const win = new THREE.Vector3(WIN.x, WIN.sill + WIN.h * 0.45, WALL_Z)
  const P0 = new THREE.Vector3(-1.9, 0, 0.1)
  const P1 = new THREE.Vector3(CARD.x, 0, CARD.z)
  const P = new THREE.Vector3()
  const dir = new THREE.Vector3()
  const look = new THREE.Vector3()
  const from = new THREE.Vector3()
  const tmp = new THREE.Vector3()

  return {
    scene,
    apply(p, camera, aspect, time) {
      // Where the patch of light lies; the sun sits behind the window on that line.
      const walk = easeInOut(span(p, 0.08, 0.8))
      P.lerpVectors(P0, P1, walk)
      dir.subVectors(win, P).normalize()
      sun.position.copy(win).addScaledVector(dir, 7)
      sun.target.position.copy(P)
      sun.target.updateMatrixWorld()

      // Sweep the window outline down along the light to the floor.
      for (let i = 0; i < outline.length; i++) {
        const q = outline[i]
        const t = q.y / Math.max(0.05, dir.y)
        shaftPos.set([q.x, q.y, q.z], i * 6)
        shaftPos.set([q.x - dir.x * t, 0.002, q.z - dir.z * t], i * 6 + 3)
      }
      shaftGeo.attributes.position.needsUpdate = true
      shaftMat.uniforms.strength.value = 0.07 + 0.05 * walk

      for (let i = 0; i < MOTES; i++) {
        const [u, a, b, ph] = seeds[i]
        tmp.lerpVectors(win, P, u)
        motePos[i * 3] = tmp.x + a * 0.8 + Math.sin(time * 0.3 + ph) * 0.06
        motePos[i * 3 + 1] = Math.max(0.03, tmp.y + b * 0.5 + Math.sin(time * 0.21 + ph * 2) * 0.05)
        motePos[i * 3 + 2] = tmp.z + b * 0.6 + Math.cos(time * 0.25 + ph) * 0.06
      }
      moteGeo.attributes.position.needsUpdate = true

      // The gilt frame burns once the light is on it.
      const lit = span(p, 0.68, 0.92)
      gilt.emissiveIntensity = lit * (0.3 + 0.06 * Math.sin(time * 2.2))
      const run = span(p, 0.84, 1)
      const perim = 2 * (CARD_W + CARD_H)
      let d = run * perim
      const local = new THREE.Vector3()
      if (d < CARD_W) local.set(-CARD_W / 2 + d, 0.02, -CARD_H / 2)
      else if ((d -= CARD_W) < CARD_H) local.set(CARD_W / 2, 0.02, -CARD_H / 2 + d)
      else if ((d -= CARD_H) < CARD_W) local.set(CARD_W / 2 - d, 0.02, CARD_H / 2)
      else local.set(-CARD_W / 2, 0.02, CARD_H / 2 - (d - CARD_W))
      card.updateWorldMatrix(true, false)
      glint.position.copy(local.applyMatrix4(card.matrixWorld))
      glint.scale.setScalar(0.22 + 0.06 * Math.sin(time * 3))
      glint.material.opacity = run > 0 && run < 1 ? 0.95 : run >= 1 ? 0.35 + 0.25 * Math.sin(time * 1.6) : 0

      // Camera: wide on the hall and the window, then down over the card.
      const k = easeInOut(p)
      look.set(mix(-0.5, CARD.x, k), mix(0.85, 0.05, k), mix(-0.4, CARD.z - 0.35, k))
      from.set(mix(0.45, 0.25, k), mix(0.42, 1.15, k), 1)
      frameOn(camera, aspect, look, mix(2.3, 1.15, k), from)
    },
    dispose() {
      disposeScene(scene)
    },
  }
}

function casts(o: THREE.Mesh) {
  o.castShadow = true
  o.receiveShadow = true
}
