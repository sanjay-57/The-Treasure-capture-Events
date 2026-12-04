import * as THREE from "three"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import type { Quality } from "../madurai/timeline"

/*
 * Shared materials and helpers for the short 3D invitations. Everything is generated
 * in the browser (no downloaded models or photographs), so each scene stays a few
 * kilobytes and nothing can fail to load.
 */

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
export const mix = (a: number, b: number, k: number) => a + (b - a) * k
/** Smoothstep of p between a and b: the eased local progress of one beat. */
export const span = (p: number, a: number, b: number) => {
  const x = clamp01((p - a) / (b - a))
  return x * x * (3 - 2 * x)
}
export const easeOut = (x: number) => 1 - (1 - clamp01(x)) ** 3
export const easeInOut = (x: number) => {
  const k = clamp01(x)
  return k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2
}
/** Overshoots a little and settles: for things set down by hand. */
export const easeBack = (x: number, s = 1.4) => {
  const k = clamp01(x) - 1
  return 1 + (s + 1) * k * k * k + s * k * k
}

export function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A soft studio room for reflections: what makes metal read as metal. */
export function studio(gl: THREE.WebGLRenderer) {
  const pm = new THREE.PMREMGenerator(gl)
  const room = new RoomEnvironment()
  const tex = pm.fromScene(room, 0.035).texture
  room.traverse(o => {
    const m = o as THREE.Mesh
    m.geometry?.dispose()
    const mat = m.material as THREE.Material | undefined
    mat?.dispose()
  })
  pm.dispose()
  return tex
}

export function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  draw(c.getContext("2d")!, w, h)
  return c
}

export function texture(c: HTMLCanvasElement, opts: { srgb?: boolean; repeat?: [number, number]; aniso?: number } = {}) {
  const t = new THREE.CanvasTexture(c)
  if (opts.srgb !== false) t.colorSpace = THREE.SRGBColorSpace
  if (opts.repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(...opts.repeat)
  }
  t.anisotropy = opts.aniso ?? 8
  return t
}

/** A tangent-space normal map from a grey height canvas (Sobel), for weave, grain and engraving. */
export function normalMap(height: HTMLCanvasElement, strength = 2, repeat?: [number, number]) {
  const w = height.width
  const h = height.height
  const src = height.getContext("2d")!.getImageData(0, 0, w, h).data
  const out = canvas(w, h, () => undefined)
  const g = out.getContext("2d")!
  const img = g.createImageData(w, h)
  const at = (x: number, y: number) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength
      const len = Math.hypot(dx, dy, 1)
      const i = (y * w + x) * 4
      img.data[i] = ((-dx / len) * 0.5 + 0.5) * 255
      img.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255
      img.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255
      img.data[i + 3] = 255
    }
  }
  g.putImageData(img, 0, 0)
  return texture(out, { srgb: false, repeat })
}

/** Fine random grain, the height source for paper, cotton and brushed metal. */
export function grain(size: number, seed: number, draw?: (g: CanvasRenderingContext2D, r: () => number) => void) {
  const r = seeded(seed)
  return canvas(size, size, (g, w, h) => {
    g.fillStyle = "#808080"
    g.fillRect(0, 0, w, h)
    const img = g.getImageData(0, 0, w, h)
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 128 + (r() - 0.5) * 60
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v
    }
    g.putImageData(img, 0, 0)
    draw?.(g, r)
  })
}

export const gold = (color = "#E2B25A", roughness = 0.2) =>
  new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness, clearcoat: 0.35, clearcoatRoughness: 0.18, envMapIntensity: 1.25 })

/** Distance at which a sphere of this radius fills the frame on the narrower axis. */
export function fitDistance(radius: number, fovDeg: number, aspect: number) {
  const v = (fovDeg * Math.PI) / 360
  const hz = Math.atan(Math.tan(v) * aspect)
  return radius / Math.sin(Math.min(v, hz))
}

