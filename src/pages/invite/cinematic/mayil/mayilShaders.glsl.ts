import { LIGHTING_GLSL } from "../../cinematic-v2/shaders/lighting.glsl"
import { SIMPLEX_NOISE_GLSL } from "../../cinematic-v2/shaders/noise.glsl"

/**
 * Custom GLSL shaders for MAYIL:
 * 1. Photorealistic Iridescent Peacock Feather Shader (structural bronze/emerald/peacock-blue shift + wispy barbule mask)
 * 2. Layered Garden Foliage Shader with dappled morning transmission
 * 3. Drifting Dawn Garden Mist Shader
 * 4. Soft Golden Light Shafts Shader
 */

export const MAYIL_FEATHER_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uBreeze;
uniform float uSettle;

varying vec2 vUv;
varying vec3 vNormalWorld;
varying vec3 vViewDir;

${SIMPLEX_NOISE_GLSL}

vec3 evalFeather(vec2 uv) {
  vec2 centered = uv - vec2(0.5, 0.35);
  float dist = length(centered);
  float cup = -0.14 * centered.x * centered.x - 0.12 * centered.y * centered.y;

  // Natural quill breeze bending mostly near top & edges while lower shaft stays grounded
  float flex = smoothstep(0.08, 0.95, uv.y);
  float sway = sin(uTime * 0.85 + uv.x * 2.2) * 0.045 * uBreeze * mix(1.0, 0.38, uSettle);
  float ripple = snoise(vec2(uv.x * 2.4 + uTime * 0.25, uv.y * 2.0)) * 0.018 * uBreeze;

  float x = (uv.x - 0.5) * 2.2 + sway * 0.35 * flex;
  float y = (uv.y - 0.48) * 2.2;
  float z = cup + (sway + ripple) * flex + (0.04 - dist * 0.03);
  return vec3(x, y, z);
}

