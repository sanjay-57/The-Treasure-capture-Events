import * as THREE from "three"
import type { Quality } from "../madurai/timeline"
import { clamp01, mix, span } from "../madurai/timeline"
import { displayedAs } from "../cinema/post"
import { BEAT, COLOR, LENS_LANDED, PAGE_TURNS, PLACE, fillDistance, lensCamera } from "./story"
import { drawContain, drawCover, loadPhotos, paint, seeded, type Picture } from "./photos"

/*
 * "Love, Through the Lens": one world, built once and posed from story time alone, so any
 * scroll position can be jumped to and rewound. Nothing here keeps state between frames.
 *
 *   z ≈ 0      a 50 mm lens floating in a dark studio, its iris opening
 *   z ≈ −2.7   behind it, a focal-plane shutter; the flash fires as the camera passes
 *   z ≈ −14    the photograph, now a physical print, and more prints in the dark
 *   z −22…−62  a gallery of framed prints; at its end, the couple's photograph
 *   z ≈ −58    a plinth, where the strip of film folds into the album
 *
 * Every surface is geometry plus procedural texture. Words that depend on the invitation are
 * drawn at run time from its data (the album's last page); nothing is baked into an image.
 */

export interface LensCopy {
  names: [string, string]
  dateLine: string
  heading: string
  ta: boolean
  photos: string[]
}

export interface LensWorld {
  scene: THREE.Scene
  apply: (t: number, camera: THREE.PerspectiveCamera, aspect: number) => void
  dispose: () => void
}

const P = PLACE
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2)

// The filmstrip: each frame is a 1.5 × 1 photograph on a 1.62 × 1.44 strip of film.
const PW = 1.62
const PH = 1.44
const PHOTO_W = 1.5
const PHOTO_H = 1
// The album: the strip's frames, scaled down, become its pages.
const FOLD_SCALE = P.pageW / PW
const PAGE_W = P.pageW
const PAGE_D = PH * FOLD_SCALE
const COVER_T = 0.022
const BLOCK_H = 0.075
const COVER_W = PAGE_W + 0.035
const COVER_D = PAGE_D + 0.05
const STRIP_N = 9
const STRIP_HERO = 4

