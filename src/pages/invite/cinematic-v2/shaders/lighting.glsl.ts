/**
 * Shared GLSL lighting, fresnel rim, editorial tone rolloff, and microscopic grain helpers.
 * Tuned explicitly to prevent blown-out bloom or harsh plastic highlights.
 */
export const LIGHTING_GLSL = /* glsl */ `
float fresnelRim(vec3 viewDir, vec3 normal, float power, float intensity) {
  float ndv = clamp(dot(normalize(viewDir), normalize(normal)), 0.0, 1.0);
  return pow(1.0 - ndv, power) * intensity;
}

float hashGrain(vec2 uv) {
  return fract(sin(dot(uv, vec2(12.9898, 78.233))) * 43758.5453123);
}

vec3 softHighlightRolloff(vec3 col) {
  return col / (1.0 + col * 0.22);
}
`
