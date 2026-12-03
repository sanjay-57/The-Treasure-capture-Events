import * as THREE from "three"
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js"
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js"
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js"
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js"
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js"
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js"
import type { Quality } from "../madurai/timeline"

/*
 * The films' camera: what turns a clean render into something that reads as filmed.
 *
 *   scene → ambient occlusion (high) → bloom (medium, high) → tone map → grade, vignette, grain
 *
 * Everything after the plain render is scaled by one `amount`. Each film drives it to 0 as its
 * keepsake page fills the screen, so the last frame is the ungraded render, which is exactly what
 * the HTML invitation was matched to. The handoff stays seamless.
 */

export interface FilmLook {
  /** S-curve strength; 0 = none. */
  contrast: number
  /** 1 = unchanged. */
  saturation: number
  /** Multipliers for shadows and highlights (split toning). */
  shadowTint: [number, number, number]
  highlightTint: [number, number, number]
  /** Edge darkening, 0–1. */
  vignette: number
  /** Film grain strength in display units. */
  grain: number
  bloom: { strength: number; radius: number; threshold: number }
  /** Ambient occlusion: world-space radius and blend strength. */
  ao: { radius: number; intensity: number; thickness: number }
}

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uAmount: { value: 1 },
    uContrast: { value: 0 },
    uSaturation: { value: 1 },
    uShadowTint: { value: new THREE.Vector3(1, 1, 1) },
    uHighTint: { value: new THREE.Vector3(1, 1, 1) },
    uVignette: { value: 0 },
    uGrain: { value: 0 },
    uSeed: { value: 0 },
    uResolution: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uAmount, uContrast, uSaturation, uVignette, uGrain, uSeed;
    uniform vec3 uShadowTint, uHighTint;
    uniform vec2 uResolution;
    varying vec2 vUv;
    const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main() {
      vec3 src = texture2D(tDiffuse, vUv).rgb;
      vec3 c = src;
      float l = dot(c, LUMA);
      // Split toning: warm the highlights, cool and deepen the shadows a touch.
      c *= mix(uShadowTint, uHighTint, smoothstep(0.05, 0.85, l));
      // Filmic S-curve: richer mid-tone contrast without clipping either end.
      vec3 s = c * c * (3.0 - 2.0 * c);
      c = mix(c, s, uContrast);
      c = mix(vec3(dot(c, LUMA)), c, uSaturation);
      // Lens vignette, round on any screen shape.
      vec2 d = (vUv - 0.5) * vec2(uResolution.x / uResolution.y, 1.0);
      float v = 1.0 - smoothstep(0.35, 1.05, length(d));
      c *= mix(1.0, 0.55 + 0.45 * v, uVignette);
      // Fine grain, strongest in the mid-tones where film shows it.
      float g = hash(vUv * uResolution + uSeed) - 0.5;
      c += g * uGrain * (0.35 + 0.65 * (1.0 - abs(l - 0.5) * 2.0));
      gl_FragColor = vec4(mix(src, clamp(c, 0.0, 1.0), uAmount), 1.0);
    }`,
}

/** Whether an object is a real surface: not a sprite, point, line, or see-through effect that writes no depth. */
function solidForOcclusion(object: THREE.Object3D) {
  const o = object as THREE.Object3D & { isPoints?: boolean; isLine?: boolean; isSprite?: boolean; material?: THREE.Material | THREE.Material[] }
  // Mirrors (a reflecting pool) opt out too: occlusion would also re-render their reflection.
  if (o.isPoints || o.isLine || o.isSprite || o.userData.noOcclusion) return false
  const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []
  return !(mats.length > 0 && mats.every(m => m.transparent && !m.depthWrite))
}

/** three's NeutralToneMapping (Khronos PBR Neutral) at exposure 1, on linear RGB. */
function neutral(c: [number, number, number]): [number, number, number] {
  const start = 0.8 - 0.04
  const x = Math.min(...c)
  const offset = x < 0.08 ? x - 6.25 * x * x : 0.04
  const v = c.map(k => k - offset) as [number, number, number]
  const peak = Math.max(...v)
  if (peak < start) return v
  const d = 1 - start
  const top = 1 - (d * d) / (peak + d - start)
  const g = 1 - 1 / (0.15 * (peak - top) + 1)
  return v.map(k => k * (top / peak) * (1 - g) + top * g) as [number, number, number]
}

/**
 * The linear colour that, after the film's tone mapping, displays as exactly `hex`. Used for the
 * folio page and the fog it settles into, so the last frame matches the HTML page pixel for pixel.
 */
export function displayedAs(hex: string) {
  const want = new THREE.Color(hex)
  const target: [number, number, number] = [want.r, want.g, want.b]
  // Newton's method with a numeric Jacobian: near white the curve is very flat, so plain iteration crawls.
  let x: [number, number, number] = [...target]
  for (let i = 0; i < 40; i++) {
    const y = neutral(x)
    const r = [target[0] - y[0], target[1] - y[1], target[2] - y[2]]
    if (Math.max(...r.map(Math.abs)) < 1e-6) break
    const J = [0, 1, 2].map(k => {
      const h = 1e-4
      const xp = [...x] as [number, number, number]
      xp[k] += h
      const yp = neutral(xp)
      return [(yp[0] - y[0]) / h, (yp[1] - y[1]) / h, (yp[2] - y[2]) / h]
    })
    // J[k] is the column for input k. Solve J·dx = r by Cramer's rule.
    const m = [[J[0][0], J[1][0], J[2][0]], [J[0][1], J[1][1], J[2][1]], [J[0][2], J[1][2], J[2][2]]]
    const det = (a: number[][]) => a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1]) - a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0]) + a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0])
    const D = det(m)
    if (Math.abs(D) < 1e-12) break
    const dx = [0, 1, 2].map(k => det(m.map((row, ri) => row.map((v, ci) => (ci === k ? r[ri] : v)))) / D)
    x = [Math.max(0, x[0] + dx[0]), Math.max(0, x[1] + dx[1]), Math.max(0, x[2] + dx[2])]
  }
  return new THREE.Color(x[0], x[1], x[2])
}

export interface CinemaPipeline {
  /** Renders one frame. `amount` 1 = full look, 0 = the plain render. `seed` moves the grain. */
  render: (amount: number, seed: number) => void
  setSize: (width: number, height: number, pixelRatio: number) => void
  dispose: () => void
}

export function createCinema(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  quality: Quality,
  look: FilmLook,
): CinemaPipeline {
  // Half-float so highlights above white survive until tone mapping; MSAA replaces the canvas's own antialiasing.
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: quality === "high" ? 4 : quality === "medium" ? 2 : 0,
  })
  const composer = new EffectComposer(gl, target)
  composer.addPass(new RenderPass(scene, camera))

  let ao: GTAOPass | null = null
  if (quality === "high") {
    ao = new GTAOPass(scene, camera, 1, 1)
    // Occlusion is for solid surfaces only. Out of the box the pass hides just points and lines, so glow
    // sprites, light pools and the sky dome would be shaded as solid boards (dark squares around flames).
    const pass = ao as unknown as { scene: THREE.Scene; _visibilityCache: Map<THREE.Object3D, boolean>; overrideVisibility: () => void }
    pass.overrideVisibility = () => {
      pass.scene.traverse(object => {
        pass._visibilityCache.set(object, object.visible)
        if (!solidForOcclusion(object)) object.visible = false
      })
    }
    ao.updateGtaoMaterial({ radius: look.ao.radius, thickness: look.ao.thickness, distanceExponent: 1.4, scale: 1, samples: 12 })
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 })
    composer.addPass(ao)
  }

  let bloom: UnrealBloomPass | null = null
  if (quality !== "low") {
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), look.bloom.strength, look.bloom.radius, look.bloom.threshold)
    composer.addPass(bloom)
  }

  composer.addPass(new OutputPass())
  const grade = new ShaderPass(GradeShader)
  const u = grade.uniforms
  u.uContrast.value = look.contrast
  u.uSaturation.value = look.saturation
  u.uShadowTint.value.set(...look.shadowTint)
  u.uHighTint.value.set(...look.highlightTint)
  u.uVignette.value = look.vignette
  u.uGrain.value = look.grain
  composer.addPass(grade)

  return {
    render(amount, seed) {
      const k = Math.min(1, Math.max(0, amount))
      u.uAmount.value = k
      u.uSeed.value = seed
      if (ao) {
        ao.blendIntensity = look.ao.intensity * k
        ao.enabled = k > 0.002
      }
      if (bloom) {
        bloom.strength = look.bloom.strength * k
        bloom.enabled = k > 0.002
      }
      composer.render()
    },
    setSize(width, height, pixelRatio) {
      composer.setPixelRatio(pixelRatio)
      composer.setSize(width, height)
      u.uResolution.value.set(width * pixelRatio, height * pixelRatio)
    },
    dispose() {
      for (const pass of composer.passes) (pass as { dispose?: () => void }).dispose?.()
      composer.dispose()
      target.dispose()
    },
  }
}
