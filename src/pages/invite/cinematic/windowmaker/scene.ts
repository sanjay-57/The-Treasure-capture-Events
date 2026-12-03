import * as THREE from "three"
import type { Quality } from "../madurai/timeline"
import { span } from "../madurai/timeline"
import {
  COLOR,
  CUT,
  HOLD_END,
  HOLD_START,
  LETTER,
  PLANES,
  SEAM_Z,
  buildRig,
  LETTER_ASPECT,
  deckle,
  oliveBranch,
  panelPieces,
  planeScale,
  seamX,
  toPlane,
  type Handoff,
  type Layout,
  type Pt,
} from "./story"

/*
 * The worktable, photographed like a fine object. Glass and lead are real beveled
 * vector geometry, so edges stay clean at any size. Raster textures carry surface
 * detail only, plus the letter's ink, which is captured from the live HTML so the
 * last frame and the selectable page coincide. No refraction or bloom: polish is
 * described by one narrow highlight, from strip lights in a small environment map.
 */

export interface SceneInput {
  layout: Layout
  handoff: Handoff
  aspect: number
  quality: Quality
}

const c = (hex: string) => new THREE.Color(hex)
const unitBox = new THREE.BoxGeometry(1, 1, 1)
let anisotropy = 8

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) {
  const el = document.createElement("canvas")
  el.width = w
  el.height = h
  draw(el.getContext("2d")!)
  const t = new THREE.CanvasTexture(el)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = anisotropy
  return t
}

/** A soft strip of coloured daylight on the table, faded at both ends. */
function poolTexture(hex: string) {
  return canvasTex(128, 512, g => {
    const along = g.createLinearGradient(0, 0, 0, 512)
    const n = parseInt(hex.slice(1), 16)
    const s = `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`
    along.addColorStop(0, `rgba(${s},0)`)
    along.addColorStop(0.12, `rgba(${s},1)`)
    along.addColorStop(0.82, `rgba(${s},0.85)`)
    along.addColorStop(1, `rgba(${s},0)`)
    g.fillStyle = along
    g.fillRect(0, 0, 128, 512)
    g.globalCompositeOperation = "destination-in"
    const across = g.createLinearGradient(0, 0, 128, 0)
    across.addColorStop(0, "rgba(0,0,0,0)")
    across.addColorStop(0.06, "rgba(0,0,0,1)")
    across.addColorStop(0.94, "rgba(0,0,0,1)")
    across.addColorStop(1, "rgba(0,0,0,0)")
    g.fillStyle = across
    g.fillRect(0, 0, 128, 512)
  })
}

const softShadow = () =>
  canvasTex(128, 128, g => {
    const r = g.createRadialGradient(64, 64, 4, 64, 64, 64)
    r.addColorStop(0, "rgba(70,55,40,0.6)")
    r.addColorStop(0.55, "rgba(70,55,40,0.2)")
    r.addColorStop(1, "rgba(70,55,40,0)")
    g.fillStyle = r
    g.fillRect(0, 0, 128, 128)
  })

