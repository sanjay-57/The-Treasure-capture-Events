import { LIGHTING_GLSL } from "../../cinematic-v2/shaders/lighting.glsl"
import { SIMPLEX_NOISE_GLSL } from "../../cinematic-v2/shaders/noise.glsl"

/**
 * Custom GLSL shaders for MALLIGAI:
 * 1. Photorealistic translucent jasmine petal shader (macro diffuse + cellulose veins + SSS backlight)
 * 2. Dawn volumetric sunlight rays
 * 3. Luminous background champagne silk veil
 * 4. Optical shallow-DOF floating pollen & aperture bokeh flecks
 */

export const MALLIGAI_PETAL_VERTEX = /* glsl */ `
attribute vec3 aTint;
varying vec2 vUv;
varying vec3 vNormalWorld;
varying vec3 vViewDir;
varying vec3 vTint;

void main() {
  vUv = uv;
  vTint = aTint;

  vec4 localPos = vec4(position, 1.0);
  vec3 transformedNormal = normal;
  #ifdef USE_INSTANCING
    localPos = instanceMatrix * localPos;
    transformedNormal = mat3(instanceMatrix) * transformedNormal;
  #endif

  vec4 worldPos = modelMatrix * localPos;
  vNormalWorld = normalize(mat3(modelMatrix) * transformedNormal);
  vViewDir = normalize(cameraPosition - worldPos.xyz);

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`

export const MALLIGAI_PETAL_FRAGMENT = /* glsl */ `
uniform sampler2D uPetalMap;
uniform float uHasMap;
uniform float uWarmth;
uniform vec3 uKeyDir;
uniform vec3 uCalyxColor;

varying vec2 vUv;
varying vec3 vNormalWorld;
varying vec3 vViewDir;
varying vec3 vTint;

${SIMPLEX_NOISE_GLSL}
${LIGHTING_GLSL}

void main() {
  vec3 N = normalize(vNormalWorld);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vViewDir);
  vec3 L = normalize(uKeyDir);

  // Subtle biological cellulose micro-veins + AI macro texture sample when ready
  float veinPattern = sin(vUv.x * 26.0 + snoise(vUv * 5.0) * 1.6) * 0.5 + 0.5;
  float macroNoise = snoise(vUv * 7.5 + vTint.rg * 4.0) * 0.03;

  vec3 texCol = mix(vec3(0.99, 0.98, 0.95), texture2D(uPetalMap, vUv).rgb, uHasMap * 0.58);
  vec3 pearlBase = mix(uCalyxColor, vec3(1.0, 0.994, 0.976), smoothstep(0.05, 0.44, vUv.y));
  vec3 col = pearlBase * mix(vec3(1.0), texCol, 0.45) * (0.94 + vTint * 0.12);
  col += macroNoise * 0.35 + (veinPattern - 0.5) * 0.018;

  // Wrap shading + creamy backlit subsurface scattering where dawn light pierces petal edges
  float wrapNdl = clamp((dot(N, L) + 0.62) / 1.62, 0.0, 1.0);
  float subsurface = pow(clamp(dot(-V, L) * 0.5 + 0.5, 0.0, 1.0), 2.2) * (0.34 - 0.12 * smoothstep(0.0, 0.35, vUv.y));
  float rim = fresnelRim(V, N, 3.0, 0.24);

  vec3 morningTint = mix(vec3(0.95, 0.95, 0.93), vec3(0.97, 0.92, 0.84), uWarmth);
  vec3 lit = col * mix(morningTint * 0.84, vec3(1.02, 0.99, 0.94), wrapNdl);
  lit += vec3(1.0, 0.96, 0.88) * (subsurface + rim);

  // Subtle satin bloom without plastic specular clipping
  lit = softHighlightRolloff(lit);
  gl_FragColor = vec4(lit, 0.96);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export const MALLIGAI_SILK_VERTEX = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying vec3 vNormalWorld;
varying vec3 vViewDir;

${SIMPLEX_NOISE_GLSL}

void main() {
  vUv = uv;
  vec3 pos = position;
  float wave = sin(uv.x * 3.8 - uTime * 0.45 + uv.y * 1.4) * 0.16;
  float gentle = snoise(vec2(uv.x * 1.3 + uTime * 0.12, uv.y * 1.1)) * 0.12;
  pos.z += wave + gentle;

  // Approximate smooth tangent-derived normal
  float eps = 0.02;
  float dzdx = cos((uv.x + eps) * 3.8 - uTime * 0.45 + uv.y * 1.4) * 0.16 - wave;
  vNormalWorld = normalize(mat3(modelMatrix) * normalize(vec3(-dzdx * 8.0, 0.04, 1.0)));

  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  vViewDir = normalize(cameraPosition - worldPos.xyz);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`