/** A round, soft light for out-of-focus highlights and sparkles. */
export function glowTexture(core = 0.18) {
  return texture(
    canvas(128, 128, (g, w) => {
      const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2)
      r.addColorStop(0, "rgba(255,255,255,1)")
      r.addColorStop(core, "rgba(255,255,255,0.85)")
      r.addColorStop(0.55, "rgba(255,255,255,0.18)")
      r.addColorStop(1, "rgba(255,255,255,0)")
      g.fillStyle = r
      g.fillRect(0, 0, w, w)
    }),
  )
}

/** A four-pointed star glint, for diamonds and polished gold. */
export function starTexture() {
  return texture(
    canvas(128, 128, (g, w) => {
      g.translate(w / 2, w / 2)
      const glow = g.createRadialGradient(0, 0, 0, 0, 0, w / 2)
      glow.addColorStop(0, "rgba(255,255,255,1)")
      glow.addColorStop(0.12, "rgba(255,255,255,0.5)")
      glow.addColorStop(1, "rgba(255,255,255,0)")
      g.fillStyle = glow
      g.fillRect(-w / 2, -w / 2, w, w)
      for (const a of [0, Math.PI / 2]) {
        g.save()
        g.rotate(a)
        const ray = g.createLinearGradient(-w / 2, 0, w / 2, 0)
        ray.addColorStop(0, "rgba(255,255,255,0)")
        ray.addColorStop(0.5, "rgba(255,255,255,0.95)")
        ray.addColorStop(1, "rgba(255,255,255,0)")
        g.fillStyle = ray
        g.fillRect(-w / 2, -1.6, w, 3.2)
        g.restore()
      }
    }),
  )
}

/** Out-of-focus lights far behind the subject: depth and warmth in a dark studio. */
export function bokeh(count: number, seed: number, colors: string[], area: { x: number; y: number; z: number; spread: number }) {
  const r = seeded(seed)
  const map = glowTexture(0.55)
  const group = new THREE.Group()
  const mats: THREE.SpriteMaterial[] = []
  for (let i = 0; i < count; i++) {
    const m = new THREE.SpriteMaterial({ map, color: colors[i % colors.length], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.25 + r() * 0.35 })
    mats.push(m)
    const s = new THREE.Sprite(m)
    const k = 0.25 + r() * 0.55
    s.scale.setScalar(k * area.spread * 0.18)
    s.position.set(area.x + (r() - 0.5) * area.spread, area.y + (r() - 0.5) * area.spread * 0.6, area.z - r() * area.spread * 0.4)
    s.userData.base = m.opacity
    s.userData.phase = r() * Math.PI * 2
    group.add(s)
  }
  return group
}

export function shadows(gl: THREE.WebGLRenderer, light: THREE.DirectionalLight | THREE.SpotLight, quality: Quality, size = 6) {
  if (quality === "low") return
  light.castShadow = true
  light.shadow.mapSize.set(quality === "high" ? 2048 : 1024, quality === "high" ? 2048 : 1024)
  light.shadow.bias = -0.0004
  light.shadow.normalBias = 0.02
  if (light instanceof THREE.DirectionalLight) {
    const c = light.shadow.camera
    c.left = c.bottom = -size / 2
    c.right = c.top = size / 2
    c.near = 0.1
    c.far = 30
  }
  light.shadow.radius = 5
  gl.shadowMap.enabled = true
}

export function casts(root: THREE.Object3D, cast = true, receive = false) {
  root.traverse(o => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = cast
      o.receiveShadow = receive
    }
  })
}

/** Frees everything a scene built. */
export function disposeScene(scene: THREE.Scene) {
  const textures = new Set<THREE.Texture>()
  scene.traverse(o => {
    const m = o as THREE.Mesh
    m.geometry?.dispose()
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
    for (const mat of mats) {
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture) textures.add(v)
      mat.dispose()
    }
  })
  if (scene.environment) textures.add(scene.environment)
  if (scene.background instanceof THREE.Texture) textures.add(scene.background)
  for (const t of textures) t.dispose()
}