export function buildScene(gl: THREE.WebGLRenderer, input: SceneInput) {
  anisotropy = gl.capabilities.getMaxAnisotropy()
  const { layout: L, handoff, aspect, quality } = input
  const letterW = LETTER.width
  const letterH = letterW / aspect
  const rig = buildRig(L, handoff, letterH)
  const scene = new THREE.Scene()
  const pieces = panelPieces(L)
  const shared: { dispose: () => void }[] = []

  // A small room: ivory walls with narrow strip lights. This is all that describes the polish.
  const envScene = new THREE.Scene()
  envScene.background = c("#d9d0bf")
  const stripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8.6, 7.8) })
  for (const [x, y, z, w, h] of [[-3, 2, 5, 0.32, 9], [3.6, 2.6, 4, 0.2, 8], [0, 6, 2, 9, 0.28]] as const) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), stripMat)
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    envScene.add(m)
  }
  const pmrem = new THREE.PMREMGenerator(gl)
  const envRT = pmrem.fromScene(envScene, 0.012)
  scene.environment = envRT.texture
  pmrem.dispose()
  shared.push(envRT)

  scene.background = c(COLOR.ground)
  scene.add(new THREE.HemisphereLight("#fffdf8", "#e2d8c6", 1.5))
  const key = new THREE.DirectionalLight("#fff4e2", 1.05)
  key.position.set(-6, 9, 8)
  scene.add(key)

  // ── Soft ivory illumination behind the assembly ──
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      toneMapped: false,
      map: canvasTex(512, 512, g => {
        g.fillStyle = "#fffdf6"
        g.fillRect(0, 0, 512, 512)
        const r = g.createRadialGradient(256, 256, 120, 256, 256, 256)
        r.addColorStop(0, "rgba(247,242,232,0)")
        r.addColorStop(1, "rgba(235,226,210,1)")
        g.fillStyle = r
        g.fillRect(0, 0, 512, 512)
      }),
    }),
  )
  const glowK = planeScale(L, -3.4)
  glow.scale.set(L.W * 2 * glowK * 2.1, L.H * 2 * glowK * 1.7, 1)
  glow.position.set(L.camera[0], L.camera[1], -3.4)
  scene.add(glow)
  // The wall above and behind: a quiet studio tone so the backlight reads as the brightest thing here.
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), new THREE.MeshBasicMaterial({ color: "#e9e1d2", toneMapped: false }))
  wall.position.set(0, 16, -3.6)
  scene.add(wall)

  // ── Glass ──
  const assembly = new THREE.Group()
  const glassMat = (hex: string, opacity: number, order: number) =>
    new THREE.MeshStandardMaterial({ color: hex, transparent: true, opacity, roughness: 0.07, metalness: 0, envMapIntensity: 1.1, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -order })
  const clearMat = new THREE.MeshStandardMaterial({ color: "#f4f8f4", transparent: true, opacity: 0.1, roughness: 0.04, envMapIntensity: 1.6, depthWrite: false })
  const rimMat = new THREE.MeshStandardMaterial({ color: "#dfe9df", transparent: true, opacity: 0.62, roughness: 0.04, envMapIntensity: 1.8, depthWrite: false })
  const leadMat = new THREE.MeshStandardMaterial({ color: "#3a3739", roughness: 0.55, metalness: 0.45, envMapIntensity: 0.5 })
  const brass = new THREE.MeshStandardMaterial({
    color: COLOR.brass,
    metalness: 1,
    roughness: 0.3,
    envMapIntensity: 1.7,
    map: canvasTex(256, 256, g => {
      g.fillStyle = "#fff"
      g.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 620; i++) {
        g.fillStyle = `rgba(90,70,40,${0.02 + (i % 5) * 0.012})`
        g.fillRect(0, (i * 73.7) % 256, 256, 0.7)
      }
    }),
  })
  const rubyEdgeMat = new THREE.MeshStandardMaterial({ color: COLOR.ruby, roughness: 0.05, metalness: 0.08, envMapIntensity: 2 })

  const lineBetween = (a: Pt, b: Pt, z: number, width: number, depth: number, mat: THREE.Material, parent: THREE.Object3D) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    const m = new THREE.Mesh(unitBox, mat)
    m.scale.set(len + width, width, depth)
    m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z)
    m.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0])
    parent.add(m)
    return m
  }
  /** One sheet of cut glass: beveled vector outline, with its true edges held in lead. */
  const addPiece = (poly: Pt[], z: number, mat: THREE.Material, parent: THREE.Object3D, leadWidth: number, order: number) => {
    const world = poly.map(p => toPlane(L, p, z))
    const shape = new THREE.Shape(world.map(([x, y]) => new THREE.Vector2(x, y)))
    const bevel = 0.012
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2 })
    geo.translate(0, 0, z - 0.025)
    const mesh = new THREE.Mesh(geo, mat)
    mesh.renderOrder = order
    parent.add(mesh)
    for (let i = 0; i < world.length; i++) lineBetween(world[i], world[(i + 1) % world.length], z, leadWidth, 0.075, leadMat, parent)
    return world
  }
  const panelFor = (z: number, order: number, polys: Pt[][], mat: THREE.Material, stagger: number) => {
    const g = new THREE.Group()
    const k = planeScale(L, z)
    const leadWidth = L.lead * k
    const all: Pt[] = []
    for (const p of polys) all.push(...addPiece(p, z, mat, g, leadWidth, order))
    const xs = all.map(p => p[0])
    const ys = all.map(p => p[1])
    const x0 = Math.min(...xs) - 0.1 + Math.min(0, stagger)
    const x1 = Math.max(...xs) + 0.1 + Math.max(0, stagger)
    const y1 = Math.max(...ys) + 0.1
    const y0 = 0.16
    // The clear sheet that the coloured pieces are worked into.
    const plate = new THREE.Mesh(unitBox, clearMat)
    plate.scale.set(x1 - x0, y1 - y0, 0.03)
    plate.position.set((x0 + x1) / 2, (y0 + y1) / 2, z)
    plate.renderOrder = order - 0.5
    g.add(plate)
    for (const [a, b] of [[[x0, y1], [x1, y1]], [[x0, y0], [x0, y1]], [[x1, y0], [x1, y1]]] as [Pt, Pt][]) {
      const rim = lineBetween(a, b, z, 0.022, 0.05, rimMat, g)
      rim.renderOrder = order - 0.4
    }
    // Two small brushed-brass holders, each standing on its own contact shadow.
    for (const u of [0.2, 0.8]) {
      const hx = x0 + (x1 - x0) * u
      const foot = new THREE.Mesh(unitBox, brass)
      foot.scale.set(0.46, 0.05, 0.36)
      foot.position.set(hx, 0.025, z)
      g.add(foot)
      const clip = new THREE.Mesh(unitBox, brass)
      clip.scale.set(0.3, 0.2, 0.1)
      clip.position.set(hx, 0.15, z)
      g.add(clip)
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.13, 20), brass)
      screw.rotation.x = Math.PI / 2
      screw.position.set(hx, 0.16, z)
      g.add(screw)
    }
    assembly.add(g)
    return { group: g, k, x0, x1, y0, y1 }
  }

  const far = panelFor(PLANES.far, 1, pieces.far, glassMat(COLOR.blush, 0.72, 1), 0)
  const mid = panelFor(PLANES.mid, 2, [pieces.mid], glassMat(COLOR.sage, 0.74, 2), 0.2)
  const near = panelFor(PLANES.near, 3, [pieces.near], glassMat(COLOR.honey, 0.62, 3), -0.2)

  // Fine decorative lead in the near and middle panels: enough to read as craft, never busy.
  const decor = (z: number, g: THREE.Group, lines: [Pt, Pt][]) => {
    const k = planeScale(L, z)
    for (const [a, b] of lines) lineBetween(toPlane(L, a, z), toPlane(L, b, z), z, L.lead * k * 0.8, 0.07, leadMat, g)
  }
  const { W, H, shaft: A, barY: By, bar: Bh } = L
  decor(PLANES.near, near.group, [
    [[-W, By + Bh + (H - By - Bh) * 0.45], [-A, By + Bh + (H - By - Bh) * 0.2]],
    [[-W, -H * 0.3], [-A, -H * 0.55]],
    [[-W * 0.62, By - Bh], [-W * 0.72, -H]],
  ])
  decor(PLANES.mid, mid.group, [
    [[A, By + Bh + (H - By - Bh) * 0.25], [W, By + Bh + (H - By - Bh) * 0.55]],
    [[W * 0.74, By + Bh], [W * 0.6, H]],
  ])

  // The nearest panel's polished ruby edge: a beveled bar along the channel, thick enough for a second highlight.
  {
    const z = PLANES.near
    const [ex, ey0] = toPlane(L, [-A, -H], z)
    const [, ey1] = toPlane(L, [-A, By - Bh], z)
    const width = 0.075
    const s = new THREE.Shape()
    s.moveTo(ex - width, ey0)
    s.lineTo(ex, ey0)
    s.lineTo(ex, ey1)
    s.lineTo(ex - width, ey1)
    s.closePath()
    const bevel = 0.022
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3 })
    geo.translate(0, 0, z - 0.065)
    const bar = new THREE.Mesh(geo, rubyEdgeMat)
    near.group.add(bar)
    // The foot of the edge stands at the table, so its pool and reflection meet it.
    const stub = new THREE.Mesh(unitBox, rubyEdgeMat)
    stub.scale.set(width * 0.55, Math.max(0.01, ey0 - 0.16), 0.07)
    stub.position.set(ex - width / 2, (ey0 + 0.16) / 2, z)
    near.group.add(stub)
  }

  // A translucent olive spray worked into the middle panel, clear of the cross. Vector leaves, slightly raised.
  {
    const z = PLANES.mid + 0.045
    const olive = new THREE.MeshStandardMaterial({ color: "#7d8d57", transparent: true, opacity: 0.88, roughness: 0.14, envMapIntensity: 1.2, depthWrite: false })
    const P = (u: number): Pt => toPlane(L, [A + 0.14 + (W - A - 0.3) * (0.1 + u * 0.82), -H + (By - Bh + H) * (0.1 + 0.72 * u) + 0.1 * Math.sin(u * 5)], PLANES.mid)
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => {
      const [x, y] = P(i / 8)
      return new THREE.Vector3(x, y, z)
    }))
    const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.012, 8), leadMat)
    mid.group.add(stem)
    const leaf = new THREE.Shape()
    leaf.moveTo(0, 0)
    leaf.quadraticCurveTo(0.075, 0.13, 0, 0.3)
    leaf.quadraticCurveTo(-0.075, 0.13, 0, 0)
    const leafGeo = new THREE.ExtrudeGeometry(leaf, { depth: 0.008, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 18 })
    for (let i = 0; i < 12; i++) {
      const [x, y] = P((i + 0.5) / 12)
      const m = new THREE.Mesh(leafGeo, olive)
      m.position.set(x, y, z)
      m.rotation.z = -0.65 + (i % 2 ? 1.25 : -1.25) * 0.72
      m.scale.setScalar(0.92 - i * 0.026)
      m.renderOrder = 2.6
      mid.group.add(m)
    }
  }
  scene.add(assembly)

  // The reflection is a mirrored copy under a milk-glass top: clean edges, cheap on phones.
  const mirror = assembly.clone(true)
  mirror.scale.y = -1
  scene.add(mirror)

  // ── The table ──
  const tableMat = new THREE.MeshStandardMaterial({
    color: "#f8f5ee",
    transparent: true,
    opacity: 0.89,
    roughness: 0.2,
    envMapIntensity: 0.55,
    map: canvasTex(1024, 1024, g => {
      g.fillStyle = "#fff"
      g.fillRect(0, 0, 1024, 1024)
      for (let i = 0; i < 1800; i++) {
        g.fillStyle = `rgba(190,180,160,${0.012 + (i % 7) * 0.004})`
        g.beginPath()
        g.arc((i * 97.3) % 1024, (i * 211.7) % 1024, 6 + (i % 13) * 4, 0, 7)
        g.fill()
      }
    }),
  })
  ;(tableMat.map as THREE.Texture).wrapS = (tableMat.map as THREE.Texture).wrapT = THREE.RepeatWrapping
  ;(tableMat.map as THREE.Texture).repeat.set(6, 6)
  const table = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), tableMat)
  table.rotation.x = -Math.PI / 2
  table.renderOrder = 4
  scene.add(table)

  // ── Daylight through the glass, in narrow pools ──
  const flat = new THREE.PlaneGeometry(1, 1)
  flat.rotateX(-Math.PI / 2)
  const poolRuby = poolTexture(COLOR.ruby)
  const seam = seamX(L)
  const SEAM_WIDTH = 0.07
  const addPool = (tex: THREE.Texture, x: number, z0: number, z1: number, width: number, opacity: number, y = 0.006) => {
    const m = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, depthWrite: false, toneMapped: false }))
    m.scale.set(width, 1, z1 - z0)
    m.position.set(x, y, (z0 + z1) / 2)
    m.renderOrder = 5
    scene.add(m)
    return m
  }
  // The seam, on the same line as the ruby edge's reflection.
  const seamPool = addPool(poolRuby, seam, PLANES.near + 0.08, SEAM_Z + 1.5, SEAM_WIDTH, 0.82)
  const sage = addPool(poolTexture("#9db38a"), near.x1 + 0.7, PLANES.mid + 0.2, PLANES.mid + 3.2, 0.16, 0.5)
  const honey = addPool(poolTexture("#e2bd66"), near.x0 + 0.5, PLANES.near + 0.2, PLANES.near + 2.1, 0.22, 0.46)

  // ── Contact shadows: small, so each holder visibly meets the table ──
  const shadowTex = softShadow()
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false })
  const holderShadows = new THREE.Group()
  scene.add(holderShadows)
  for (const p of [near, mid, far]) {
    const z = p === near ? PLANES.near : p === mid ? PLANES.mid : PLANES.far
    for (const u of [0.2, 0.8]) {
      const s = new THREE.Mesh(flat, shadowMat)
      s.scale.set(0.82, 1, 0.62)
      s.position.set(p.x0 + (p.x1 - p.x0) * u, 0.004, z + 0.03)
      s.renderOrder = 5
      holderShadows.add(s)
    }
  }

  // ── The letter ──
  const branch = oliveBranch(aspect)
  const W_PX = quality === "low" ? 1024 : 2048
  const H_PX = Math.round(W_PX / aspect)
  const fibre = canvasTex(1024, Math.round(1024 / aspect), g => {
    const w = g.canvas.width
    const h = g.canvas.height
    g.fillStyle = "#fff"
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 5200; i++) {
      const x = (i * 53.37) % w
      const y = (i * 91.19) % h
      const a = (i * 0.37) % 6.28
      g.strokeStyle = `rgba(120,102,76,${0.018 + (i % 5) * 0.008})`
      g.lineWidth = 0.7
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + Math.cos(a) * (3 + (i % 11)), y + Math.sin(a) * (3 + (i % 11)))
      g.stroke()
    }
  })
  /** Height in red, reveal order in green. Blurred height gives a soft, pressed-in edge. */
  const emboss = canvasTex(1024, Math.round(1024 / aspect), g => {
    const w = g.canvas.width
    const h = g.canvas.height
    g.fillStyle = "#000"
    g.fillRect(0, 0, w, h)
    const leafPathAt = (x: number, y: number, angle: number, len: number) => {
      const dx = Math.cos(angle)
      const dy = Math.sin(angle)
      const lenPx = len * w
      const sx = x * w
      const sy = y * h
      const nx = -dy
      const ny = dx
      const mx = sx + dx * lenPx * 0.5
      const my = sy + dy * lenPx * 0.5
      const off = lenPx * 0.3
      g.beginPath()
      g.moveTo(sx, sy)
      g.quadraticCurveTo(mx + nx * off, my + ny * off, sx + dx * lenPx, sy + dy * lenPx)
      g.quadraticCurveTo(mx - nx * off, my - ny * off, sx, sy)
      g.closePath()
    }
    g.filter = "blur(1.2px)"
    for (const l of branch.leaves) {
      const v = Math.round(255 * l.order)
      g.fillStyle = `rgb(255,${v},0)`
      leafPathAt(l.x, l.y, l.angle, l.length)
      g.fill()
    }
    g.strokeStyle = "rgb(190,4,0)"
    g.lineWidth = w * 0.0028
    g.beginPath()
    branch.stem.forEach(([x, y], i) => (i ? g.lineTo(x * w, y * h) : g.moveTo(x * w, y * h)))
    g.stroke()
    g.filter = "none"
  }, false)
  const inkTex = canvasTex(W_PX, H_PX, g => g.clearRect(0, 0, W_PX, H_PX))
  /** Lays the words photographed from the real HTML onto the sheet. Until then it is bare paper. */
  const setInk = (ink: CanvasImageSource | null) => {
    const g = (inkTex.image as HTMLCanvasElement).getContext("2d")!
    g.clearRect(0, 0, W_PX, H_PX)
    if (ink) g.drawImage(ink, 0, 0, W_PX, H_PX)
    inkTex.needsUpdate = true
  }
  inkTex.premultiplyAlpha = false

  const letterU = {
    uFibre: { value: fibre },
    uEmboss: { value: emboss },
    uInk: { value: inkTex },
    uReveal: { value: 0 },
    uRelief: { value: 1 },
    uFlat: { value: 0 },
    uTexel: { value: new THREE.Vector2(1 / 1024, aspect / 1024) },
    uLightDir: { value: new THREE.Vector2(-0.7, 0.7) },
    uPaper: { value: c(COLOR.paper) },
  }
  const letterMat = new THREE.MeshStandardMaterial({ color: COLOR.paper, roughness: 0.88, envMapIntensity: 0.3 })
  letterMat.onBeforeCompile = s => {
    Object.assign(s.uniforms, letterU)
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 pageUv; varying vec2 vPage;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPage = pageUv;")
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec2 vPage;
        uniform sampler2D uFibre, uEmboss, uInk;
        uniform float uReveal, uRelief, uFlat;
        uniform vec2 uTexel, uLightDir;
        uniform vec3 uPaper;
        vec4 inkSample;
        float embossShade(vec2 uv){
          float o = texture2D(uEmboss, uv).g;
          float gate = smoothstep(o - 0.04, o + 0.015, uReveal) * step(0.002, texture2D(uEmboss, uv).r + o);
          float hx = texture2D(uEmboss, uv + vec2(uTexel.x * 2.0, 0.0)).r - texture2D(uEmboss, uv - vec2(uTexel.x * 2.0, 0.0)).r;
          float hy = texture2D(uEmboss, uv + vec2(0.0, uTexel.y * 2.0)).r - texture2D(uEmboss, uv - vec2(0.0, uTexel.y * 2.0)).r;
          return dot(vec2(hx, hy), uLightDir) * gate;
        }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          vec3 fib = texture2D(uFibre, vPage).rgb;
          diffuseColor.rgb *= mix(vec3(1.0), fib, 0.9);
          diffuseColor.rgb *= 1.0 + embossShade(vPage) * uRelief * 0.85;
          inkSample = texture2D(uInk, vPage);
          diffuseColor.rgb = mix(diffuseColor.rgb, inkSample.rgb, inkSample.a);
        }`,
      )
      .replace(
        "#include <colorspace_fragment>",
        `#include <colorspace_fragment>
        {
          // The landing frame is the page's exact colours, unlit, so the hand-off cannot shift tone.
          vec3 flatLinear = mix(uPaper, inkSample.rgb, inkSample.a);
          flatLinear *= 1.0 + embossShade(vPage) * 0.06;
          flatLinear = mix(flatLinear, vec3(0.19, 0.13, 0.065), 0.1 * texture2D(uEmboss, vPage).r * (1.0 - inkSample.a));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(flatLinear, 1.0)).rgb, uFlat);
        }`,
      )
  }
  const outline = deckle(LETTER_ASPECT)
  const shape = new THREE.Shape(outline.map(([u, v]) => new THREE.Vector2((u - 0.5) * letterW, (0.5 - v) * letterH)))
  const letterGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false })
  {
    const pos = letterGeo.attributes.position
    const uv = new Float32Array(pos.count * 2)
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = pos.getX(i) / letterW + 0.5
      uv[i * 2 + 1] = pos.getY(i) / letterH + 0.5
    }
    letterGeo.setAttribute("pageUv", new THREE.BufferAttribute(uv, 2))
  }
  letterGeo.rotateX(-Math.PI / 2)
  const letter = new THREE.Mesh(letterGeo, letterMat)
  letter.position.set(LETTER.cx, 0.002, LETTER.cz)
  letter.renderOrder = 6
  scene.add(letter)
  const letterShadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false })
  const letterShadow = new THREE.Mesh(flat, letterShadowMat)
  letterShadow.scale.set(letterW * 1.2, 1, letterH * 1.16)
  letterShadow.position.set(LETTER.cx + 0.03, 0.003, LETTER.cz + 0.05)
  letterShadow.renderOrder = 5
  scene.add(letterShadow)
  // The same ruby line runs along the letter's edge, on the far side of the match cut.
  const edgePool = addPool(poolRuby, LETTER.cx - letterW / 2, LETTER.cz - letterH / 2 - 0.1, LETTER.cz + letterH / 2 + 0.1, SEAM_WIDTH, 0.82, 0.016)

  // Under the landing frame the table gives way to the page's own ground.
  const groundCover = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ color: COLOR.ground, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }))
  groundCover.scale.set(90, 1, 90)
  groundCover.position.set(LETTER.cx, 0.0005, LETTER.cz)
  groundCover.renderOrder = 4.5
  scene.add(groundCover)

  // A clear glass edge crosses the lens as the camera rises, masking the change of view.
  const maskGroup = new THREE.Group()
  const maskGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 1.4), new THREE.MeshBasicMaterial({ color: "#f1f2ea", transparent: true, opacity: 0.62, depthTest: false, depthWrite: false, toneMapped: false }))
  const maskEdge = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 1.4), new THREE.MeshBasicMaterial({ color: COLOR.ruby, depthTest: false, depthWrite: false, toneMapped: false }))
  maskEdge.position.x = 0.13
  maskGlass.renderOrder = 20
  maskEdge.renderOrder = 21
  maskGroup.add(maskGlass, maskEdge)
  scene.add(maskGroup)

  const pose = { pos: [0, 0, 0], look: [0, 0, 0], up: [0, 1, 0] }
  const lookV = new THREE.Vector3()
  const camDir = new THREE.Vector3()
  const camRight = new THREE.Vector3()
  const camUp = new THREE.Vector3()

  const apply = (t: number, camera: THREE.PerspectiveCamera) => {
    rig(t, pose)
    camera.position.set(pose.pos[0], pose.pos[1], pose.pos[2])
    camera.up.set(pose.up[0], pose.up[1], pose.up[2]).normalize()
    lookV.set(pose.look[0], pose.look[1], pose.look[2])
    camera.lookAt(lookV)
    if (camera.fov !== L.fov) {
      camera.fov = L.fov
    }
    camera.near = 0.08
    camera.far = 200
    camera.updateProjectionMatrix()

    // The backlight rises very slightly into the hold, then settles.
    const hold = span(t, HOLD_START - 2.2, HOLD_START) * (1 - span(t, HOLD_END, HOLD_END + 1.2))
    ;(glow.material as THREE.MeshBasicMaterial).color.setScalar(0.94 + 0.06 * hold)

    // Glass and its reflection are out of frame after the cut; do not spend on them.
    const glassOn = t < CUT
    assembly.visible = glassOn
    holderShadows.visible = glassOn
    mirror.visible = glassOn
    glow.visible = glassOn
    wall.visible = t < CUT
    sage.visible = honey.visible = t < CUT
    seamPool.visible = t < CUT
    edgePool.visible = t >= CUT - 0.02
    ;(edgePool.material as THREE.MeshBasicMaterial).opacity = 0.82 * (1 - span(t, 12.2, 13.4))

    // Grazing light finds the branch, leaf by leaf.
    letterU.uReveal.value = span(t, 13.1, 16.7)
    letterU.uRelief.value = 1 - span(t, 18, 19.2) * 0.6
    const rise = span(t, 18.3, 19.4)
    letterU.uFlat.value = rise
    letterU.uLightDir.value.set(-0.7 + span(t, 13, 17) * 0.5, 0.72)
    ;(groundCover.material as THREE.MeshBasicMaterial).opacity = rise
    letterShadowMat.opacity = 0.4 * (1 - rise * 0.4)

    // The mask travels in front of the lens only while the camera lifts.
    const m = span(t, 17.5, 18.6)
    maskGroup.visible = m > 0.001 && m < 0.999
    if (maskGroup.visible) {
      camera.getWorldDirection(camDir)
      camRight.crossVectors(camDir, camera.up).normalize()
      camUp.crossVectors(camRight, camDir).normalize()
      const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
      const dist = 0.4
      const span2 = dist * tan * camera.aspect * 2.6
      maskGroup.position.copy(camera.position).addScaledVector(camDir, dist).addScaledVector(camRight, span2 * (0.5 - m))
      maskGroup.quaternion.copy(camera.quaternion)
      const k = dist * tan * 2
      maskGroup.scale.set(k * (camera.aspect < 0.85 ? 1.1 : 1.6), k * 1.6, 1)
    }
  }

  const dispose = () => {
    const mats = new Set<THREE.Material>()
    const geos = new Set<THREE.BufferGeometry>()
    scene.traverse(o => {
      const m = o as THREE.Mesh
      if (m.geometry) geos.add(m.geometry)
      const mat = m.material as THREE.Material | THREE.Material[] | undefined
      for (const each of Array.isArray(mat) ? mat : mat ? [mat] : []) mats.add(each)
    })
    geos.forEach(g => { if (g !== unitBox) g.dispose() })
    mats.forEach(each => {
      ;(each as THREE.MeshStandardMaterial).map?.dispose()
      each.dispose()
    })
    for (const d of shared) d.dispose()
    fibre.dispose()
    emboss.dispose()
    inkTex.dispose()
    poolRuby.dispose()
    shadowTex.dispose()
    stripMat.dispose()
  }

  return { scene, apply, setInk, dispose }
}
