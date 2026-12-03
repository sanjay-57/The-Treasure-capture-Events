import * as THREE from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"
import { Sky } from "three/examples/jsm/objects/Sky.js"
import { Reflector } from "three/examples/jsm/objects/Reflector.js"
import { mix, span, type Quality } from "../madurai/timeline"
import { relief, roughnessVariation } from "../cinema/relief"
import { displayedAs } from "../cinema/post"
import { leafGeometry, petalGeometry, roseGeometry, worldShaded } from "../covenant/scene"
import { BISMILLAH, COLOR, NIKAH_LANDED, PLACE, nikahCamera } from "./story"

/*
 * The garden pavilion, authored in code: an original Indo-Islamic composition, not a copy
 * of any real building. A red-sandstone gateway with a cusped arch, a charbagh garden
 * with a long reflecting pool, and a white marble pavilion on a terrace under an onion
 * dome, at golden hour. Metres at human scale; the journey runs from +z to -z.
 *
 * Realism comes from light more than from detail: a physical sky that also lights the
 * scene (image-based light), a low sun with long soft shadows, a true mirror for the
 * water, veined marble with a clear polish, carved lattice screens that throw patterned
 * light, and lantern flames bright enough to bloom. Everything is posed from story time
 * alone, so any scroll position can be jumped to.
 */

export interface NikahCopy {
  names: [string, string]
  dateLine: string
  ta: boolean
  /** The couple's own image, if one was supplied. */
  photo?: string
}

const c = (hex: string) => new THREE.Color(hex)
const unitBox = new THREE.BoxGeometry(1, 1, 1)
/** Low golden-hour sun from front-left: long shadows down the garden, light through the west screens. */
const SUN_DIR = new THREE.Vector3(-0.56, 0.125, 0.8).normalize()
let anisotropy = 8

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, color = true) {
  const el = document.createElement("canvas")
  el.width = w
  el.height = h
  draw(el.getContext("2d")!)
  const t = new THREE.CanvasTexture(el)
  if (color) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = anisotropy
  return t
}

// ─── Shapes ──────────────────────────────────────────────────────────────────

/**
 * A cusped (multifoil) pointed arch, as points from the left springing to the right.
 * The cusps project into the opening; between them the lobes sit back in the stone.
 */
function cuspedArch(cx: number, w: number, spring: number, rise: number, lobes: number, depth: number) {
  const hw = w / 2
  const pts: THREE.Vector2[] = []
  const N = 64
  const centre = new THREE.Vector2(cx, spring + rise * 0.2)
  const curve = (s: number) => {
    // Two quadratic halves meeting at a point, like a four-centred Mughal arch.
    const left = s < 0.5
    const u = left ? s * 2 : (s - 0.5) * 2
    const p0 = left ? new THREE.Vector2(cx - hw, spring) : new THREE.Vector2(cx, spring + rise)
    const p1 = left ? new THREE.Vector2(cx - hw, spring + rise * 0.74) : new THREE.Vector2(cx + hw, spring + rise * 0.74)
    const p2 = left ? new THREE.Vector2(cx, spring + rise) : new THREE.Vector2(cx + hw, spring)
    return new THREE.Vector2(
      (1 - u) * (1 - u) * p0.x + 2 * (1 - u) * u * p1.x + u * u * p2.x,
      (1 - u) * (1 - u) * p0.y + 2 * (1 - u) * u * p1.y + u * u * p2.y,
    )
  }
  for (let i = 0; i <= N; i++) {
    const s = i / N
    const p = curve(s)
    if (lobes > 0 && depth > 0) {
      const k = Math.pow(1 - Math.abs(Math.sin(Math.PI * lobes * s)), 1.6)
      const toward = centre.clone().sub(p).normalize()
      p.addScaledVector(toward, depth * k)
    }
    pts.push(p)
  }
  return pts
}

/** A wall face W × H (bottom centre at the origin) with arched openings that reach the floor. */
function facade(W: number, H: number, openings: { cx: number; w: number; spring: number; rise: number; lobes: number; cusp: number }[]) {
  const s = new THREE.Shape()
  s.moveTo(-W / 2, 0)
  s.lineTo(-W / 2, H)
  s.lineTo(W / 2, H)
  s.lineTo(W / 2, 0)
  for (const o of [...openings].sort((a, b) => b.cx - a.cx)) {
    s.lineTo(o.cx + o.w / 2, 0)
    const arch = cuspedArch(o.cx, o.w, o.spring, o.rise, o.lobes, o.cusp).reverse()
    for (const p of arch) s.lineTo(p.x, p.y)
    s.lineTo(o.cx - o.w / 2, 0)
  }
  s.closePath()
  return s
}

/** A thin band following an arch from floor to floor: an inlaid marble border. */
function archBand(cx: number, w: number, spring: number, rise: number, width: number) {
  const s = new THREE.Shape()
  const outer = cuspedArch(cx, w + width * 2, spring, rise + width, 0, 0)
  const inner = cuspedArch(cx, w, spring, rise, 0, 0).reverse()
  s.moveTo(cx - w / 2 - width, 0)
  for (const p of outer) s.lineTo(p.x, p.y)
  s.lineTo(cx + w / 2 + width, 0)
  s.lineTo(cx + w / 2, 0)
  for (const p of inner) s.lineTo(p.x, p.y)
  s.lineTo(cx - w / 2, 0)
  s.closePath()
  return s
}

/** An eight-pointed star: two squares, one turned by 45°. */
function starShape(r: number, inner = 0.76) {
  const s = new THREE.Shape()
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 8
    const rr = i % 2 ? r * inner : r
    const x = Math.cos(a) * rr
    const y = Math.sin(a) * rr
    if (i === 0) s.moveTo(x, y)
    else s.lineTo(x, y)
  }
  s.closePath()
  return s
}

/** The onion dome's profile, base radius 1, smoothed through a spline. Height ≈ 1.5. */
function domeGeometry(segments: number) {
  const keys = [
    [0.98, 0], [1.08, 0.2], [1.13, 0.42], [1.09, 0.64], [0.96, 0.86], [0.74, 1.06],
    [0.47, 1.22], [0.24, 1.34], [0.1, 1.43], [0.035, 1.5], [0, 1.52],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const spline = new THREE.SplineCurve(keys)
  const pts = spline.getPoints(72)
  pts[pts.length - 1].x = 0
  return new THREE.LatheGeometry(pts, segments)
}

/** The finial: stacked gilt bulbs and a crescent. */
function finialGeometry() {
  const pts = [
    [0.16, 0], [0.2, 0.06], [0.11, 0.14], [0.22, 0.34], [0.12, 0.52], [0.07, 0.58], [0.15, 0.72],
    [0.07, 0.86], [0.04, 0.9], [0.09, 1.02], [0.03, 1.12], [0.02, 1.4], [0, 1.42],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const body = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(48), 24)
  const moon = new THREE.TorusGeometry(0.16, 0.026, 10, 40, Math.PI * 1.35)
  moon.rotateZ(-Math.PI * 0.175 + Math.PI / 2)
  moon.translate(0, 1.56, 0)
  body.deleteAttribute("uv")
  moon.deleteAttribute("uv")
  const g = mergeGeometries([body.toNonIndexed(), moon.toNonIndexed()])!
  g.computeVertexNormals()
  return g
}

/** A faceted lantern (fanoos), 1 m tall from its base: brass caps and a glowing body. */
function lanternGeometries() {
  const lathe = (pts: number[][], seg: number) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg)
  const caps = mergeGeometries([
    lathe([[0, 0], [0.12, 0.02], [0.17, 0.08], [0.15, 0.12], [0.2, 0.16], [0, 0.16]], 8).toNonIndexed(),
    lathe([[0, 0.72], [0.22, 0.72], [0.2, 0.76], [0.13, 0.86], [0.05, 0.96], [0.035, 1.02], [0, 1.03]], 8).toNonIndexed(),
    new THREE.TorusGeometry(0.06, 0.012, 8, 24).translate(0, 1.08, 0).toNonIndexed(),
  ].map(g => { g.deleteAttribute("uv"); return g }))!
  caps.computeVertexNormals()
  const glow = lathe([[0.17, 0.16], [0.24, 0.3], [0.255, 0.44], [0.23, 0.6], [0.2, 0.72]], 8)
  // Brass ribs at the facets read as the lantern's frame.
  const ribs: THREE.BufferGeometry[] = []
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const rib = new THREE.CylinderGeometry(0.009, 0.009, 0.58, 4)
    rib.translate(0, 0.44, 0)
    rib.applyMatrix4(new THREE.Matrix4().makeTranslation(Math.cos(a) * 0.245, 0, Math.sin(a) * 0.245))
    rib.deleteAttribute("uv")
    ribs.push(rib.toNonIndexed())
  }
  const frame = mergeGeometries([caps, ...ribs])!
  frame.computeVertexNormals()
  return { frame, glow }
}

/** A long jasmine strand's bud. */
function budGeometry() {
  const g = new THREE.SphereGeometry(1, 8, 6)
  g.scale(0.55, 1, 0.55)
  return g
}

// ─── Surfaces ────────────────────────────────────────────────────────────────

