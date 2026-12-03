/**
 * CELESTE — Midnight sapphire sky dome, restrained quiet stars,
 * and converging circular champagne/silver dust particle GLSL shaders.
 */
export const CELESTE_SKY_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export const CELESTE_SKY_FRAGMENT = /* glsl */ `
uniform float uProgress;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGlow;

varying vec3 vDir;

void main() {
  float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(uHorizon, uZenith, smoothstep(0.14, 0.86, h));

  // Soft midnight sapphire atmospheric band rising quietly behind center composition
  float halo = exp(-pow((h - (0.42 + uProgress * 0.08)) * 4.2, 2.0));
  col += uHorizon * halo * 0.52 + uGlow * halo * 0.025;

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export const CELESTE_STAR_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uProgress;
attribute float aSeed;
varying float vAlpha;

void main() {
  float twinkle = 0.5 + 0.5 * sin(uTime * (0.7 + aSeed * 0.9) + aSeed * 12.56);
  vAlpha = twinkle * mix(0.35, 0.72, smoothstep(0.0, 0.35, uProgress));

  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = (6.5 + aSeed * 7.0) * (1.0 / max(1.0, -mvPos.z));
  gl_Position = projectionMatrix * mvPos;
}
`

export const CELESTE_STAR_FRAGMENT = /* glsl */ `
uniform vec3 uStarColor;
varying float vAlpha;

void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float core = pow(1.0 - d, 2.6);
  gl_FragColor = vec4(uStarColor, core * vAlpha * 0.75);
}
`

export const CELESTE_ORBIT_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uProgress;
uniform float uScale;

attribute vec3 aTarget;
attribute float aSeed;

varying float vWarmth;
varying float vAlpha;

void main() {
  // Converge smoothly from open 3D depth across Phase 2 (0.14 -> 0.48) into the circular composition
  float gather = smoothstep(0.14, 0.48, uProgress);
  float spiralAngle = (1.0 - gather) * (1.35 + aSeed * 1.1);
  float c = cos(spiralAngle);
  float s = sin(spiralAngle);

  vec3 pos = mix(position, aTarget * vec3(uScale, uScale, 1.0), gather);
  vec2 rotated = vec2(pos.x * c - pos.y * s, pos.x * s + pos.y * c);
  pos.xy = mix(rotated, aTarget.xy * uScale, gather * gather);

  // Living orbital drift + breathing radius even when scrolling stops
  float orbitSpeed = 0.055 * (0.4 + 0.6 * aSeed);
  float theta = uTime * orbitSpeed;
  float oc = cos(theta);
  float os = sin(theta);
  pos.xy = vec2(pos.x * oc - pos.y * os, pos.x * os + pos.y * oc);
  pos.z += sin(uTime * 0.45 + aSeed * 6.28) * 0.04;

  vWarmth = aSeed;
  vAlpha = mix(0.42, 0.92, gather) * (0.72 + 0.28 * sin(uTime * 1.1 + aSeed * 9.0));

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_PointSize = mix(14.0, 9.5, gather) * (0.75 + 0.5 * aSeed) * (1.4 / max(1.0, -mvPos.z));
  gl_Position = projectionMatrix * mvPos;
}
`

export const CELESTE_ORBIT_FRAGMENT = /* glsl */ `
uniform vec3 uGold;
uniform vec3 uSilver;

varying float vWarmth;
varying float vAlpha;

void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;

  // Soft bokeh light pearl without harsh neon bloom
  float core = smoothstep(1.0, 0.15, d);
  float soft = pow(core, 1.8);
  vec3 col = mix(uSilver, uGold, smoothstep(0.25, 0.75, vWarmth));
  gl_FragColor = vec4(col, soft * vAlpha);
}
`