void main() {
  vUv = uv;
  vec3 pos = evalFeather(uv);

  float eps = 0.012;
  vec3 tx = normalize(evalFeather(uv + vec2(eps, 0.0)) - pos);
  vec3 ty = normalize(evalFeather(uv + vec2(0.0, eps)) - pos);
  vec3 N = normalize(cross(tx, ty));

  vNormalWorld = normalize(mat3(modelMatrix) * N);
  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  vViewDir = normalize(cameraPosition - worldPos.xyz);

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`

export const MAYIL_FEATHER_FRAGMENT = /* glsl */ `
uniform sampler2D uFeatherMap;
uniform float uHasMap;
uniform float uTime;
uniform float uDimFactor;
uniform vec3 uKeyDir;

varying vec2 vUv;
varying vec3 vNormalWorld;
varying vec3 vViewDir;

${SIMPLEX_NOISE_GLSL}
${LIGHTING_GLSL}

void main() {
  vec3 N = normalize(vNormalWorld);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vViewDir);
  vec3 L = normalize(uKeyDir);

  // Polar geometry centered on feather eye (ocellus) for procedural fallback & structural barbules
  vec2 p = vUv - vec2(0.5, 0.52);
  float ang = atan(p.y, p.x);
  float r = length(p * vec2(1.05, 0.92));

  // Fine fibrous barbule striations radiating softly outward from rachis & eye
  float barb = sin((vUv.x - 0.5) * 240.0 + abs(vUv.y - 0.52) * 55.0 + snoise(vUv * 18.0) * 1.4) * 0.5 + 0.5;
  float hairNoise = snoise(vec2(ang * 24.0, r * 32.0));

  // Fallback procedural peafowl eye (heart sapphire -> gold halo -> emerald barbules)
  vec3 indigoHeart = vec3(0.045, 0.19, 0.30);
  vec3 tealRing = vec3(0.08, 0.36, 0.34);
  vec3 bronzeGold = vec3(0.70, 0.53, 0.22);
  vec3 deepEmerald = vec3(0.06, 0.26, 0.19);

  vec3 procCol = mix(indigoHeart, tealRing, smoothstep(0.09, 0.16, r));
  procCol = mix(procCol, bronzeGold, smoothstep(0.15, 0.23, r) * (1.0 - smoothstep(0.24, 0.31, r)));
  procCol = mix(procCol, deepEmerald * (0.78 + 0.35 * barb), smoothstep(0.26, 0.38, r));

  vec3 texSample = texture2D(uFeatherMap, vUv).rgb;
  // Blend real macro photograph cleanly when loaded; procedural structural barbs guarantee crisp fallback on frame 1
  vec3 baseCol = mix(procCol, texSample, uHasMap * 0.96);
  baseCol *= (0.96 + barb * 0.08 + hairNoise * 0.03);

  // Physically believable thin-film iridescence: shifts subtly across emerald <-> peacock blue <-> antique bronze gold
  float viewDot = clamp(dot(N, V), 0.0, 1.0);
  float lightDot = clamp(dot(N, L), 0.0, 1.0);
  vec3 H = normalize(L + V);
  float specular = pow(max(0.0, dot(N, H)), 14.0);

  vec3 iridHue = mix(
    vec3(0.06, 0.36, 0.31),
    vec3(0.68, 0.54, 0.24),
    smoothstep(0.2, 0.85, 1.0 - viewDot + sin(uTime * 0.45) * 0.12)
  );
  vec3 peacockSheen = mix(vec3(0.05, 0.30, 0.40), iridHue, clamp(lightDot, 0.0, 1.0));

  vec3 lit = baseCol * mix(0.68, 1.18, clamp((dot(N, L) + 0.5) / 1.5, 0.0, 1.0));
  lit += peacockSheen * specular * (0.28 + 0.14 * barb);
  lit += fresnelRim(V, N, 3.2, 0.16) * bronzeGold;

  // Dim gently when ornamental typography frame dominates center (Scene 3-5) so typography reads effortlessly
  lit *= mix(1.0, 0.62, uDimFactor);

  // Soft outer fade preserving long emerald-bronze feather barbules without harsh quad borders
  float radial = length((vUv - vec2(0.5, 0.5)) * vec2(1.92, 1.88));
  float barbEdge = radial + (barb - 0.5) * 0.06 + hairNoise * 0.04;
  float alpha = 1.0 - smoothstep(0.74, 0.98, barbEdge);
  if (alpha <= 0.01) discard;

  lit = softHighlightRolloff(lit);
  gl_FragColor = vec4(lit, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export const MAYIL_MIST_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export const MAYIL_MIST_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uDensity;
uniform vec3 uMistColor;
varying vec2 vUv;

${SIMPLEX_NOISE_GLSL}

void main() {
  float n1 = snoise(vec2(vUv.x * 2.4 - uTime * 0.045, vUv.y * 1.8));
  float n2 = snoise(vec2(vUv.x * 4.5 + uTime * 0.03, vUv.y * 3.2 - uTime * 0.02));
  float vapor = clamp((n1 * 0.6 + n2 * 0.4) * 0.5 + 0.5, 0.0, 1.0);
  float mask = (1.0 - smoothstep(0.18, 0.95, length((vUv - 0.5) * 2.0))) * smoothstep(0.0, 0.4, vUv.y);
  gl_FragColor = vec4(uMistColor, vapor * mask * uDensity * 0.24);
}
`

export const MAYIL_SUN_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
varying vec2 vUv;

${SIMPLEX_NOISE_GLSL}

void main() {
  float slant = vUv.x * 0.8 + vUv.y * 0.6;
  float beam = pow(max(0.0, sin(slant * 7.5 + uTime * 0.14) * 0.5 + 0.5), 3.4);
  float dapple = smoothstep(0.15, 0.85, snoise(vec2(slant * 4.2, uTime * 0.09)) * 0.5 + 0.5);
  float radial = 1.0 - smoothstep(0.25, 0.96, length((vUv - 0.5) * 2.0));
  vec3 goldLight = vec3(0.96, 0.86, 0.62);
  gl_FragColor = vec4(goldLight, (beam * 0.14 + dapple * 0.06) * radial * uIntensity);
}
`
