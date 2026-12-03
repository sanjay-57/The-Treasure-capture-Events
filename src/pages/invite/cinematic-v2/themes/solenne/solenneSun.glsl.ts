import { LIGHTING_GLSL } from "../../shaders/lighting.glsl"
import { SIMPLEX_NOISE_GLSL } from "../../shaders/noise.glsl"

/**
 * SOLENNE — Golden-hour sunlit shafts shader for the sandstone arch colonnade.
 */
export const SOLENNE_SUN_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export const SOLENNE_SUN_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uProgress;
uniform vec3 uSunColor;

varying vec2 vUv;

${SIMPLEX_NOISE_GLSL}
${LIGHTING_GLSL}

void main() {
  // Diagonal architectural light shafts streaming through the sandstone colonnade
  float slant = vUv.x * 0.85 + vUv.y * 0.55 - uProgress * 0.18;
  float beam1 = pow(max(0.0, sin(slant * 7.5 + uTime * 0.12) * 0.5 + 0.5), 3.0);
  float beam2 = pow(max(0.0, snoise(vec2(slant * 3.8, uTime * 0.08)) * 0.5 + 0.5), 2.2);

  float verticalFade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
  float radialFade = 1.0 - smoothstep(0.25, 0.95, length((vUv - 0.5) * 2.0));

  float alpha = (beam1 * 0.12 + beam2 * 0.09) * verticalFade * radialFade;
  vec3 col = softHighlightRolloff(uSunColor);
  gl_FragColor = vec4(col, alpha);
}
`