export function buildLens(gl: THREE.WebGLRenderer, quality: Quality, copy: LensCopy, invalidate: () => void): LensWorld {
  const hi = quality === "high"
  const lo = quality === "low"
  const anisotropy = Math.min(lo ? 4 : 8, gl.capabilities.getMaxAnisotropy())
  const scene = new THREE.Scene()
  const black = new THREE.Color(COLOR.black)
  const warmDark = new THREE.Color("#1c130c")
  const ivoryShown = displayedAs(COLOR.ivory)
  scene.background = black.clone()
  const fog = new THREE.FogExp2(black.clone(), 0.02)
  scene.fog = fog

  const textures: THREE.Texture[] = []
  const tex = (canvas: HTMLCanvasElement, srgb = true, repeat?: [number, number]) => {
    const t = new THREE.CanvasTexture(canvas)
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = anisotropy
    if (repeat) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.repeat.set(...repeat)
    }
    textures.push(t)
    return t
  }
  const canvas = (w: number, h: number) => {
    const c = document.createElement("canvas")
    c.width = Math.max(1, Math.round(w))
    c.height = Math.max(1, Math.round(h))
    return c
  }

  // ─── The studio's light, reflected in metal and glass ─────────────────────────
  // A dark room with three softboxes, rendered once into an environment map.
  const pmrem = new THREE.PMREMGenerator(gl)
  const envScene = new THREE.Scene()
  envScene.background = new THREE.Color(0x030304)
  const softbox = (w: number, h: number, pos: [number, number, number], power: number, tint = "#ffffff") => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(power), side: THREE.DoubleSide }))
    m.position.set(...pos)
    m.lookAt(0, 0, 0)
    envScene.add(m)
  }
  softbox(6, 3.5, [4, 6, 5], 7, "#fff3e6")
  softbox(0.9, 6, [-6, 1, 2], 4, "#eef2ff")
  softbox(2, 1, [-3, 2, -6], 3, "#ffe2bf")
  softbox(10, 10, [0, -6, 0], 0.08, "#4a3a2c")
  const envRT = pmrem.fromScene(envScene, 0.03)
  scene.environment = envRT.texture
  envScene.traverse(o => {
    const m = o as THREE.Mesh
    if (m.isMesh) {
      m.geometry.dispose()
      ;(m.material as THREE.Material).dispose()
    }
  })

  // ─── Lights. Few, and moved between chapters while dark rather than duplicated ─
  const hemi = new THREE.HemisphereLight("#3b3b42", "#0b0b0c", 0.3)
  scene.add(hemi)
  const key = new THREE.SpotLight("#fff1e2", 0, 0, 0.5, 0.8, 2)
  key.castShadow = !lo
  key.shadow.mapSize.setScalar(hi ? 2048 : 1024)
  key.shadow.bias = -0.0004
  key.shadow.normalBias = 0.01
  key.shadow.camera.near = 0.5
  key.shadow.camera.far = 14
  scene.add(key, key.target)
  const rim = new THREE.SpotLight("#d6defa", 0, 0, 0.55, 0.9, 2)
  scene.add(rim, rim.target)
  const flash = new THREE.PointLight("#f4f7ff", 0, 0, 2)
  scene.add(flash)


  // ─── Shared surfaces ──────────────────────────────────────────────────────────
  /** Fine wear: a roughness map of faint mottling and a few hairline scratches. */
  const wear = (() => {
    const c = canvas(512, 512)
    const x = c.getContext("2d")!
    const rnd = seeded(31)
    x.fillStyle = "rgb(0,120,0)"
    x.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 900; i++) {
      const g = 100 + rnd() * 50
      x.fillStyle = `rgba(0,${g | 0},0,0.25)`
      x.beginPath()
      x.arc(rnd() * 512, rnd() * 512, 2 + rnd() * 10, 0, Math.PI * 2)
      x.fill()
    }
    x.strokeStyle = "rgba(0,70,0,0.5)"
    x.lineWidth = 0.6
    for (let i = 0; i < 30; i++) {
      const a = rnd() * Math.PI
      const sx = rnd() * 512
      const sy = rnd() * 512
      const l = 20 + rnd() * 90
      x.beginPath()
      x.moveTo(sx, sy)
      x.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l)
      x.stroke()
    }
    return tex(c, false, [3, 2])
  })()

  // ─── 1. The lens ──────────────────────────────────────────────────────────────
  const lens = new THREE.Group()
  scene.add(lens)
  const toZ = (g: THREE.BufferGeometry) => g.rotateX(Math.PI / 2)
  const lathe = (pts: [number, number][], segs = 128) => toZ(new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), segs))

  const anodised = new THREE.MeshPhysicalMaterial({ color: "#151517", metalness: 0.6, roughness: 0.42, roughnessMap: wear, clearcoat: 0.25, clearcoatRoughness: 0.35, side: THREE.DoubleSide })
  const rubber = new THREE.MeshStandardMaterial({ color: "#0e0e0f", roughness: 0.82, metalness: 0 })
  const silver = new THREE.MeshPhysicalMaterial({ color: COLOR.silver, metalness: 1, roughness: 0.26, anisotropy: 0.7, side: THREE.DoubleSide })
  const chrome = new THREE.MeshStandardMaterial({ color: "#d9d9d9", metalness: 1, roughness: 0.12, side: THREE.DoubleSide })
  const matteBlack = new THREE.MeshStandardMaterial({ color: "#060607", roughness: 0.95, metalness: 0, side: THREE.DoubleSide })
  // Retaining rings and baffles: blackened but satin, so their edges catch the studio as the camera passes.
  const satinRing = new THREE.MeshStandardMaterial({ color: "#121214", roughness: 0.4, metalness: 0.6, envMapIntensity: 2.2, side: THREE.DoubleSide })

  // Barrel: front lip, front barrel, a recess under the grip, the scale band, the aperture ring, the taper.
  lens.add(new THREE.Mesh(lathe([
    [0.965, 0.12], [1.1, 0.12], [1.13, 0.095], [1.13, -0.21], [1.1, -0.235], [1.1, -0.885], [1.115, -0.9],
    [1.08, -0.97], [1.08, -1.33], [1.06, -1.36], [1.055, -1.78], [1.0, -1.83], [0.935, -2.04], [0.925, -2.12],
  ]), anodised))
  // Interior: a black tube with light baffles, narrowing to the rear opening.
  const inner: [number, number][] = []
  for (let i = 0; i <= 16; i++) {
    const z = 0.1 - (i / 16) * 2.4
    const r = mix(0.965, 0.66, i / 16)
    inner.push([r, z], [r - 0.035, z - 0.04], [r, z - 0.075])
  }
  lens.add(new THREE.Mesh(lathe(inner, 96), satinRing))
  // Ribbed rubber focus grip.
  {
    const g = new THREE.CylinderGeometry(1, 1, 0.6, lo ? 360 : 720, 1, true)
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i))
      const r = 1.132 + 0.014 * Math.max(0, Math.cos(a * 96)) ** 0.6
      p.setX(i, Math.cos(a) * r)
      p.setZ(i, Math.sin(a) * r)
    }
    g.computeVertexNormals()
    toZ(g)
    const grip = new THREE.Mesh(g, rubber)
    grip.position.z = -0.56
    lens.add(grip)
    for (const z of [-0.26, -0.86]) {
      const cap = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.146, 128), rubber)
      cap.position.z = z
      lens.add(cap)
    }
  }
  // Fine knurling on the aperture ring.
  {
    const g = new THREE.CylinderGeometry(1, 1, 0.34, lo ? 480 : 960, 1, true)
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i))
      const r = 1.062 + 0.005 * Math.abs(Math.sin(a * 160))
      p.setX(i, Math.cos(a) * r)
      p.setZ(i, Math.sin(a) * r)
    }
    g.computeVertexNormals()
    toZ(g)
    const knurl = new THREE.Mesh(g, anodised)
    knurl.position.z = -1.57
    lens.add(knurl)
  }
  // Brushed silver ring and the chrome bayonet mount.
  {
    const ring = new THREE.Mesh(toZ(new THREE.CylinderGeometry(1.126, 1.126, 0.05, 160, 1, true)), silver)
    ring.position.z = -0.93
    lens.add(ring)
    lens.add(new THREE.Mesh(lathe([[0.92, -2.12], [0.92, -2.3], [0.86, -2.33], [0.7, -2.33], [0.68, -2.3]], 96), chrome))
  }
  // The distance scale: engraved figures and ticks, filled with paint.
  {
    const c = canvas(2048, 160)
    const x = c.getContext("2d")!
    x.fillStyle = "#151517"
    x.fillRect(0, 0, 2048, 160)
    const marks = ["∞", "10", "5", "3", "2", "1.5", "1.2", "1", "0.8", "0.7", "0.6", "0.5", "0.45"]
    x.textAlign = "center"
    x.font = "600 34px 'Helvetica Neue', Arial, sans-serif"
    marks.forEach((m, i) => {
      const px = 380 + i * 100
      x.fillStyle = i === 0 ? "#D6C1A0" : "#d7d3cb"
      x.fillText(m, px, 70)
      x.fillRect(px - 1.5, 92, 3, 26)
    })
    x.fillStyle = "#d7d3cb"
    x.font = "500 26px 'Helvetica Neue', Arial, sans-serif"
    x.fillText("m", 380 + marks.length * 100, 70)
    for (let i = 0; i < 120; i++) x.fillRect(380 + i * 10.8, 108, 1.2, i % 5 ? 10 : 18)
    const band = new THREE.Mesh(toZ(new THREE.CylinderGeometry(1.082, 1.082, 0.34, 160, 1, true)), new THREE.MeshStandardMaterial({ map: tex(c), metalness: 0.5, roughness: 0.4, roughnessMap: wear }))
    band.position.z = -1.15
    band.rotation.z = Math.PI * 0.62
    lens.add(band)
  }
  // The front ring, lettered around the glass.
  {
    const c = canvas(1024, 1024)
    const x = c.getContext("2d")!
    x.fillStyle = "#131315"
    x.fillRect(0, 0, 1024, 1024)
    const arc = (text: string, radius: number, start: number, dir: 1 | -1, size: number, color: string) => {
      x.save()
      x.translate(512, 512)
      x.font = `500 ${size}px 'Helvetica Neue', Arial, sans-serif`
      x.fillStyle = color
      x.textAlign = "center"
      let a = start
      for (const ch of text) {
        const w = x.measureText(ch).width + size * 0.12
        a += (dir * w) / 2 / radius
        x.save()
        x.rotate(a)
        x.translate(0, -dir * radius)
        if (dir < 0) x.rotate(Math.PI)
        x.fillText(ch, 0, size * 0.35)
        x.restore()
        a += (dir * w) / 2 / radius
      }
      x.restore()
    }
    arc("TREASURE CAPTURE  OPTIC  1:1.2   f = 50 mm", 468, -1.45, 1, 30, "#e2ded6")
    arc("LOVE · THROUGH · THE · LENS   ø72", 468, Math.PI * 0.62, -1, 26, "#D6C1A0")
    x.strokeStyle = "rgba(214,193,160,0.55)"
    x.lineWidth = 2
    x.beginPath()
    x.arc(512, 512, 503, 0, Math.PI * 2)
    x.stroke()
    const face = new THREE.Mesh(new THREE.RingGeometry(0.955, 1.1, 160, 1), new THREE.MeshStandardMaterial({ map: tex(c), metalness: 0.45, roughness: 0.38 }))
    face.position.z = 0.121
    lens.add(face)
  }

  // Glass: coated elements, held in blackened retaining rings.
  const glass = lo
    ? new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.04, metalness: 0, transparent: true, opacity: 0.2, envMapIntensity: 2.2, depthWrite: false, side: THREE.DoubleSide })
    : new THREE.MeshPhysicalMaterial({
        color: "#ffffff",
        roughness: 0.05,
        metalness: 0,
        transmission: 1,
        thickness: 0.35,
        ior: 1.58,
        attenuationColor: new THREE.Color("#eef6ee"),
        attenuationDistance: 4,
        iridescence: 0.4,
        iridescenceIOR: 1.32,
        iridescenceThicknessRange: [260, 420],
        envMapIntensity: 1.7,
        specularIntensity: 1,
        side: THREE.DoubleSide,
      })
  const tubeR = (z: number) => mix(0.965, 0.66, clamp01((0.1 - z) / 2.4))
  const element = (radius: number, sag: number, z: number, facing: 1 | -1) => {
    const R = (radius * radius + sag * sag) / (2 * sag)
    const g = new THREE.SphereGeometry(R, lo ? 64 : 96, 24, 0, Math.PI * 2, 0, Math.asin(radius / R))
    toZ(g)
    const m = new THREE.Mesh(g, glass)
    m.scale.z = facing
    m.position.z = z - facing * (R - sag)
    lens.add(m)
    const holder = new THREE.Mesh(new THREE.RingGeometry(radius - 0.02, tubeR(z) + 0.01, 96), satinRing)
    holder.position.z = z - facing * 0.01
    lens.add(holder)
  }
  element(0.95, 0.17, 0.06, 1)
  element(0.86, 0.1, -0.36, 1)
  element(0.72, 0.08, -1.26, -1)
  element(0.62, 0.1, -2.02, -1)

  lens.traverse(o => {
    const m = o as THREE.Mesh
    if (m.isMesh && m.material !== glass) m.castShadow = true
  })

  // The iris: nine curved blades on a common ring. Each blade's straight inner edge sits at
  // the aperture's apothem; the blades lean back on a slant, so they overlap in a pinwheel.
  const IRIS_R = 0.8
  const irisGroup = new THREE.Group()
  irisGroup.position.z = P.irisZ
  lens.add(irisGroup)
  const irisInverse = { value: new THREE.Matrix4() }
  // Satin blades with a faint fill of their own: inside a barrel no studio light reaches them.
  const bladeMat = new THREE.MeshStandardMaterial({ color: "#5d5c62", metalness: 0.35, roughness: 0.36, envMapIntensity: 1.8, emissive: "#2b2a2e", emissiveIntensity: 1, side: THREE.DoubleSide })
  bladeMat.onBeforeCompile = s => {
    s.uniforms.uIrisInverse = irisInverse
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform mat4 uIrisInverse;\nvarying vec2 vIris;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvIris = (uIrisInverse * modelMatrix * vec4(transformed, 1.0)).xy;")
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vIris;")
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (length(vIris) > 0.93) discard;")
  }
  const blades: THREE.Mesh[] = []
  {
    const shape = new THREE.Shape()
    shape.moveTo(-1.6, 0)
    shape.lineTo(1.6, 0)
    shape.quadraticCurveTo(1.7, 0.9, 0.6, 1.9)
    shape.lineTo(-1.6, 1.9)
    shape.closePath()
    const g = new THREE.ShapeGeometry(shape, 16)
    const p = g.attributes.position as THREE.BufferAttribute
    // Lean back and along: the slant that stacks the blades into a pinwheel.
    for (let i = 0; i < p.count; i++) p.setZ(i, -(p.getY(i) * 0.055 + (p.getX(i) + 1.6) * 0.028))
    g.computeVertexNormals()
    for (let i = 0; i < 9; i++) {
      const b = new THREE.Mesh(g, bladeMat)
      irisGroup.add(b)
      blades.push(b)
    }
    const housing = new THREE.Mesh(new THREE.RingGeometry(IRIS_R, tubeR(P.irisZ) + 0.01, 128), matteBlack)
    housing.position.z = 0.012
    irisGroup.add(housing)
  }
  const setIris = (open: number) => {
    const r = mix(0.11, IRIS_R + 0.01, open)
    const turn = open * 0.42
    blades.forEach((b, i) => {
      const a = (i / 9) * Math.PI * 2 + turn
      // Local y points outward along the blade's normal; its inner edge lies at distance r.
      b.rotation.set(0, 0, a - Math.PI / 2)
      b.position.set(Math.cos(a) * r, Math.sin(a) * r, 0)
    })
  }

  // A darkroom safelight glowing far off in the studio: the only colour in the dark.
  const safelight = new THREE.Mesh(new THREE.SphereGeometry(0.09, 24, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.5, 0.25) }))
  safelight.position.set(-7.5, 2.1, -9)
  scene.add(safelight)

  // ─── 2. The shutter ───────────────────────────────────────────────────────────
  const shutter = new THREE.Group()
  shutter.position.z = P.shutterZ
  scene.add(shutter)
  {
    const plate = new THREE.Shape()
    plate.moveTo(-1.3, -1)
    plate.lineTo(1.3, -1)
    plate.lineTo(1.3, 1)
    plate.lineTo(-1.3, 1)
    plate.closePath()
    const hole = new THREE.Path()
    hole.moveTo(-0.76, -0.51)
    hole.lineTo(-0.76, 0.51)
    hole.lineTo(0.76, 0.51)
    hole.lineTo(0.76, -0.51)
    hole.closePath()
    plate.holes.push(hole)
    shutter.add(new THREE.Mesh(new THREE.ExtrudeGeometry(plate, { depth: 0.03, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: "#1a1a1c", metalness: 0.75, roughness: 0.38, roughnessMap: wear })))
  }
  const slatMat = new THREE.MeshStandardMaterial({ color: "#0c0c0d", metalness: 0.55, roughness: 0.5 })
  const slatGeo = new THREE.BoxGeometry(1.64, 0.28, 0.006)
  const first: THREE.Mesh[] = []
  const second: THREE.Mesh[] = []
  for (let i = 0; i < 4; i++) {
    const a = new THREE.Mesh(slatGeo, slatMat)
    const b = new THREE.Mesh(slatGeo, slatMat)
    shutter.add(a, b)
    first.push(a)
    second.push(b)
    b.position.set(0, 0.66 + i * 0.035, -0.03 - i * 0.008)
  }

  // ─── The flash: a burst in front of the lens, and the light it throws ─────────
  const flashVeil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, fog: false }))
  flashVeil.renderOrder = 999
  flashVeil.frustumCulled = false
  scene.add(flashVeil)

  // ─── Pictures ─────────────────────────────────────────────────────────────────
  const PIC_W = lo ? 512 : 768
  const painted = new Map<number, HTMLCanvasElement>()
  let own: HTMLImageElement[] = []
  const pic = (i: number): Picture => {
    if (own[i]) return own[i]
    const k = i === 0 ? 1 : i === 1 ? 0 : i
    let c = painted.get(k)
    if (!c) {
      c = paint(k, PIC_W, Math.round(PIC_W / 1.5))
      painted.set(k, c)
    }
    return c
  }
  /** Everything drawn from the pictures, redrawn once the couple's photos arrive. */
  const redraws: (() => void)[] = []
  const drawn = (w: number, h: number, draw: (x: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const c = canvas(w, h)
    const x = c.getContext("2d")!
    const t = tex(c)
    const run = () => {
      x.clearRect(0, 0, w, h)
      draw(x, w, h)
      t.needsUpdate = true
    }
    run()
    redraws.push(run)
    return t
  }

  // ─── 3. Prints ────────────────────────────────────────────────────────────────
  /** Paper on its back: the studio's name, repeated faintly, as photo labs print it. */
  const backprint = (() => {
    const c = canvas(512, 512)
    const x = c.getContext("2d")!
    x.fillStyle = "#efebe3"
    x.fillRect(0, 0, 512, 512)
    x.fillStyle = "rgba(120,110,96,0.22)"
    x.font = "italic 500 22px Georgia, serif"
    x.save()
    x.rotate(-0.35)
    for (let r = -6; r < 16; r++) for (let k = -2; k < 4; k++) x.fillText("The Treasure Captures Events", k * 300 + (r % 2) * 150, r * 46)
    x.restore()
    return tex(c, true, [1, 1])
  })()
  const paperMat = new THREE.MeshStandardMaterial({ color: "#f3efe7", roughness: 0.85 })
  const backMat = new THREE.MeshStandardMaterial({ map: backprint, roughness: 0.88 })
  /** A unit print, scaled to size: a thin card with a slight bow and curled edges. */
  const printGeo = (() => {
    const g = new THREE.BoxGeometry(1, 1, 0.006, 28, 20, 1)
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) * 2
      const y = p.getY(i) * 2
      p.setZ(i, p.getZ(i) + 0.035 * x * x + 0.012 * y * y * y)
    }
    g.computeVertexNormals()
    return g
  })()
  type Print = { mesh: THREE.Mesh; face: THREE.MeshPhysicalMaterial; w: number; h: number }
  const makePrint = (picIndex: number, longSide: number, portrait: boolean | "auto"): Print => {
    const face = new THREE.MeshPhysicalMaterial({ roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.28, emissive: "#ffffff", emissiveIntensity: 0 })
    const mesh = new THREE.Mesh(printGeo, [paperMat, paperMat, paperMat, paperMat, face, backMat])
    const pr: Print = { mesh, face, w: 1, h: 1 }
    const resolution = lo ? 640 : 1024
    let tex0: THREE.CanvasTexture | null = null
    const run = () => {
      const p = pic(picIndex)
      const s = p instanceof HTMLImageElement ? { w: p.naturalWidth, h: p.naturalHeight } : { w: p.width, h: p.height }
      const tall = portrait === "auto" ? s.h > s.w : portrait
      const aspect = portrait === "auto" ? s.w / s.h : tall ? 2 / 3 : 3 / 2
      pr.w = aspect >= 1 ? longSide : longSide * aspect
      pr.h = aspect >= 1 ? longSide / aspect : longSide
      mesh.scale.set(pr.w, pr.h, 1)
      const cw = aspect >= 1 ? resolution : Math.round(resolution * aspect)
      const ch = aspect >= 1 ? Math.round(resolution / aspect) : resolution
      const c = (tex0?.image as HTMLCanvasElement | undefined) ?? canvas(cw, ch)
      c.width = cw
      c.height = ch
      const x = c.getContext("2d")!
      x.fillStyle = "#f6f3ec"
      x.fillRect(0, 0, cw, ch)
      const b = Math.round(Math.min(cw, ch) * 0.045)
      drawCover(x, p, b, b, cw - 2 * b, ch - 2 * b)
      if (!tex0) {
        tex0 = tex(c)
        face.map = tex0
        face.needsUpdate = true
      } else {
        tex0.dispose()
        tex0.needsUpdate = true
      }
    }
    run()
    redraws.push(run)
    return pr
  }
  const hero = makePrint(0, 1.5, "auto")
  scene.add(hero.mesh)
  hero.mesh.castShadow = true

  const SCATTER: { pic: number; size: number; portrait: boolean; pos: [number, number, number]; rot: [number, number, number] }[] = [
    { pic: 2, size: 1.1, portrait: false, pos: [-3.3, 1.2, -17.5], rot: [0.05, 0.35, 0.06] },
    { pic: 3, size: 1.2, portrait: true, pos: [2.9, -0.5, -18.6], rot: [-0.04, -0.4, -0.05] },
    { pic: 4, size: 1.0, portrait: false, pos: [-2.1, -1.15, -20.4], rot: [-0.25, 0.2, 0.08] },
    { pic: 5, size: 1.3, portrait: false, pos: [3.7, 1.5, -21.6], rot: [0.08, -0.3, -0.04] },
    { pic: 6, size: 0.95, portrait: true, pos: [-4.6, -0.1, -15.2], rot: [0.02, 0.6, -0.03] },
    { pic: 7, size: 0.9, portrait: false, pos: [1.9, 1.9, -16.4], rot: [0.12, -0.15, 0.1] },
    { pic: 1, size: 1.1, portrait: true, pos: [-0.9, 2.3, -23.5], rot: [0.1, 0.1, -0.06] },
    { pic: 2, size: 0.85, portrait: false, pos: [5.0, 0.2, -15.6], rot: [0, -0.7, 0.05] },
    { pic: 4, size: 1.0, portrait: true, pos: [-2.9, 2.1, -25.5], rot: [0.06, 0.25, 0.04] },
  ]
  const scattered = SCATTER.map(s => {
    const pr = makePrint(s.pic, s.size, s.portrait)
    scene.add(pr.mesh)
    return pr
  })

  // ─── Floor: polished dark concrete, continuous from the studio to the gallery ─
  {
    const c = canvas(512, 512)
    const x = c.getContext("2d")!
    const rnd = seeded(77)
    x.fillStyle = "#121213"
    x.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 1600; i++) {
      const v = 14 + rnd() * 16
      x.fillStyle = `rgba(${v},${v},${v + 1},0.35)`
      x.beginPath()
      x.arc(rnd() * 512, rnd() * 512, 3 + rnd() * 24, 0, Math.PI * 2)
      x.fill()
    }
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 100),
      new THREE.MeshPhysicalMaterial({ map: tex(c, true, [8, 20]), roughness: 0.5, roughnessMap: wear, clearcoat: 0.35, clearcoatRoughness: 0.3, metalness: 0, envMapIntensity: 0.12, specularIntensity: 0.45 }),
    )
    floor.rotation.x = -Math.PI / 2
    floor.position.set(0, P.floorY, -36)
    floor.receiveShadow = true
    scene.add(floor)
  }

  // ─── 4. The gallery ───────────────────────────────────────────────────────────
  const gallery = new THREE.Group()
  scene.add(gallery)
  const wallMat = (() => {
    const c = canvas(256, 256)
    const x = c.getContext("2d")!
    const rnd = seeded(5)
    x.fillStyle = "#808080"
    x.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 2400; i++) {
      const v = 110 + rnd() * 40
      x.fillStyle = `rgba(${v},${v},${v},0.3)`
      x.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 3, 1 + rnd() * 3)
    }
    return new THREE.MeshStandardMaterial({ color: "#1d1c1d", roughness: 0.9, bumpMap: tex(c, false, [12, 3]), bumpScale: 0.6 })
  })()
  const H = P.galleryCeiling - P.floorY
  const LEN = P.galleryEntrance - P.galleryEnd
  const zMid = (P.galleryEntrance + P.galleryEnd) / 2
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.2, H, LEN), wallMat)
    wall.position.set(side * (P.galleryHalf + 0.1), P.floorY + H / 2, zMid)
    wall.receiveShadow = true
    gallery.add(wall)
    const skirting = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, LEN), new THREE.MeshStandardMaterial({ color: "#0b0b0c", roughness: 0.5 }))
    skirting.position.set(side * (P.galleryHalf - 0.015), P.floorY + 0.06, zMid)
    gallery.add(skirting)
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, LEN), new THREE.MeshStandardMaterial({ color: "#0d0d0e", metalness: 0.6, roughness: 0.4 }))
    rail.position.set(side * 1.5, P.galleryCeiling - 0.06, zMid)
    gallery.add(rail)
  }
  const endWall = new THREE.Mesh(new THREE.BoxGeometry(P.galleryHalf * 2 + 0.4, H, 0.2), wallMat)
  endWall.position.set(0, P.floorY + H / 2, P.galleryEnd - 0.1)
  endWall.receiveShadow = true
  gallery.add(endWall)
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(P.galleryHalf * 2, LEN), new THREE.MeshStandardMaterial({ color: "#09090a", roughness: 1 }))
  ceiling.rotation.x = Math.PI / 2
  ceiling.position.set(0, P.galleryCeiling, zMid)
  gallery.add(ceiling)

  /** A framed print: moulding, a bevelled white mat with the photograph, and glass. */
  type Frame = { group: THREE.Group; photoCentre: THREE.Vector3; parts: THREE.Object3D[] }
  const satinBlack = new THREE.MeshPhysicalMaterial({ color: "#121213", roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3 })
  const bronze = new THREE.MeshStandardMaterial({ color: COLOR.bronze, metalness: 0.85, roughness: 0.34, roughnessMap: wear })
  const frameGlass = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.04, metalness: 0, transparent: true, opacity: 0.1, envMapIntensity: 3, depthWrite: false })
  const makeFrame = (picIndex: number, w: number, h: number, margin: number, moulding: THREE.Material, pos: THREE.Vector3, rotY: number): Frame => {
    const group = new THREE.Group()
    group.position.copy(pos)
    group.rotation.y = rotY
    const mw = w + margin * 2
    const mh = h + margin * 2
    const scale = (lo ? 340 : 520) / Math.max(mw, mh)
    const map = drawn(mw * scale, mh * scale, (x, cw, ch) => {
      x.fillStyle = "#f2eee6"
      x.fillRect(0, 0, cw, ch)
      const px = margin * scale
      const bevel = Math.max(2, scale * 0.008)
      // The bevel's bright cut edge, catching the light.
      x.fillStyle = "#fbf9f4"
      x.fillRect(px - bevel, px - bevel, w * scale + bevel * 2, h * scale + bevel * 2)
      drawCover(x, pic(picIndex), px, px, w * scale, h * scale)
    })
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), new THREE.MeshStandardMaterial({ map, roughness: 0.78 }))
    mat.receiveShadow = true
    group.add(mat)
    const fw = 0.075
    const depth = 0.06
    const bars: [number, number, number, number][] = [
      [0, mh / 2 + fw / 2, mw + fw * 2, fw],
      [0, -mh / 2 - fw / 2, mw + fw * 2, fw],
      [mw / 2 + fw / 2, 0, fw, mh],
      [-mw / 2 - fw / 2, 0, fw, mh],
    ]
    const parts: THREE.Object3D[] = [mat]
    for (const [x, y, bw, bh] of bars) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, depth), moulding)
      bar.position.set(x, y, depth / 2 - 0.01)
      bar.castShadow = true
      group.add(bar)
      parts.push(bar)
    }
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), frameGlass)
    pane.position.z = depth - 0.015
    group.add(pane)
    parts.push(pane)
    gallery.add(group)
    return { group, photoCentre: pos.clone(), parts }
  }
  const SIDE_FRAMES: { pic: number; w: number; h: number; side: -1 | 1; z: number }[] = [
    { pic: 3, w: 1.2, h: 0.8, side: -1, z: -30 },
    { pic: 6, w: 0.72, h: 1.04, side: 1, z: -33.5 },
    { pic: 5, w: 0.76, h: 1.08, side: -1, z: -40 },
    { pic: 2, w: 1.26, h: 0.84, side: 1, z: -43.5 },
    { pic: 7, w: 1.2, h: 0.8, side: -1, z: -50 },
    { pic: 4, w: 0.74, h: 1.06, side: 1, z: -52.5 },
  ]
  SIDE_FRAMES.forEach(f => void makeFrame(f.pic, f.w, f.h, 0.17, satinBlack, new THREE.Vector3(f.side * (P.galleryHalf - 0.005), P.heroY, f.z), -f.side * (Math.PI / 2)))
  const endFrame = makeFrame(0, P.heroW, P.heroH, 0.22, bronze, new THREE.Vector3(0, P.heroY, P.galleryEnd + 0.005), 0)

  // Track spotlights, one per frame, with the faint beam that dust in the air would show.
  const spots: THREE.SpotLight[] = []
  const beams: THREE.ShaderMaterial[] = []
  const fixtures: THREE.MeshBasicMaterial[] = []
  const beamShader = {
    vertexShader: /* glsl */ `
      uniform float uHeight;
      varying float vAlong;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vAlong = clamp((uHeight * 0.5 - position.y) / uHeight, 0.0, 1.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uStrength;
      uniform vec3 uColor;
      varying float vAlong;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        // Guarded throughout: one NaN here would be smeared over the whole frame by the bloom.
        vec3 n = vN / max(length(vN), 1e-4);
        vec3 v = vV / max(length(vV), 1e-4);
        float facing = clamp(abs(dot(n, v)), 0.0, 1.0);
        float along = clamp(vAlong, 0.0, 1.0);
        float edge = facing * facing * sqrt(facing);
        float fall = smoothstep(0.0, 0.08, along) * (1.0 - along) * sqrt(1.0 - along + 1e-4);
        vec3 c = uColor * (edge * fall * uStrength);
        gl_FragColor = vec4(c == c ? c : vec3(0.0), 1.0);
      }`,
  }
  const addSpot = (from: THREE.Vector3, to: THREE.Vector3, angle: number) => {
    const s = new THREE.SpotLight("#fff2e0", 0, 0, angle, 0.55, 2)
    s.position.copy(from)
    s.target.position.copy(to)
    scene.add(s, s.target)
    spots.push(s)
    // Fixture: a short black can, its lens glowing when lit.
    const dir = to.clone().sub(from).normalize()
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.2, 20), satinBlack)
    can.position.copy(from)
    can.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir)
    gallery.add(can)
    const glowMat = new THREE.MeshBasicMaterial({ color: "#000000" })
    const lensDisc = new THREE.Mesh(new THREE.CircleGeometry(0.055, 20), glowMat)
    lensDisc.position.copy(from).addScaledVector(dir, 0.101)
    lensDisc.lookAt(from.clone().addScaledVector(dir, 2))
    gallery.add(lensDisc)
    fixtures.push(glowMat)
    if (lo) return
    const len = from.distanceTo(to)
    const radius = Math.tan(angle) * len * 0.85
    const m = new THREE.ShaderMaterial({
      ...beamShader,
      uniforms: { uHeight: { value: len }, uStrength: { value: 0 }, uColor: { value: new THREE.Color("#ffe6c4") } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
    const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, len, 40, 1, true), m)
    cone.position.copy(from).add(to).multiplyScalar(0.5)
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), from.clone().sub(to).normalize())
    gallery.add(cone)
    beams.push(m)
  }
  for (const f of SIDE_FRAMES) addSpot(new THREE.Vector3(f.side * 1.5, P.galleryCeiling - 0.16, f.z + 0.9), new THREE.Vector3(f.side * P.galleryHalf, P.heroY, f.z), 0.34)
  addSpot(new THREE.Vector3(0, P.galleryCeiling - 0.16, P.galleryEnd + 3.3), new THREE.Vector3(0, P.heroY, P.galleryEnd), 0.36)

  // ─── 5. The filmstrip ─────────────────────────────────────────────────────────
  // A horseshoe through the gallery's end: the couple's frame at its centre, on the end wall,
  // the strip running out to either side and rising as it comes forward.
  const curve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-3.0, 1.75, -56.2),
      new THREE.Vector3(-3.05, 0.95, -59.9),
      new THREE.Vector3(-1.75, 0.3, -61.8),
      new THREE.Vector3(0, P.heroY, P.galleryEnd + 0.012),
      new THREE.Vector3(1.75, 0.3, -61.8),
      new THREE.Vector3(3.05, 0.95, -59.9),
      new THREE.Vector3(3.0, 1.75, -56.2),
    ],
    false,
    "centripetal",
  )
  const curveLen = curve.getLength()
  const perforations = (x: CanvasRenderingContext2D, cw: number, ch: number, k: number, number: number) => {
    // Clear base film between the perforations, then holes cut right through.
    x.fillStyle = "#16100b"
    x.fillRect(0, 0, cw, ch)
    const margin = 0.22 * k
    const holeW = 0.075 * k
    const holeH = 0.1 * k
    const pitch = PW / 8
    x.save()
    x.globalCompositeOperation = "destination-out"
    for (let i = 0; i < 8; i++) {
      for (const y of [margin * 0.42, ch - margin * 0.42]) {
        const cx = (i + 0.5) * pitch * k
        x.beginPath()
        x.roundRect(cx - holeW / 2, y - holeH / 2, holeW, holeH, holeW * 0.22)
        x.fill()
      }
    }
    x.restore()
    x.fillStyle = "#c98f45"
    x.font = `600 ${Math.round(0.045 * k)}px 'Helvetica Neue', Arial, sans-serif`
    x.fillText(`TTC 400`, 0.08 * k, ch - margin * 0.08)
    x.fillText(`${number}  ▸ ${number}A`, cw - 0.42 * k, ch - margin * 0.08)
    x.fillText(`${number}`, cw * 0.5, margin * 0.9)
  }
  type Panel = { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; u: { uPaper: { value: number } }; ribbonPos: THREE.Vector3; ribbonQuat: THREE.Quaternion }
  const STRIP_PICS = [5, 2, 7, 3, 0, 6, 1, 4, 3]
  const panelGeo = new THREE.PlaneGeometry(PW, PH)
  const paperColor = new THREE.Color(COLOR.ivory).convertSRGBToLinear()
  const panels: Panel[] = STRIP_PICS.map((picIndex, i) => {
    const k = lo ? 360 : 560
    const map = drawn(PW * k, PH * k, (x, cw, ch) => {
      perforations(x, cw, ch, k, 10 + i)
      drawCover(x, pic(picIndex), ((PW - PHOTO_W) / 2) * k, ((PH - PHOTO_H) / 2) * k, PHOTO_W * k, PHOTO_H * k)
    })
    const u = { uPaper: { value: 0 } }
    const mat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.34, metalness: 0.05, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0 })
    mat.onBeforeCompile = s => {
      s.uniforms.uPaper = u.uPaper
      s.uniforms.uPaperColor = { value: paperColor }
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uPaper;\nuniform vec3 uPaperColor;")
        .replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor = mix(diffuseColor, vec4(uPaperColor, 1.0), uPaper);")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.0 - uPaper;")
    }
    mat.customProgramCacheKey = () => "lens-film"
    const mesh = new THREE.Mesh(panelGeo, mat)
    mesh.castShadow = true
    scene.add(mesh)
    // Its place on the strip: along the curve by arc length, the hero frame at the middle.
    const s = clamp01((curveLen / 2 + (i - STRIP_HERO) * PW) / curveLen)
    const pos = curve.getPointAt(s)
    const tangent = curve.getTangentAt(s)
    const up = new THREE.Vector3(0, 1, 0).addScaledVector(tangent, -tangent.y).normalize()
    const normal = new THREE.Vector3().crossVectors(tangent, up)
    const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(tangent, up, normal))
    if (i === STRIP_HERO) pos.set(0, P.heroY, P.galleryEnd + 0.012)
    return { mesh, mat, u, ribbonPos: pos, ribbonQuat: quat }
  })

  // ─── 6. The plinth and the album ──────────────────────────────────────────────
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.8, P.plinthTop - P.floorY, P.plinthD), new THREE.MeshStandardMaterial({ color: "#1a1a1b", roughness: 0.86, roughnessMap: wear }))
  plinth.position.set(0, (P.plinthTop + P.floorY) / 2, P.plinthZ)
  plinth.receiveShadow = true
  plinth.castShadow = true
  scene.add(plinth)

  const album = new THREE.Group()
  album.position.set(-PAGE_W / 2, P.plinthTop, P.plinthZ)
  scene.add(album)

  /** Leather: a pebbled grain as a normal map, with a debossed border and the couple's initials in foil. */
  const leather = (() => {
    const N = lo ? 512 : 1024
    const height = new Float32Array(N * N)
    const rnd = seeded(101)
    for (let i = 0; i < N * N * 0.012; i++) {
      const cx = rnd() * N
      const cy = rnd() * N
      const r = 2 + rnd() * 4
      for (let y = Math.floor(cy - r); y <= cy + r; y++) {
        for (let x = Math.floor(cx - r); x <= cx + r; x++) {
          const d = Math.hypot(x - cx, y - cy) / r
          if (d < 1) height[((y + N) % N) * N + ((x + N) % N)] += (1 - d * d) * 0.5
        }
      }
    }
    // Debossing and foil are drawn on a canvas, then merged into the height field.
    const deb = canvas(N, N)
    const dx = deb.getContext("2d")!
    dx.fillStyle = "#000"
    dx.fillRect(0, 0, N, N)
    dx.strokeStyle = "#fff"
    dx.lineWidth = N * 0.004
    const inset = N * 0.07
    dx.strokeRect(inset, inset, N - 2 * inset, N - 2 * inset)
    dx.lineWidth = N * 0.002
    dx.strokeRect(inset + N * 0.018, inset + N * 0.018, N - 2 * inset - N * 0.036, N - 2 * inset - N * 0.036)
    const foil = canvas(N, N)
    const fx = foil.getContext("2d")!
    const initials = `${[...copy.names[0].trim()][0] ?? ""}  ${[...copy.names[1].trim()][0] ?? ""}`
    const drawMonogram = (x: CanvasRenderingContext2D) => {
      x.clearRect(0, 0, N, N)
      x.fillStyle = "#fff"
      x.textAlign = "center"
      x.textBaseline = "middle"
      x.font = copy.ta ? `600 ${N * 0.11}px 'Noto Serif Tamil', serif` : `italic 500 ${N * 0.15}px 'Cormorant Garamond', Georgia, serif`
      x.fillText(initials, N / 2, N * 0.47)
      x.font = `500 ${N * 0.05}px 'Cormorant Garamond', Georgia, serif`
      x.fillText("&", N / 2, N * 0.47)
      x.fillRect(N * 0.42, N * 0.6, N * 0.16, N * 0.0035)
    }
    drawMonogram(fx)
    const debData = dx.getImageData(0, 0, N, N).data
    const foilData = fx.getImageData(0, 0, N, N).data
    for (let i = 0; i < N * N; i++) {
      const press = (debData[i * 4] + foilData[i * 4 + 3]) / 255
      height[i] = height[i] * (1 - Math.min(1, press)) - press * 1.2
    }
    // Normal map by central differences.
    const nm = canvas(N, N)
    const nx = nm.getContext("2d")!
    const img = nx.createImageData(N, N)
    const h = (x: number, y: number) => height[((y + N) % N) * N + ((x + N) % N)]
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const ddx = (h(x + 1, y) - h(x - 1, y)) * 1.6
        const ddy = (h(x, y + 1) - h(x, y - 1)) * 1.6
        const l = Math.hypot(ddx, ddy, 1)
        const o = (y * N + x) * 4
        img.data[o] = (-ddx / l) * 127 + 128
        img.data[o + 1] = (ddy / l) * 127 + 128
        img.data[o + 2] = (1 / l) * 127 + 128
        img.data[o + 3] = 255
      }
    }
    nx.putImageData(img, 0, 0)
    // Colour: dark leather, foil in champagne gold. Roughness (G) and metalness (B): foil is smooth metal.
    const col = canvas(N, N)
    const cx = col.getContext("2d")!
    const tint = canvas(N, N)
    const tx = tint.getContext("2d")!
    tx.drawImage(foil, 0, 0)
    tx.globalCompositeOperation = "source-in"
    tx.fillStyle = COLOR.champagne
    tx.fillRect(0, 0, N, N)
    cx.fillStyle = "#1e1915"
    cx.fillRect(0, 0, N, N)
    cx.drawImage(tint, 0, 0)
    const orm = canvas(N, N)
    const ox = orm.getContext("2d")!
    ox.fillStyle = "rgb(255,150,0)"
    ox.fillRect(0, 0, N, N)
    const om = canvas(N, N)
    const omx = om.getContext("2d")!
    omx.drawImage(foil, 0, 0)
    omx.globalCompositeOperation = "source-in"
    omx.fillStyle = "rgb(255,60,255)"
    omx.fillRect(0, 0, N, N)
    ox.drawImage(om, 0, 0)
    const colorT = tex(col)
    const normalT = tex(nm, false)
    const ormT = tex(orm, false)
    // Tamil initials need their font; redraw once it is ready.
    const fontReady = document.fonts?.load(copy.ta ? `600 40px "Noto Serif Tamil"` : `italic 500 40px "Cormorant Garamond"`, initials)
    void fontReady?.then(() => {
      drawMonogram(fx)
      tx.globalCompositeOperation = "source-over"
      tx.clearRect(0, 0, N, N)
      tx.drawImage(foil, 0, 0)
      tx.globalCompositeOperation = "source-in"
      tx.fillStyle = COLOR.champagne
      tx.fillRect(0, 0, N, N)
      cx.fillStyle = "#1e1915"
      cx.fillRect(0, 0, N, N)
      cx.drawImage(tint, 0, 0)
      colorT.needsUpdate = true
      invalidate()
    }).catch(() => undefined)
    return new THREE.MeshPhysicalMaterial({
      map: colorT,
      normalMap: normalT,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughnessMap: ormT,
      metalnessMap: ormT,
      roughness: 1,
      metalness: 1,
      sheen: 0.35,
      sheenColor: new THREE.Color("#6b5847"),
      sheenRoughness: 0.6,
      clearcoat: 0.15,
      clearcoatRoughness: 0.5,
    })
  })()
  const leatherEdge = new THREE.MeshStandardMaterial({ color: "#1a1512", roughness: 0.6 })
  const endpaper = (() => {
    const c = canvas(512, 512)
    const x = c.getContext("2d")!
    x.fillStyle = COLOR.champagne
    x.fillRect(0, 0, 512, 512)
    x.strokeStyle = "rgba(152,118,78,0.35)"
    x.lineWidth = 1.2
    for (let i = -512; i < 1024; i += 24) {
      x.beginPath()
      x.moveTo(i, 0)
      x.lineTo(i + 512, 512)
      x.moveTo(i + 512, 0)
      x.lineTo(i, 512)
      x.stroke()
    }
    return new THREE.MeshStandardMaterial({ map: tex(c, true, [2, 2]), roughness: 0.8 })
  })()
  const coverGeo = new THREE.BoxGeometry(COVER_W, COVER_T, COVER_D)
  const backCover = new THREE.Mesh(coverGeo, [leatherEdge, leatherEdge, leatherEdge, leather, leatherEdge, leatherEdge])
  backCover.position.set(PAGE_W / 2 + 0.0175, COVER_T / 2, 0)
  backCover.castShadow = backCover.receiveShadow = true
  album.add(backCover)
  const coverPivot = new THREE.Group()
  album.add(coverPivot)
  const frontCover = new THREE.Mesh(coverGeo, [leatherEdge, leatherEdge, leather, endpaper, leatherEdge, leatherEdge])
  frontCover.position.set(COVER_W / 2, COVER_T / 2, 0)
  frontCover.castShadow = frontCover.receiveShadow = true
  coverPivot.add(frontCover)
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, COVER_D, 32, 1, false, Math.PI, Math.PI), leather)
  spine.rotation.x = Math.PI / 2
  album.add(spine)

  // Page edges: fine stacked lines, a touch of gilt.
  const edgeMat = (() => {
    const c = canvas(64, 256)
    const x = c.getContext("2d")!
    x.fillStyle = "#efe7d6"
    x.fillRect(0, 0, 64, 256)
    for (let y = 0; y < 256; y += 3) {
      x.fillStyle = y % 6 ? "rgba(170,150,120,0.35)" : "rgba(214,193,160,0.6)"
      x.fillRect(0, y, 64, 1)
    }
    const t = tex(c)
    t.rotation = Math.PI / 2
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.15 })
  })()

  const PAGE_PX = lo ? 640 : 1024
  const pagePx = { w: PAGE_PX, h: Math.round(PAGE_PX * (PAGE_D / PAGE_W)) }
  /** Paper with a soft fibre, ruled with a fine double line. */
  const paperGround = (x: CanvasRenderingContext2D, w: number, h: number, seed: number) => {
    x.fillStyle = COLOR.ivory
    x.fillRect(0, 0, w, h)
    const rnd = seeded(seed)
    for (let i = 0; i < 500; i++) {
      x.fillStyle = `rgba(150,130,100,${0.02 + rnd() * 0.03})`
      x.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 6, 0.8)
    }
  }
  const mount = (x: CanvasRenderingContext2D, p: Picture, bx: number, by: number, bw: number, bh: number) => {
    x.save()
    x.shadowColor = "rgba(40,30,20,0.28)"
    x.shadowBlur = 10
    x.shadowOffsetY = 4
    x.fillStyle = "#fffdf8"
    const pad = Math.min(bw, bh) * 0.03
    const r = drawContain(x, p, bx + pad, by + pad, bw - pad * 2, bh - pad * 2)
    x.fillRect(r.x - pad, r.y - pad, r.w + pad * 2, r.h + pad * 2)
    x.restore()
    drawContain(x, p, bx + pad, by + pad, bw - pad * 2, bh - pad * 2)
  }
  const pageTex = (seed: number, draw: (x: CanvasRenderingContext2D, w: number, h: number) => void) =>
    drawn(pagePx.w, pagePx.h, (x, w, h) => {
      paperGround(x, w, h, seed)
      draw(x, w, h)
    })
  // A soft tissue title page, then spreads of pictures, and the couple's photograph last.
  const pageFaces: [THREE.Texture, THREE.Texture][] = [
    [
      pageTex(1, (x, w, h) => {
        x.strokeStyle = "rgba(152,118,78,0.5)"
        x.lineWidth = 2
        x.strokeRect(w * 0.08, h * 0.08, w * 0.84, h * 0.84)
        x.fillStyle = "rgba(152,118,78,0.75)"
        x.beginPath()
        x.arc(w / 2, h / 2, w * 0.018, 0, Math.PI * 2)
        x.fill()
      }),
      pageTex(2, (x, w, h) => mount(x, pic(2), w * 0.1, h * 0.12, w * 0.8, h * 0.76)),
    ],
    [
      pageTex(3, (x, w, h) => {
        mount(x, pic(6), w * 0.08, h * 0.1, w * 0.48, h * 0.5)
        mount(x, pic(3), w * 0.44, h * 0.44, w * 0.48, h * 0.46)
      }),
      pageTex(4, (x, w, h) => mount(x, pic(5), w * 0.12, h * 0.1, w * 0.76, h * 0.8)),
    ],
    [
      pageTex(5, (x, w, h) => {
        mount(x, pic(7), w * 0.1, h * 0.08, w * 0.8, h * 0.42)
        mount(x, pic(4), w * 0.1, h * 0.52, w * 0.8, h * 0.4)
      }),
      pageTex(6, (x, w, h) => mount(x, pic(0), w * 0.08, h * 0.08, w * 0.84, h * 0.84)),
    ],
  ]
  // The last page: the couple's names, set from the invitation itself.
  const namesTex = drawn(pagePx.w, pagePx.h, (x, w, h) => {
    paperGround(x, w, h, 9)
    x.strokeStyle = "rgba(152,118,78,0.55)"
    x.lineWidth = 2
    x.strokeRect(w * 0.07, h * 0.07, w * 0.86, h * 0.86)
    x.lineWidth = 1
    x.strokeRect(w * 0.085, h * 0.085, w * 0.83, h * 0.83)
    x.textAlign = "center"
    x.textBaseline = "middle"
    x.fillStyle = COLOR.deepBronze
    const ta = copy.ta
    x.font = ta ? `500 ${w * 0.028}px 'Noto Serif Tamil', serif` : `500 ${w * 0.026}px 'Cormorant Garamond', Georgia, serif`
    if (!ta) (x as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${w * 0.006}px`
    x.fillText(ta ? copy.heading : copy.heading.toUpperCase(), w / 2, h * 0.24, w * 0.76)
    ;(x as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "0px"
    x.fillStyle = COLOR.charcoal
    const fit = (text: string, px: number, font: (s: number) => string) => {
      let s = px
      x.font = font(s)
      while (x.measureText(text).width > w * 0.74 && s > 10) {
        s *= 0.94
        x.font = font(s)
      }
    }
    const nameFont = (s: number) => (ta ? `600 ${s}px 'Noto Serif Tamil', serif` : `italic 500 ${s}px 'Cormorant Garamond', Georgia, serif`)
    fit(copy.names[0], w * (ta ? 0.07 : 0.1), nameFont)
    x.fillText(copy.names[0], w / 2, h * 0.42)
    x.fillStyle = COLOR.bronze
    x.font = `italic 400 ${w * 0.05}px 'Cormorant Garamond', Georgia, serif`
    x.fillText("&", w / 2, h * 0.53)
    x.fillStyle = COLOR.charcoal
    fit(copy.names[1], w * (ta ? 0.07 : 0.1), nameFont)
    x.fillText(copy.names[1], w / 2, h * 0.64)
    x.fillStyle = COLOR.muted
    x.font = ta ? `500 ${w * 0.026}px 'Noto Serif Tamil', serif` : `500 ${w * 0.03}px 'Cormorant Garamond', Georgia, serif`
    x.fillText(copy.dateLine, w / 2, h * 0.78, w * 0.76)
  })
  const redrawNames = redraws[redraws.length - 1]
  {
    const faces = copy.ta ? `600 40px "Noto Serif Tamil"` : `italic 500 40px "Cormorant Garamond"`
    void Promise.all([document.fonts?.load(faces, copy.names.join(" ")), document.fonts?.load(`500 40px "Cormorant Garamond"`)])
      .then(() => {
        redrawNames()
        invalidate()
      })
      .catch(() => undefined)
  }
  const block = new THREE.Mesh(new THREE.BoxGeometry(PAGE_W, BLOCK_H, PAGE_D), [edgeMat, edgeMat, new THREE.MeshStandardMaterial({ map: namesTex, roughness: 0.82 }), edgeMat, edgeMat, edgeMat])
  block.castShadow = block.receiveShadow = true
  album.add(block)
  // As the page fills the screen it settles to exactly the invitation's ivory.
  const settle = new THREE.Mesh(new THREE.PlaneGeometry(PAGE_W, PAGE_D), new THREE.MeshBasicMaterial({ color: ivoryShown, transparent: true, opacity: 0, depthWrite: false }))
  settle.rotation.x = -Math.PI / 2
  settle.position.set(PAGE_W / 2, COVER_T + BLOCK_H + 0.006, 0)
  album.add(settle)

  // Turning pages: a strip of vertices bent along a circular arc from the spine.
  const SEG = 28
  type Leaf = { geo: THREE.BufferGeometry; front: THREE.Mesh; back: THREE.Mesh }
  const leaves: Leaf[] = pageFaces.map(([frontTex, backTex]) => {
    const geo = new THREE.BufferGeometry()
    const pos = new Float32Array((SEG + 1) * 2 * 3)
    const uvA = new Float32Array((SEG + 1) * 2 * 2)
    const uvB = new Float32Array((SEG + 1) * 2 * 2)
    const idx: number[] = []
    for (let j = 0; j <= SEG; j++) {
      for (let r = 0; r < 2; r++) {
        const v = j * 2 + r
        uvA.set([j / SEG, r === 0 ? 1 : 0], v * 2)
        uvB.set([1 - j / SEG, r === 0 ? 1 : 0], v * 2)
      }
      if (j < SEG) {
        const a = j * 2
        const b = (j + 1) * 2
        idx.push(a, a + 1, b, b, a + 1, b + 1)
      }
    }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    geo.setAttribute("uv", new THREE.BufferAttribute(uvA, 2))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    // The back shares the front's vertices and normals (bent in place each frame); only its UVs are mirrored.
    const geoB = new THREE.BufferGeometry()
    geoB.setAttribute("position", geo.attributes.position)
    geoB.setAttribute("normal", geo.attributes.normal)
    geoB.setAttribute("uv", new THREE.BufferAttribute(uvB, 2))
    geoB.setIndex(idx)
    const front = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.84, side: THREE.FrontSide }))
    const back = new THREE.Mesh(geoB, new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.84, side: THREE.BackSide }))
    // Bent every frame, so never culled against a stale bounding sphere.
    front.frustumCulled = back.frustumCulled = false
    front.castShadow = back.castShadow = true
    front.receiveShadow = back.receiveShadow = true
    album.add(front, back)
    return { geo, front, back }
  })
  const bend = (leaf: Leaf, p: number, pivotY: number) => {
    const c = 1.7
    const k = (c * Math.sin(Math.PI * p)) / PAGE_W
    const a0 = Math.PI * p - (c * Math.sin(Math.PI * p)) / 2
    const pos = leaf.geo.attributes.position as THREE.BufferAttribute
    for (let j = 0; j <= SEG; j++) {
      const s = (j / SEG) * PAGE_W
      const x = Math.abs(k) < 1e-5 ? s * Math.cos(a0) : (Math.sin(a0 + k * s) - Math.sin(a0)) / k
      const y = Math.abs(k) < 1e-5 ? s * Math.sin(a0) : (Math.cos(a0) - Math.cos(a0 + k * s)) / k
      pos.setXYZ(j * 2, x, pivotY + y, -PAGE_D / 2)
      pos.setXYZ(j * 2 + 1, x, pivotY + y, PAGE_D / 2)
    }
    pos.needsUpdate = true
    leaf.geo.computeVertexNormals()
  }

  // ─── 7. Warm lights for the reveal: out-of-focus strings of light behind the plinth ─
  const bokehTex = (() => {
    const c = canvas(128, 128)
    const x = c.getContext("2d")!
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 62)
    g.addColorStop(0, "rgba(255,255,255,0.75)")
    g.addColorStop(0.78, "rgba(255,255,255,0.8)")
    g.addColorStop(0.92, "rgba(255,255,255,1)")
    g.addColorStop(1, "rgba(255,255,255,0)")
    x.fillStyle = g
    x.fillRect(0, 0, 128, 128)
    return tex(c)
  })()
  const bokehMat = new THREE.SpriteMaterial({ map: bokehTex, color: "#000000", blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })
  {
    const rnd = seeded(404)
    const n = lo ? 28 : 54
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(bokehMat)
      const u = i / n
      // Two loose garlands sagging across the end of the gallery.
      const row = i % 2
      const x = (u * 2 - 1) * 3.3 + (rnd() - 0.5) * 0.3
      const y = 1.4 + row * 0.75 - 0.45 * (1 - (x / 3.3) ** 2) + (rnd() - 0.5) * 0.2
      s.position.set(x, y, P.galleryEnd + 0.4 + rnd() * 1.2)
      s.scale.setScalar(0.12 + rnd() * 0.22)
      scene.add(s)
    }
  }

  // ─── Load the couple's photos; redraw everything that shows them ─────────────
  let alive = true
  if (copy.photos.length) {
    void loadPhotos(copy.photos).then(list => {
      if (!alive || !list.length) return
      own = list
      for (const r of redraws) r()
      invalidate()
    })
  }

  // ─── Posing, from story time alone ────────────────────────────────────────────
  const cam = { pos: [0, 0, 0], look: [0, 0, 0], roll: 0 }
  const v = new THREE.Vector3()
  const q = new THREE.Quaternion()
  const flat = new THREE.Quaternion()
  const flatFlip = new THREE.Quaternion()
  flat.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0))
  flatFlip.setFromEuler(new THREE.Euler(Math.PI / 2, 0, Math.PI))
  const colorA = new THREE.Color()
  const warmKey = new THREE.Color("#ffc58f")
  const neutralKey = new THREE.Color("#fff1e2")
  const skyCool = new THREE.Color("#3b3b42")
  const skyWarm = new THREE.Color("#ffcf9e")

  const apply = (t: number, camera: THREE.PerspectiveCamera, aspect: number) => {
    // Camera.
    lensCamera(t, cam)
    camera.position.set(cam.pos[0], cam.pos[1], cam.pos[2])
    v.set(cam.look[0], cam.look[1], cam.look[2])
    // The couple's photograph fills the screen exactly, whatever the screen's shape.
    const fillW = span(t, 18.5, 19.15) * (1 - span(t, 19.55, 20.3))
    if (fillW > 0) {
      const d = fillDistance(P.heroW, P.heroH, camera.fov, aspect)
      camera.position.lerp(new THREE.Vector3(0, P.heroY, P.galleryEnd + 0.012 + d), fillW)
      v.lerp(new THREE.Vector3(0, P.heroY, P.galleryEnd), fillW)
    }
    // Over the album, step back just enough that the open spread fits a narrow screen.
    const albumW = span(t, 23.8, 24.6) * (1 - span(t, 31.0, 32.8))
    if (albumW > 0) {
      const need = 2.75 / 2 / (Math.tan((camera.fov * Math.PI) / 360) * Math.min(aspect, 1.6))
      const away = camera.position.clone().sub(v)
      const d = away.length()
      if (need > d) camera.position.copy(v).addScaledVector(away.normalize(), mix(d, need, albumW))
    }
    camera.up.set(Math.sin(cam.roll), Math.cos(cam.roll), 0)
    camera.lookAt(v)

    // 1. The lens turns to face us as its iris opens.
    const lensOn = t < 7.4
    lens.visible = lensOn
    if (lensOn) {
      lens.rotation.y = mix(-0.55, 0, span(t, 0, 3.9))
      lens.rotation.x = mix(0.12, 0, span(t, 0, 3.9))
      lens.position.y = 0.025 * Math.sin(t * 0.9) * (1 - span(t, 3, 4.4))
      setIris(easeInOut(span(t, BEAT.irisFrom, BEAT.irisTo)))
      lens.updateMatrixWorld()
      irisInverse.value.copy(irisGroup.matrixWorld).invert()
    }
    safelight.visible = t < 13

    // 2. The shutter: the first curtain drops, the flash fires, the camera passes through.
    shutter.visible = t > 4.6 && t < 7.4
    if (shutter.visible) {
      const open = span(t, BEAT.shutterFrom, BEAT.shutterTo)
      first.forEach((s, i) => {
        const closedY = 0.375 - i * 0.25
        const openY = -0.66 - i * 0.035
        s.position.set(0, mix(closedY, openY, open), -0.02 - i * 0.008)
      })
    }
    const sinceFlash = t - BEAT.flash
    const burst = sinceFlash < 0 ? Math.max(0, 1 + sinceFlash / 0.05) * (sinceFlash > -0.05 ? 1 : 0) : Math.exp(-sinceFlash / 0.24)
    flashVeil.visible = burst > 0.002
    if (flashVeil.visible) {
      camera.getWorldDirection(v)
      flashVeil.position.copy(camera.position).addScaledVector(v, 0.12)
      flashVeil.quaternion.copy(camera.quaternion)
      ;(flashVeil.material as THREE.MeshBasicMaterial).color.setRGB(1, 1, 1.03).multiplyScalar(burst * 5)
    }
    flash.intensity = burst * 950
    flash.position.copy(camera.position).add(new THREE.Vector3(0.3, 0.5, 0))

    // 3. The print, developing out of the flash's white; more prints come out of the dark.
    const develop = span(t, BEAT.flash + 0.05, BEAT.developTo)
    hero.face.emissiveIntensity = t < BEAT.flash ? 0 : (1 - develop) * 1.6
    const printsOn = t > 5.8 && t < 22
    hero.mesh.visible = printsOn
    for (const pr of scattered) pr.mesh.visible = printsOn
    if (printsOn) {
      const aside = easeInOut(span(t, 12.4, 14.0))
      hero.mesh.position.set(mix(P.print[0], -2.15, aside), mix(P.print[1], 0.7, aside) + 0.02 * Math.sin(t * 0.8), mix(P.print[2], -15.6, aside))
      hero.mesh.rotation.set(mix(0, 0.04, aside), mix(0, 0.42, aside) + 0.03 * Math.sin(t * 0.5), mix(0, 0.04, aside))
      scattered.forEach((pr, i) => {
        const s = SCATTER[i]
        const e = easeInOut(span(t, BEAT.printsFrom + i * 0.16, BEAT.printsFrom + i * 0.16 + 1.05))
        pr.mesh.visible = e > 0.001
        const drift = 0.03 * Math.sin(t * 0.7 + i)
        pr.mesh.position.set(s.pos[0] * mix(1.35, 1, e), s.pos[1] - (1 - e) * 1.2 + drift, s.pos[2] - (1 - e) * 9)
        pr.mesh.rotation.set(s.rot[0] + (1 - e) * 0.5, s.rot[1] + (1 - e) * (i % 2 ? 0.8 : -0.8), s.rot[2] + drift)
      })
    }

    // 4. The gallery, lit fixture by fixture; dark again as the film takes over.
    const galleryOn = t > 9
    gallery.visible = galleryOn
    spots.forEach((s, i) => {
      const isEnd = i === spots.length - 1
      const on = span(t, BEAT.galleryFrom + i * 0.24, BEAT.galleryFrom + i * 0.24 + 0.45)
      const off = isEnd ? span(t, 20.2, 21.8) : span(t, 19.9 + i * 0.08, 21.2 + i * 0.08)
      const k = on * (1 - off)
      s.intensity = (isEnd ? 40 : 26) * k
      fixtures[i].color.setRGB(9, 7.6, 6).multiplyScalar(k)
      if (beams[i]) beams[i].uniforms.uStrength.value = 0.055 * k
    })
    endFrame.parts.forEach(o => (o.visible = t < BEAT.fill))

    // 5. The filmstrip: frames light in sequence, then fold, frame over frame, onto the plinth.
    const stripOn = t >= BEAT.fill && t < BEAT.paperTo + 0.3
    const blockGrow = span(t, BEAT.paperFrom + 0.25, BEAT.paperTo + 0.25)
    panels.forEach((p, i) => {
      p.mesh.visible = stripOn
      if (!stripOn) return
      const lit = span(t, BEAT.lightFrom + i * 0.22, BEAT.lightFrom + i * 0.22 + 0.35)
      const settleGlow = span(t, BEAT.lightTo, BEAT.foldFrom + 0.6)
      p.mat.emissiveIntensity = lit * mix(1.25, 0.55, settleGlow)
      p.u.uPaper.value = span(t, BEAT.paperFrom, BEAT.paperTo)
      // Revealed from the middle outward as the camera pulls back, never popping in view.
      const reveal = span(t, BEAT.fill, BEAT.fill + 0.5 + Math.abs(i - STRIP_HERO) * 0.15)
      const order = i
      const f = easeInOut(span(t, BEAT.foldFrom + order * 0.14, BEAT.foldFrom + order * 0.14 + 0.9))
      const stackY = P.plinthTop + COVER_T + 0.004 + order * 0.0074
      const target = v.set(0, stackY, P.plinthZ)
      p.mesh.position.lerpVectors(p.ribbonPos, target, f)
      p.mesh.position.y += Math.sin(Math.PI * f) * 0.55
      // Off the strip's line before it is revealed: tucked behind the wall's frame.
      if (i !== STRIP_HERO) p.mesh.position.z -= (1 - reveal) * 0.5
      p.mesh.quaternion.slerpQuaternions(p.ribbonQuat, i % 2 ? flatFlip : flat, f)
      p.mesh.scale.setScalar(mix(1, FOLD_SCALE, f) * (i === STRIP_HERO ? 1 : mix(0.0001, 1, reveal)))
      p.mesh.visible = !(blockGrow >= 1)
    })

    // 6. The album: the block rises out of the stacked film, the cover closes, opens, pages turn.
    const albumOpen = span(t, BEAT.coverOpenFrom, BEAT.coverOpenTo)
    album.position.x = mix(-PAGE_W / 2, 0, easeInOut(albumOpen))
    const grow = Math.max(0.0001, blockGrow)
    block.scale.y = grow
    block.position.set(PAGE_W / 2, COVER_T + (BLOCK_H * grow) / 2, 0)
    const closeK = easeInOut(span(t, BEAT.coverCloseFrom, BEAT.coverCloseTo))
    const openK = easeInOut(albumOpen)
    const angle = Math.PI * (1 - closeK + openK)
    coverPivot.rotation.z = angle
    const closedness = 1 - angle / Math.PI
    coverPivot.position.set(0, COVER_T + BLOCK_H * grow * clamp01(closedness), 0)
    const spineR = (COVER_T * 2 + BLOCK_H * grow) / 2
    spine.scale.set(mix(spineR, 0.012, clamp01(1 - closedness)), 1, mix(spineR, 0.012, clamp01(1 - closedness)))
    spine.position.set(-0.002, spineR, 0)
    const pagesOn = t >= BEAT.paperTo + 0.25
    leaves.forEach((leaf, k) => {
      leaf.front.visible = leaf.back.visible = pagesOn
      if (!pagesOn) return
      const p = easeInOut(span(t, BEAT.pagesFrom + k * BEAT.pageGap, BEAT.pagesFrom + k * BEAT.pageGap + BEAT.pageEach))
      const yR = COVER_T + BLOCK_H + (PAGE_TURNS - k) * 0.0012
      const yL = COVER_T + 0.002 + (k + 1) * 0.0012
      bend(leaf, p, mix(yR, yL, p))
    })
    settle.visible = t > BEAT.wordsFadeFrom - 0.1
    ;(settle.material as THREE.MeshBasicMaterial).opacity = span(t, BEAT.wordsFadeFrom, BEAT.wordsFadeTo)

    // Lights: one key, moved between subjects while dark.
    const warm = span(t, BEAT.warmFrom, BEAT.warmTo)
    if (t < 6.4) {
      key.position.set(3.4, 1.9, 5.4)
      key.target.position.set(0, 0.1, -0.6)
      key.angle = 0.3
      key.intensity = 34 * (1 - span(t, 5.6, 6.2))
      key.color.copy(neutralKey)
      rim.position.set(-3.4, 1.7, -3.2)
      rim.target.position.set(0, 0, -0.6)
      rim.intensity = 30 * (1 - span(t, 5.6, 6.2))
      rim.color.set("#d6defa")
    } else if (t < 18) {
      key.position.set(-2.4, 3.6, -9.6)
      key.target.position.set(0, 0.2, -16)
      key.angle = 0.7
      key.intensity = 46 * span(t, 6.6, 8.2) * (1 - span(t, 14.4, 16))
      key.color.copy(neutralKey)
      rim.position.set(3.2, 1.3, -18.5)
      rim.target.position.set(0, 0, -14)
      rim.intensity = 18 * span(t, 7, 8.5) * (1 - span(t, 14.4, 16))
      rim.color.set("#ffd9b0")
    } else {
      key.position.set(1.4, 2.6, -56.4)
      key.target.position.set(0.1, -0.55, P.plinthZ)
      key.angle = 0.52
      key.intensity = (24 * span(t, 22.4, 24.2) + 14 * warm) * (1 - span(t, 34.2, 35.4))
      key.color.lerpColors(neutralKey, warmKey, warm)
      rim.position.set(-2.4, 1.8, -61)
      rim.target.position.set(0, -0.5, P.plinthZ)
      rim.intensity = (6 * span(t, 23, 25) + 10 * warm) * (1 - span(t, 34.2, 35.4))
      rim.color.set("#ffc890")
    }
    hemi.color.lerpColors(skyCool, skyWarm, warm)
    hemi.intensity = mix(0.3, 0.75, warm) * (1 - span(t, 34.6, 35.6))
    bokehMat.color.setRGB(3.4, 2.1, 1.0).multiplyScalar(warm * (1 - span(t, 33.2, 34.6)))
    scene.environmentIntensity = t < 6.6 ? 1 : t < 22 ? mix(0.4, 0.22, span(t, 13, 16)) : mix(0.3, 0.55, warm)

    // Air and background: studio black, warming for the reveal, then the invitation's ivory.
    const land = span(t, 33.6, LENS_LANDED - 0.4)
    colorA.lerpColors(black, warmDark, warm).lerp(ivoryShown, land)
    ;(scene.background as THREE.Color).copy(colorA)
    fog.color.copy(colorA)
    fog.density = mix(0.02, 0.028, warm) + land * land * 2.6
  }

  return {
    scene,
    apply,
    dispose() {
      alive = false
      const mats = new Set<THREE.Material>()
      const geos = new Set<THREE.BufferGeometry>()
      scene.traverse(o => {
        const m = o as THREE.Mesh
        if (m.geometry) geos.add(m.geometry)
        const list = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
        for (const x of list) mats.add(x)
      })
      for (const g of geos) g.dispose()
      for (const m of mats) m.dispose()
      for (const t of textures) t.dispose()
      envRT.dispose()
      pmrem.dispose()
    },
  }
}