/** Polished white marble: clouded, softly veined, faint slab joints, a thin clear polish. */
function marble(color: string, key: string, opts: { joints?: number; rough?: number; vein?: number } = {}) {
  const joints = opts.joints ?? 0
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: opts.rough ?? 0.3, clearcoat: 0.35, clearcoatRoughness: 0.28 })
  return worldShaded(
    m,
    `marble-${key}-${joints}`,
    `vec3 q = vWorld * 0.55;
     float warp = n3(q * 1.3) * 2.0 + n3(q * 3.1 + 7.0);
     float band = sin((q.x * 0.8 + q.y * 1.7 + q.z * 0.6 + warp * 1.9) * 3.2);
     float px = length(fwidth(q));
     float vein = pow(1.0 - abs(band), 7.0) * (0.35 + 0.65 * n3(q * 2.2 + 3.0)) * fadeBy(px * 3.0);
     float fine = pow(1.0 - abs(sin((q.x * 2.3 - q.y * 1.1 + q.z * 1.9 + warp * 3.4) * 5.0)), 14.0) * n3(q * 4.0) * fadeBy(px * 10.0);
     diffuseColor.rgb *= 0.95 + 0.07 * n3(q * 0.9) + 0.03 * n3(q * 3.7);
     diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.8, 0.81, 0.84), clamp(vein * 0.32 + fine * 0.14, 0.0, 1.0) * ${(opts.vein ?? 1).toFixed(2)});
     ${joints > 0 ? `diffuseColor.rgb *= 1.0 - 0.1 * slabJoint(vWorld);` : ""}`,
    {
      common: `float slabJoint(vec3 w){ vec2 s = vec2((w.x + w.z) / ${(joints * 1.6 || 1).toFixed(2)}, w.y / ${(joints || 1).toFixed(2)});
        s.x += 0.5 * step(1.0, mod(floor(s.y), 2.0)); vec2 g = abs(fract(s) - 0.5);
        float f = fwidth(s.x) + fwidth(s.y);
        return smoothstep(0.488 - f, 0.496, max(g.x, g.y)) * (1.0 - smoothstep(0.12, 0.42, f)); }`,
      relief: relief(`0.6 * n3(p * 4.0) + 0.4 * n3(p * 13.0)${joints > 0 ? " - 1.2 * slabJoint(vWorld)" : ""}`, 0.004, 1, 13),
      roughness: roughnessVariation(`n3(vWorld * 2.1)`, 0.08),
    },
  )
}

/** Red sandstone: horizontal bedding, block-to-block tone, crisp coursed joints, a coarse tooled face. */
function sandstone(color: string, key: string, niches = false) {
  return worldShaded(
    new THREE.MeshStandardMaterial({ color, roughness: 0.9 }),
    `sandstone-${key}-${niches}`,
    `vec2 s = vec2((vWorld.x + vWorld.z) / 1.25, vWorld.y / 0.46);
     s.x += 0.5 * step(1.0, mod(floor(s.y), 2.0));
     vec2 g = abs(fract(s) - 0.5);
     float w = fwidth(s.y) + fwidth(s.x);
     float line = smoothstep(0.476 - w, 0.49 + w, max(g.x, g.y)) * fadeBy(w);
     vec2 id = floor(s);
     float tone = fract(sin(dot(id, vec2(12.98, 78.23))) * 43758.5);
     float px = length(fwidth(vWorld));
     float bed = n3(vec3(vWorld.x * 0.5 + vWorld.z * 0.5, vWorld.y * 16.0, 0.0));
     diffuseColor.rgb *= 0.92 + 0.1 * mix(0.5, tone, fadeBy(w * 0.5));
     diffuseColor.rgb *= 0.92 + 0.12 * mix(0.5, bed, fadeBy(px * 16.0));
     diffuseColor.rgb *= 0.95 + 0.08 * mix(0.5, n3(vWorld * 9.0), fadeBy(px * 9.0));
     diffuseColor.rgb *= 1.0 - 0.13 * line;
     ${niches ? "diffuseColor.rgb *= 1.0 - 0.2 * niche(vWorld);" : ""}`,
    {
      common: `float course(vec3 w){ vec2 s = vec2((w.x + w.z) / 1.25, w.y / 0.46);
        s.x += 0.5 * step(1.0, mod(floor(s.y), 2.0)); vec2 g = abs(fract(s) - 0.5);
        return smoothstep(0.47, 0.49, max(g.x, g.y)); }
        /* Blind arcade: a pointed niche every 2.6 m along the wall, 0.4 to 3.4 m high. */
        float niche(vec3 w){ float u = fract((w.x + w.z) / 2.6) - 0.5; float y = w.y;
          float side = step(abs(u), 0.32) * step(0.4, y) * step(y, 2.6);
          float top = step(2.6, y) * step(y - 2.6, (0.32 - abs(u)) * 2.6);
          return clamp(side + top, 0.0, 1.0); }`,
      relief: relief(`0.55 * n3(p * 7.0) + 0.45 * n3(p.zxy * 21.0 + 1.3) - 1.1 * course(vWorld)${niches ? " - 3.0 * niche(vWorld)" : ""}`, 0.02, 1, 21),
      roughness: roughnessVariation(`n3(vWorld * 1.7)`, 0.06),
    },
  )
}

// ─── The card ────────────────────────────────────────────────────────────────

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath()
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 8
    const rr = i % 2 ? r * 0.72 : r
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
  }
  g.closePath()
}

