import * as THREE from "three"
import type { Quality } from "../madurai/timeline"
import {
  COLOR,
  IRIS,
  PRINT,
  PRINT_ASPECT,
  PRINT_H,
  PRINT_RADIUS,
  SHEET,
  TABLE,
  buildRig,
  circleDraw,
  developAmount,
  ease,
  frameCentre,
  irisBeta,
  type Handoff,
  type Layout,
  type Pose,
} from "./story"

/*
 * The darkroom. Everything is built once and posed from story time alone, so any scroll
 * position can be jumped to and rewound. Surfaces are vector-clean geometry and procedural
 * textures; patterned detail fades with distance rather than shimmering. The only light that
 * is not an ordinary lamp is the lightbox itself, which is a plain emissive sheet.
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

// ─── Tiny photographs: abstract wedding frames, drawn in code ─────────────────

const PALS = [
  ["#2a1d1b", "#d49a74"],
  ["#151a26", "#8d79a8"],
  ["#241a14", "#e6bf72"],
  ["#14211f", "#9fc2b0"],
  ["#2a1520", "#ec8fa6"],
  ["#1e1e20", "#eceaee"],
]

function drawThumb(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k: number) {
  g.save()
  g.beginPath()
  g.rect(x, y, w, h)
  g.clip()
  const [a, b] = PALS[k % PALS.length]
  const gr = g.createLinearGradient(x, y, x + w * 0.3, y + h)
  gr.addColorStop(0, a)
  gr.addColorStop(1, b)
  g.fillStyle = gr
  g.fillRect(x, y, w, h)
  // Soft bokeh, as in a real frame shot wide open.
  for (let i = 0; i < 9; i++) {
    g.globalAlpha = 0.2 + ((i + k) % 3) * 0.07
    g.fillStyle = i % 4 ? "#fff5dc" : "#ffd9a0"
    g.beginPath()
    g.arc(x + (((k * 53 + i * 37) % 100) / 100) * w, y + (((k * 29 + i * 61) % 70) / 100) * h, h * (0.05 + ((i * 7 + k) % 5) * 0.022), 0, 7)
    g.fill()
  }
  g.globalAlpha = 1
  const v = k % 6
  const cx = x + w * (0.4 + ((k * 13) % 22) / 100)
  const base = y + h
  const lw = Math.max(1, h * 0.028)
  g.fillStyle = "rgba(10,10,11,0.88)"
  g.strokeStyle = "rgba(255,244,220,0.92)"
  g.lineWidth = lw
  if (v === 0) {
    // Two figures close together.
    for (const [dx, s] of [[-0.1, 1], [0.09, 0.93]] as const) {
      g.beginPath()
      g.ellipse(cx + dx * w, base - h * 0.04, w * 0.11 * s, h * 0.36 * s, 0, 0, 7)
      g.fill()
      g.beginPath()
      g.arc(cx + dx * w, base - h * 0.5 * s, h * 0.085 * s, 0, 7)
      g.fill()
    }
  } else if (v === 1) {
    // Two rings.
    g.strokeStyle = "rgba(255,226,160,0.95)"
    g.lineWidth = lw * 1.6
    for (const dx of [-0.07, 0.07]) {
      g.beginPath()
      g.arc(cx + dx * w, y + h * 0.56, h * 0.22, 0, 7)
      g.stroke()
    }
  } else if (v === 2) {
    // An arch of light.
    g.beginPath()
    g.moveTo(cx - w * 0.17, base)
    g.lineTo(cx - w * 0.17, y + h * 0.5)
    g.quadraticCurveTo(cx - w * 0.17, y + h * 0.16, cx, y + h * 0.16)
    g.quadraticCurveTo(cx + w * 0.17, y + h * 0.16, cx + w * 0.17, y + h * 0.5)
    g.lineTo(cx + w * 0.17, base)
    g.stroke()
    g.globalAlpha = 0.25
    g.fillStyle = "#fff4d8"
    g.fill()
    g.globalAlpha = 1
  } else if (v === 3) {
    // A bouquet.
    g.fillStyle = "rgba(255,248,236,0.9)"
    for (let i = 0; i < 9; i++) {
      g.beginPath()
      g.arc(cx + (((i * 37) % 11) - 5) * w * 0.018, y + h * 0.42 + (((i * 19) % 9) - 4) * h * 0.03, h * (0.06 + (i % 3) * 0.015), 0, 7)
      g.fill()
    }
    g.fillStyle = "rgba(10,10,11,0.8)"
    g.fillRect(cx - w * 0.01, y + h * 0.5, w * 0.02, h * 0.5)
  } else if (v === 4) {
    // A veil.
    g.beginPath()
    g.moveTo(x, y + h * 0.2)
    g.bezierCurveTo(x + w * 0.35, y + h * 0.05, x + w * 0.6, y + h * 0.7, x + w, y + h * 0.5)
    g.stroke()
    g.beginPath()
    g.moveTo(x, y + h * 0.5)
    g.bezierCurveTo(x + w * 0.3, y + h * 0.3, x + w * 0.65, y + h * 0.95, x + w, y + h * 0.8)
    g.stroke()
  } else {
    // A burst of light.
    g.lineWidth = lw * 0.8
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      g.beginPath()
      g.moveTo(cx, y + h * 0.45)
      g.lineTo(cx + Math.cos(a) * w, y + h * 0.45 + Math.sin(a) * w)
      g.stroke()
    }
  }
  g.restore()
}

/** The contact sheet: paper, with four strips of film and their frame numbers. */
function sheetTexture() {
  const S = 240
  const W = SHEET.w * S
  const H = SHEET.h * S
  return canvasTex(W, H, g => {
    g.fillStyle = "#fbfaf7"
    g.fillRect(0, 0, W, H)
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgba(120,108,90,${0.012 + (i % 5) * 0.006})`
      g.fillRect((i * 97.13) % W, (i * 53.71) % H, 1.5, 1.5)
    }
    const cw = ((SHEET.w - SHEET.margin * 2) * S) / SHEET.cols
    const ch = ((SHEET.h - SHEET.margin * 2) * S) / SHEET.rows
    for (let r = 0; r < SHEET.rows; r++) {
      const sy = SHEET.margin * S + r * ch
      g.fillStyle = "#171310"
      g.beginPath()
      g.roundRect(0.2 * S, sy, W - 0.4 * S, ch * 0.94, 5)
      g.fill()
      g.fillStyle = "#fbfaf7"
      for (let x = 0.3 * S; x < W - 0.3 * S; x += 0.17 * S) {
        g.beginPath()
        g.roundRect(x, sy + ch * 0.05, 0.075 * S, 0.05 * S, 2)
        g.fill()
        g.beginPath()
        g.roundRect(x, sy + ch * 0.94 - 0.05 * S - ch * 0.05, 0.075 * S, 0.05 * S, 2)
        g.fill()
      }
      for (let col = 0; col < SHEET.cols; col++) {
        const n = r * SHEET.cols + col
        drawThumb(g, SHEET.margin * S + col * cw + cw * 0.06, sy + ch * 0.17, cw * 0.88, ch * 0.6, n)
        g.fillStyle = "#d9b26a"
        g.font = `600 ${S * 0.06}px Inter, sans-serif`
        g.textBaseline = "middle"
        g.fillText(`${n + 1}`, SHEET.margin * S + col * cw + cw * 0.08, sy + ch * 0.85)
        g.fillText("▶", SHEET.margin * S + col * cw + cw * 0.46, sy + ch * 0.85)
      }
    }
  })
}

/** A flat ribbon along a path. The texture repeats so its pixels stay square: `texAspect` is texture width over height. */
function ribbonGeometry(points: THREE.Vector3[], width: number, segs: number, texAspect: number) {
  const curve = new THREE.CatmullRomCurve3(points)
  const repeat = curve.getLength() / (width * texAspect)
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  const side = new THREE.Vector3()
  for (let i = 0; i <= segs; i++) {
    const u = i / segs
    const p = curve.getPoint(u)
    const tan = curve.getTangent(u)
    side.crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(width / 2)
    pos.push(p.x + side.x, p.y, p.z + side.z, p.x - side.x, p.y, p.z - side.z)
    uv.push(u * repeat, 1, u * repeat, 0)
    if (i < segs) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export function buildScene(gl: THREE.WebGLRenderer, input: SceneInput) {
  anisotropy = gl.capabilities.getMaxAnisotropy()
  const { layout, handoff, aspect, quality } = input
  const printW = PRINT.width
  const printH = PRINT_H
  const rig = buildRig(layout, handoff)
  const scene = new THREE.Scene()
  const shared: { dispose: () => void }[] = []
  const density = quality === "low" ? 0.5 : quality === "medium" ? 0.75 : 1

  // A small room of strip lights: all that describes the polish of metal, glass and paint.
  const envScene = new THREE.Scene()
  envScene.background = c("#1a1618")
  const stripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8.4, 7.4) })
  const rubyStrip = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.4, 0.7) })
  for (const [x, y, z, w, h, m] of [[-4, 2, 5, 0.3, 9, stripMat], [4.5, 2.4, 4, 0.22, 8, stripMat], [0, 6, 2, 9, 0.26, stripMat], [-6, 1, -4, 0.4, 6, rubyStrip]] as const) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m)
    mesh.position.set(x, y, z)
    mesh.lookAt(0, 0, 0)
    envScene.add(mesh)
  }
  const pmrem = new THREE.PMREMGenerator(gl)
  const envRT = pmrem.fromScene(envScene, 0.012)
  scene.environment = envRT.texture
  scene.environmentIntensity = 0.9
  pmrem.dispose()
  shared.push(envRT, stripMat, rubyStrip)

  scene.background = c("#0b0809")
  scene.fog = new THREE.FogExp2("#0b0809", 0.0042)

  // ── Light: a cool ambient, a warm key above the table, and the ruby safelight ──
  scene.add(new THREE.HemisphereLight("#8089a6", "#1d1013", 0.55))
  const key = new THREE.PointLight("#fff0dc", 150, 70, 1.35)
  key.position.set(0, 15, 2)
  scene.add(key)
  const safe = new THREE.PointLight("#ff2142", 260, 80, 1.25)
  safe.position.set(-16, 5, -8)
  scene.add(safe)

  // ── Glow and bokeh textures ──
  const glowTex = canvasTex(128, 128, g => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    r.addColorStop(0, "rgba(255,255,255,1)")
    r.addColorStop(0.3, "rgba(255,255,255,0.45)")
    r.addColorStop(1, "rgba(255,255,255,0)")
    g.fillStyle = r
    g.fillRect(0, 0, 128, 128)
  })
  const discTex = canvasTex(128, 128, g => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    r.addColorStop(0, "rgba(255,255,255,0.55)")
    r.addColorStop(0.78, "rgba(255,255,255,0.7)")
    r.addColorStop(0.93, "rgba(255,255,255,1)")
    r.addColorStop(1, "rgba(255,255,255,0)")
    g.fillStyle = r
    g.fillRect(0, 0, 128, 128)
  })
  shared.push(glowTex, discTex)

  // ── Everything that leaves the frame when the print takes over ──
  const props = new THREE.Group()
  scene.add(props)

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400),
    new THREE.MeshStandardMaterial({ color: "#0c0c0e", roughness: 0.88 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.62
  props.add(floor)
  const slabMat = new THREE.MeshStandardMaterial({ color: COLOR.ink3, roughness: 0.4, metalness: 0.7, envMapIntensity: 1.2 })
  const slab = new THREE.Mesh(unitBox, slabMat)
  slab.scale.set(TABLE.w + 1.4, 0.62, TABLE.d + 1.4)
  slab.position.set(0, -0.32, 0)
  props.add(slab)
  const lightbox = new THREE.Mesh(
    new THREE.PlaneGeometry(TABLE.w, TABLE.d),
    new THREE.MeshBasicMaterial({
      toneMapped: false,
      map: canvasTex(1024, 560, g => {
        const r = g.createRadialGradient(512, 280, 60, 512, 280, 560)
        r.addColorStop(0, "#ffffff")
        r.addColorStop(0.7, "#f4f2ee")
        r.addColorStop(1, "#d9d6d0")
        g.fillStyle = r
        g.fillRect(0, 0, 1024, 560)
        for (let x = 0; x < 1024; x += 128) {
          g.fillStyle = "rgba(0,0,0,0.018)"
          g.fillRect(x, 0, 2, 560)
        }
      }),
    }),
  )
  lightbox.rotation.x = -Math.PI / 2
  lightbox.position.y = 0.002
  props.add(lightbox)
  // A steel ruler along the front edge, with its own fine ticks.
  const ruler = new THREE.Mesh(
    new THREE.PlaneGeometry(15, 0.52),
    new THREE.MeshStandardMaterial({
      color: "#c9cbd1",
      metalness: 0.85,
      roughness: 0.32,
      map: canvasTex(2048, 72, g => {
        g.fillStyle = "#fff"
        g.fillRect(0, 0, 2048, 72)
        g.fillStyle = "#1a1a1d"
        for (let i = 0; i <= 150; i++) {
          g.fillRect(i * 13.6, 0, 2, i % 10 === 0 ? 34 : i % 5 === 0 ? 24 : 14)
        }
      }),
    }),
  )
  ruler.rotation.x = -Math.PI / 2
  ruler.position.set(0.5, 0.012, TABLE.d / 2 - 0.6)
  props.add(ruler)

  // ── The contact sheet, and the ruby ring drawn round the chosen frame ──
  const sheetTex = sheetTexture()
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(SHEET.w, SHEET.h), new THREE.MeshBasicMaterial({ map: sheetTex, toneMapped: false }))
  sheet.rotation.x = -Math.PI / 2
  sheet.position.set(SHEET.cx, 0.012, SHEET.cz)
  props.add(sheet)
  const [fx, fz] = frameCentre(SHEET.chosen.col, SHEET.chosen.row)
  const ringPts: THREE.Vector3[] = []
  const RING_N = 80
  for (let i = 0; i <= RING_N; i++) {
    const u = i / RING_N
    const a = -0.5 + u * Math.PI * 2 * 1.1
    const wob = 1 + 0.06 * Math.sin(a * 3 + 1) + 0.05 * u
    ringPts.push(new THREE.Vector3(fx + Math.cos(a) * 0.78 * wob, 0.045, fz + Math.sin(a) * 0.62 * wob))
  }
  const RING_SEG = 160
  const ringMat = new THREE.MeshStandardMaterial({ color: COLOR.rubyBright, roughness: 0.28, metalness: 0.1, emissive: COLOR.ruby, emissiveIntensity: 0.5 })
  const ringGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ringPts), RING_SEG, 0.034, 8)
  const ring = new THREE.Mesh(ringGeo, ringMat)
  props.add(ring)
  const ringIndexPerSegment = 8 * 6

  // ── Film strips curling across the table ──
  const filmTex = canvasTex(2048, 160, g => {
    g.fillStyle = "#17120f"
    g.fillRect(0, 0, 2048, 160)
    const fw = 168
    for (let i = 0; i < 12; i++) drawThumb(g, 14 + i * (fw + 6), 34, fw - 8, 92, i + 3)
    g.globalCompositeOperation = "destination-out"
    for (let x = 6; x < 2048; x += 24) {
      g.beginPath()
      g.roundRect(x, 8, 12, 14, 3)
      g.fill()
      g.beginPath()
      g.roundRect(x, 138, 12, 14, 3)
      g.fill()
    }
  })
  const filmMat = new THREE.MeshStandardMaterial({ map: filmTex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.55, envMapIntensity: 1.1 })
  const stripA = new THREE.Mesh(
    ribbonGeometry([new THREE.Vector3(-10.8, 0.03, 4.6), new THREE.Vector3(-6.4, 0.05, 4.2), new THREE.Vector3(-3.2, 0.03, 5.1), new THREE.Vector3(0.6, 0.06, 4.4), new THREE.Vector3(2.4, 0.03, 5.2)], 1.05, 120, 2048 / 160),
    filmMat,
  )
  const stripB = new THREE.Mesh(
    ribbonGeometry([new THREE.Vector3(8.2, 0.03, -4.8), new THREE.Vector3(10.4, 0.05, -2.2), new THREE.Vector3(8.6, 0.03, 0.4), new THREE.Vector3(10.8, 0.05, 3.2)], 1.05, 90, 2048 / 160),
    filmMat,
  )
  props.add(stripA, stripB)

  // ── A loupe and two grease pencils ──
  const gold = new THREE.MeshStandardMaterial({ color: COLOR.goldBright, metalness: 1, roughness: 0.28, envMapIntensity: 1.5 })
  const loupe = new THREE.Group()
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.085, 24, 120), gold)
  rim.rotation.x = -Math.PI / 2 + 0.16
  const lens = new THREE.Mesh(
    new THREE.CircleGeometry(0.93, 72),
    new THREE.MeshStandardMaterial({ color: "#eaf0f4", transparent: true, opacity: 0.2, roughness: 0.02, metalness: 0.1, envMapIntensity: 2.4, depthWrite: false }),
  )
  lens.rotation.x = -Math.PI / 2 + 0.16
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 2.4, 20), new THREE.MeshStandardMaterial({ color: COLOR.ink3, roughness: 0.5, metalness: 0.4 }))
  handle.rotation.x = Math.PI / 2 - 0.16
  handle.position.set(0, 0.16, 2.1)
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.3, 20), gold)
  collar.rotation.x = Math.PI / 2 - 0.16
  collar.position.set(0, 0.14, 1.0)
  loupe.add(rim, lens, handle, collar)
  loupe.position.set(-0.4, 0.4, 2.2)
  loupe.rotation.y = 0.5
  props.add(loupe)
  const pencil = (x: number, z: number, rot: number) => {
    const grp = new THREE.Group()
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.6, 6), new THREE.MeshStandardMaterial({ color: COLOR.ruby, roughness: 0.3, metalness: 0.1, envMapIntensity: 1.3 }))
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.5, 6), new THREE.MeshStandardMaterial({ color: "#e8d6b8", roughness: 0.8 }))
    const lead = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 6), new THREE.MeshStandardMaterial({ color: COLOR.rubyBright, roughness: 0.4 }))
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.128, 0.22, 6), gold)
    tip.position.y = 2.05
    lead.position.y = 2.38
    band.position.y = -1.55
    grp.add(body, tip, lead, band)
    grp.rotation.z = Math.PI / 2
    grp.rotation.y = rot
    grp.position.set(x, 0.13, z)
    return grp
  }
  props.add(pencil(1.0, -4.1, 0.5), pencil(-2.2, -4.9, -0.3))

  // ── The safelight, glowing ruby: the colour of the site, and of a real darkroom ──
  const lamp = new THREE.Group()
  lamp.position.set(-19, 4.5, -9)
  lamp.lookAt(0, 3, 0)
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 1.9, 36), new THREE.MeshStandardMaterial({ color: COLOR.ink3, roughness: 0.4, metalness: 0.6 }))
  housing.rotation.x = Math.PI / 2
  const lampFace = new THREE.Mesh(new THREE.CircleGeometry(1.0, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff2a48"), toneMapped: false }))
  lampFace.position.z = 0.96
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), new THREE.MeshBasicMaterial({ map: glowTex, color: "#ff1f40", transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))
  halo.position.z = 1.2
  lamp.add(housing, lampFace, halo)
  props.add(lamp)

  // ── Bokeh: fairy lights behind the table. They are discs while the lens is open, points once focus lands ──
  const nLights = Math.round(170 * density)
  const sharpGeo = new THREE.PlaneGeometry(0.34, 0.34)
  const bokehGeo = new THREE.PlaneGeometry(1, 1)
  const sharpMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 1 })
  const bokehMat = new THREE.MeshBasicMaterial({ map: discTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 })
  const sharp = new THREE.InstancedMesh(sharpGeo, sharpMat, nLights)
  const bokeh = new THREE.InstancedMesh(bokehGeo, bokehMat, nLights)
  const m4 = new THREE.Matrix4()
  const dummy = new THREE.Object3D()
  const tints = ["#ffd9a0", "#fff1d6", "#ffd9a0", "#d9b26a", "#ff3a55"]
  let seed = 41
  const rnd = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  for (let i = 0; i < nLights; i++) {
    const phi = THREE.MathUtils.degToRad(150 + rnd() * 150)
    const r = 30 + rnd() * 8
    dummy.position.set(Math.cos(phi) * r, 1.5 + rnd() * 12, Math.sin(phi) * r)
    dummy.lookAt(0, 3, 0)
    dummy.scale.setScalar(1)
    dummy.updateMatrix()
    sharp.setMatrixAt(i, dummy.matrix)
    dummy.scale.setScalar(2.2 + rnd() * 2.6)
    dummy.updateMatrix()
    bokeh.setMatrixAt(i, m4.copy(dummy.matrix))
    const tint = c(tints[i % tints.length])
    sharp.setColorAt(i, tint)
    bokeh.setColorAt(i, tint)
  }
  sharp.frustumCulled = bokeh.frustumCulled = false
  props.add(sharp, bokeh)

  // ── The iris and the lens barrel ──
  const iris = new THREE.Group()
  iris.position.set(0, IRIS.y, IRIS.z)
  scene.add(iris)
  const R = IRIS.R
  const blade = new THREE.Shape()
  blade.moveTo(-0.5 * R, -0.8 * R)
  blade.lineTo(1.1 * R, -0.8 * R)
  blade.lineTo(1.25 * R, -0.45 * R)
  blade.lineTo(1.25 * R, 0)
  blade.lineTo(-0.5 * R, 0)
  blade.closePath()
  const bladeGeo = new THREE.ExtrudeGeometry(blade, { depth: 0.03, bevelEnabled: false })
  const bladeMat = new THREE.MeshStandardMaterial({ color: "#18181b", metalness: 0.9, roughness: 0.34, envMapIntensity: 1.6 })
  const blades: THREE.Mesh[] = []
  for (let i = 0; i < IRIS.blades; i++) {
    const m = new THREE.Mesh(bladeGeo, bladeMat)
    m.position.z = 0.025 * i
    blades.push(m)
    iris.add(m)
  }
  const mask = new THREE.Mesh(new THREE.RingGeometry(R, 90, 128), new THREE.MeshStandardMaterial({ color: "#0d0d0f", metalness: 0.7, roughness: 0.42, envMapIntensity: 1.2 }))
  mask.position.z = 0.4
  const rubyRing = new THREE.Mesh(new THREE.TorusGeometry(R * 1.015, 0.075, 20, 180), new THREE.MeshStandardMaterial({ color: COLOR.rubyBright, roughness: 0.22, metalness: 0.2, emissive: COLOR.ruby, emissiveIntensity: 0.4, envMapIntensity: 1.6 }))
  rubyRing.position.z = 0.43
  const goldRing = new THREE.Mesh(new THREE.TorusGeometry(R * 1.16, 0.028, 16, 180), gold)
  goldRing.position.z = 0.42
  const ticks = new THREE.InstancedMesh(unitBox, gold, 72)
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2
    const long = i % 6 === 0
    dummy.position.set(Math.cos(a) * R * 1.3, Math.sin(a) * R * 1.3, 0.42)
    dummy.rotation.set(0, 0, a + Math.PI / 2)
    dummy.scale.set(long ? 0.07 : 0.035, long ? 0.4 : 0.24, 0.03)
    dummy.updateMatrix()
    ticks.setMatrixAt(i, dummy.matrix)
  }
  ticks.frustumCulled = false
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.55, R * 1.55, 14, 72, 1, true), new THREE.MeshStandardMaterial({ color: "#101012", metalness: 0.75, roughness: 0.45, side: THREE.BackSide, envMapIntensity: 1 }))
  barrel.rotation.x = Math.PI / 2
  barrel.position.z = 7.4
  iris.add(mask, rubyRing, goldRing, ticks, barrel)
  // The barrel's ribs and the thin coated glints of the elements, each a different colour, as real coatings are.
  for (let i = 0; i < 5; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(R * 1.55, 0.09, 12, 120), gold)
    rib.position.z = 2.4 + i * 2.6
    iris.add(rib)
  }
  for (const [rad, z, col, op] of [[1.15, 1.6, "#c41e3a", 0.85], [1.75, 2.5, "#d9b26a", 0.7], [2.45, 3.5, "#7d8fd0", 0.55]] as const) {
    const el = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.035, 12, 120), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, toneMapped: false }))
    el.position.z = z
    iris.add(el)
  }

  // ── The print ──
  const fibre = canvasTex(1024, Math.round(1024 / aspect), g => {
    const w = g.canvas.width
    const h = g.canvas.height
    g.fillStyle = "#fff"
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 4200; i++) {
      const a = (i * 0.37) % 6.28
      g.strokeStyle = `rgba(110,100,86,${0.012 + (i % 5) * 0.006})`
      g.lineWidth = 0.7
      g.beginPath()
      const x = (i * 53.37) % w
      const y = (i * 91.19) % h
      g.moveTo(x, y)
      g.lineTo(x + Math.cos(a) * (3 + (i % 9)), y + Math.sin(a) * (3 + (i % 9)))
      g.stroke()
    }
  })
  const W_PX = quality === "low" ? 1024 : 2048
  const H_PX = Math.round(W_PX / aspect)
  const inkTex = canvasTex(W_PX, H_PX, g => g.clearRect(0, 0, W_PX, H_PX))
  /** Lays the letter's words, photographed from the real HTML, onto the print. Until then it is bare paper. */
  const setInk = (ink: CanvasImageSource | null) => {
    const g = (inkTex.image as HTMLCanvasElement).getContext("2d")!
    g.clearRect(0, 0, W_PX, H_PX)
    const w = ink ? (ink as HTMLCanvasElement).width ?? 1 : 0
    const h = ink ? (ink as HTMLCanvasElement).height ?? 1 : 0
    // An empty capture is simply bare paper, never an error.
    if (ink && w > 0 && h > 0) g.drawImage(ink, 0, 0, W_PX, H_PX)
    inkTex.needsUpdate = true
  }
  const printU = {
    uFibre: { value: fibre },
    uInk: { value: inkTex },
    uDevelop: { value: 0 },
    uFlat: { value: 0 },
    uPaper: { value: c("#ffffff") },
  }
  const printMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.62, envMapIntensity: 0.4 })
  printMat.onBeforeCompile = s => {
    Object.assign(s.uniforms, printU)
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 pageUv; varying vec2 vPage;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPage = pageUv;")
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec2 vPage;
        uniform sampler2D uFibre, uInk;
        uniform float uDevelop, uFlat;
        uniform vec3 uPaper;
        vec4 inkSample;
        float developed;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          // The image comes up in the developer from one corner, as it does in a tray.
          float front = vPage.x * 0.55 + (1.0 - vPage.y) * 0.45;
          developed = smoothstep(front * 0.7 - 0.05, front * 0.7 + 0.3, uDevelop * 1.05);
          vec3 fib = texture2D(uFibre, vPage).rgb;
          vec3 paperTone = diffuseColor.rgb * mix(vec3(1.0), fib, 0.85);
          vec3 latent = vec3(0.64, 0.66, 0.7);
          inkSample = texture2D(uInk, vPage);
          vec3 base = mix(latent, paperTone, developed);
          diffuseColor.rgb = mix(base, inkSample.rgb, inkSample.a * smoothstep(0.35, 0.9, developed));
        }`,
      )
      .replace(
        "#include <colorspace_fragment>",
        `#include <colorspace_fragment>
        {
          // The landing frame is the page's exact colours, unlit, so the hand-off cannot shift tone.
          vec3 flatLinear = mix(uPaper, inkSample.rgb, inkSample.a);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(flatLinear, 1.0)).rgb, uFlat);
        }`,
      )
  }
  const rad = PRINT_RADIUS * printW
  const shape = new THREE.Shape()
  const hw = printW / 2
  const hh = printH / 2
  shape.moveTo(-hw + rad, -hh)
  shape.lineTo(hw - rad, -hh)
  shape.quadraticCurveTo(hw, -hh, hw, -hh + rad)
  shape.lineTo(hw, hh - rad)
  shape.quadraticCurveTo(hw, hh, hw - rad, hh)
  shape.lineTo(-hw + rad, hh)
  shape.quadraticCurveTo(-hw, hh, -hw, hh - rad)
  shape.lineTo(-hw, -hh + rad)
  shape.quadraticCurveTo(-hw, -hh, -hw + rad, -hh)
  const printGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false, curveSegments: 14 })
  {
    const pos = printGeo.attributes.position
    const uv = new Float32Array(pos.count * 2)
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = pos.getX(i) / printW + 0.5
      uv[i * 2 + 1] = pos.getY(i) / printH + 0.5
    }
    printGeo.setAttribute("pageUv", new THREE.BufferAttribute(uv, 2))
  }
  printGeo.rotateX(-Math.PI / 2)
  const print = new THREE.Mesh(printGeo, printMat)
  print.position.set(PRINT.cx, PRINT.y, PRINT.cz)
  print.renderOrder = 6
  scene.add(print)
  const shadowTex = canvasTex(128, 128, g => {
    const r = g.createRadialGradient(64, 64, 6, 64, 64, 64)
    r.addColorStop(0, "rgba(0,0,0,0.55)")
    r.addColorStop(0.6, "rgba(0,0,0,0.18)")
    r.addColorStop(1, "rgba(0,0,0,0)")
    g.fillStyle = r
    g.fillRect(0, 0, 128, 128)
  })
  const flat = new THREE.PlaneGeometry(1, 1)
  flat.rotateX(-Math.PI / 2)
  const printShadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false })
  const printShadow = new THREE.Mesh(flat, printShadowMat)
  printShadow.scale.set(printW * 1.22, 1, printH * 1.16)
  printShadow.position.set(PRINT.cx + 0.05, 0.014, PRINT.cz + 0.07)
  printShadow.renderOrder = 5
  props.add(printShadow)

  // Under the landing frame the darkroom gives way to the page's own ground.
  const cover = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ color: COLOR.mist, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }))
  cover.scale.set(120, 1, 120)
  cover.position.set(PRINT.cx, 0.021, PRINT.cz)
  cover.renderOrder = 5.5
  scene.add(cover)

  const pose: Pose = { pos: [0, 0, 0], look: [0, 0, 0], up: [0, 1, 0], fov: 30, roll: 0 }
  const lookV = new THREE.Vector3()

  const apply = (t: number, camera: THREE.PerspectiveCamera) => {
    rig(t, pose)
    camera.position.set(pose.pos[0], pose.pos[1], pose.pos[2])
    camera.up.set(pose.up[0], pose.up[1], pose.up[2]).normalize()
    lookV.set(pose.look[0], pose.look[1], pose.look[2])
    camera.fov = pose.fov
    camera.near = 0.08
    camera.far = 400
    camera.updateProjectionMatrix()
    camera.lookAt(lookV)
    camera.rotateZ(pose.roll)

    // The iris: nine blades turning together, and gone once we are through.
    const through = t < 3.7
    iris.visible = through
    if (through) {
      const beta = irisBeta(t)
      blades.forEach((b, i) => {
        const a = (i / IRIS.blades) * Math.PI * 2
        b.position.x = Math.cos(a) * R
        b.position.y = Math.sin(a) * R
        b.rotation.z = a + Math.PI / 2 + beta
      })
    }

    // Focus: wide open the lights melt into discs; as focus lands they tighten to points.
    const defocus = ease(t, 2.8, 4.4) * (1 - ease(t, 11, 14.2))
    bokehMat.opacity = 0.42 * defocus
    sharpMat.opacity = 1 - 0.92 * defocus

    // The grease-pencil ring is drawn, reversibly, as the camera passes over the sheet.
    ringGeo.setDrawRange(0, Math.floor(circleDraw(t) * RING_SEG) * ringIndexPerSegment)

    // The print comes up in the developer, then is lit as the page itself.
    printU.uDevelop.value = developAmount(t)
    const land = ease(t, 18.6, 19.8)
    printU.uFlat.value = land
    printShadowMat.opacity = 0.5 * (1 - land)
    ;(cover.material as THREE.MeshBasicMaterial).opacity = land
    props.visible = t < 19.85
    safe.intensity = 260 * (1 - ease(t, 16, 19))
    key.intensity = 150 * (1 - ease(t, 17, 19.5) * 0.4)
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
    geos.forEach(g => {
      if (g !== unitBox) g.dispose()
    })
    mats.forEach(each => {
      ;(each as THREE.MeshStandardMaterial).map?.dispose()
      each.dispose()
    })
    for (const d of shared) d.dispose()
    fibre.dispose()
    inkTex.dispose()
    shadowTex.dispose()
    sheetTex.dispose()
    filmTex.dispose()
    void [PRINT_ASPECT]
  }

  return { scene, apply, setInk, dispose }
}
