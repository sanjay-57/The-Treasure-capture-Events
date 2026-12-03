/**
 * THAMIRA — Warm antique diya flame aura shader.
 */
export const THAMIRA_FLAME_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export const THAMIRA_FLAME_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uGlowIntensity;
uniform vec3 uFlameCore;
uniform vec3 uFlameOuter;

varying vec2 vUv;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float flicker = sin(uTime * 4.8) * 0.03 + cos(uTime * 7.3) * 0.02;
  p.x -= flicker * (vUv.y);

  // Soft teardrop lamp halo
  float d = length(vec2(p.x * 1.4, (p.y + 0.1) * 0.95));
  float halo = exp(-d * 3.6) * uGlowIntensity;
  vec3 col = mix(uFlameOuter, uFlameCore, exp(-d * 6.0));
  gl_FragColor = vec4(col, clamp(halo * 0.55, 0.0, 0.75));
}
`
