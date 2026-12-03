import type { V2CameraConfig } from "../core/types"

export interface ResponsiveFraming {
  viewport: "mobile" | "tablet" | "desktop"
  aspect: number
  isPortrait: boolean
  fov: number
  distanceScale: number
  dpr: [number, number]
}

export type QualityTier = "low" | "medium" | "high"

export function detectV2Quality(): QualityTier {
  if (typeof navigator === "undefined") return "medium"
  const nav = navigator as Navigator & { deviceMemory?: number }
  const cores = nav.hardwareConcurrency ?? 4
  const mem = nav.deviceMemory ?? 4
  const phone = /Android|iPhone|iPad|Mobile/i.test(nav.userAgent ?? "")
  if (cores <= 4 || mem <= 2) return "low"
  if (phone || cores < 8 || mem < 8) return "medium"
  return "high"
}

export function canUseWebGLV2(): boolean {
  if (typeof document === "undefined") return false
  try {
    const canvas = document.createElement("canvas")
    return !!(canvas.getContext("webgl2") || canvas.getContext("webgl"))
  } catch {
    return false
  }
}

/**
 * Computes responsive camera FOV, distance multiplier, and capped DPR
 * so both tall phones and wide editorial monitors preserve balanced negative space.
 */
export function computeResponsiveFraming(
  width: number,
  height: number,
  camera: V2CameraConfig,
  quality: QualityTier = detectV2Quality(),
): ResponsiveFraming {
  const safeW = Math.max(1, width)
  const safeH = Math.max(1, height)
  const aspect = safeW / safeH
  const isPortrait = aspect < 0.92
  const viewport: ResponsiveFraming["viewport"] =
    safeW < 640 ? "mobile" : safeW < 1024 ? "tablet" : "desktop"

  const fov = isPortrait ? camera.fovMobile : camera.fovDesktop
  // Tall narrow screens pull back gently so sculptural forms stay framed with negative space.
  const distanceScale = isPortrait ? Math.min(1.38, Math.max(1.06, 0.84 / Math.max(0.45, aspect))) : 1.0

  const maxDpr = quality === "high" ? 2 : quality === "medium" ? 1.5 : 1.25
  const dpr: [number, number] = [1, maxDpr]

  return { viewport, aspect, isPortrait, fov, distanceScale, dpr }
}
