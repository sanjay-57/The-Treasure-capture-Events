/*
 * Surface relief for world-shaded materials: tilts the shading normal by the slope of a
 * height field, so stone shows pits, chisel grain and recessed joints under raking light
 * instead of being painted flat. Pure GLSL, no textures to download.
 *
 * Insert with `.replace("#include <normal_fragment_maps>", relief(...))`. The material's shader
 * must already declare `vWorld` and the `n3` noise (both world-shaded stone helpers do).
 */

/**
 * @param height    GLSL float expression for the height field, in 0..1; may use `p` (= vWorld * scale).
 * @param amplitude Relief depth in world units.
 * @param scale     World-to-pattern scale for `p`.
 * @param finest    Frequency of the finest octave in `height`, used to fade it out before it can shimmer.
 */
export function relief(height: string, amplitude: number, scale = 1, finest = 20) {
  return /* glsl */ `#include <normal_fragment_maps>
  {
    vec3 p = vWorld * ${scale.toFixed(3)};
    float hgt = ${height};
    // Bump from screen-space derivatives (as three's own bump map does), faded where the pattern nears pixel size.
    float fw = length(fwidth(p * ${finest.toFixed(1)}));
    float amp = ${amplitude.toFixed(4)} * (1.0 - smoothstep(0.35, 1.0, fw));
    vec3 sx = dFdx(-vViewPosition);
    vec3 sy = dFdy(-vViewPosition);
    vec3 r1 = cross(sy, normal);
    vec3 r2 = cross(normal, sx);
    float det = dot(sx, r1) * faceDirection;
    vec3 grad = sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2);
    normal = normalize(abs(det) * normal - grad * amp);
  }`
}

/** Varies roughness with a GLSL noise expression in 0..1 (may use `vWorld`), by ± `spread`. */
export function roughnessVariation(noise: string, spread: number) {
  return /* glsl */ `#include <roughnessmap_fragment>
  roughnessFactor = clamp(roughnessFactor + (${noise} - 0.5) * ${(spread * 2).toFixed(3)}, 0.04, 1.0);`
}
