import * as THREE from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"
import { mix, span, type Quality } from "../madurai/timeline"
import { COLOR, COVENANT_LANDED, covenantCamera } from "./story"
import { relief, roughnessVariation } from "../cinema/relief"
import { displayedAs } from "../cinema/post"

/*
 * The chapel, authored in code: an original, simple, single-language building with
 * pointed arches, not a copy of any real church. Metres at human scale; the front
 * wall stands at z = 0 facing +z and the nave runs to -z. Everything is built once
 * and posed from story time alone, so any scroll position can be jumped to.
 */

export interface CovenantCopy {
  names: [string, string]
  dateLine: string
  ta: boolean
  /** The couple's own image, if one was supplied. */
  photo?: string
}

const c = (hex: string) => new THREE.Color(hex)
const unitBox = new THREE.BoxGeometry(1, 1, 1)
/** Set from the GPU's limit, so textures stay crisp at glancing angles along floors and walls. */
let anisotropy = 8

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const el = document.createElement("canvas")
  el.width = w
  el.height = h
  draw(el.getContext("2d")!)
  const t = new THREE.CanvasTexture(el)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = anisotropy
  return t
}

/** Shades a standard material by world position, so instanced parts of any shape share unstretched detail. */
export function worldShaded(
  m: THREE.MeshStandardMaterial,
  key: string,
  glsl: string,
  surface?: { common?: string; relief?: string; roughness?: string },
) {
  m.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWorld;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vWorld = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
        #else
          vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        #endif`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWorld;
        float h3(vec3 p){ p = fract(p*0.3183099+0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        /* Fades a pattern out as it nears pixel size, so it softens at distance rather than shimmering. */
        float fadeBy(float w){ return 1.0 - smoothstep(0.12, 0.42, w); }
        float n3(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f);
          return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
        ${surface?.common ?? ""}`,
      )
      .replace("#include <color_fragment>", `#include <color_fragment>\n{ ${glsl} }`)
    if (surface?.relief) shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_maps>", surface.relief)
    if (surface?.roughness) shader.fragmentShader = shader.fragmentShader.replace("#include <roughnessmap_fragment>", surface.roughness)
  }
  m.customProgramCacheKey = () => key
  return m
}

/** Matte ivory ashlar: fine course lines and block-to-block tone keep white stone from going flat. */
const ivoryStone = (color: string, key: string) =>
  worldShaded(
    new THREE.MeshStandardMaterial({ color, roughness: 0.94 }),
    `ashlar-${key}-relief`,
    `vec2 s = vec2((vWorld.x + vWorld.z) / 1.5, vWorld.y / 0.62);
     s.x += 0.5 * step(1.0, mod(floor(s.y), 2.0));
     vec2 g = abs(fract(s) - 0.5);
     float m = max(g.x, g.y);
     float w = fwidth(s.y) + fwidth(s.x);
     float line = smoothstep(0.484 - w, 0.492 + w, m) * fadeBy(w);
     vec2 id = floor(s);
     float tone = fract(sin(dot(id, vec2(12.98, 78.23))) * 43758.5);
     float gw = length(fwidth(vWorld)) * 19.0;
     float grain = 0.5 * n3(vWorld * 7.0) + 0.5 * n3(vWorld.zxy * 19.0 + 3.1);
     diffuseColor.rgb *= 0.965 + 0.05 * mix(0.5, tone, fadeBy(w * 0.5));
     diffuseColor.rgb *= 0.965 + 0.06 * mix(0.5, grain, fadeBy(gw));
     diffuseColor.rgb *= 1.0 - 0.15 * line;`,
    {
      // 1 on a mortar course between ashlar blocks, 0 on the block face.
      common: `float ashlarJoint(vec3 w){ vec2 s = vec2((w.x + w.z) / 1.5, w.y / 0.62);
        s.x += 0.5 * step(1.0, mod(floor(s.y), 2.0)); vec2 g = abs(fract(s) - 0.5);
        return smoothstep(0.478, 0.494, max(g.x, g.y)); }`,
      // Tooled block faces with slightly sunken mortar courses.
      relief: relief(`0.5*n3(p*6.0) + 0.5*n3(p.zxy*18.0 + 3.1) - 1.2*ashlarJoint(vWorld)`, 0.012, 1, 18),
      roughness: roughnessVariation(`n3(vWorld * 1.3)`, 0.06),
    },
  )

/** The leaded window: pale abstract panes between fine lead lines. No figures or symbols. */
function windowTexture() {
  return canvasTexture(640, 1600, g => {
    const panes = ["#fbfcf4", "#eef4ea", "#f8eeee", "#fffaf0", "#e7efe6"]
    const cols = 4
    const rows = 10
    const w = 640 / cols
    const h = 1600 / rows
    let seed = 3
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        seed = (seed * 31 + 7) % 101
        g.fillStyle = panes[seed % panes.length]
        g.fillRect(x * w, y * h, w, h)
      }
    }
    g.strokeStyle = "rgba(122,112,92,0.62)"
    g.lineWidth = 5
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        g.beginPath()
        g.moveTo(x * w + w / 2, y * h)
        g.lineTo(x * w + w, y * h + h / 2)
        g.lineTo(x * w + w / 2, y * h + h)
        g.lineTo(x * w, y * h + h / 2)
        g.closePath()
        g.stroke()
      }
    }
  })
}

/** A pointed arch opening, centred on x = 0, sprung at `spring`, up to `spring + rise`. */
function pointedArch(path: THREE.Path | THREE.Shape, w: number, spring: number, rise: number, base = 0, cx = 0) {
  const hw = w / 2
  path.moveTo(cx - hw, base)
  path.lineTo(cx - hw, spring)
  path.quadraticCurveTo(cx - hw, spring + rise * 0.72, cx, spring + rise)
  path.quadraticCurveTo(cx + hw, spring + rise * 0.72, cx + hw, spring)
  path.lineTo(cx + hw, base)
  path.closePath()
  return path
}

