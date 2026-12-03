export const clamp01 = (x: number): number => Math.min(1, Math.max(0, x))

export const mix = (a: number, b: number, t: number): number => a + (b - a) * t

/** Smooth Hermite interpolation between edge0 and edge1. */
export const smoothstep = (t: number, edge0: number, edge1: number): number => {
  if (edge1 === edge0) return t >= edge1 ? 1 : 0
  const x = clamp01((t - edge0) / (edge1 - edge0))
  return x * x * (3 - 2 * x)
}

/** Flowing, unhurried silk curve (cubic in-out with soft tail). */
export const easeSilk = (t: number): number => {
  const x = clamp01(t)
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}

/** Luxury editorial deceleration (quintic out). */
export const easeEditorial = (t: number): number => {
  const x = clamp01(t)
  return 1 - Math.pow(1 - x, 5)
}

/** Gentle sine settle (no overshoot, calm arrival). */
export const easeSettle = (t: number): number => {
  const x = clamp01(t)
  return Math.sin((x * Math.PI) / 2)
}

export const CURVES = {
  silk: easeSilk,
  editorial: easeEditorial,
  settle: easeSettle,
} as const

/** Framer Motion cubic-bezier presets shared across v2 UI transitions. */
export const MOTION_EASE = {
  silk: [0.22, 1, 0.36, 1] as const,
  editorial: [0.16, 1, 0.3, 1] as const,
  veil: [0.33, 1, 0.68, 1] as const,
} as const