/** Draws the invitation's face. A supplied photo is contained, never stretched; otherwise it is fully typographic. */
function drawCard(g: CanvasRenderingContext2D, copy: NikahCopy, photo: HTMLImageElement | null) {
  const scale = g.canvas.width / 640
  g.setTransform(scale, 0, 0, scale, 0, 0)
  const W = 640
  const H = 880
  g.fillStyle = COLOR.ivory
  g.fillRect(0, 0, W, H)
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(120,104,80,${(i % 7) * 0.006})`
    g.fillRect((i * 97.13) % W, (i * 53.71) % H, 0.8, 0.8)
  }
  // A double gold rule with eight-pointed stars at the corners.
  g.strokeStyle = COLOR.gold
  g.lineWidth = 3
  g.strokeRect(24, 24, W - 48, H - 48)
  g.lineWidth = 1.2
  g.strokeRect(36, 36, W - 72, H - 72)
  g.fillStyle = COLOR.gold
  for (const [x, y] of [[36, 36], [W - 36, 36], [36, H - 36], [W - 36, H - 36]]) {
    star(g, x, y, 15)
    g.fill()
  }
  g.fillStyle = COLOR.emerald
  for (const [x, y] of [[36, 36], [W - 36, 36], [36, H - 36], [W - 36, H - 36]]) {
    star(g, x, y, 6)
    g.fill()
  }
  g.textAlign = "center"
  g.textBaseline = "middle"
  g.fillStyle = COLOR.deepGold
  g.font = "400 34px 'Amiri', serif"
  g.direction = "rtl"
  g.fillText(BISMILLAH.ar, W / 2, 112)
  g.direction = "ltr"
  // A small rule beneath it.
  g.fillRect(W / 2 - 60, 150, 44, 1.5)
  g.fillRect(W / 2 + 16, 150, 44, 1.5)
  star(g, W / 2, 150.5, 6)
  g.fill()

  const font = (px: number) => (copy.ta ? `600 ${px}px 'Noto Serif Tamil', serif` : `italic 500 ${px}px 'Cormorant Garamond', serif`)
  const fit = (text: string, px: number, y: number) => {
    let size = px
    g.font = font(size)
    while (g.measureText(text).width > W - 110 && size > 24) {
      size -= 2
      g.font = font(size)
    }
    g.fillText(text, W / 2, y)
  }
  g.fillStyle = COLOR.charcoal
  if (photo) {
    const boxW = W - 140
    const boxH = H * 0.48
    const k = Math.min(boxW / photo.naturalWidth, boxH / photo.naturalHeight)
    const dw = photo.naturalWidth * k
    const dh = photo.naturalHeight * k
    g.fillStyle = COLOR.sand
    g.fillRect((W - boxW) / 2, 186, boxW, boxH)
    g.drawImage(photo, (W - dw) / 2, 186 + (boxH - dh) / 2, dw, dh)
    g.fillStyle = COLOR.charcoal
    fit(`${copy.names[0]}  &  ${copy.names[1]}`, 44, H * 0.8)
  } else {
    fit(copy.names[0], 70, H * 0.4)
    g.fillStyle = COLOR.gold
    g.font = font(42)
    g.fillText("&", W / 2, H * 0.5)
    g.fillStyle = COLOR.charcoal
    fit(copy.names[1], 70, H * 0.6)
  }
  g.fillStyle = COLOR.muted
  g.font = copy.ta ? font(26) : "500 28px 'Cormorant Garamond', serif"
  g.fillText(copy.dateLine, W / 2, H - 100)
  g.setTransform(1, 0, 0, 1, 0, 0)
}

/** Pierced lattice for the jali screens: white is stone, black is open. Tiles seamlessly. */
function jaliTexture() {
  const t = canvasTexture(512, 512, g => {
    g.fillStyle = "#fff"
    g.fillRect(0, 0, 512, 512)
    g.fillStyle = "#000"
    const cell = 128
    for (let y = 0; y <= 4; y++) {
      for (let x = 0; x <= 4; x++) {
        star(g, x * cell, y * cell, 46)
        g.fill()
        // Small lozenges between the stars.
        g.save()
        g.translate(x * cell + cell / 2, y * cell + cell / 2)
        g.rotate(Math.PI / 4)
        g.fillRect(-15, -15, 30, 30)
        g.restore()
      }
    }
    // Stone bars cross the stars, so each opening reads as carved, not punched.
    g.fillStyle = "#fff"
    for (let i = 0; i <= 8; i++) {
      g.fillRect(i * 64 - 4, 0, 8, 512)
      g.fillRect(0, i * 64 - 4, 512, 8)
    }
  }, false)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

/** A soft round pool of light for the ground under each lantern. */
function glowTexture() {
  return canvasTexture(128, 128, g => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    r.addColorStop(0, "rgba(255,255,255,1)")
    r.addColorStop(0.35, "rgba(255,255,255,0.45)")
    r.addColorStop(1, "rgba(255,255,255,0)")
    g.fillStyle = r
    g.fillRect(0, 0, 128, 128)
  })
}

// ─── The scene ───────────────────────────────────────────────────────────────

export function buildNikah(gl: THREE.WebGLRenderer, quality: Quality, copy: NikahCopy, invalidate: () => void) {
  anisotropy = gl.capabilities.getMaxAnisotropy()
  const scene = new THREE.Scene()
  const shadow = quality !== "low"
  const disposables: { dispose: () => void }[] = []
  const m4 = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const v = new THREE.Vector3()
  const sv = new THREE.Vector3()
  const euler = new THREE.Euler()
  let seed = 11
  const rnd = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  const density = quality === "low" ? 0.45 : quality === "medium" ? 0.75 : 1

  // ── Materials ──
  const whiteMarble = marble("#f3eee6", "wall", { joints: 0.9 })
  const plainMarble = marble("#f6f2ea", "plain", { rough: 0.26 })
  const domeMarble = marble("#f4efe7", "dome", { rough: 0.24, vein: 0.6 })
  const redStone = sandstone("#97573f", "gate")
  const wallStone = sandstone("#935a44", "wall", true)
  const paving = worldShaded(
    new THREE.MeshStandardMaterial({ color: "#c99a78", roughness: 0.86 }),
    "paving",
    `vec2 s = vWorld.xz / 0.9;
     vec2 g = abs(fract(s) - 0.5);
     float w = fwidth(s.x) + fwidth(s.y);
     float line = smoothstep(0.47 - w, 0.488 + w, max(g.x, g.y)) * fadeBy(w);
     float tone = fract(sin(dot(floor(s), vec2(12.98, 78.23))) * 43758.5);
     float px = length(fwidth(vWorld));
     diffuseColor.rgb *= 0.9 + 0.14 * mix(0.5, tone, fadeBy(w * 0.5));
     diffuseColor.rgb *= 0.94 + 0.1 * mix(0.5, n3(vWorld * 6.0), fadeBy(px * 6.0));
     diffuseColor.rgb *= 1.0 - 0.3 * line;`,
    {
      relief: relief(`0.6 * n3(p * 8.0) + 0.4 * n3(p * 23.0) - 1.4 * smoothstep(0.46, 0.49, max(abs(fract(vWorld.x / 0.9) - 0.5), abs(fract(vWorld.z / 0.9) - 0.5)))`, 0.012, 1, 23),
      roughness: roughnessVariation(`n3(vWorld * 1.4)`, 0.08),
    },
  )
  // The terrace floor: white marble inlaid with eight-pointed stars in sandstone and dark serpentine.
  const inlay = worldShaded(
    new THREE.MeshPhysicalMaterial({ color: "#f2ede4", roughness: 0.16, clearcoat: 0.6, clearcoatRoughness: 0.12 }),
    "inlay",
    `vec2 s = (vWorld.xz - vec2(0.0, -22.0)) / 1.2;
     vec2 f = fract(s) - 0.5;
     vec2 a = abs(f);
     float sq = max(a.x, a.y);
     float di = (a.x + a.y) * 0.7071;
     float st = min(sq, di);
     float w = (fwidth(s.x) + fwidth(s.y)) * 0.9;
     float fill = 1.0 - smoothstep(0.3 - w, 0.3 + w, st);
     float edge = (1.0 - smoothstep(0.02, 0.02 + w, abs(st - 0.3))) * fadeBy(w * 3.0);
     float grid = smoothstep(0.488 - w, 0.496 + w, sq) * fadeBy(w);
     diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.42, 0.3), fill * 0.62);
     diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.08, 0.16, 0.13), max(edge, grid * 0.6));
     float px = length(fwidth(vWorld));
     diffuseColor.rgb *= 0.97 + 0.05 * mix(0.5, n3(vWorld * 2.0), fadeBy(px * 2.0));`,
    { roughness: roughnessVariation(`n3(vWorld * 3.0)`, 0.05) },
  )
  const lawn = worldShaded(
    new THREE.MeshStandardMaterial({ color: "#5f7f3f", roughness: 0.96 }),
    "lawn",
    `float px = length(fwidth(vWorld));
     float a = n3(vWorld * 0.3); float b = n3(vWorld * 2.4); float d = n3(vWorld * 13.0);
     diffuseColor.rgb *= 0.8 + 0.26 * a + 0.12 * mix(0.5, b, fadeBy(px * 2.4)) + 0.12 * mix(0.5, d, fadeBy(px * 13.0));
     diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.04, 0.8), smoothstep(0.55, 0.8, a) * 0.5);`,
    { relief: relief(`0.6 * n3(p * 26.0) + 0.4 * n3(p * 61.0)`, 0.012, 1, 61) },
  )
  const foliageMat = (color: string, key: string) =>
    worldShaded(
      new THREE.MeshStandardMaterial({ color, roughness: 0.82 }),
      `leafy-${key}`,
      `float px = length(fwidth(vWorld));
       float clump = n3(vWorld * 2.6);
       float leaf = n3(vWorld * 11.0);
       diffuseColor.rgb *= 0.55 + 0.55 * clump + 0.3 * mix(0.5, leaf, fadeBy(px * 11.0));`,
      {
        relief: relief(`0.55 * n3(p * 9.0) + 0.45 * n3(p * 23.0)`, 0.06, 1, 23),
        roughness: roughnessVariation(`n3(vWorld * 8.0)`, 0.16),
      },
    )
  const cypressMat = foliageMat("#2f4a2c", "cypress")
  const treeMat = foliageMat("#4b6534", "tree")
  const hedgeMat = foliageMat("#3f5f34", "hedge")
  const gold = new THREE.MeshStandardMaterial({ color: "#e2bd6e", metalness: 1, roughness: 0.2 })
  const brass = new THREE.MeshStandardMaterial({ color: "#b98a42", metalness: 1, roughness: 0.34 })
  const trunkMat = new THREE.MeshStandardMaterial({ color: "#5a4636", roughness: 0.9 })
  const petal = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.6, vertexColors: true, side: THREE.DoubleSide })
  const foliage = new THREE.MeshStandardMaterial({ color: "#5d8053", roughness: 0.6, vertexColors: true, side: THREE.DoubleSide })
  const jasmine = new THREE.MeshStandardMaterial({ color: "#fbf8ee", roughness: 0.55 })
  const velvet = new THREE.MeshPhysicalMaterial({
    map: canvasTexture(256, 1024, g => {
      g.fillStyle = COLOR.emerald
      g.fillRect(0, 0, 256, 1024)
      g.fillStyle = COLOR.gold
      g.fillRect(14, 0, 6, 1024)
      g.fillRect(236, 0, 6, 1024)
      for (let y = 32; y < 1024; y += 64) {
        star(g, 128, y, 14)
        g.fill()
      }
    }),
    roughness: 0.85,
    sheen: 1,
    sheenColor: c("#2f8a72"),
    sheenRoughness: 0.4,
  })
  const silk = new THREE.MeshPhysicalMaterial({ color: COLOR.emerald, roughness: 0.42, sheen: 0.8, sheenColor: c("#6fc0a8"), side: THREE.DoubleSide })
  // Lantern light: HDR colours far above white, so only flames and lanterns bloom.
  const glowMat = new THREE.MeshBasicMaterial({ color: "#ffffff" })
  const flameMat = new THREE.MeshBasicMaterial({ color: "#ffffff" })

  // ── Sky and image-based light ──
  const sky = new Sky()
  sky.scale.setScalar(820)
  const skyU = sky.material.uniforms
  skyU.turbidity.value = 8
  skyU.rayleigh.value = 2.4
  skyU.mieCoefficient.value = 0.009
  skyU.mieDirectionalG.value = 0.86
  skyU.sunPosition.value.copy(SUN_DIR)
  scene.add(sky)
  {
    // The same sky, plus warm sandstone ground, baked into the scene's environment light.
    const envScene = new THREE.Scene()
    const envSky = new Sky()
    envSky.scale.setScalar(60)
    envSky.material.uniforms.turbidity.value = 8
    envSky.material.uniforms.rayleigh.value = 2.4
    envSky.material.uniforms.mieCoefficient.value = 0.009
    envSky.material.uniforms.mieDirectionalG.value = 0.86
    envSky.material.uniforms.sunPosition.value.copy(SUN_DIR)
    envScene.add(envSky)
    const ground = new THREE.Mesh(new THREE.CircleGeometry(80, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#7c5a44" }))
    ground.position.y = -1.5
    envScene.add(ground)
    const pmrem = new THREE.PMREMGenerator(gl)
    const envRT = pmrem.fromScene(envScene, 0.02, 0.1, 200)
    scene.environment = envRT.texture
    scene.environmentIntensity = 0.55
    pmrem.dispose()
    disposables.push(envRT, envSky.geometry, envSky.material, ground.geometry, ground.material as THREE.Material)
  }
  // A thin crescent low in the eastern sky, opposite the sun.
  const moonTex = canvasTexture(256, 256, g => {
    g.fillStyle = "#fff"
    g.beginPath()
    g.arc(128, 128, 90, 0, Math.PI * 2)
    g.fill()
    g.globalCompositeOperation = "destination-out"
    g.beginPath()
    g.arc(160, 108, 84, 0, Math.PI * 2)
    g.fill()
  })
  const moon = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: moonTex, color: new THREE.Color(1.6, 1.52, 1.36), transparent: true, depthWrite: false, fog: false }),
  )
  moon.position.set(120, 150, -560)
  moon.scale.setScalar(16)
  moon.lookAt(0, 0, 0)
  scene.add(moon)
  const fog = new THREE.FogExp2("#e4c39f", 0.0058)
  scene.fog = fog

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], parent: THREE.Object3D, cast = shadow, receive = shadow) => {
    const m = new THREE.Mesh(geo, mat)
    m.castShadow = cast
    m.receiveShadow = receive
    parent.add(m)
    return m
  }
  const box = (mat: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, cast = shadow) => {
    const m = add(unitBox, mat, parent, cast)
    m.scale.set(w, h, d)
    m.position.set(x, y, z)
    return m
  }
  const extrude = (shape: THREE.Shape, depth: number, curveSegments = 24) =>
    new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments })
  const instanced = (geo: THREE.BufferGeometry, mat: THREE.Material, mats: THREE.Matrix4[], parent: THREE.Object3D, cast = shadow, colors?: THREE.Color[]) => {
    const im = new THREE.InstancedMesh(geo, mat, mats.length)
    mats.forEach((mm, i) => im.setMatrixAt(i, mm))
    colors?.forEach((col, i) => im.setColorAt(i, col))
    im.castShadow = cast
    im.receiveShadow = shadow
    im.frustumCulled = false
    parent.add(im)
    return im
  }
  const at = (x: number, y: number, z: number, s = 1, ry = 0) =>
    new THREE.Matrix4().compose(v.set(x, y, z), q.setFromEuler(euler.set(0, ry, 0)), sv.setScalar(s))

  // ── Ground ──
  const outside = new THREE.Group()
  scene.add(outside)
  const ground = add(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), lawn, outside, false)
  ground.position.y = -0.01
  // Forecourt before the gate, and the walk on either side of the pool up to the terrace steps.
  box(paving, outside, 0, 0.04, 31.5, 22, 0.08, 12, false)
  box(paving, outside, 0, 0.04, 20.3, 8.4, 0.08, 10.6, false)
  box(paving, outside, -3, 0.04, 4.5, 2.4, 0.08, 21, false)
  box(paving, outside, 3, 0.04, 4.5, 2.4, 0.08, 21, false)
  box(paving, outside, 0, 0.04, -7.2, 8.4, 0.08, 2.4, false)
  // The cross-axis of the four-part garden.
  box(paving, outside, -17, 0.04, 4, 25.6, 0.08, 2.6, false)
  box(paving, outside, 17, 0.04, 4, 25.6, 0.08, 2.6, false)

  // ── The reflecting pool ──
  const POOL_LEN = PLACE.poolFrom - PLACE.poolTo
  const POOL_Z = (PLACE.poolFrom + PLACE.poolTo) / 2
  const POOL_W = PLACE.poolHalf * 2
  for (const x of [-1, 1]) box(plainMarble, outside, x * (PLACE.poolHalf + 0.15), 0.11, POOL_Z, 0.3, 0.22, POOL_LEN + 0.6, false)
  for (const z of [PLACE.poolFrom + 0.15, PLACE.poolTo - 0.15]) box(plainMarble, outside, 0, 0.11, z, POOL_W + 0.6, 0.22, 0.3, false)
  let water: THREE.Mesh
  let waterU: { uTime: { value: number } } | null = null
  if (quality === "low") {
    water = add(new THREE.PlaneGeometry(POOL_W, POOL_LEN).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#1d3a3a", roughness: 0.04, metalness: 0.1 }), outside, false, false)
  } else {
    const res = quality === "high" ? 1024 : 640
    const reflector = new Reflector(new THREE.PlaneGeometry(POOL_W, POOL_LEN), {
      textureWidth: res,
      textureHeight: Math.round(res * 1.6),
      clipBias: 0.002,
      multisample: quality === "high" ? 4 : 0,
      shader: {
        name: "PoolShader",
        uniforms: {
          color: { value: null },
          tDiffuse: { value: null },
          textureMatrix: { value: null },
          uTime: { value: 0 },
          uDeep: { value: c("#16302f") },
        },
        vertexShader: /* glsl */ `
          uniform mat4 textureMatrix;
          varying vec4 vUv;
          varying vec3 vWorldPos;
          void main() {
            vUv = textureMatrix * vec4(position, 1.0);
            vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D tDiffuse;
          uniform float uTime;
          uniform vec3 uDeep;
          varying vec4 vUv;
          varying vec3 vWorldPos;
          void main() {
            vec2 w = vWorldPos.xz;
            // Still water, barely breathing: a few slow, faint ripples.
            float n = sin(w.x * 5.0 + uTime * 1.3) * 0.5 + sin(w.y * 3.1 - uTime * 0.9) * 0.5 + sin((w.x + w.y) * 11.0 + uTime * 2.1) * 0.2;
            vec4 uv = vUv;
            uv.xy += vec2(n * 0.006, n * 0.004) * uv.w;
            vec3 refl = texture2DProj(tDiffuse, uv).rgb;
            vec3 V = normalize(cameraPosition - vWorldPos);
            float f = 0.04 + 0.96 * pow(1.0 - max(V.y, 0.0), 5.0);
            f = clamp(0.16 + f, 0.0, 0.96);
            gl_FragColor = vec4(mix(uDeep, refl * 0.94, f), 1.0);
            #include <colorspace_fragment>
          }`,
      },
    })
    reflector.rotation.x = -Math.PI / 2
    reflector.userData.noOcclusion = true
    outside.add(reflector)
    water = reflector
    waterU = (reflector.material as THREE.ShaderMaterial).uniforms as unknown as { uTime: { value: number } }
    disposables.push({ dispose: () => reflector.dispose() })
  }
  water.position.set(0, 0.08, POOL_Z)

  // ── Gateway ──
  const gate = new THREE.Group()
  scene.add(gate)
  const GZ = PLACE.gateZ
  // The deep passage block, its iwan (the tall recessed arch) in front, then marble inlay.
  const passage = extrude(facade(16, 11.6, [{ cx: 0, w: 4.4, spring: 4.6, rise: 2.5, lobes: 9, cusp: 0.14 }]), 3, 36)
  add(passage, redStone, gate).position.set(0, 0, GZ - 1.5)
  const iwan = extrude(facade(16, 11.6, [{ cx: 0, w: 6.6, spring: 5.2, rise: 3.5, lobes: 0, cusp: 0 }]), 0.9, 48)
  add(iwan, redStone, gate).position.set(0, 0, GZ + 1.5)
  add(extrude(archBand(0, 6.6, 5.2, 3.5, 0.24), 0.06, 48), whiteMarble, gate).position.set(0, 0, GZ + 2.4)
  add(extrude(archBand(0, 4.4, 4.6, 2.5, 0.16), 0.05, 36), whiteMarble, gate).position.set(0, 0, GZ + 1.5)
  // The rectangular frame (alfiz) around the arch, and a second, finer one.
  for (const [hw, top, t] of [[4.25, 10.1, 0.24], [4.75, 10.6, 0.12]] as const) {
    box(whiteMarble, gate, -hw, top / 2, GZ + 2.43, t, top, 0.06)
    box(whiteMarble, gate, hw, top / 2, GZ + 2.43, t, top, 0.06)
    box(whiteMarble, gate, 0, top, GZ + 2.43, hw * 2 + t, t, 0.06)
  }
  // Star medallions in the spandrels.
  const medal = extrude(starShape(0.62), 0.06, 4)
  for (const x of [-2.9, 2.9]) add(medal, whiteMarble, gate).position.set(x, 9.1, GZ + 2.4)
  // A cornice and a crenellated parapet of small merlons.
  box(whiteMarble, gate, 0, 11.7, GZ + 0.5, 16.6, 0.22, 4.4)
  {
    const merlons: THREE.Matrix4[] = []
    for (let x = -7.6; x <= 7.61; x += 0.8) merlons.push(new THREE.Matrix4().compose(v.set(x, 12.05, GZ + 2.4), q.identity(), sv.set(0.42, 0.5, 0.36)))
    instanced(unitBox, redStone, merlons, gate)
  }
  // Octagonal turrets with marble bands, each crowned by a small domed kiosk (chhatri).
  const domeGeo = domeGeometry(quality === "low" ? 32 : 64)
  const finialGeo = finialGeometry()
  const chhatri = (x: number, y: number, z: number, s: number, parent: THREE.Object3D) => {
    box(whiteMarble, parent, x, y + 0.08 * s, z, 2.3 * s, 0.16 * s, 2.3 * s)
    const cols: THREE.Matrix4[] = []
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cols.push(new THREE.Matrix4().compose(v.set(x + dx * 0.85 * s, y + 0.16 * s + 0.65 * s, z + dz * 0.85 * s), q.identity(), sv.set(0.16 * s, 1.3 * s, 0.16 * s)))
    instanced(new THREE.CylinderGeometry(0.5, 0.5, 1, 10), whiteMarble, cols, parent)
    box(whiteMarble, parent, x, y + 1.55 * s, z, 2.4 * s, 0.18 * s, 2.4 * s)
    const d = add(domeGeo, domeMarble, parent)
    d.position.set(x, y + 1.64 * s, z)
    d.scale.setScalar(0.95 * s)
    const f = add(finialGeo, gold, parent, false)
    f.position.set(x, y + 1.64 * s + 1.42 * s, z)
    f.scale.setScalar(0.7 * s)
  }
  for (const x of [-8.6, 8.6]) {
    const tower = add(new THREE.CylinderGeometry(1, 1.06, 12.8, 8), redStone, gate)
    tower.position.set(x, 6.4, GZ + 1)
    tower.rotation.y = Math.PI / 8
    for (const y of [2.6, 5.4, 8.2, 11]) {
      const band = add(new THREE.CylinderGeometry(1.08, 1.08, 0.16, 8), whiteMarble, gate)
      band.position.set(x, y, GZ + 1)
      band.rotation.y = Math.PI / 8
    }
    chhatri(x, 12.8, GZ + 1, 0.8, gate)
  }
  // Perimeter walls with a blind arcade, running away round the garden.
  box(wallStone, gate, -20.5, 2.3, GZ, 23, 4.6, 0.8)
  box(wallStone, gate, 20.5, 2.3, GZ, 23, 4.6, 0.8)
  box(wallStone, outside, -32, 2.3, -6, 0.8, 4.6, 60)
  box(wallStone, outside, 32, 2.3, -6, 0.8, 4.6, 60)
  box(wallStone, outside, 0, 2.3, -36, 64.8, 4.6, 0.8)
  for (const [x, z, w, d] of [[-20.5, GZ, 23.2, 1], [20.5, GZ, 23.2, 1], [-32, -6, 1, 60.2], [32, -6, 1, 60.2], [0, -36, 65, 1]] as const) {
    box(whiteMarble, x === 0 || Math.abs(x) === 32 ? outside : gate, x, 4.68, z, w, 0.16, d)
  }

  // The marble bench before the gate: the card, a lit lantern, jasmine and petals.
  const bench = new THREE.Group()
  scene.add(bench)
  for (const [w, h, d, y] of [[1.6, 0.14, 2.5, 0.07], [1.32, 0.56, 2.2, 0.42], [1.42, 0.07, 2.32, 0.735], [1.58, 0.13, 2.5, 0.84]] as const) {
    box(plainMarble, bench, -1.6, y, 30.1, w, h, d)
  }
  const faceTexture = canvasTexture(1280, 1760, g => drawCard(g, copy, null))
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTexture, roughness: 0.82 })
  const edge = new THREE.MeshStandardMaterial({ color: COLOR.ivory, roughness: 0.86 })
  const card = add(new THREE.BoxGeometry(0.66, 0.012, 0.91), [edge, edge, faceMat, edge, edge, edge], bench, shadow, false)
  card.position.set(-1.58, 0.913, 30.08)
  card.rotation.y = -0.16
  const bandTex = canvasTexture(128, 16, g => {
    const l = g.createLinearGradient(0, 0, 128, 0)
    l.addColorStop(0, "rgba(255,255,255,0)")
    l.addColorStop(0.5, "rgba(255,236,200,0.55)")
    l.addColorStop(1, "rgba(255,255,255,0)")
    g.fillStyle = l
    g.fillRect(0, 0, 128, 16)
  })
  const bandMat = new THREE.MeshBasicMaterial({ map: bandTex, transparent: true, depthWrite: false })
  const lightBand = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 1), bandMat)
  lightBand.rotation.x = -Math.PI / 2
  lightBand.position.y = 0.0065
  card.add(lightBand)

  // ── Lanterns: one on the bench, a row along each side of the pool, floor lanterns by the folio ──
  const lantern = lanternGeometries()
  const flameGeo = new THREE.SphereGeometry(1, 10, 8).scale(0.5, 1, 0.5)
  type Lamp = { x: number; y: number; z: number; s: number; on: [number, number] }
  const lamps: Lamp[] = [{ x: -1.02, y: 0.905, z: 29.72, s: 0.42, on: [-1, 0] }]
  const POSTS: [number, number][] = []
  for (let z = 19; z >= -6; z -= 5) for (const x of [-4.05, 4.05]) POSTS.push([x, z])
  POSTS.forEach(([x, z]) => lamps.push({ x, y: 1.62, z, s: 0.62, on: [5.2 + (19 - z) * 0.13, 6.4 + (19 - z) * 0.13] }))
  for (const x of [-1.65, 1.65]) lamps.push({ x, y: PLACE.terraceY, z: PLACE.folioZ + 0.9, s: 0.95, on: [13.5, 15] })
  // Posts: a slim brass pole on a marble base.
  instanced(new THREE.CylinderGeometry(0.035, 0.045, 1.6, 10), brass, POSTS.map(([x, z]) => at(x, 0.85, z)), outside)
  instanced(new THREE.CylinderGeometry(0.16, 0.2, 0.18, 12), plainMarble, POSTS.map(([x, z]) => at(x, 0.12, z)), outside)
  const lampFrames = instanced(lantern.frame, brass, lamps.map(l => at(l.x, l.y, l.z, l.s)), scene, false)
  const lampGlass = instanced(lantern.glow, glowMat, lamps.map(l => at(l.x, l.y, l.z, l.s)), scene, false, lamps.map(() => new THREE.Color(0, 0, 0)))
  const lampFlames = instanced(flameGeo, flameMat, lamps.map(l => at(l.x, l.y + 0.42 * l.s, l.z, 0.05 * l.s)), scene, false, lamps.map(() => new THREE.Color(0, 0, 0)))
  lampFrames.receiveShadow = false
  // Pools of lantern light on the stone beneath.
  const glowMap = glowTexture()
  const poolsMat = new THREE.MeshBasicMaterial({ map: glowMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
  const pools = instanced(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    poolsMat,
    lamps.map(l => new THREE.Matrix4().compose(v.set(l.x, l.y === 1.62 ? 0.095 : l.y + 0.004, l.z), q.identity(), sv.set(l.s * 4.2, 1, l.s * 4.2))),
    scene,
    false,
    lamps.map(() => new THREE.Color(0, 0, 0)),
  )
  pools.receiveShadow = false

  // Floating diyas on the pool, lit in a wave as the camera passes.
  const DIYAS = quality === "low" ? 10 : 22
  const diyaSpots: { x: number; z: number; on: number }[] = []
  for (let i = 0; i < DIYAS; i++) {
    const z = PLACE.poolFrom - 1 - (i / (DIYAS - 1)) * (POOL_LEN - 2) + (rnd() - 0.5) * 0.5
    diyaSpots.push({ x: (i % 2 ? 0.62 : -0.62) + (rnd() - 0.5) * 0.3, z, on: 6.8 + (PLACE.poolFrom - z) * 0.2 })
  }
  const diyaGeo = new THREE.LatheGeometry([[0, 0], [0.07, 0.005], [0.1, 0.03], [0.11, 0.055], [0.095, 0.06], [0, 0.04]].map(([r, y]) => new THREE.Vector2(r, y)), 20)
  const diyas = instanced(diyaGeo, brass, diyaSpots.map(d => at(d.x, 0.08, d.z)), outside, false)
  const diyaFlames = instanced(flameGeo, flameMat, diyaSpots.map(d => at(d.x, 0.17, d.z, 0.035)), outside, false, diyaSpots.map(() => new THREE.Color(0, 0, 0)))
  // Rose petals resting on the water.
  {
    const floatPetal = petalGeometry(0.34, 1, 0.08, 0.1, 4, 4, 0.9)
    floatPetal.computeVertexNormals()
    const mats: THREE.Matrix4[] = []
    const cols: THREE.Color[] = []
    for (let i = 0; i < 160 * density; i++) {
      mats.push(new THREE.Matrix4().compose(
        v.set((rnd() - 0.5) * POOL_W * 0.9, 0.09, PLACE.poolTo + 0.4 + rnd() * (POOL_LEN - 0.8)),
        q.setFromEuler(euler.set(0.05, rnd() * 6.28, 0.05)),
        sv.setScalar(0.05 + rnd() * 0.03),
      ))
      cols.push(rnd() < 0.55 ? c("#b3122e") : c("#f7dfe3"))
    }
    instanced(floatPetal, petal, mats, outside, false, cols)
  }

  // ── Garden planting ──
  // Tall cypress in rows along the walk: dense, slightly irregular, darker in their folds.
  const cypressGeo = new THREE.SphereGeometry(1, 36, 48)
  {
    const pos = cypressGeo.attributes.position
    const n = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      n.fromBufferAttribute(pos, i)
      const taper = n.y > 0 ? 1 - 0.75 * Math.pow(n.y, 1.6) : 1 - 0.2 * n.y * n.y
      const bump = 1 + 0.06 * Math.sin(n.x * 9 + n.y * 21) * Math.cos(n.z * 11 - n.y * 15) + 0.04 * Math.sin(n.y * 37 + n.x * 5)
      pos.setXYZ(i, n.x * taper * bump, n.y, n.z * taper * bump)
    }
    cypressGeo.computeVertexNormals()
  }
  const cypressSpots: THREE.Matrix4[] = []
  for (let z = 20; z >= -7; z -= 4.5) {
    for (const x of [-6.2, 6.2]) {
      const h = 3.3 + rnd() * 0.5
      cypressSpots.push(new THREE.Matrix4().compose(v.set(x, h + 0.05, z), q.setFromEuler(euler.set(0, rnd() * 6, 0)), sv.set(0.72 + rnd() * 0.1, h, 0.72 + rnd() * 0.1)))
    }
  }
  for (const x of [-15, 15]) for (const z of [-12, -18, -24, -30]) cypressSpots.push(new THREE.Matrix4().compose(v.set(x, 3.9, z), q.identity(), sv.set(0.8, 3.9, 0.8)))
  instanced(cypressGeo, cypressMat, cypressSpots, outside)
  // Broad shade trees deeper in the garden: trunks and clumped crowns.
  const crownGeo = (() => {
    const parts: THREE.BufferGeometry[] = []
    for (let i = 0; i < 7; i++) {
      const s = new THREE.IcosahedronGeometry(1, 3)
      const a = (i / 7) * Math.PI * 2
      const r = i === 0 ? 0 : 0.95
      s.scale(1.1, 0.85, 1.1)
      s.translate(Math.cos(a) * r, (i === 0 ? 0.55 : 0) + (i % 2) * 0.25, Math.sin(a) * r)
      s.deleteAttribute("uv")
      parts.push(s)
    }
    const g = mergeGeometries(parts)!
    const pos = g.attributes.position
    const n = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      n.fromBufferAttribute(pos, i)
      const k = 1 + 0.08 * Math.sin(n.x * 7 + n.y * 5) * Math.cos(n.z * 6 - n.y * 4)
      pos.setXYZ(i, n.x * k, n.y * k, n.z * k)
    }
    g.computeVertexNormals()
    return g
  })()
  const trees: THREE.Matrix4[] = []
  const trunks: THREE.Matrix4[] = []
  for (const side of [-1, 1]) {
    for (const [x, z] of [[13, 16], [20, 12], [14, 7], [24, 0], [12, -2], [19, -6], [26, -12], [15, -14], [22, 19]]) {
      const s = 1.6 + rnd() * 0.7
      trees.push(new THREE.Matrix4().compose(v.set(side * x, 3.4 + s * 0.6, z), q.setFromEuler(euler.set(0, rnd() * 6, 0)), sv.setScalar(s)))
      trunks.push(new THREE.Matrix4().compose(v.set(side * x, 1.8, z), q.identity(), sv.set(1, 3.6, 1)))
    }
  }
  instanced(crownGeo, treeMat, trees, outside)
  instanced(new THREE.CylinderGeometry(0.14, 0.22, 1, 8), trunkMat, trunks, outside)
  // Low clipped hedges border the walk, with roses along them.
  const hedgeProfile = new THREE.Shape()
  hedgeProfile.moveTo(-0.32, 0)
  hedgeProfile.lineTo(-0.32, 0.36)
  hedgeProfile.quadraticCurveTo(-0.32, 0.56, 0, 0.56)
  hedgeProfile.quadraticCurveTo(0.32, 0.56, 0.32, 0.36)
  hedgeProfile.lineTo(0.32, 0)
  hedgeProfile.closePath()
  const hedgeGeo = extrude(hedgeProfile, 1, 12)
  const hedges: THREE.Matrix4[] = []
  for (const x of [-4.62, 4.62]) {
    for (const [z0, z1] of [[21.5, 5.6], [2.4, -8.2]]) hedges.push(new THREE.Matrix4().compose(v.set(x, 0, z1), q.identity(), sv.set(1, 1, z0 - z1)))
  }
  instanced(hedgeGeo, hedgeMat, hedges, outside)

  // ── Flowers ──
  type Spot = { p: THREE.Vector3; s: number; a: number; col: THREE.Color; face?: THREE.Vector3 }
  const roses: Spot[] = []
  const leaves: Spot[] = []
  const facing = new THREE.Vector3(0, 1, 0)
  const ROSE_COLORS = [c("#ffffff"), c("#fbf3ee"), c("#f6dfe2"), c("#b3122e")]
  const cluster = (x: number, y: number, z: number, r: number, count: number, size: number, red = 0.18) => {
    const n = Math.max(3, Math.round(count * density))
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2
      const d = Math.sqrt(rnd()) * r
      const p = new THREE.Vector3(x + Math.cos(a) * d, y + rnd() * r * 0.7 - r * 0.15, z + Math.sin(a) * d)
      const col = rnd() < red ? ROSE_COLORS[3] : ROSE_COLORS[Math.floor(rnd() * 3)]
      roses.push({ p, s: size * (0.8 + rnd() * 0.45), a: rnd() * 6, col, face: new THREE.Vector3(facing.x + (rnd() - 0.5) * 0.7, facing.y + (rnd() - 0.5) * 0.7, facing.z + (rnd() - 0.5) * 0.7).normalize() })
      leaves.push({ p: p.clone().add(new THREE.Vector3(Math.cos(a) * size * 1.2, -size * 0.4, Math.sin(a) * size * 1.2)), s: size * 1.2, a, col: c("#ffffff").multiplyScalar(0.85 + rnd() * 0.3) })
    }
  }
  const aim = (x: number, y: number, z: number) => facing.set(x, y, z).normalize()
  aim(0.2, 1, 0.4)
  cluster(-2.18, 0.98, 30.5, 0.2, 11, 0.085)
  cluster(-0.98, 0.95, 30.7, 0.13, 6, 0.07)
  for (let z = 20.5; z > -8; z -= 2.2) {
    if (z < 4.6 && z > 3.4) continue
    for (const side of [-1, 1]) {
      aim(-side * 0.6, 0.7, 0.3)
      cluster(side * 4.62, 0.58, z, 0.2, 5, 0.1, 0.35)
    }
  }
  // The floral frame round the folio: a pointed arch of roses, standing on two urns of flowers.
  const FZ = PLACE.folioZ
  const FY = PLACE.folioY
  const archPts = cuspedArch(0, 3.6, PLACE.terraceY + 2.2, 1.6, 0, 0)
  const frameCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.8, PLACE.terraceY, FZ - 0.3),
    ...archPts.filter((_, i) => i % 4 === 0).map(p => new THREE.Vector3(p.x, p.y, FZ - 0.3)),
    new THREE.Vector3(1.8, PLACE.terraceY, FZ - 0.3),
  ])
  const frameStem = add(new THREE.TubeGeometry(frameCurve, 160, 0.04, 8), hedgeMat, scene)
  aim(0, 0.1, 1)
  for (let i = 0; i <= 40; i++) {
    const p = frameCurve.getPoint(i / 40)
    cluster(p.x, p.y - 0.05, p.z + 0.1, 0.16, 6, 0.12, 0.22)
  }
  for (let i = 0; i < 380 * density; i++) {
    const p = frameCurve.getPoint(rnd())
    const a = rnd() * 6.28
    leaves.push({ p: p.clone().add(new THREE.Vector3(Math.cos(a) * 0.08, Math.sin(a) * 0.08, (rnd() - 0.5) * 0.16)), s: 0.14 + rnd() * 0.08, a: rnd() * 6.28, col: c("#ffffff").multiplyScalar(0.82 + rnd() * 0.3) })
  }
  for (const x of [-1.8, 1.8]) cluster(x, PLACE.terraceY + 0.25, FZ - 0.2, 0.4, 16, 0.14, 0.3)
  const UP = new THREE.Vector3(0, 1, 0)
  const spinQ = new THREE.Quaternion()
  const toInstances = (geo: THREE.BufferGeometry, mat: THREE.Material, spots: Spot[], leaf = false) => {
    const mats = spots.map(s => {
      if (leaf) q.setFromEuler(euler.set(1 + s.a * 0.3, s.a, s.a))
      else q.setFromUnitVectors(UP, s.face ?? UP).multiply(spinQ.setFromAxisAngle(UP, s.a))
      return new THREE.Matrix4().compose(s.p, q, sv.setScalar(s.s))
    })
    return instanced(geo, mat, mats, scene, quality === "high", spots.map(s => s.col))
  }
  toInstances(roseGeometry(quality === "low" ? 4 : quality === "high" ? 9 : 6), petal, roses)
  toInstances(leafGeometry(), foliage, leaves, true)

  // ── The terrace and pavilion ──
  const pavilion = new THREE.Group()
  scene.add(pavilion)
  const TY = PLACE.terraceY
  const TF = PLACE.terraceFront
  box(redStone, pavilion, 0, TY / 2, (TF - 34) / 2, 26, TY, 24)
  box(whiteMarble, pavilion, 0, TY - 0.06, (TF - 34) / 2, 26.3, 0.14, 24.3)
  const terraceTop = add(new THREE.PlaneGeometry(26, 24).rotateX(-Math.PI / 2), inlay, pavilion, false)
  terraceTop.position.set(0, TY + 0.012, (TF - 34) / 2)
  // Six marble steps up to the terrace.
  for (let i = 0; i < 6; i++) {
    const h = (TY / 6) * (i + 1)
    box(plainMarble, pavilion, 0, h / 2, TF + 2 - (i + 0.5) * (2 / 6), 6.4, h, 2 / 6)
  }
  // The pavilion: three cusped arches in front, screened windows on the sides, a solid back.
  const PZ0 = -16
  const PZ1 = -28
  const WALL_H = 7
  const front = facade(14, WALL_H, [
    { cx: 0, w: 4, spring: 3.4, rise: 2.2, lobes: 9, cusp: 0.12 },
    { cx: -4.35, w: 2.4, spring: 2.7, rise: 1.4, lobes: 7, cusp: 0.09 },
    { cx: 4.35, w: 2.4, spring: 2.7, rise: 1.4, lobes: 7, cusp: 0.09 },
  ])
  add(extrude(front, 0.7, 48), whiteMarble, pavilion).position.set(0, TY, PZ0 - 0.7)
  for (const [cx, w, spring, rise] of [[0, 4, 3.4, 2.2], [-4.35, 2.4, 2.7, 1.4], [4.35, 2.4, 2.7, 1.4]] as const) {
    add(extrude(archBand(cx, w + 0.12, spring, rise, 0.14), 0.04, 36), plainMarble, pavilion).position.set(0, TY, PZ0 + 0.005)
  }
  for (const [hw, top] of [[2.55, 6.35]] as const) {
    box(plainMarble, pavilion, -hw, TY + top / 2, PZ0 + 0.03, 0.12, top, 0.05)
    box(plainMarble, pavilion, hw, TY + top / 2, PZ0 + 0.03, 0.12, top, 0.05)
    box(plainMarble, pavilion, 0, TY + top, PZ0 + 0.03, hw * 2 + 0.12, 0.12, 0.05)
  }
  for (const x of [-1.6, 1.6]) add(extrude(starShape(0.34), 0.04, 4), gold, pavilion, false).position.set(x, TY + 5.75, PZ0 + 0.01)
  // Side walls, each with two screened windows.
  const sideShape = new THREE.Shape()
  sideShape.moveTo(0, 0)
  sideShape.lineTo(12, 0)
  sideShape.lineTo(12, WALL_H)
  sideShape.lineTo(0, WALL_H)
  sideShape.closePath()
  const WINDOWS = [3, 9]
  for (const u of WINDOWS) {
    const hole = new THREE.Path()
    const arch = cuspedArch(u, 2.2, 3.1, 1.2, 7, 0.08)
    hole.moveTo(u - 1.1, 0.7)
    for (const p of arch) hole.lineTo(p.x, p.y)
    hole.lineTo(u + 1.1, 0.7)
    hole.closePath()
    sideShape.holes.push(hole)
  }
  const sideGeo = extrude(sideShape, 0.6, 36)
  sideGeo.rotateY(Math.PI / 2)
  for (const x of [-7, 7.6]) add(sideGeo, whiteMarble, pavilion).position.set(x - 0.6, TY, PZ0)
  const jaliMap = jaliTexture()
  const jaliMat = new THREE.MeshStandardMaterial({ color: "#f3eee6", roughness: 0.5, alphaMap: jaliMap, alphaTest: 0.5, side: THREE.DoubleSide })
  jaliMap.repeat.set(2.2 / 0.6, 4.4 / 0.6)
  const jaliGeo = new THREE.PlaneGeometry(2.2, 4.4)
  jaliGeo.rotateY(Math.PI / 2)
  for (const x of [-7.3, 7.3]) for (const u of WINDOWS) add(jaliGeo, jaliMat, pavilion).position.set(x, TY + 0.7 + 2.2, PZ0 - u)
  // The back wall, with a tall blind arch behind the folio.
  box(whiteMarble, pavilion, 0, TY + WALL_H / 2, PZ1 - 0.3, 15.2, WALL_H, 0.6)
  add(extrude(archBand(0, 5, 3.9, 2.4, 0.2), 0.05, 36), plainMarble, pavilion).position.set(0, TY, PZ1 + 0.01)
  // Ceiling, its coffered underside, and the roof with a parapet.
  const ceilingMat = worldShaded(
    new THREE.MeshStandardMaterial({ color: "#f1ebe1", roughness: 0.6 }),
    "coffer",
    `vec2 s = (vWorld.xz - vec2(0.0, -22.0)) / 1.5;
     vec2 a = abs(fract(s) - 0.5);
     float st = min(max(a.x, a.y), (a.x + a.y) * 0.7071);
     float w = fwidth(s.x) + fwidth(s.y);
     float ring = 1.0 - smoothstep(0.015, 0.015 + w, abs(st - 0.28));
     diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.62, 0.36), ring * 0.8);
     diffuseColor.rgb *= 0.9 + 0.1 * smoothstep(0.1, 0.45, st);`,
  )
  box(whiteMarble, pavilion, 0, TY + WALL_H + 0.25, (PZ0 + PZ1) / 2, 15.2, 0.5, 12.6)
  const ceiling = add(new THREE.PlaneGeometry(14, 12).rotateX(Math.PI / 2), ceilingMat, pavilion, false)
  ceiling.position.set(0, TY + WALL_H - 0.005, (PZ0 + PZ1) / 2)
  box(whiteMarble, pavilion, 0, TY + WALL_H + 0.62, PZ0 + 0.05, 15.2, 0.24, 0.3)
  box(whiteMarble, pavilion, 0, TY + WALL_H + 0.62, PZ1 - 0.05, 15.2, 0.24, 0.3)
  box(whiteMarble, pavilion, -7.45, TY + WALL_H + 0.62, (PZ0 + PZ1) / 2, 0.3, 0.24, 12.6)
  box(whiteMarble, pavilion, 7.45, TY + WALL_H + 0.62, (PZ0 + PZ1) / 2, 0.3, 0.24, 12.6)
  // Drum, dome and finial.
  const ROOF = TY + WALL_H + 0.5
  const PCZ = (PZ0 + PZ1) / 2
  const drum = add(new THREE.CylinderGeometry(3.9, 3.9, 1.9, 64, 1, true), whiteMarble, pavilion)
  drum.position.set(0, ROOF + 0.95, PCZ)
  for (const y of [0.1, 1.85]) {
    const ring = add(new THREE.CylinderGeometry(4.05, 4.05, 0.18, 64), plainMarble, pavilion)
    ring.position.set(0, ROOF + y, PCZ)
  }
  const dome = add(domeGeo, domeMarble, pavilion)
  dome.position.set(0, ROOF + 1.94, PCZ)
  dome.scale.setScalar(3.95)
  const fin = add(finialGeo, gold, pavilion, false)
  fin.position.set(0, ROOF + 1.94 + 3.95 * 1.48, PCZ)
  fin.scale.setScalar(1.9)
  for (const [x, z] of [[-6.5, PZ0 - 1], [6.5, PZ0 - 1], [-6.5, PZ1 + 1], [6.5, PZ1 + 1]]) chhatri(x, ROOF, z, 0.62, pavilion)

  // Inside: an emerald runner to the folio, a great hanging lantern, jasmine curtains at the arches.
  const runner = add(new THREE.PlaneGeometry(1.5, 8.2).rotateX(-Math.PI / 2), velvet, pavilion, false)
  runner.position.set(0, TY + 0.022, PZ0 - 4.6)
  const hang = { x: 0, y: TY + 5.2, z: PCZ + 0.5 }
  const bigLantern = new THREE.Group()
  bigLantern.position.set(hang.x, hang.y, hang.z)
  pavilion.add(bigLantern)
  add(lantern.frame, brass, bigLantern, false).scale.setScalar(1.25)
  const bigGlassMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0) })
  const bigGlass = add(lantern.glow, bigGlassMat, bigLantern, false)
  bigGlass.scale.setScalar(1.25)
  const chain = add(new THREE.CylinderGeometry(0.012, 0.012, WALL_H - 5.2 - 1.3, 6), brass, bigLantern, false)
  chain.position.y = 1.3 + (WALL_H - 5.2 - 1.3) / 2
  const lampLight = new THREE.PointLight("#ffb866", 0, 16, 1.6)
  lampLight.position.set(hang.x, hang.y + 0.4, hang.z)
  scene.add(lampLight)
  // Jasmine strands tied back either side of each arch, threaded with a red rose every so often.
  type Strand = { x: number; top: number; z: number; len: number; phase: number }
  const strands: Strand[] = []
  for (const [cx, w, spring] of [[0, 4, 3.4], [-4.35, 2.4, 2.7], [4.35, 2.4, 2.7]] as const) {
    const n = Math.round((cx === 0 ? 9 : 5) * (0.6 + 0.4 * density))
    for (const side of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const x = cx + side * (w / 2 - 0.08 - i * 0.075)
        strands.push({ x, top: TY + spring + 0.05, z: PZ0 + 0.06 - (i % 2) * 0.05, len: spring - 0.5 - i * 0.12, phase: rnd() * 6.28 })
      }
    }
  }
  const BUD_STEP = 0.03
  const budCount = strands.reduce((s, st) => s + Math.floor(st.len / BUD_STEP), 0)
  const buds = new THREE.InstancedMesh(budGeometry(), jasmine, budCount)
  buds.frustumCulled = false
  buds.castShadow = quality === "high"
  {
    let k = 0
    const red = c("#b3122e").multiplyScalar(0.9)
    const white = c("#ffffff")
    for (const st of strands) for (let j = 0; j < Math.floor(st.len / BUD_STEP); j++) buds.setColorAt(k++, j % 22 === 21 ? red : white)
  }
  pavilion.add(buds)
  const placeBuds = (t: number) => {
    let k = 0
    for (const st of strands) {
      const n = Math.floor(st.len / BUD_STEP)
      const sway = Math.sin(t * 0.9 + st.phase) * 0.06
      for (let j = 0; j < n; j++) {
        const d = j * BUD_STEP
        const bend = (d / st.len) * (d / st.len)
        v.set(st.x + sway * bend, st.top - d, st.z + Math.cos(t * 0.7 + st.phase) * 0.03 * bend)
        q.setFromEuler(euler.set(0, j * 1.7, sway * 0.4))
        buds.setMatrixAt(k++, m4.compose(v, q, sv.setScalar(j % 22 === 21 ? 0.026 : 0.019)))
      }
    }
    buds.instanceMatrix.needsUpdate = true
  }
  placeBuds(0)

  // ── Folio on its stand, by the floral frame ──
  const PAGE_W = 1.7
  const PAGE_H = 2.3
  const folio = new THREE.Group()
  folio.position.set(0, FY, FZ)
  scene.add(folio)
  const shadedPage = c("#f4ede2")
  // The page ends exactly the HTML ivory on screen, after the film's tone mapping.
  const ivoryPage = displayedAs(COLOR.ivory)
  const pageMat = new THREE.MeshBasicMaterial({ color: ivoryPage.clone(), toneMapped: false })
  const page = new THREE.Mesh(new THREE.PlaneGeometry(PAGE_W, PAGE_H), pageMat)
  page.position.z = 0.05
  folio.add(page)
  const backBoard = add(new THREE.BoxGeometry(PAGE_W + 0.1, PAGE_H + 0.1, 0.08), edge, folio)
  backBoard.receiveShadow = false
  const coverHinge = new THREE.Group()
  coverHinge.position.set(-(PAGE_W + 0.1) / 2, 0, 0.07)
  folio.add(coverHinge)
  const coverTexture = canvasTexture(1280, 1760, g => drawCard(g, copy, null))
  const coverFace = new THREE.MeshStandardMaterial({ map: coverTexture, roughness: 0.8 })
  const coverLining = new THREE.MeshStandardMaterial({ color: "#eaf1ec", roughness: 0.9 })
  const coverBoard = add(new THREE.BoxGeometry(PAGE_W + 0.1, PAGE_H + 0.1, 0.045), [edge, edge, edge, edge, coverFace, coverLining], coverHinge)
  coverBoard.position.x = (PAGE_W + 0.1) / 2
  coverBoard.receiveShadow = false
  const coverRibbon = box(silk, coverHinge, PAGE_W * 0.83, 0, 0.004, 0.028, PAGE_H + 0.11, 0.05)
  coverRibbon.castShadow = false
  for (const y of [-0.8, 0, 0.8]) {
    const k = add(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 8), gold, folio, false)
    k.position.set(-(PAGE_W + 0.1) / 2, y, 0.07)
  }
  const standH = FY - PAGE_H / 2 - TY
  for (const [w, h, d, y] of [[PAGE_W + 0.6, 0.09, 0.82, 0.045], [PAGE_W + 0.34, standH - 0.18, 0.6, standH / 2], [PAGE_W + 0.56, 0.09, 0.8, standH - 0.045]] as const) {
    box(plainMarble, scene, 0, TY + y, FZ - 0.05, w, h, d)
  }
  box(silk, scene, 0, FY - PAGE_H / 2 - 0.2, FZ + 0.31, PAGE_W + 0.5, 0.035, 0.004, false)
  // A soft key light on the folio, as a photographer would add.
  const key = new THREE.SpotLight("#fff0da", 0, 12, 0.5, 0.8, 1.4)
  key.position.set(1.2, FY + 3, FZ + 4.5)
  key.target.position.set(0, FY, FZ)
  scene.add(key, key.target)

  // Rose petals drifting through the pavilion, tied to the scroll so they rewind with it.
  const PETALS = quality === "low" ? 16 : 46
  const petalShape = petalGeometry(0.34, 1, 0.12, 0.12, 4, 4, 0.92)
  petalShape.computeVertexNormals()
  const drift = new THREE.InstancedMesh(petalShape, petal, PETALS)
  drift.frustumCulled = false
  for (let i = 0; i < PETALS; i++) drift.setColorAt(i, i % 3 === 0 ? c("#b3122e") : c("#f8e6e8"))
  scene.add(drift)
  const placeDrift = (t: number) => {
    for (let i = 0; i < PETALS; i++) {
      const phase = (i * 0.618) % 1
      const fall = (t * 0.09 + phase) % 1
      const a = t * 0.5 + i * 2.1
      v.set(((i * 37) % 100) / 10 - 5 + Math.sin(a) * 0.35, TY + 6.2 * (1 - fall) + 0.05, PZ0 + 1 - ((i * 53) % 110) / 10)
      q.setFromEuler(euler.set(0.7 * Math.sin(a * 1.3), a, 0.7 * Math.cos(a)))
      drift.setMatrixAt(i, m4.compose(v, q, sv.setScalar(0.055 + (i % 3) * 0.012)))
    }
    drift.instanceMatrix.needsUpdate = true
  }

  // Fonts and any photo can arrive late; redraw then. Arabic needs its own glyphs loaded first.
  const redraw = (photo: HTMLImageElement | null) => {
    for (const tex of [faceTexture, coverTexture]) {
      drawCard((tex.image as HTMLCanvasElement).getContext("2d")!, copy, photo)
      tex.needsUpdate = true
    }
    invalidate()
  }
  const fonts = document.fonts
  void Promise.all([
    fonts?.load("400 34px 'Amiri'", BISMILLAH.ar).catch(() => undefined),
    fonts?.load("italic 500 40px 'Cormorant Garamond'").catch(() => undefined),
    copy.ta ? fonts?.load("600 40px 'Noto Serif Tamil'", "தமிழ்").catch(() => undefined) : undefined,
  ]).then(() => {
    redraw(null)
    if (!copy.photo) return
    const im = new Image()
    im.crossOrigin = "anonymous"
    im.onload = () => {
      try {
        redraw(im)
        ;(faceTexture.image as HTMLCanvasElement).getContext("2d")!.getImageData(0, 0, 1, 1)
      } catch {
        redraw(null)
      }
    }
    im.src = copy.photo
  })

  // ── Light: a low golden sun, sky light from the environment, lanterns ──
  const hemi = new THREE.HemisphereLight("#cfdcef", "#a4805f", 0.32)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight("#ffb978", 3.3)
  sun.target.position.set(0, 0, 0)
  sun.position.copy(SUN_DIR).multiplyScalar(120)
  if (shadow) {
    sun.castShadow = true
    sun.shadow.mapSize.setScalar(quality === "high" ? 4096 : 2048)
    sun.shadow.bias = -0.00025
    sun.shadow.normalBias = 0.035
    sun.shadow.radius = 4
    sun.shadow.blurSamples = 12
  }
  scene.add(sun, sun.target)
  const benchLight = new THREE.PointLight("#ffb866", 0, 3.2, 1.8)
  benchLight.position.set(-1.02, 1.25, 29.72)
  scene.add(benchLight)
  /** Shadows follow the story: wide across the garden, then tight round the pavilion for crisp screen patterns. */
  let shadowPhase = -1
  const fitShadow = (phase: number) => {
    if (!shadow || phase === shadowPhase) return
    shadowPhase = phase
    const cam = sun.shadow.camera
    const centre = phase === 0 ? new THREE.Vector3(0, 0, 8) : new THREE.Vector3(0, 0, -21)
    const r = phase === 0 ? 34 : 15
    sun.target.position.copy(centre)
    sun.position.copy(centre).addScaledVector(SUN_DIR, 120)
    Object.assign(cam, { left: -r, right: r, top: r, bottom: -r, near: 60, far: 200 })
    cam.updateProjectionMatrix()
    sun.target.updateMatrixWorld()
  }

  const out = { pos: [0, 0, 0], look: [0, 0, 0], roll: 0 }
  const look = new THREE.Vector3()
  const fogFar = c("#e4c39f")
  const pageColor = ivoryPage
  const warm = new THREE.Color(5.2, 3.1, 1.25)
  const flameHot = new THREE.Color(9, 5.6, 2.4)
  const poolWarm = new THREE.Color(1, 0.55, 0.22)
  const col = new THREE.Color()

  /** Pose everything for story time `t`. No hidden state: any scroll position can be jumped to. */
  const apply = (t: number, camera: THREE.PerspectiveCamera, aspect: number) => {
    nikahCamera(t, out)
    camera.position.set(out.pos[0], out.pos[1], out.pos[2])
    look.set(out.look[0], out.look[1], out.look[2])
    // The page grows to cover the screen, so the HTML invitation takes over the same ivory surface.
    const fill = span(t, 20.4, NIKAH_LANDED)
    if (fill > 0) {
      const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
      const d = Math.min(PAGE_H / (2 * tan), PAGE_W / (2 * tan * aspect)) * 0.95
      camera.position.z = mix(camera.position.z, FZ + 0.05 + d, fill)
      camera.position.y = mix(camera.position.y, FY, fill)
      look.y = FY
    }
    camera.near = t < 5 ? 0.05 : 0.12
    camera.far = 1000
    camera.updateProjectionMatrix()
    camera.up.set(Math.sin(out.roll * (1 - fill)), Math.cos(out.roll * (1 - fill)), 0)
    camera.lookAt(look)

    fitShadow(t < 12.5 ? 0 : 1)

    // Sunlight crosses the first card, once.
    lightBand.position.x = mix(-0.5, 0.5, span(t, 0, 4.6))
    bandMat.opacity = span(t, 0, 0.6) * (1 - span(t, 4, 5))

    // Lanterns catch one by one; every flame breathes a little, from story time alone.
    lamps.forEach((l, i) => {
      const lit = l.on[0] < 0 ? 1 : span(t, l.on[0], l.on[1])
      const flicker = 0.9 + 0.06 * Math.sin(t * 13 + i * 1.7) + 0.04 * Math.sin(t * 29 + i * 4.1)
      lampGlass.setColorAt(i, col.copy(warm).multiplyScalar(lit * flicker * (l.s < 0.5 ? 0.8 : 1)))
      lampFlames.setColorAt(i, col.copy(flameHot).multiplyScalar(lit * flicker))
      pools.setColorAt(i, col.copy(poolWarm).multiplyScalar(lit * flicker * 0.55))
    })
    lampGlass.instanceColor!.needsUpdate = true
    lampFlames.instanceColor!.needsUpdate = true
    pools.instanceColor!.needsUpdate = true
    diyaSpots.forEach((d, i) => {
      const lit = span(t, d.on, d.on + 0.8)
      const flicker = 0.88 + 0.12 * Math.sin(t * 17 + i * 2.3)
      diyaFlames.setColorAt(i, col.copy(flameHot).multiplyScalar(lit * flicker))
      diyas.setMatrixAt(i, m4.compose(v.set(d.x, 0.075 + Math.sin(t * 1.1 + i) * 0.004, d.z), q.identity(), sv.setScalar(1)))
    })
    diyaFlames.instanceColor!.needsUpdate = true
    diyas.instanceMatrix.needsUpdate = true
    benchLight.intensity = 1.6 * (0.92 + 0.08 * Math.sin(t * 13))
    if (waterU) waterU.uTime.value = t

    // The great lantern brightens as the guest climbs to the terrace.
    const inside = span(t, 12.5, 15.5)
    bigGlassMat.color.copy(warm).multiplyScalar(inside * 1.2)
    lampLight.intensity = inside * 14
    bigLantern.rotation.y = Math.sin(t * 0.4) * 0.12
    key.intensity = span(t, 15, 18.5) * 5

    if (t > 11 && t < 22) placeBuds(t)
    drift.visible = t > 13 && t < 21.5
    if (drift.visible) placeDrift(t)

    // The folio opens around its hinge; the cover comes to rest flat, like a book's left page.
    coverHinge.rotation.y = -span(t, 17.4, 20.6) * Math.PI * 0.985
    pageMat.color.copy(shadedPage).lerp(ivoryPage, span(t, 18, 21.5))

    // Stone and flowers soften into the page's ivory as the camera closes in.
    const settle = span(t, 21, NIKAH_LANDED)
    fog.color.copy(fogFar).lerp(pageColor, settle)
    fog.density = mix(t < 12 ? 0.0055 : 0.004, 0.22, settle)
    sun.intensity = mix(3.3, 2.2, settle)
    hemi.intensity = mix(0.32, 1.1, settle)

    bench.visible = t < 8
    gate.visible = t < 13.5
    outside.visible = t < 19
    frameStem.visible = t > 10
  }

  const dispose = () => {
    const seenMaterials = new Set<THREE.Material>()
    scene.traverse(o => {
      const m = o as THREE.Mesh
      m.geometry?.dispose?.()
      const mat = m.material as THREE.Material | THREE.Material[] | undefined
      for (const each of Array.isArray(mat) ? mat : mat ? [mat] : []) seenMaterials.add(each)
      if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose()
    })
    for (const each of seenMaterials) {
      const s = each as THREE.MeshStandardMaterial
      s.map?.dispose()
      s.alphaMap?.dispose()
      each.dispose()
    }
    for (const d of disposables) d.dispose()
  }

  return { scene, apply, dispose }
}