/** A gently curled petal: a plane bent along both axes. */
export function petalGeometry(w = 0.1, h = 0.13, curl = 0.35) {
  const geo = new THREE.PlaneGeometry(w, h, 6, 6)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / w
    const y = p.getY(i) / h
    // A rounded teardrop outline: narrow at the base.
    const narrow = 0.55 + 0.45 * Math.sin((y + 0.5) * Math.PI * 0.85)
    p.setX(i, x * w * narrow)
    p.setZ(i, (x * x * curl + y * y * curl * 0.4) * w)
  }
  geo.computeVertexNormals()
  return geo
}

export interface WorldCopy {
  names: [string, string]
  initials: [string, string]
  lang: "en" | "ta"
  dateLine: string
}

export interface VignetteWorld {
  scene: THREE.Scene
  /** Pose everything for progress p in [0, 1]; also frames the camera for this aspect. */
  apply: (p: number, camera: THREE.PerspectiveCamera, aspect: number, time: number) => void
  dispose: () => void
}

export type Builder = (gl: THREE.WebGLRenderer, quality: Quality, copy: WorldCopy) => VignetteWorld

/**
 * A card face: paper, a fine double border and the couple's initials either side of an
 * ampersand, in the site's serif. Redrawn once the face has loaded.
 */
export function monogramCard(initials: [string, string], o: { paper: string; ink: string; gold: string; w?: number; h?: number; frame?: boolean }) {
  const w = o.w ?? 768
  const h = o.h ?? 1024
  const draw = (g: CanvasRenderingContext2D) => {
    g.fillStyle = o.paper
    g.fillRect(0, 0, w, h)
    const shade = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7)
    shade.addColorStop(0, "rgba(255,255,255,0.18)")
    shade.addColorStop(1, "rgba(0,0,0,0.08)")
    g.fillStyle = shade
    g.fillRect(0, 0, w, h)
    if (o.frame !== false) {
      g.strokeStyle = o.gold
      g.lineWidth = 6
      g.strokeRect(34, 34, w - 68, h - 68)
      g.lineWidth = 2
      g.strokeRect(50, 50, w - 100, h - 100)
    }
    g.fillStyle = o.ink
    g.textAlign = "center"
    g.textBaseline = "middle"
    const big = Math.round(Math.min(w, h) * 0.26)
    g.font = `italic 500 ${big}px 'Cormorant Garamond', Georgia, serif`
    g.fillText(initials[0], w / 2 - big * 0.62, h / 2 - big * 0.05)
    g.fillText(initials[1], w / 2 + big * 0.62, h / 2 - big * 0.05)
    g.fillStyle = o.gold
    g.font = `italic 400 ${Math.round(big * 0.5)}px 'Cormorant Garamond', Georgia, serif`
    g.fillText("&", w / 2, h / 2 + big * 0.04)
    g.strokeStyle = o.gold
    g.lineWidth = 2
    g.beginPath()
    g.moveTo(w / 2 - big * 1.1, h / 2 + big * 0.72)
    g.lineTo(w / 2 + big * 1.1, h / 2 + big * 0.72)
    g.stroke()
  }
  const c = canvas(w, h, g => draw(g))
  const tex = texture(c)
  void document.fonts?.load("italic 500 100px 'Cormorant Garamond'").then(() => {
    draw(c.getContext("2d")!)
    tex.needsUpdate = true
  }).catch(() => undefined)
  return tex
}

/** Frames a point of interest at this radius, nearer on portrait screens. */
export function frameOn(camera: THREE.PerspectiveCamera, aspect: number, target: THREE.Vector3, radius: number, from: THREE.Vector3) {
  const d = fitDistance(aspect < 0.8 ? radius * 0.86 : radius, camera.fov, aspect)
  camera.position.copy(from).normalize().multiplyScalar(d).add(target)
  camera.up.set(0, 1, 0)
  camera.lookAt(target)
}