/** One cupped petal growing along +z from the origin, shaded warmer toward its base. */
export function petalGeometry(width: number, length: number, lift: number, cup: number, segU: number, segV: number, baseShade: number) {
  const pos: number[] = []
  const col: number[] = []
  const idx: number[] = []
  for (let j = 0; j <= segV; j++) {
    const v = j / segV
    const profile = Math.sin(Math.PI * Math.pow(v, 0.72)) * 0.94 + 0.06
    const shade = baseShade + (1 - baseShade) * Math.min(1, v * 1.6)
    for (let i = 0; i <= segU; i++) {
      const u = (i / segU) * 2 - 1
      pos.push(u * width * profile, lift * v - lift * 0.55 * v * v + cup * u * u * profile, length * v)
      col.push(shade, shade * (0.985 + 0.015 * v), shade * (0.95 + 0.05 * v))
      if (i < segU && j < segV) {
        const a = j * (segU + 1) + i
        idx.push(a, a + segU + 1, a + 1, a + 1, a + segU + 1, a + segU + 2)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  return g
}

const merged = (parts: THREE.BufferGeometry[]) => {
  const g = mergeGeometries(parts)!
  g.computeVertexNormals()
  return g
}

/** A rose: three whorls of cupped petals opening outward round a tight heart. */
export function roseGeometry(detail: number) {
  const parts: THREE.BufferGeometry[] = []
  for (const [count, spread, length, width, lift, y, offset] of [
    [6, 0.26, 0.82, 0.5, 0.46, -0.02, 0],
    [5, 0.13, 0.62, 0.4, 0.66, 0.03, 0.5],
    [4, 0.05, 0.42, 0.3, 0.78, 0.1, 0.2],
  ] as const) {
    for (let i = 0; i < count; i++) {
      const a = ((i + offset) / count) * Math.PI * 2
      const p = petalGeometry(width, length, lift, 0.16, detail + 2, detail, 0.82)
      p.translate(0, y, spread)
      p.rotateY(a)
      parts.push(p)
    }
  }
  const heart = new THREE.SphereGeometry(0.13, detail + 4, detail + 2)
  heart.scale(0.9, 1.5, 0.9)
  heart.translate(0, 0.3, 0)
  heart.deleteAttribute("uv")
  heart.deleteAttribute("normal")
  const hc = new Float32Array(heart.attributes.position.count * 3).fill(0.95)
  heart.setAttribute("color", new THREE.BufferAttribute(hc, 3))
  parts.push(heart)
  return merged(parts)
}

function lilyGeometry() {
  const parts: THREE.BufferGeometry[] = []
  for (let i = 0; i < 6; i++) {
    const p = petalGeometry(0.2, 1.05, 0.3, 0.1, 6, 8, 0.86)
    p.rotateY((i / 6) * Math.PI * 2)
    parts.push(p)
  }
  return merged(parts)
}

/** A leaf with a soft fold along its midrib. */
export function leafGeometry() {
  const g = petalGeometry(0.3, 1.25, 0.12, -0.09, 6, 8, 0.78)
  g.computeVertexNormals()
  return g
}

/** The simple cross: a clear, well-proportioned Latin cross with real thickness. No figure. */
function makeCross(height: number, mat: THREE.Material) {
  const g = new THREE.Group()
  const w = height * 0.09
  const post = new THREE.Mesh(unitBox, mat)
  post.scale.set(w, height, w * 0.7)
  const beam = new THREE.Mesh(unitBox, mat)
  beam.scale.set(height * 0.62, w, w * 0.7)
  beam.position.y = height * 0.2
  g.add(post, beam)
  return g
}

/** Draws the invitation's face. A supplied photo is contained, never stretched; otherwise it is fully typographic. */
function drawCard(g: CanvasRenderingContext2D, copy: CovenantCopy, photo: HTMLImageElement | null) {
  // All sizes below are written for a 640-wide card; the canvas itself is higher resolution.
  const scale = g.canvas.width / 640
  g.setTransform(scale, 0, 0, scale, 0, 0)
  const W = 640
  const H = 880
  g.fillStyle = COLOR.ivory
  g.fillRect(0, 0, W, H)
  // Fine paper grain.
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(120,104,80,${(i % 7) * 0.006})`
    g.fillRect((i * 97.13) % W, (i * 53.71) % H, 0.8, 0.8)
  }
  g.strokeStyle = COLOR.champagne
  g.lineWidth = 3
  g.strokeRect(24, 24, W - 48, H - 48)
  g.textAlign = "center"
  g.textBaseline = "middle"
  const font = (px: number) => (copy.ta ? `600 ${px}px 'Noto Serif Tamil', serif` : `italic 500 ${px}px 'Cormorant Garamond', serif`)
  /** Long names shrink to fit. Tamil is drawn as whole strings, so its clusters stay intact. */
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
    const boxW = W - 120
    const boxH = H * 0.56
    const k = Math.min(boxW / photo.naturalWidth, boxH / photo.naturalHeight)
    const dw = photo.naturalWidth * k
    const dh = photo.naturalHeight * k
    g.fillStyle = COLOR.blush
    g.fillRect((W - boxW) / 2, 60, boxW, boxH)
    g.drawImage(photo, (W - dw) / 2, 60 + (boxH - dh) / 2, dw, dh)
    g.fillStyle = COLOR.charcoal
    fit(`${copy.names[0]}  &  ${copy.names[1]}`, 44, H * 0.76)
  } else {
    fit(copy.names[0], 70, H * 0.37)
    g.fillStyle = COLOR.champagne
    g.font = font(42)
    g.fillText("&", W / 2, H * 0.48)
    g.fillStyle = COLOR.charcoal
    fit(copy.names[1], 70, H * 0.59)
  }
  g.fillStyle = COLOR.muted
  g.font = copy.ta ? font(26) : "500 28px 'Cormorant Garamond', serif"
  g.fillText(copy.dateLine, W / 2, H - 92)
  g.setTransform(1, 0, 0, 1, 0, 0)
}

export function buildCovenant(gl: THREE.WebGLRenderer, quality: Quality, copy: CovenantCopy, invalidate: () => void) {
  anisotropy = gl.capabilities.getMaxAnisotropy()
  const scene = new THREE.Scene()
  const shadow = quality !== "low"
  const sharedDisposables: { dispose: () => void }[] = []

  // ── Materials ──
  const stone = ivoryStone("#efe6d6", "wall")
  const trim = ivoryStone("#f8f2e6", "trim")
  stone.side = THREE.DoubleSide
  trim.side = THREE.DoubleSide
  const floorStone = worldShaded(
    new THREE.MeshStandardMaterial({ color: "#e6dccc", roughness: 0.82 }),
    "floor",
    `vec2 s = vWorld.xz / 1.8; s.x += 0.5 * step(1.0, mod(floor(s.y), 2.0));
     vec2 g = abs(fract(s) - 0.5);
     float w = fwidth(s.y) + fwidth(s.x);
     float line = smoothstep(0.487 - w, 0.494 + w, max(g.x, g.y)) * fadeBy(w);
     vec2 id = floor(s);
     float tone = fract(sin(dot(id, vec2(12.98, 78.23))) * 43758.5);
     diffuseColor.rgb *= 0.95 + 0.08 * mix(0.5, tone, fadeBy(w * 0.5));
     diffuseColor.rgb *= 0.97 + 0.05 * mix(0.5, n3(vWorld * 5.0), fadeBy(length(fwidth(vWorld)) * 5.0));
     diffuseColor.rgb *= 1.0 - 0.24 * line;`,
  )
  const lawn = worldShaded(
    new THREE.MeshStandardMaterial({ color: "#8fae80", roughness: 1 }),
    "lawn",
    `float px = length(fwidth(vWorld));
     float a = n3(vWorld * 0.35); float b = n3(vWorld * 2.1); float d = n3(vWorld * 11.0);
     diffuseColor.rgb *= 0.84 + 0.2 * a + 0.1 * mix(0.5, b, fadeBy(px * 2.1)) + 0.08 * mix(0.5, d, fadeBy(px * 11.0));`,
  )
  const grainTexture = (ground: string) => canvasTexture(768, 1536, g => {
    g.fillStyle = ground
    g.fillRect(0, 0, 768, 1536)
    for (let i = 0; i < 780; i++) {
      const x = (i * 71.3) % 768
      g.strokeStyle = `rgba(${i % 2 ? "70,40,20" : "235,205,165"},${0.05 + (i % 5) * 0.025})`
      g.lineWidth = 0.6 + (i % 3) * 0.6
      g.beginPath()
      g.moveTo(x, 0)
      g.bezierCurveTo(x + 15, 510, x - 15, 1020, x + 6, 1536)
      g.stroke()
    }
  })
  const timber = new THREE.MeshStandardMaterial({ map: grainTexture("#9c7350"), roughness: 0.68 })
  const paleTimber = new THREE.MeshStandardMaterial({ map: grainTexture("#d6c1a2"), roughness: 0.74 })
  const champagne = new THREE.MeshStandardMaterial({ color: COLOR.champagne, roughness: 0.42, metalness: 0.85 })
  const slate = worldShaded(
    new THREE.MeshStandardMaterial({ color: "#cdd1cc", roughness: 0.88 }),
    "slate",
    `float r = vWorld.y / 0.3; float w = fwidth(r);
     float line = smoothstep(0.42 - w, 0.5 + w, abs(fract(r) - 0.5)) * fadeBy(w);
     diffuseColor.rgb *= 1.0 - 0.14 * line;`,
  )
  const ribbon = new THREE.MeshStandardMaterial({ color: "#f1dfe1", roughness: 0.62, side: THREE.DoubleSide })
  const petal = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.66, vertexColors: true, side: THREE.DoubleSide })
  const foliage = new THREE.MeshStandardMaterial({ color: "#6f9068", roughness: 0.62, vertexColors: true, side: THREE.DoubleSide })
  const hedgeMat = worldShaded(
    new THREE.MeshStandardMaterial({ color: "#6f9068", roughness: 1 }),
    "hedge",
    `float px = length(fwidth(vWorld));
     diffuseColor.rgb *= 0.74 + 0.28 * n3(vWorld * 3.2) + 0.2 * mix(0.5, n3(vWorld * 9.0), fadeBy(px * 9.0));`,
  )
  const rubySilk = new THREE.MeshStandardMaterial({ color: COLOR.ruby, roughness: 0.46, metalness: 0.05, side: THREE.DoubleSide })
  const glass = new THREE.MeshBasicMaterial({ map: windowTexture(), toneMapped: false })

  // A small procedural environment gives brushed metal something soft to reflect.
  const envScene = new THREE.Scene()
  const envMesh = new THREE.Mesh(
    new THREE.SphereGeometry(10, 16, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: "varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} ",
      fragmentShader: "varying vec3 v; void main(){ float h=v.y*0.5+0.5; vec3 c=mix(vec3(0.7,0.72,0.62),vec3(1.0,1.02,1.06),h); c+=vec3(0.9,0.8,0.62)*pow(max(dot(normalize(v),normalize(vec3(-0.5,0.6,0.6))),0.0),8.0); gl_FragColor=vec4(c,1.0);} ",
    }),
  )
  envScene.add(envMesh)
  const pmrem = new THREE.PMREMGenerator(gl)
  const envRT = pmrem.fromScene(envScene, 0.06)
  scene.environment = envRT.texture
  scene.environmentIntensity = 0.45
  pmrem.dispose()
  sharedDisposables.push(envRT, envMesh.geometry, envMesh.material as THREE.Material)

  // Sky.
  const skyU = { uTop: { value: c("#b5d3e8") }, uLow: { value: c("#f6f6ee") } }
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(640, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      uniforms: skyU,
      vertexShader: "varying float h; void main(){ h=normalize(position).y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} ",
      fragmentShader: "uniform vec3 uTop; uniform vec3 uLow; varying float h; void main(){ gl_FragColor=vec4(mix(uLow,uTop,smoothstep(0.0,0.4,h)),1.0);\n#include <colorspace_fragment>\n}",
    }),
  )
  scene.add(sky)
  const fog = new THREE.FogExp2("#f6f6ee", 0.005)
  scene.fog = fog

  const m4 = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const v = new THREE.Vector3()
  const sv = new THREE.Vector3()

  // ── Garden, path and the first card ──
  const garden = new THREE.Group()
  scene.add(garden)
  const plane = new THREE.PlaneGeometry(1400, 1400)
  plane.rotateX(-Math.PI / 2)
  const grass = new THREE.Mesh(plane, lawn)
  grass.receiveShadow = shadow
  garden.add(grass)
  const pathMesh = new THREE.Mesh(unitBox, floorStone)
  pathMesh.scale.set(3.6, 0.06, 62)
  pathMesh.position.set(0, 0.03, 32)
  pathMesh.receiveShadow = shadow
  garden.add(pathMesh)

  // Clipped formal hedges: one soft rounded section, run along the path.
  const hedgeProfile = new THREE.Shape()
  hedgeProfile.moveTo(-0.5, 0)
  hedgeProfile.lineTo(-0.5, 0.62)
  hedgeProfile.quadraticCurveTo(-0.5, 0.95, 0, 0.95)
  hedgeProfile.quadraticCurveTo(0.5, 0.95, 0.5, 0.62)
  hedgeProfile.lineTo(0.5, 0)
  hedgeProfile.closePath()
  const hedgeRun = (x: number, z0: number, z1: number) => {
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(hedgeProfile, { depth: z1 - z0, bevelEnabled: false, curveSegments: 16 }), hedgeMat)
    m.position.set(x, 0, z0)
    m.castShadow = m.receiveShadow = shadow
    garden.add(m)
  }
  hedgeRun(-3.3, 2.2, 22)
  hedgeRun(-3.3, 29.4, 64)
  hedgeRun(3.3, 2.2, 64)
  // Slim cypresses frame the building, kept hazy by distance.
  const treeGeo = new THREE.SphereGeometry(1, 28, 24)
  {
    const pos = treeGeo.attributes.position
    const n = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      n.fromBufferAttribute(pos, i)
      const taper = 1 - 0.32 * Math.max(0, n.y)
      const k = 1 + 0.035 * Math.sin(n.x * 11 + n.y * 17) * Math.cos(n.z * 13 - n.y * 9)
      pos.setXYZ(i, n.x * k * taper, n.y, n.z * k * taper)
    }
    treeGeo.computeVertexNormals()
  }
  const treeSpots = quality === "low" ? 10 : 20
  const trees = new THREE.InstancedMesh(treeGeo, hedgeMat, treeSpots)
  for (let i = 0; i < treeSpots; i++) {
    const side = i % 2 ? 1 : -1
    const row = i >> 1
    const h = 5.4 + ((i * 7) % 4) * 0.7
    v.set(side * (12.5 + (row % 3) * 5.5), h, 4 - row * 5)
    sv.set(1.35 + ((i * 3) % 3) * 0.14, h, 1.35 + ((i * 3) % 3) * 0.14)
    trees.setMatrixAt(i, m4.compose(v, q.identity(), sv))
  }
  trees.castShadow = shadow
  trees.frustumCulled = false
  garden.add(trees)

  // The ledge with the first card: flowers, one ring, daylight crossing the paper.
  const ledge = new THREE.Group()
  garden.add(ledge)
  for (const [w, h, d, y] of [[1.6, 0.14, 2.5, 0.07], [1.32, 0.56, 2.2, 0.42], [1.42, 0.07, 2.32, 0.735], [1.58, 0.13, 2.5, 0.84]] as const) {
    const part = new THREE.Mesh(unitBox, trim)
    part.scale.set(w, h, d)
    part.position.set(-3.5, y, 25.6)
    part.castShadow = part.receiveShadow = shadow
    ledge.add(part)
  }
  const faceTexture = canvasTexture(1280, 1760, g => drawCard(g, copy, null))
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTexture, roughness: 0.86 })
  const edge = new THREE.MeshStandardMaterial({ color: COLOR.ivory, roughness: 0.86 })
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.012, 0.91), [edge, edge, faceMat, edge, edge, edge])
  card.position.set(-3.42, 0.93, 25.75)
  card.rotation.y = -0.2
  card.castShadow = shadow
  ledge.add(card)
  const bandTex = canvasTexture(128, 16, g => {
    const l = g.createLinearGradient(0, 0, 128, 0)
    l.addColorStop(0, "rgba(255,255,255,0)")
    l.addColorStop(0.5, "rgba(255,246,222,0.62)")
    l.addColorStop(1, "rgba(255,255,255,0)")
    g.fillStyle = l
    g.fillRect(0, 0, 128, 16)
  })
  const bandMat = new THREE.MeshBasicMaterial({ map: bandTex, transparent: true, depthWrite: false, toneMapped: false })
  const lightBand = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 1), bandMat)
  lightBand.rotation.x = -Math.PI / 2
  lightBand.position.y = 0.9395
  card.add(lightBand)
  const firstRing = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.009, 16, 72), champagne)
  firstRing.rotation.x = Math.PI / 2 - 0.05
  firstRing.position.set(-3.0, 0.936, 25.2)
  ledge.add(firstRing)
  const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.01, 48), rubySilk)
  seal.position.set(-2.96, 0.944, 25.42)
  ledge.add(seal)

  // ── The chapel ──
  const chapel = new THREE.Group()
  scene.add(chapel)
  const HALF = 8
  const WALL = 7
  const PEAK = 10.6
  const LEN = 36
  const extrude = (shape: THREE.Shape, depth: number) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 48 })
  const addMesh = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = chapel) => {
    const m = new THREE.Mesh(geo, mat)
    m.castShadow = m.receiveShadow = shadow
    parent.add(m)
    return m
  }

  // Front wall with a pointed doorway and a round window.
  const frontShape = new THREE.Shape()
  frontShape.moveTo(-HALF, 0)
  frontShape.lineTo(-HALF, WALL)
  frontShape.lineTo(0, PEAK)
  frontShape.lineTo(HALF, WALL)
  frontShape.lineTo(HALF, 0)
  frontShape.lineTo(1.95, 0)
  frontShape.lineTo(1.95, 3.9)
  frontShape.quadraticCurveTo(1.95, 5.2, 0, 5.85)
  frontShape.quadraticCurveTo(-1.95, 5.2, -1.95, 3.9)
  frontShape.lineTo(-1.95, 0)
  frontShape.closePath()
  const rose = new THREE.Path()
  rose.absarc(0, 7.95, 0.92, 0, Math.PI * 2, true)
  frontShape.holes.push(rose)
  addMesh(extrude(frontShape, 0.8), stone)
  // Back-lit round window and its frame.
  const roseGlass = new THREE.Mesh(new THREE.CircleGeometry(0.93, 72), glass)
  roseGlass.position.set(0, 7.95, 0.3)
  chapel.add(roseGlass)
  const roseFrame = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.09, 16, 96), trim)
  roseFrame.position.set(0, 7.95, 0.84)
  chapel.add(roseFrame)
  // Raised door surround: a few restrained mouldings.
  const surround = new THREE.Shape()
  pointedArch(surround, 4.9, 3.9, 2.45)
  const surroundHole = new THREE.Path()
  pointedArch(surroundHole, 3.9, 3.9, 1.95)
  surround.holes.push(surroundHole)
  addMesh(extrude(surround, 0.22), trim).position.z = 0.8
  const surroundOuter = new THREE.Shape()
  pointedArch(surroundOuter, 5.5, 3.9, 2.78)
  const surroundOuterHole = new THREE.Path()
  pointedArch(surroundOuterHole, 5, 3.9, 2.5)
  surroundOuter.holes.push(surroundOuterHole)
  addMesh(extrude(surroundOuter, 0.11), trim).position.z = 0.8
  // Plain buttress piers give the facade its rhythm.
  const kit = (geo: THREE.BufferGeometry, mat: THREE.Material, items: [number, number, number, number, number, number, number?][], cast = shadow) => {
    const im = new THREE.InstancedMesh(geo, mat, items.length)
    const col = new THREE.Color()
    items.forEach(([x, y, z, sx, sy, sz, tone], i) => {
      im.setMatrixAt(i, m4.compose(v.set(x, y, z), q.identity(), sv.set(sx, sy, sz)))
      im.setColorAt(i, col.setScalar(tone ?? 1))
    })
    im.castShadow = im.receiveShadow = cast
    im.frustumCulled = false
    chapel.add(im)
    return im
  }
  kit(unitBox, trim, [
    [-HALF + 0.2, 3.3, 1.05, 0.7, 6.6, 0.7],
    [HALF - 0.2, 3.3, 1.05, 0.7, 6.6, 0.7],
    [-4.6, 2.8, 0.98, 0.5, 5.6, 0.45],
    [4.6, 2.8, 0.98, 0.5, 5.6, 0.45],
    [-HALF + 0.2, 6.72, 1.05, 0.86, 0.14, 0.86],
    [HALF - 0.2, 6.72, 1.05, 0.86, 0.14, 0.86],
    [-4.6, 5.68, 0.98, 0.66, 0.12, 0.6],
    [4.6, 5.68, 0.98, 0.66, 0.12, 0.6],
    [-5.2, 0.36, 0.92, 5.7, 0.72, 0.24, 0.97],
    [5.2, 0.36, 0.92, 5.7, 0.72, 0.24, 0.97],
    ...Array.from({ length: 8 }, (_, i): [number, number, number, number, number, number, number] => [-HALF + 0.08, 0.5 + i * 0.86, 1.42, i % 2 ? 0.66 : 0.92, 0.42, 0.06, 1.02]),
    ...Array.from({ length: 8 }, (_, i): [number, number, number, number, number, number, number] => [HALF - 0.08, 0.5 + i * 0.86, 1.42, i % 2 ? 0.66 : 0.92, 0.42, 0.06, 1.02]),
    [0, 0.09, 1.3, 7, 0.18, 1.6, 0.97],
    [0, 0.24, 1.1, 5.8, 0.14, 1.1, 1],
  ])

  // The doors: thick timber on visible strap hinges, swinging inward about their pivots.
  const makeDoor = (side: -1 | 1) => {
    const hinge = new THREE.Group()
    hinge.position.set(side * 1.93, 0, 0.4)
    const s = new THREE.Shape()
    s.moveTo(0, 0)
    s.lineTo(0, 3.9)
    s.quadraticCurveTo(0, 5.2, -side * 1.93, 5.82)
    s.lineTo(-side * 1.93, 0)
    s.closePath()
    const leaf = new THREE.Mesh(extrude(s, 0.18), timber)
    leaf.position.z = -0.09
    leaf.castShadow = shadow
    hinge.add(leaf)
    for (const y of [0.8, 2.4, 3.9]) {
      const strap = new THREE.Mesh(unitBox, champagne)
      strap.scale.set(1.1, 0.09, 0.03)
      strap.position.set(-side * 0.55, y, 0.1)
      hinge.add(strap)
    }
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 4.6, 8), champagne)
    pin.position.set(0, 2.3, 0.1)
    hinge.add(pin)
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 12, 40), champagne)
    handle.position.set(-side * 1.68, 1.6, 0.11)
    hinge.add(handle)
    chapel.add(hinge)
    return hinge
  }
  const doors = [makeDoor(-1), makeDoor(1)]

  // Side walls with pointed window openings, one per bay.
  const BAYS = [-5, -11, -17, -23, -29]
  const sideShape = new THREE.Shape()
  sideShape.moveTo(0, 0)
  sideShape.lineTo(-LEN, 0)
  sideShape.lineTo(-LEN, WALL)
  sideShape.lineTo(0, WALL)
  sideShape.closePath()
  for (const z of BAYS) {
    const h = new THREE.Path()
    pointedArch(h, 1.9, 4.7, 1.4, 1.5, z)
    sideShape.holes.push(h)
  }
  const sideGeo = extrude(sideShape, 0.6)
  sideGeo.rotateY(-Math.PI / 2)
  for (const x of [-HALF + 0.6, HALF]) addMesh(sideGeo, stone).position.x = x
  const windowShape = new THREE.Shape()
  pointedArch(windowShape, 1.9, 3.2, 1.4)
  const windowGeo = new THREE.ShapeGeometry(windowShape, 40)
  const uv = windowGeo.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + 0.95) / 1.9, uv.getY(i) / 4.6)
  for (const z of BAYS) {
    for (const side of [-1, 1]) {
      const w = new THREE.Mesh(windowGeo, glass)
      w.position.set(side * (HALF - 0.3), 1.5, z)
      w.rotation.y = -side * (Math.PI / 2)
      chapel.add(w)
    }
  }

  // Back wall, with two tall windows and the cross between them.
  const backShape = new THREE.Shape()
  backShape.moveTo(-HALF, 0)
  backShape.lineTo(-HALF, WALL)
  backShape.lineTo(0, PEAK)
  backShape.lineTo(HALF, WALL)
  backShape.lineTo(HALF, 0)
  backShape.closePath()
  for (const cx of [-4.4, 4.4]) {
    const h = new THREE.Path()
    pointedArch(h, 1.9, 4.7, 1.4, 1.5, cx)
    backShape.holes.push(h)
  }
  addMesh(extrude(backShape, 0.6), trim).position.z = -LEN - 0.6
  for (const cx of [-4.4, 4.4]) {
    const w = new THREE.Mesh(windowGeo, glass)
    w.position.set(cx, 1.5, -LEN - 0.3)
    chapel.add(w)
  }
  const cross = makeCross(3.4, champagne)
  cross.position.set(0, 5.5, -LEN + 0.12)
  cross.traverse(o => { o.castShadow = false })
  chapel.add(cross)

  // The floor, the aisle runner and two chancel steps.
  const floor = new THREE.Mesh(unitBox, floorStone)
  floor.scale.set(HALF * 2 - 0.4, 0.1, LEN)
  floor.position.set(0, 0.02, -LEN / 2)
  floor.receiveShadow = shadow
  chapel.add(floor)
  const runner = new THREE.Mesh(unitBox, ribbon)
  runner.scale.set(1.9, 0.02, 24.5)
  runner.position.set(0, 0.08, -12.2)
  chapel.add(runner)
  for (const x of [-0.98, 0.98]) {
    const edgeLine = new THREE.Mesh(unitBox, rubySilk)
    edgeLine.scale.set(0.045, 0.022, 24.5)
    edgeLine.position.set(x, 0.082, -12.2)
    chapel.add(edgeLine)
  }
  kit(unitBox, trim, [
    [0, 0.17, -33.6, 13, 0.3, 5, 0.97],
    [0, 0.42, -34.8, 13, 0.25, 2.6, 1],
  ])

  // Roof: two slopes, seen from outside and from the nave, with timber trusses at each bay.
  const slope = Math.atan2(PEAK - WALL, HALF)
  const roofLen = Math.hypot(HALF, PEAK - WALL) + 0.5
  for (const side of [-1, 1]) {
    const r = new THREE.Mesh(unitBox, slate)
    r.scale.set(roofLen, 0.24, LEN + 1.8)
    r.position.set((side * HALF) / 2, (WALL + PEAK) / 2 + 0.2, -LEN / 2 + 0.25)
    r.rotation.z = -side * slope
    r.castShadow = shadow
    chapel.add(r)
    const inner = new THREE.Mesh(unitBox, trim)
    inner.scale.set(roofLen - 0.4, 0.05, LEN)
    inner.position.set((side * HALF) / 2, (WALL + PEAK) / 2 + 0.03, -LEN / 2)
    inner.rotation.z = -side * slope
    chapel.add(inner)
  }
  const trussItems: { p: THREE.Vector3; s: THREE.Vector3; rz: number }[] = []
  for (const z of [-2, -8, -14, -20, -26, -32]) {
    for (const side of [-1, 1]) {
      trussItems.push({ p: new THREE.Vector3((side * HALF) / 2.05, (WALL + PEAK) / 2 - 0.12, z), s: new THREE.Vector3(roofLen - 0.5, 0.26, 0.24), rz: -side * slope })
    }
    trussItems.push({ p: new THREE.Vector3(0, WALL + 1.1, z), s: new THREE.Vector3(HALF * 1.45, 0.2, 0.2), rz: 0 })
  }
  const trusses = new THREE.InstancedMesh(unitBox, paleTimber, trussItems.length)
  const euler = new THREE.Euler()
  trussItems.forEach((it, i) => trusses.setMatrixAt(i, m4.compose(it.p, q.setFromEuler(euler.set(0, 0, it.rz)), it.s)))
  trusses.frustumCulled = false
  chapel.add(trusses)

  // Bellcote with the architectural cross above the gable: restrained, and the chapel's silhouette.
  const bell = new THREE.Shape()
  bell.moveTo(-1.15, 0)
  bell.lineTo(-1.15, 2.1)
  bell.lineTo(0, 3.1)
  bell.lineTo(1.15, 2.1)
  bell.lineTo(1.15, 0)
  bell.closePath()
  const bellHole = new THREE.Path()
  pointedArch(bellHole, 0.92, 1.45, 0.72, 0.4)
  bell.holes.push(bellHole)
  addMesh(extrude(bell, 0.72), trim).position.set(0, 9.4, 0.04)
  const gableCross = makeCross(1.7, champagne)
  gableCross.position.set(0, 13.2, 0.4)
  chapel.add(gableCross)

  // Pews in pale timber with a clear aisle: repeated bays give the nave depth.
  const pewItems: [number, number, number, number, number, number, number?][] = []
  const pewEnds: [number, number, number, number, number, number, number?][] = []
  const ribbonSpots: [number, number, number, number, number, number, number?][] = []
  const PEW_ROWS: number[] = []
  for (let z = -4; z >= -22; z -= 2.6) PEW_ROWS.push(z)
  PEW_ROWS.forEach((z, row) => {
    for (const side of [-1, 1]) {
      const x = side * 4.2
      pewItems.push([x, 0.5, z, 5.3, 0.09, 0.5], [x, 0.86, z - 0.26, 5.3, 0.66, 0.06, 0.96])
      pewEnds.push([side * 1.52, 0, z, 1, 1, 1, 0.92], [side * 6.88, 0, z, 1, 1, 1, 0.92])
      if (row % 2 === 0) ribbonSpots.push([side * 1.47, 0.58, z + 0.2, 0.018, 0.46, 0.09])
    }
  })
  kit(unitBox, paleTimber, pewItems)
  // Shaped pew ends: a soft rise toward the back, with real thickness.
  const pewEnd = new THREE.Shape()
  pewEnd.moveTo(-0.32, 0)
  pewEnd.lineTo(-0.32, 1.22)
  pewEnd.quadraticCurveTo(-0.3, 1.34, -0.14, 1.3)
  pewEnd.quadraticCurveTo(0.14, 1.12, 0.3, 0.96)
  pewEnd.lineTo(0.3, 0)
  pewEnd.closePath()
  const pewEndGeo = new THREE.ExtrudeGeometry(pewEnd, { depth: 0.09, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 18 })
  pewEndGeo.translate(0, 0, -0.045)
  pewEndGeo.rotateY(-Math.PI / 2)
  kit(pewEndGeo, paleTimber, pewEnds)
  kit(unitBox, rubySilk, ribbonSpots, false)

  // Soft bands of window light on the floor; drawn, not ray-marched.
  const floorLightTex = canvasTexture(64, 128, g => {
    const l = g.createLinearGradient(0, 0, 64, 0)
    l.addColorStop(0, "rgba(255,255,255,0)")
    l.addColorStop(0.5, "rgba(255,250,232,1)")
    l.addColorStop(1, "rgba(255,255,255,0)")
    g.fillStyle = l
    g.fillRect(0, 0, 64, 128)
  })
  const floorLightMat = new THREE.MeshBasicMaterial({ map: floorLightTex, transparent: true, depthWrite: false, opacity: 0.34, toneMapped: false })
  const floorLightGeo = new THREE.PlaneGeometry(3, 7.5)
  floorLightGeo.rotateX(-Math.PI / 2)
  for (const z of BAYS) {
    for (const side of [-1, 1]) {
      const fl = new THREE.Mesh(floorLightGeo, floorLightMat)
      fl.position.set(side * 3.8, 0.1, z - 0.4)
      fl.rotation.y = side * 1.3
      chapel.add(fl)
    }
  }

  // ── Flowers: instanced roses, lilies and foliage ──
  type Spot = { p: THREE.Vector3; s: number; a: number; tone: number; ruby?: boolean; face?: THREE.Vector3 }
  const roses: Spot[] = []
  const lilies: Spot[] = []
  const leaves: Spot[] = []
  let seed = 11
  const rnd = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  const density = quality === "low" ? 0.45 : quality === "medium" ? 0.75 : 1
  let roseIndex = 0
  /** The way flowers in the current group look. */
  const facing = new THREE.Vector3(0, 1, 0.25)
  const aim = (x: number, y: number, z: number) => facing.set(x, y, z).normalize()
  const cluster = (x: number, y: number, z: number, r: number, count: number, size: number, withLilies = false) => {
    const n = Math.max(3, Math.round(count * density))
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2
      const d = Math.sqrt(rnd()) * r
      const p = new THREE.Vector3(x + Math.cos(a) * d, y + rnd() * r * 0.75 - r * 0.15, z + Math.sin(a) * d)
      roseIndex++
      const spot = { p, s: size * (0.8 + rnd() * 0.45), a: rnd() * 6, tone: 0.92 + rnd() * 0.08, ruby: roseIndex % 11 === 0, face: new THREE.Vector3(facing.x + (rnd() - 0.5) * 0.7, facing.y + (rnd() - 0.5) * 0.7, facing.z + (rnd() - 0.5) * 0.7).normalize() }
      if (withLilies && i % 5 === 0) lilies.push({ ...spot, ruby: false })
      else roses.push(spot)
      leaves.push({ p: p.clone().add(new THREE.Vector3(Math.cos(a) * size * 1.2, -size * 0.4, Math.sin(a) * size * 1.2)), s: size * 1.2, a, tone: 0.85 + rnd() * 0.3 })
    }
  }
  // Hedges are dressed with real leaves where the camera passes close.
  for (let i = 0; i < 1100 * density; i++) {
    const side = rnd() > 0.5 ? 1 : -1
    const z = 2.4 + rnd() * 38
    if (side < 0 && z > 21.6 && z < 29.8) continue
    const up = rnd()
    const p = up > 0.5
      ? new THREE.Vector3(side * 3.3 + (rnd() - 0.5) * 0.75, 0.92 + rnd() * 0.05, z)
      : new THREE.Vector3(side * 3.3 - side * 0.5, 0.1 + rnd() * 0.72, z)
    leaves.push({ p, s: 0.09 + rnd() * 0.06, a: rnd() * 6.28, tone: 0.8 + rnd() * 0.34 })
  }
  // Around the first card: the detailed foreground.
  aim(0.1, 1, 0.35)
  cluster(-4.08, 1.0, 26.2, 0.26, 15, 0.095)
  cluster(-2.92, 0.98, 26.62, 0.16, 7, 0.08)
  // Along the garden path.
  for (let z = 5; z < 54; z += 3.4) {
    for (const side of [-1, 1]) {
      if (side < 0 && z > 21 && z < 30) continue
      aim(-side * 0.72, 0.55, 0.42)
      cluster(side * 2.82, 0.74, z + side * 0.5, 0.26, 6, 0.13)
    }
  }
  // Either side of the doors.
  aim(0, 0.45, 1)
  cluster(-3.1, 0.8, 2.3, 0.56, 16, 0.17)
  cluster(3.1, 0.8, 2.3, 0.56, 16, 0.17)
  // Aisle: every second pew end carries a small arrangement.
  for (let z = -4; z >= -22; z -= 5.2) {
    for (const side of [-1, 1]) {
      aim(-side * 0.55, 0.45, 0.72)
      cluster(side * 1.3, 1, z, 0.18, 7, 0.09)
    }
  }
  // The floral presentation frame around the invitation.
  const FOLIO_Z = -27
  const FOLIO_Y = 1.95
  const archPoint = (i: number, n: number) => {
    const a = (i / n) * Math.PI
    return new THREE.Vector3(Math.cos(a) * 1.95, FOLIO_Y + 0.05 + Math.sin(a) * 1.95, FOLIO_Z - 0.3)
  }
  const garlandPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.95, 0, FOLIO_Z - 0.3),
    ...Array.from({ length: 13 }, (_, i) => archPoint(12 - i, 12)),
    new THREE.Vector3(1.95, 0, FOLIO_Z - 0.3),
  ])
  aim(0, 0.12, 1)
  // A slim stem only: the arch is read through its leaves and flowers.
  const garland = new THREE.Mesh(new THREE.TubeGeometry(garlandPath, 200, 0.045, 12), hedgeMat)
  // Leaves all along the arch, so it reads as foliage rather than a tube.
  for (let i = 0; i < 520 * density; i++) {
    const p = garlandPath.getPoint(rnd())
    const a = rnd() * 6.28
    leaves.push({ p: p.clone().add(new THREE.Vector3(Math.cos(a) * 0.08, Math.sin(a) * 0.08, (rnd() - 0.5) * 0.16)), s: 0.15 + rnd() * 0.09, a: rnd() * 6.28, tone: 0.82 + rnd() * 0.3 })
  }
  scene.add(garland)
  for (let i = 0; i <= 26; i++) {
    const p = archPoint(i, 26)
    cluster(p.x, p.y - 0.06, p.z + 0.12, 0.17, 6, 0.135, i % 3 === 0)
  }
  for (const x of [-1.95, 1.95]) {
    cluster(x, 0.22, FOLIO_Z - 0.2, 0.42, 16, 0.15, true)
    cluster(x, 1, FOLIO_Z - 0.2, 0.2, 7, 0.12)
    cluster(x, 1.5, FOLIO_Z - 0.2, 0.16, 5, 0.11)
  }

  const UP = new THREE.Vector3(0, 1, 0)
  const spinQ = new THREE.Quaternion()
  const toInstances = (geo: THREE.BufferGeometry, mat: THREE.Material, spots: Spot[], leaf = false) => {
    const im = new THREE.InstancedMesh(geo, mat, spots.length)
    const col = new THREE.Color()
    spots.forEach((s, i) => {
      if (leaf) q.setFromEuler(euler.set(1 + s.a * 0.3, s.a, s.a))
      else q.setFromUnitVectors(UP, s.face ?? UP).multiply(spinQ.setFromAxisAngle(UP, s.a))
      im.setMatrixAt(i, m4.compose(s.p, q, sv.setScalar(s.s)))
      if (s.ruby) im.setColorAt(i, col.set(COLOR.ruby).multiplyScalar(1.15))
      else im.setColorAt(i, col.setScalar(s.tone))
    })
    im.frustumCulled = false
    im.castShadow = quality === "high"
    scene.add(im)
    return im
  }
  toInstances(roseGeometry(quality === "low" ? 4 : 6), petal, roses)
  if (lilies.length) toInstances(lilyGeometry(), petal, lilies)
  toInstances(leafGeometry(), foliage, leaves, true)

  // ── Folio and rings, on a plain presentation stand before the chancel steps ──
  const PAGE_W = 1.7
  const PAGE_H = 2.3
  const folio = new THREE.Group()
  folio.position.set(0, FOLIO_Y, FOLIO_Z)
  scene.add(folio)
  const shadedPage = c("#f6efe6")
  // The page ends exactly the HTML ivory on screen, after the film's tone mapping.
  const ivoryPage = displayedAs(COLOR.ivory)
  const pageMat = new THREE.MeshBasicMaterial({ color: ivoryPage.clone(), toneMapped: false })
  const page = new THREE.Mesh(new THREE.PlaneGeometry(PAGE_W, PAGE_H), pageMat)
  page.position.z = 0.05
  folio.add(page)
  const backBoard = new THREE.Mesh(new THREE.BoxGeometry(PAGE_W + 0.1, PAGE_H + 0.1, 0.08), edge)
  backBoard.castShadow = shadow
  folio.add(backBoard)
  const coverHinge = new THREE.Group()
  coverHinge.position.set(-(PAGE_W + 0.1) / 2, 0, 0.07)
  folio.add(coverHinge)
  const coverTexture = canvasTexture(1280, 1760, g => drawCard(g, copy, null))
  const coverFace = new THREE.MeshStandardMaterial({ map: coverTexture, roughness: 0.84 })
  const coverLining = new THREE.MeshStandardMaterial({ color: "#f8f0ee", roughness: 0.9 })
  const coverBoard = new THREE.Mesh(new THREE.BoxGeometry(PAGE_W + 0.1, PAGE_H + 0.1, 0.045), [edge, edge, edge, edge, coverFace, coverLining])
  coverBoard.position.x = (PAGE_W + 0.1) / 2
  coverBoard.castShadow = shadow
  coverHinge.add(coverBoard)
  const coverRibbon = new THREE.Mesh(unitBox, rubySilk)
  coverRibbon.scale.set(0.028, PAGE_H + 0.11, 0.05)
  coverRibbon.position.set(PAGE_W * 0.83, 0, 0.004)
  coverHinge.add(coverRibbon)
  // A visible hinge: three small champagne knuckles on the spine.
  for (const y of [-0.8, 0, 0.8]) {
    const k = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 8), champagne)
    k.position.set(-(PAGE_W + 0.1) / 2, y, 0.07)
    folio.add(k)
  }
  const standH = FOLIO_Y - PAGE_H / 2
  for (const [w, h, d, y] of [[PAGE_W + 0.6, 0.09, 0.82, 0.045], [PAGE_W + 0.34, standH - 0.18, 0.6, standH / 2], [PAGE_W + 0.56, 0.09, 0.8, standH - 0.045]] as const) {
    const part = new THREE.Mesh(unitBox, trim)
    part.scale.set(w, h, d)
    part.position.set(0, y, FOLIO_Z - 0.05)
    part.castShadow = part.receiveShadow = shadow
    scene.add(part)
  }
  const standRibbon = new THREE.Mesh(new THREE.PlaneGeometry(PAGE_W + 0.5, 0.035), rubySilk)
  standRibbon.position.set(0, FOLIO_Y - PAGE_H / 2 - 0.2, FOLIO_Z + 0.31)
  scene.add(standRibbon)
  // The rings' low plinth, beside the invitation.
  for (const [w, h, d, y] of [[0.86, 0.08, 0.86, 0.04], [0.58, 1.04, 0.58, 0.6], [0.74, 0.08, 0.74, 1.16]] as const) {
    const part = new THREE.Mesh(unitBox, trim)
    part.scale.set(w, h, d)
    part.position.set(1.3, y, FOLIO_Z + 0.75)
    part.castShadow = part.receiveShadow = shadow
    scene.add(part)
  }
  const cushion = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), rubySilk)
  cushion.scale.set(0.33, 0.07, 0.3)
  cushion.position.set(1.3, 1.26, FOLIO_Z + 0.75)
  cushion.castShadow = shadow
  scene.add(cushion)
  const ringGeo = new THREE.TorusGeometry(0.15, 0.021, 32, 160)
  const ringA = new THREE.Mesh(ringGeo, champagne)
  const ringB = new THREE.Mesh(ringGeo, champagne)
  ringA.castShadow = ringB.castShadow = shadow
  scene.add(ringA, ringB)
  const RING = { x: 1.3, y: 1.45, z: FOLIO_Z + 0.75 }

  // A few petals drifting through the nave. Their fall is tied to the scroll, so they rewind with it.
  const PETALS = quality === "low" ? 16 : 44
  const petalShape = petalGeometry(0.34, 1, 0.12, 0.12, 4, 4, 0.92)
  petalShape.computeVertexNormals()
  const drift = new THREE.InstancedMesh(petalShape, petal, PETALS)
  drift.frustumCulled = false
  {
    const col = new THREE.Color()
    for (let i = 0; i < PETALS; i++) drift.setColorAt(i, i % 8 === 0 ? col.set(COLOR.ruby) : col.setScalar(0.97))
  }
  scene.add(drift)
  const placeDrift = (t: number) => {
    for (let i = 0; i < PETALS; i++) {
      const phase = (i * 0.618) % 1
      const fall = (t * 0.1 + phase) % 1
      const a = t * 0.5 + i * 2.1
      v.set(((i * 37) % 80) / 10 - 4 + Math.sin(a) * 0.35, 6.6 * (1 - fall) + 0.1, -5 - ((i * 53) % 190) / 10)
      q.setFromEuler(euler.set(0.7 * Math.sin(a * 1.3), a, 0.7 * Math.cos(a)))
      drift.setMatrixAt(i, m4.compose(v, q, sv.setScalar(0.06 + (i % 3) * 0.012)))
    }
    drift.instanceMatrix.needsUpdate = true
  }

  // Fonts and any photo can arrive late; redraw then. A photo with no CORS leaves the typographic face.
  const redraw = (photo: HTMLImageElement | null) => {
    for (const tex of [faceTexture, coverTexture]) {
      drawCard((tex.image as HTMLCanvasElement).getContext("2d")!, copy, photo)
      tex.needsUpdate = true
    }
    invalidate()
  }
  void document.fonts?.ready.then(() => {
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

  // ── Light: one steady morning ──
  const hemi = new THREE.HemisphereLight("#fdfdff", "#b9ab96", 1.08)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight("#fff1da", 2.6)
  sun.position.set(-34, 60, 74)
  sun.target.position.set(0, 0, 8)
  if (shadow) {
    sun.castShadow = true
    sun.shadow.mapSize.setScalar(4096)
    Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 10, far: 220 })
    sun.shadow.bias = -0.0003
    sun.shadow.normalBias = 0.04
    sun.shadow.radius = 3
  }
  scene.add(sun, sun.target)
  const nave = new THREE.PointLight("#fff1dc", 0, 40, 1.2)
  nave.position.set(0, 5.4, -22)
  scene.add(nave)

  const out = { pos: [0, 0, 0], look: [0, 0, 0], roll: 0 }
  const look = new THREE.Vector3()
  const fogFar = c("#f6f6ee")
  const pageColor = ivoryPage

  /** Pose everything for story time `t`. No hidden state: any scroll position can be jumped to. */
  const apply = (t: number, camera: THREE.PerspectiveCamera, aspect: number) => {
    covenantCamera(t, out)
    camera.position.set(out.pos[0], out.pos[1], out.pos[2])
    look.set(out.look[0], out.look[1], out.look[2])
    // The page grows to cover the screen, so the HTML invitation takes over the same ivory surface.
    const fill = span(t, 20.4, COVENANT_LANDED)
    if (fill > 0) {
      const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
      const d = Math.min(PAGE_H / (2 * tan), PAGE_W / (2 * tan * aspect)) * 0.95
      camera.position.z = mix(camera.position.z, FOLIO_Z + 0.05 + d, fill)
      camera.position.y = mix(camera.position.y, FOLIO_Y, fill)
      look.y = FOLIO_Y
    }
    camera.near = t < 5 ? 0.05 : 0.12
    camera.far = 900
    camera.updateProjectionMatrix()
    camera.up.set(Math.sin(out.roll * (1 - fill)), Math.cos(out.roll * (1 - fill)), 0)
    camera.lookAt(look)

    // Daylight crosses the first card, once.
    lightBand.position.x = mix(-0.5, 0.5, span(t, 0, 4.6))
    bandMat.opacity = span(t, 0, 0.6) * (1 - span(t, 4, 5))

    // The doors open with weight, and stay open.
    // Slow to start and slow to settle, as heavy timber is; the right door leads by a moment.
    const weighted = (a: number, b: number) => {
      const x = span(t, a, b)
      return x * x * (3 - 2 * x)
    }
    doors[0].rotation.y = -weighted(5.6, 9.8) * 1.72
    doors[1].rotation.y = weighted(5.3, 9.6) * 1.72

    // The rings descend in a slow spiral and settle, interlinked, onto the cushion.
    const link = span(t, 11.4, 16.2)
    const settleIn = 1 - (1 - link) * (1 - link)
    const spin = (1 - settleIn) * 2.6
    const air = (1 - settleIn) * 0.95
    ringA.position.set(RING.x - 0.07 - Math.cos(spin) * (1 - settleIn) * 0.34, RING.y + air, RING.z + Math.sin(spin) * (1 - settleIn) * 0.22)
    ringB.position.set(RING.x + 0.07 + Math.cos(spin) * (1 - settleIn) * 0.34, RING.y + air * 1.25, RING.z - Math.sin(spin) * (1 - settleIn) * 0.22)
    ringA.rotation.set(0.1 * (1 - settleIn), 0.55 + spin, 0)
    ringB.rotation.set(-0.1 * (1 - settleIn), -0.55 - spin, 0)

    drift.visible = t > 9 && t < 21
    if (drift.visible) placeDrift(t)

    // The folio opens around its hinge; the cover comes to rest flat, like a book's left page.
    coverHinge.rotation.y = -span(t, 17.4, 20.6) * Math.PI * 0.985
    pageMat.color.copy(shadedPage).lerp(ivoryPage, span(t, 18, 21.5))

    // Stone and flowers soften into the page's ivory as the camera closes in.
    const settle = span(t, 21, COVENANT_LANDED)
    fog.color.copy(fogFar).lerp(pageColor, settle)
    fog.density = mix(t < 12 ? 0.005 : 0.003, 0.22, settle)
    nave.intensity = span(t, 8, 12) * 14
    // Less flat fill and a stronger sun on the way, so stone and flowers get shape and real shadows;
    // as the folio settles both return to the original values the HTML page was matched to.
    const daylight = mix(1.08, 1.34, span(t, 9, 13))
    hemi.intensity = mix(daylight * 0.68, daylight, settle)
    sun.intensity = mix(2.6, 1.75, settle)

    garden.visible = t < 13
    ledge.visible = t < 8
    grass.visible = t < 13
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
      ;(each as THREE.MeshStandardMaterial).map?.dispose()
      each.dispose()
    }
    for (const d of sharedDisposables) d.dispose()
  }

  return { scene, apply, dispose }
}
