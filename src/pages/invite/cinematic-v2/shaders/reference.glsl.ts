import { LIGHTING_GLSL } from "./lighting.glsl"
import { SIMPLEX_NOISE_GLSL } from "./noise.glsl"

/**
 * Visual Reference Shader:
 * A calm, sculpted editorial silk-and-stone veil plane demonstrating the shared
 * lighting, drape wave, restrained fresnel rim, and microscopic grain across all 5 palettes.
 */
export const REFERENCE_VEIL_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uProgress;
uniform float uDrapeAmp;

varying vec2 vUv;
varying vec3 vNormalWorld;
varying vec3 vViewDir;

${SIMPLEX_NOISE_GLSL}

void main() {
  vUv = uv;
  vec3 pos = position;

  // Unhurried editorial wave along the surface
  float wave = snoise(vec2(uv.x * 1.8 + uTime * 0.22, uv.y * 1.4 - uTime * 0.14));
  float fold = sin(uv.x * 3.14159 + uTime * 0.35) * 0.5;
  float edgeMask = sin(uv.x * 3.14159) * sin(uv.y * 3.14159);
  pos.z += (wave * 0.65 + fold * 0.35) * uDrapeAmp * (0.45 + 0.55 * edgeMask);

  // Subtle vertical settle over the 5-second intro
  pos.y += (1.0 - uProgress) * -0.08;

  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  vNormalWorld = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - worldPos.xyz);

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`

export const REFERENCE_VEIL_FRAGMENT = /* glsl */ `
uniform vec3 uPrimary;
uniform vec3 uSecondary;
uniform vec3 uRimColor;
uniform vec3 uKeyDir;
uniform float uOpacity;
uniform float uFresnelPower;
uniform float uFresnelIntensity;
uniform float uGrain;
uniform float uTime;
uniform float uFade;

varying vec2 vUv;
varying vec3 vNormalWorld;
varying vec3 vViewDir;

${SIMPLEX_NOISE_GLSL}
${LIGHTING_GLSL}

void main() {
  vec3 N = normalize(vNormalWorld);
  vec3 V = normalize(vViewDir);
  vec3 L = normalize(uKeyDir);

  // Soft wrap diffuse lighting for natural luxury fabric / honed stone falloff
  float ndl = dot(N, L) * 0.5 + 0.5;
  // Anisotropic fine silk / honed stone sheen instead of blotchy isotropic noise
  float weave = fbm2(vec2(vUv.x * 1.5 + uTime * 0.03, vUv.y * 5.0)) * 0.5 + 0.5;

  vec3 base = mix(uSecondary, uPrimary, clamp(ndl * 0.86 + weave * 0.14, 0.0, 1.0));
  float rim = fresnelRim(V, N, uFresnelPower, uFresnelIntensity);
  vec3 col = base + uRimColor * rim;

  // Microscopic editorial grain
  float grain = (hashGrain(gl_FragCoord.xy * 0.5 + uTime) - 0.5) * uGrain;
  col += grain;
  col = softHighlightRolloff(col);

  // Smooth radial falloff that reaches zero well inside the quad edges (no hard border)
  vec2 centered = (vUv - 0.5) * 2.0;
  float edge = 1.0 - smoothstep(0.32, 0.96, length(centered));

  gl_FragColor = vec4(col, uOpacity * edge * uFade);
}
`