export const MALLIGAI_SILK_FRAGMENT = /* glsl */ `
uniform float uOpacity;
uniform float uWarmth;
uniform vec3 uKeyDir;

varying vec2 vUv;
varying vec3 vNormalWorld;
varying vec3 vViewDir;

${LIGHTING_GLSL}

void main() {
  if (uOpacity <= 0.004) discard;
  vec3 N = normalize(vNormalWorld);
  vec3 V = normalize(vViewDir);
  vec3 L = normalize(uKeyDir);

  float ndl = clamp((dot(N, L) + 0.55) / 1.55, 0.0, 1.0);
  float sheen = pow(clamp(dot(N, normalize(L + V)), 0.0, 1.0), 16.0) * 0.14;

  vec3 ivory = vec3(0.992, 0.976, 0.949);
  vec3 champagne = vec3(0.935, 0.875, 0.785);
  vec3 base = mix(ivory, champagne, (1.0 - ndl) * 0.6 + uWarmth * 0.25);
  vec3 col = softHighlightRolloff(base + vec3(1.0, 0.97, 0.90) * sheen);

  float radial = 1.0 - smoothstep(0.45, 0.98, length((vUv - 0.5) * 2.0));
  gl_FragColor = vec4(col, radial * uOpacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export const MALLIGAI_SUN_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export const MALLIGAI_SUN_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uWarmth;
varying vec2 vUv;

${SIMPLEX_NOISE_GLSL}

void main() {
  float diag = vUv.x * 0.78 + vUv.y * 0.62;
  float shaft1 = pow(max(0.0, sin(diag * 8.2 + uTime * 0.16) * 0.5 + 0.5), 3.2);
  float shaft2 = pow(max(0.0, snoise(vec2(diag * 3.5, uTime * 0.08)) * 0.5 + 0.5), 2.4);

  float mask = (1.0 - smoothstep(0.2, 0.95, length((vUv - 0.5) * 2.0))) * smoothstep(0.0, 0.3, vUv.y);
  vec3 rayCol = mix(vec3(1.0, 0.985, 0.94), vec3(0.99, 0.91, 0.76), uWarmth);
  float alpha = (shaft1 * 0.14 + shaft2 * 0.10) * mask;
  gl_FragColor = vec4(rayCol, alpha);
}
`

export const MALLIGAI_BOKEH_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uFocusZ;
attribute float aSeed;
varying float vBlur;
varying float vAlpha;

void main() {
  vec3 pos = position;
  pos.y += sin(uTime * 0.35 + aSeed * 12.0) * 0.12;
  pos.x += cos(uTime * 0.25 + aSeed * 9.0) * 0.09;

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  // Shallow DOF approximation: particles outside camera focus zone enlarge softly & lower peak alpha
  float focalDist = abs(pos.z - uFocusZ);
  vBlur = smoothstep(0.3, 2.4, focalDist);
  vAlpha = mix(0.68, 0.24, vBlur) * (0.65 + 0.35 * sin(uTime * 0.9 + aSeed * 8.0));

  gl_PointSize = mix(10.0, 44.0, vBlur) * (0.65 + 0.65 * aSeed) * (2.2 / max(1.0, -mvPos.z));
  gl_Position = projectionMatrix * mvPos;
}
`

export const MALLIGAI_BOKEH_FRAGMENT = /* glsl */ `
uniform vec3 uGlowColor;
varying float vBlur;
varying float vAlpha;

void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;

  // Optical lens iris disc edge for blurred bokeh circles, sharp pinpoint core for in-focus flecks
  float sharp = smoothstep(1.0, 0.1, d);
  float disc = smoothstep(1.0, 0.62, d) * (0.72 + 0.28 * smoothstep(0.4, 0.85, d));
  float shape = mix(sharp, disc, vBlur);

  gl_FragColor = vec4(uGlowColor, shape * vAlpha);
}
`
