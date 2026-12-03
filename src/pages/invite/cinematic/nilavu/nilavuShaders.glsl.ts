export const NILAVU_MOON_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export const NILAVU_MOON_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uMoonGlow;
uniform float uMoonBloom;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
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

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p *= 2.06;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 p = vUv - vec2(0.5, 0.5);
  float r = length(p);

  // Full Moon disc expands softly as the invitation emerges from its luminous center
  float moonRadius = mix(0.115, 0.215, uMoonBloom);
  float disc = smoothstep(moonRadius + 0.008, moonRadius - 0.006, r);

  // Photorealistic subtle lunar maria (basalt sea washes) & gentle limb darkening
  vec2 lunarUv = p / max(0.05, moonRadius);
  float maria = fbm(lunarUv * 2.1 + vec2(1.4, -0.8));
  float fineCraters = fbm(lunarUv * 6.5 - vec2(0.3, 1.1));
  float limb = smoothstep(1.0, 0.35, length(lunarUv)) * 0.22 + 0.78;

  vec3 highland = vec3(0.95, 0.96, 0.98);
  vec3 mareSlate = vec3(0.74, 0.79, 0.88);
  vec3 moonSurface = mix(mareSlate, highland, smoothstep(0.34, 0.72, maria * 0.78 + fineCraters * 0.22)) * limb;

  // Atmospheric silver corona & gentle blooming haze around the full moon
  float corona = exp(-r * mix(8.2, 5.2, uMoonBloom)) * mix(0.46, 0.62, uMoonBloom)
               + exp(-r * 16.0) * 0.24;
  float hazeFade = smoothstep(0.50, 0.08, r);
  float pulse = 0.97 + 0.03 * sin(uTime * 0.9);

  vec3 silverCorona = vec3(0.76, 0.84, 0.96);
  vec3 col = mix(silverCorona, moonSurface, disc);
  float alpha = clamp((disc * 0.94 + corona * hazeFade) * uMoonGlow * pulse, 0.0, 0.96);

  if (alpha < 0.004) discard;
  gl_FragColor = vec4(col, alpha);
}
`

export const NILAVU_MIST_VERTEX = /* glsl */ `
uniform float uTime;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec3 pos = position;
  pos.y += sin(pos.x * 1.4 + uTime * 0.35) * 0.06;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`

export const NILAVU_MIST_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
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

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p *= 2.02;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vUv;
  float drift = fbm(vec2(uv.x * 2.8 - uTime * 0.07, uv.y * 2.4 + uTime * 0.025));
  float softX = smoothstep(0.0, 0.25, uv.x) * smoothstep(1.0, 0.72, uv.x);
  float softY = smoothstep(0.0, 0.28, uv.y) * smoothstep(1.0, 0.22, uv.y);

  float alpha = softX * softY * smoothstep(0.28, 0.85, drift) * uOpacity;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(vec3(0.76, 0.83, 0.92), alpha);
}
`
