import { LIGHTING_GLSL } from "../../shaders/lighting.glsl"
import { SIMPLEX_NOISE_GLSL } from "../../shaders/noise.glsl"

/**
 * AURA — Floating Silk custom GLSL vertex & fragment shaders.
 *
 * Sculpted flowing silk ribbon geometry with sweeping diagonal cloth folds,
 * tapered organic silhouette, finite-difference recomputed normals,
 * anisotropic satin sheen, and warm backlit translucency.
 */
export const AURA_SILK_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uProgress;
uniform float uWindStrength;
uniform float uFoldIntensity;
uniform float uLightIntensity;

varying vec2 vUv;
varying vec3 vNormalWorld;
varying vec3 vViewDir;
varying vec3 vTangentWorld;
varying float vFoldCrest;

${SIMPLEX_NOISE_GLSL}

vec3 evalSilk(vec2 uv) {
  // Entrance glide (1-2s): silk floats gracefully into frame from upper-left air
  float enter = smoothstep(0.16, 0.44, uProgress);
  // Unfold sequence (2-3s): gathered folds open into broad liquid waves
  float unfold = smoothstep(0.36, 0.70, uProgress);
  // Settle (4-5s): breeze slows to calm breathing motion
  float settle = smoothstep(0.76, 1.0, uProgress);

  // Tapered silk scarf / floating drape silhouette (never a stiff rectangle)
  float ribbonTaper = 0.56 + 0.44 * sin(uv.y * 3.14159);
  float gather = 1.0 - (1.0 - unfold) * 0.28;
  float x = (uv.x - 0.5) * 2.15 * ribbonTaper * gather;
  float y = (uv.y - 0.5) * 3.05;

  // Flowing S-curve spine across the length of the silk
  float flowT = uTime * (0.42 + 0.16 * uWindStrength);
  float spineCurve = sin(uv.y * 3.4 - flowT * 0.65) * 0.26 * (0.65 + 0.35 * unfold);
  x += spineCurve;

  // Broad diagonal silk folds (long, sweeping cloth waves — never bumpy noise)
  float diagCoord = uv.x * 2.35 - uv.y * 1.15;
  float broadFold = sin(diagCoord * 3.14159 - flowT * 0.85) * 0.21 * uFoldIntensity;
  float secondaryFold = sin((uv.x * 4.2 + uv.y * 0.9) * 1.6 + flowT * 0.55) * 0.085 * (1.0 - unfold * 0.35);

  // Low-frequency wind billow across the suspended veil
  float breeze = snoise(vec2(uv.x * 0.85 - flowT * 0.28, uv.y * 0.75 + flowT * 0.16)) * 0.14 * uWindStrength;

  // Gentle soft curl at top & bottom hems
  float hemCurl = (1.0 - sin(uv.y * 3.14159)) * -0.14;

  float activeAmp = mix(0.75, 1.0, enter) * mix(1.0, 0.58, settle);
  float z = (broadFold + secondaryFold + breeze) * activeAmp + hemCurl;

  // Entrance offset: glides gracefully forward and down into focus
  y += (1.0 - enter) * 0.34;
  z -= (1.0 - enter) * 0.65;

  return vec3(x, y, z);
}

void main() {
  vUv = uv;

  vec3 pos = evalSilk(uv);

  // Finite-difference surface tangent & bitangent for accurate silk fold lighting
  float eps = 0.015;
  vec3 posDx = evalSilk(uv + vec2(eps, 0.0));
  vec3 posDy = evalSilk(uv + vec2(0.0, eps));
  vec3 tx = normalize(posDx - pos);
  vec3 ty = normalize(posDy - pos);
  vec3 localNormal = normalize(cross(tx, ty));

  vFoldCrest = clamp(pos.z * 1.8 + 0.5, 0.0, 1.0);
  vTangentWorld = normalize(mat3(modelMatrix) * tx);
  vNormalWorld = normalize(mat3(modelMatrix) * localNormal);

  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  vViewDir = normalize(cameraPosition - worldPos.xyz);

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`

export const AURA_SILK_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uProgress;
uniform float uWindStrength;
uniform float uFoldIntensity;
uniform float uLightIntensity;

uniform vec3 uPrimary;
uniform vec3 uSecondary;
uniform vec3 uRimColor;
uniform vec3 uKeyDir;
uniform float uOpacity;

varying vec2 vUv;
varying vec3 vNormalWorld;
varying vec3 vViewDir;
varying vec3 vTangentWorld;
varying float vFoldCrest;

${SIMPLEX_NOISE_GLSL}
${LIGHTING_GLSL}

void main() {
  // Entrance visibility (1-2s) after warm light illuminates studio (0-1s)
  float enterAlpha = smoothstep(0.16, 0.38, uProgress);
  if (enterAlpha <= 0.002) discard;

  vec3 N = normalize(vNormalWorld);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vViewDir);
  vec3 L = normalize(uKeyDir);
  vec3 T = normalize(vTangentWorld);

  // Anisotropic silk sheen along the woven warp
  vec3 H = normalize(L + V);
  float tDotH = dot(T, H);
  float anisoBand = sqrt(max(0.0, 1.0 - tDotH * tDotH));
  float silkSheen = pow(anisoBand, 24.0) * 0.24;

  // Soft wrap diffuse lighting keeping shadows creamy ivory-champagne
  float wrapNdl = clamp((dot(N, L) + 0.50) / 1.50, 0.0, 1.0);

  // Subtle subsurface back-scattering where studio light passes through sheer silk
  float backlight = pow(clamp(dot(-V, L) * 0.5 + 0.5, 0.0, 1.0), 2.6) * 0.16;

  // Restrained Fresnel edge highlight
  float rim = fresnelRim(V, N, 3.0, 0.26);

  vec3 shadowTone = mix(uSecondary, uPrimary, 0.34);
  vec3 col = mix(shadowTone, uPrimary, clamp(wrapNdl * 0.74 + vFoldCrest * 0.26, 0.0, 1.0));
  col += uRimColor * (silkSheen + rim + backlight);

  // Studio illumination curve (0-1s warm light ramp)
  col *= mix(0.65, 1.0, clamp(uLightIntensity, 0.0, 1.0));

  // Microscopic editorial grain
  float grain = (hashGrain(gl_FragCoord.xy * 0.5 + uTime) - 0.5) * 0.01;
  col += grain;
  col = softHighlightRolloff(col);

  // Tailored, soft-feathered silk selvedge: crisp enough to read as woven organza, zero quad clipping
  vec2 centered = (vUv - 0.5) * 2.0;
  float rippleX = snoise(vec2(vUv.y * 2.6 - uTime * 0.12, 1.3)) * 0.03;
  float rippleY = snoise(vec2(vUv.x * 2.6 + uTime * 0.1, 4.7)) * 0.03;
  float fadeX = 1.0 - smoothstep(0.72, 0.94, abs(centered.x) + rippleX);
  float fadeY = 1.0 - smoothstep(0.76, 0.94, abs(centered.y) + rippleY);
  float edgeMask = fadeX * fadeY;

  float translucency = mix(uOpacity * 0.72, uOpacity, vFoldCrest * 0.55 + 0.45);

  gl_FragColor = vec4(col, translucency * edgeMask * enterAlpha);
}
`
