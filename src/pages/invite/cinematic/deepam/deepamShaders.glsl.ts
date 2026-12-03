export const DEEPAM_FLAME_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uIgnite;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec3 pos = position;

  // Root pinned at cotton wick tip (uv.y = 0.08); upper flame sways gently in convection draft
  float h = clamp((uv.y - 0.08) / 0.92, 0.0, 1.0);
  float swayX = sin(uTime * 4.4 - h * 5.2) * 0.022 + sin(uTime * 9.1 + h * 7.5) * 0.008;
  float swayZ = cos(uTime * 3.7 - h * 4.1) * 0.012;

  pos.x += swayX * h * h;
  pos.z += swayZ * h * h;
  pos.y *= mix(0.45, 1.0, uIgnite);

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`

export const DEEPAM_FLAME_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uIgnite;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vUv;
  float y = clamp((uv.y - 0.08) / 0.86, 0.0, 1.0);

  // Realistic teardrop oil flame envelope with subtle fluid draft curvature
  float draft = sin(uTime * 4.8 - y * 5.4) * 0.032 * y * y;
  float n = fbm(vec2(uv.x * 4.2, uv.y * 5.5 - uTime * 3.6)) - 0.5;
  float x = (uv.x - 0.5) - draft - n * 0.038 * y;

  // Bulbous bottom around oil wick curving to a graceful pointed crown
  float halfWidth = mix(0.24, 0.015, pow(y, 0.88)) * (0.45 + 0.55 * sin(pow(y, 0.45) * 3.14159));
  halfWidth = max(halfWidth, 0.012);

  float radial = abs(x) / halfWidth;
  float verticalMask = smoothstep(0.02, 0.11, uv.y) * smoothstep(0.96, 0.42, uv.y);
  float flameShape = (1.0 - smoothstep(0.32, 1.02, radial)) * verticalMask;

  // Inner luminous core & oil thermal color ramp (strictly natural warm tones)
  float coreMask = (1.0 - smoothstep(0.0, 0.55, radial)) * smoothstep(0.09, 0.24, uv.y) * smoothstep(0.76, 0.34, uv.y);
  float blueBase = (1.0 - smoothstep(0.0, 0.85, radial)) * smoothstep(0.04, 0.11, uv.y) * (1.0 - smoothstep(0.11, 0.24, uv.y));

  vec3 outerAmber = vec3(0.84, 0.38, 0.08);
  vec3 honeyGold = vec3(0.97, 0.68, 0.22);
  vec3 creamCore = vec3(1.0, 0.96, 0.86);
  vec3 wickBlue = vec3(0.22, 0.38, 0.72);

  vec3 col = mix(outerAmber, honeyGold, smoothstep(0.12, 0.65, flameShape));
  col = mix(col, creamCore, clamp(coreMask * 1.15, 0.0, 1.0));
  col = mix(col, wickBlue, blueBase * 0.52);

  float flicker = 0.92 + 0.08 * sin(uTime * 11.3 + n * 4.0);
  float alpha = clamp(flameShape * 1.12 * uIgnite * flicker, 0.0, 1.0);

  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col * (1.15 + 0.45 * coreMask), alpha);
}
`

export const DEEPAM_HALO_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export const DEEPAM_HALO_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uIgnite;
varying vec2 vUv;

void main() {
  vec2 p = vUv - vec2(0.5, 0.46);
  // Subtle upward heat shimmer
  float shimmer = sin(p.y * 28.0 - uTime * 6.5 + sin(p.x * 18.0 + uTime * 3.0)) * 0.012;
  float d = length(vec2(p.x + shimmer, p.y * 0.82));

  float glow = exp(-d * 5.6) * 0.34 + exp(-d * 13.0) * 0.28;
  float alpha = glow * uIgnite * smoothstep(0.52, 0.08, d);
  vec3 warmLight = mix(vec3(0.76, 0.40, 0.11), vec3(1.0, 0.78, 0.42), exp(-d * 8.0));

  gl_FragColor = vec4(warmLight, clamp(alpha, 0.0, 0.42));
}
`

export const DEEPAM_SMOKE_VERTEX = /* glsl */ `
uniform float uTime;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec3 pos = position;
  float y = uv.y;
  pos.x += sin(uTime * 1.8 - y * 5.2) * 0.045 * y;
  pos.z += cos(uTime * 1.4 - y * 4.4) * 0.028 * y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`

export const DEEPAM_SMOKE_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  float y = vUv.y;
  float curl = (noise(vec2(vUv.x * 4.0, y * 5.5 - uTime * 0.95)) - 0.5) * 0.28;
  float dist = abs((vUv.x - 0.5) + curl);
  float width = mix(0.06, 0.26, y);

  float wisp = 1.0 - smoothstep(0.0, width, dist);
  float vFade = smoothstep(0.02, 0.22, y) * smoothstep(1.0, 0.28, y);
  float density = noise(vec2(vUv.x * 5.2 + 2.1, y * 6.0 - uTime * 1.15));

  float alpha = wisp * vFade * smoothstep(0.28, 0.85, density) * uOpacity;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(vec3(0.84, 0.78, 0.72), alpha);
}
`
