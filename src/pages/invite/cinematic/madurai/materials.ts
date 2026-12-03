import * as THREE from "three"
import { relief, roughnessVariation } from "../cinema/relief"

/*
 * Procedural materials: no texture downloads, so the film has nothing to wait
 * for and nothing to fail. Each family keeps its own response to light, so stone,
 * timber, brass, leaf, cloth and flowers stay visibly different materials.
 */

export const PALETTE = {
  granite: "#c4bbae",
  charcoal: "#211E20",
  sandstone: "#e6d2ae",
  bronze: "#b58a48",
  indigo: "#10152e",
  jasmine: "#f6f0df",
  vermilion: "#cf5a3c",
  flame: "#ffb45c",
  ivory: "#FCF8F7",
  blush: "#F3E8E9",
  ruby: "#AA1027",
} as const

let seed = 7
const rand = () => {
  seed = (seed * 16807) % 2147483647
  return (seed - 1) / 2147483646
}

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  draw(c.getContext("2d")!)
  const tex = new THREE.CanvasTexture(c)
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/*
 * Stone is shaded by world position, not UVs, so a thousand instanced boxes of
 * any proportion share unstretched speckle, weathering streaks and a staining
 * gradient. `uBlockJoints` cuts slab lines into the ground.
 */
function stoneMaterial(color: string, roughness: number, opts: { joints?: number; scale?: number } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 })
  const scale = opts.scale ?? 1
  const joints = opts.joints ?? 0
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
        float n3(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f);
          return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
        /* 1 on a running-bond slab joint, 0 elsewhere. */
        float groove(vec2 w, float size){ vec2 s = w / size; s.x += 0.5*step(1.0, mod(floor(s.y), 2.0));
          vec2 g = abs(fract(s) - 0.5); return smoothstep(0.47, 0.5, max(g.x, g.y)); }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          vec3 p = vWorld * ${scale.toFixed(3)};
          float speck = 0.55*n3(p*9.0) + 0.45*n3(p.zxy*17.3 + 3.1);
          float dark = smoothstep(0.42, 0.72, 0.5*n3(p*23.0) + 0.5*n3(p.yzx*37.0 + 7.7));
          float cloud = n3(p*0.7)*0.6 + n3(p*1.9)*0.4;
          float streak = n3(vec3(p.x*2.4, p.y*0.25, p.z*2.4));
          diffuseColor.rgb *= 0.74 + 0.42*cloud;
          diffuseColor.rgb *= 0.92 + 0.16*speck;
          diffuseColor.rgb *= 1.0 - 0.1*dark;
          diffuseColor.rgb *= 0.86 + 0.2*streak;
          ${joints > 0 ? `
          vec2 s = vWorld.xz / ${joints.toFixed(2)};
          s.x += 0.5*step(1.0, mod(floor(s.y), 2.0));
          vec2 g = abs(fract(s)-0.5);
          float line = smoothstep(0.487, 0.497, max(g.x, g.y));
          vec2 id = floor(s);
          diffuseColor.rgb *= 0.86 + 0.24*fract(sin(dot(id, vec2(12.98,78.23)))*43758.5);
          diffuseColor.rgb *= 1.0 - 0.62*line;` : ""}
        }`,
      )
      // Pitted, chisel-grained relief, with the slab joints cut in as real grooves.
      .replace(
        "#include <normal_fragment_maps>",
        relief(
          `0.55*n3(p*9.0) + 0.3*n3(p.zxy*23.0 + 1.7) + 0.15*n3(p*0.9)` +
            (joints > 0 ? ` - 1.4*groove(vWorld.xz, ${joints.toFixed(2)})` : ""),
          0.045,
          scale,
          23,
        ),
      )
      // Worn faces polish slightly; sheltered hollows stay chalky.
      .replace("#include <roughnessmap_fragment>", roughnessVariation(`n3(vWorld * ${(scale * 0.8).toFixed(3)})`, 0.08))
  }
  m.customProgramCacheKey = () => `stone-${scale}-${joints}-relief`
  return m
}

export function createMaterials(env: "high" | "medium" | "low") {
  const timberTex = canvasTexture(256, 512, g => {
    g.fillStyle = "#9a6a40"
    g.fillRect(0, 0, 256, 512)
    for (let i = 0; i < 300; i++) {
      g.strokeStyle = `rgba(${rand() > 0.5 ? "16,8,4" : "120,76,44"},${0.05 + rand() * 0.22})`
      g.lineWidth = 0.5 + rand() * 2
      const x = rand() * 256
      g.beginPath()
      g.moveTo(x, 0)
      g.bezierCurveTo(x + rand() * 12 - 6, 170, x + rand() * 12 - 6, 340, x + rand() * 8 - 4, 512)
      g.stroke()
    }
  })
  const patina = canvasTexture(128, 128, g => {
    g.fillStyle = "#ffffff"
    g.fillRect(0, 0, 128, 128)
    for (let i = 0; i < 240; i++) {
      g.fillStyle = `rgba(52,60,40,${rand() * 0.2})`
      g.beginPath()
      g.arc(rand() * 128, rand() * 128, rand() * 7, 0, 7)
      g.fill()
    }
  })
  patina.wrapS = patina.wrapT = THREE.RepeatWrapping

  return {
    tier: env,
    granite: stoneMaterial(PALETTE.granite, 0.93),
    graniteDark: stoneMaterial("#a59c8f", 0.95),
    sandstone: stoneMaterial(PALETTE.sandstone, 0.97),
    ground: stoneMaterial("#d9d0c2", 0.9, { joints: 3.6 }),
    desk: stoneMaterial("#ece3d4", 0.82, { scale: 0.13 }),
    timber: new THREE.MeshStandardMaterial({ map: timberTex, roughness: 0.72, metalness: 0 }),
    brass: new THREE.MeshStandardMaterial({ color: "#e3b866", map: patina, roughness: 0.38, metalness: 1 }),
    bronzeDark: new THREE.MeshStandardMaterial({ color: "#a67c3c", map: patina, roughness: 0.52, metalness: 0.95 }),
    cord: new THREE.MeshStandardMaterial({ color: PALETTE.vermilion, roughness: 0.95 }),
    petal: new THREE.MeshStandardMaterial({ color: PALETTE.jasmine, roughness: 0.68, emissive: "#4a4638", emissiveIntensity: 0.4 }),
    bud: new THREE.MeshStandardMaterial({ color: "#e9e4bb", roughness: 0.7 }),
    leaf: new THREE.MeshStandardMaterial({ color: "#6d9a48", roughness: 0.6, side: THREE.DoubleSide }),
    ivoryCard: new THREE.MeshStandardMaterial({ color: PALETTE.ivory, roughness: 0.82 }),
    flame: new THREE.MeshBasicMaterial({ color: "#ffd590", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  }
}
export type Materials = ReturnType<typeof createMaterials>

/** Soft radial sprite, shared by flame glows, floor pools and dust. */
export function glowTexture() {
  return canvasTexture(128, 128, g => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    r.addColorStop(0, "rgba(255,255,255,1)")
    r.addColorStop(0.25, "rgba(255,255,255,0.5)")
    r.addColorStop(0.6, "rgba(255,255,255,0.1)")
    r.addColorStop(1, "rgba(255,255,255,0)")
    g.fillStyle = r
    g.fillRect(0, 0, 128, 128)
  })
}

/** Palm leaf: warm fibres along the length, a burnt edge and two binding holes. */
export function palmLeafTexture() {
  return canvasTexture(1024, 192, g => {
    g.fillStyle = "#ead3a2"
    g.fillRect(0, 0, 1024, 192)
    for (let i = 0; i < 620; i++) {
      const y = rand() * 192
      g.strokeStyle = `rgba(${rand() > 0.55 ? "84,60,28" : "226,202,150"},${0.05 + rand() * 0.2})`
      g.lineWidth = 0.4 + rand() * 1.1
      const x = rand() * 1024
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + 40 + rand() * 300, y + rand() * 1.6 - 0.8)
      g.stroke()
    }
    const edge = g.createLinearGradient(0, 0, 0, 192)
    edge.addColorStop(0, "rgba(58,36,14,0.55)")
    edge.addColorStop(0.1, "rgba(58,36,14,0)")
    edge.addColorStop(0.9, "rgba(58,36,14,0)")
    edge.addColorStop(1, "rgba(58,36,14,0.55)")
    g.fillStyle = edge
    g.fillRect(0, 0, 1024, 192)
  })
}

/**
 * The engraved ornament: an original interlace, drawn twice. `groove` is the cut
 * line; in `order` the red channel records the distance along the path, so the
 * shader can run a line of light along it. It is geometry only, never lettering.
 */
export function ornamentTextures() {
  const W = 1024
  const H = 192
  const path = (x: number) => {
    const k = (x / W) * Math.PI * 14
    return [H / 2 + Math.sin(k) * 44, H / 2 - Math.sin(k) * 44] as const
  }
  const groove = canvasTexture(W, H, g => {
    g.strokeStyle = "rgba(40,24,10,0.82)"
    g.lineWidth = 3
    for (const side of [0, 1]) {
      g.beginPath()
      for (let x = 30; x <= W - 30; x += 3) {
        const y = path(x)[side]
        if (x === 30) g.moveTo(x, y)
        else g.lineTo(x, y)
      }
      g.stroke()
    }
    g.fillStyle = "rgba(40,24,10,0.8)"
    for (let i = 0; i < 14; i++) {
      const x = ((i + 0.5) / 14) * W
      g.beginPath()
      g.arc(x, H / 2, 6, 0, 7)
      g.fill()
    }
    g.lineWidth = 2
    g.strokeRect(14, 22, W - 28, H - 44)
  })
  const order = canvasTexture(W, H, g => {
    g.fillStyle = "#000"
    g.fillRect(0, 0, W, H)
    g.lineWidth = 7
    for (const side of [0, 1]) {
      for (let x = 30; x < W - 30; x += 3) {
        const v = Math.round(((x - 30) / (W - 60)) * 254) + 1
        g.strokeStyle = `rgb(${v},0,0)`
        g.beginPath()
        g.moveTo(x, path(x)[side])
        g.lineTo(x + 4, path(x + 4)[side])
        g.stroke()
      }
    }
  }, false)
  order.minFilter = THREE.LinearFilter
  order.generateMipmaps = false
  return { groove, order }
}

/** An original kolam-inspired floor figure: looping lines round a dot grid. */
export function kolamTexture() {
  return canvasTexture(1024, 1024, g => {
    g.clearRect(0, 0, 1024, 1024)
    g.translate(512, 512)
    g.strokeStyle = "rgba(170,16,39,0.34)"
    g.fillStyle = "rgba(170,16,39,0.34)"
    g.lineWidth = 7
    g.lineCap = "round"
    const step = 92
    for (let i = -4; i <= 4; i++) {
      for (let j = -4; j <= 4; j++) {
        if (Math.abs(i) + Math.abs(j) > 5) continue
        g.beginPath()
        g.arc(i * step, j * step, 7, 0, 7)
        g.fill()
      }
    }
    for (let a = 0; a < 8; a++) {
      g.save()
      g.rotate((a * Math.PI) / 4)
      g.beginPath()
      g.moveTo(0, 0)
      g.bezierCurveTo(150, -115, 300, -60, 382, 0)
      g.bezierCurveTo(300, 60, 150, 115, 0, 0)
      g.stroke()
      g.beginPath()
      g.arc(382, 0, 42, 0, 7)
      g.stroke()
      g.restore()
    }
    g.beginPath()
    g.arc(0, 0, 468, 0, 7)
    g.stroke()
    g.beginPath()
    g.arc(0, 0, 120, 0, 7)
    g.stroke()
  })
}

/** Ruby cloth with a restrained woven border (u runs along the length, v across). */
export function textileTexture() {
  const tex = canvasTexture(256, 512, g => {
    g.fillStyle = "#cf1a36"
    g.fillRect(0, 0, 256, 512)
    for (let y = 0; y < 512; y += 2) {
      g.fillStyle = `rgba(${y % 4 ? "255,120,120" : "20,0,0"},0.05)`
      g.fillRect(0, y, 256, 1)
    }
    for (let x = 0; x < 256; x += 2) {
      g.fillStyle = "rgba(30,0,4,0.05)"
      g.fillRect(x, 0, 1, 512)
    }
    for (const side of [0, 1]) {
      const y0 = side ? 512 - 62 : 0
      g.fillStyle = "#a5122b"
      g.fillRect(0, y0, 256, 62)
      g.fillStyle = "#f0c774"
      g.fillRect(0, side ? y0 : y0 + 56, 256, 5)
      g.fillRect(0, side ? y0 + 12 : y0 + 44, 256, 2)
      for (let x = 0; x < 256; x += 32) {
        g.beginPath()
        const cy = y0 + 29
        g.moveTo(x + 16, cy - 10)
        g.lineTo(x + 26, cy)
        g.lineTo(x + 16, cy + 10)
        g.lineTo(x + 6, cy)
        g.closePath()
        g.fill()
      }
    }
  })
  tex.wrapS = THREE.RepeatWrapping
  return tex
}
