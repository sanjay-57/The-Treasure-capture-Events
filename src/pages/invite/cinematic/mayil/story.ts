import { clamp01, mix, smoothstep } from "../../cinematic-v2/utils/easings"

export const MAYIL_DURATION = 22.0

export type MayilSceneId = "feather" | "garden" | "frame" | "details" | "finale"

export const MAYIL_PALETTE = {
  deepEmerald: "#091E17",
  emerald: "#12382B",
  peacockBlue: "#0F4C5C",
  mutedTeal: "#1E5955",
  antiqueGold: "#C5A059",
  ivory: "#FAF6EE",
  surface: "rgba(11, 32, 25, 0.84)",
  surfaceLight: "rgba(250, 246, 238, 0.92)",
  wash: "rgba(197, 160, 89, 0.16)",
  border: "rgba(197, 160, 89, 0.32)",
  ink: "#FAF6EE",
  muted: "#B8C4BC",
  darkInk: "#172620",
  darkMuted: "#55685F",
} as const

export interface MayilTimelineState {
  progress: number
  timeSec: number
  scene: MayilSceneId
  /** Amount garden foliage pulls into focus around the feather (5-10s+) */
  gardenReveal: number
  /** Camera focal Z plane for natural shallow depth of field */
  focusZ: number
  /** Restraint emerald & antique gold concentric ocellus-inspired frame reveal (10-14s+) */
  frameDraw: number
  /** Mist density (peaking gently in garden passage 5-12s) */
  mistDensity: number
  /** Dynamic typography opacity layers */
  layers: {
    couple: number
    coupleReveal: number
    details: number
    finale: number
    actions: number
  }
}

export function sceneAtMayilTime(t: number): MayilSceneId {
  if (t >= 18.0) return "finale"
  if (t >= 14.0) return "details"
  if (t >= 10.0) return "frame"
  if (t >= 5.0) return "garden"
  return "feather"
}

/**
 * Pure deterministic evaluator for the 22-second MAYIL wedding film timeline:
 * - Scene 1 (0–5s):   Extreme macro peacock feather fibres, eye & iridescent glint
 * - Scene 2 (5–10s):  Pull back into lush emerald garden, layered foliage & morning mist
 * - Scene 3 (10–14s): Return toward eye geometry; emerald/gold ornamental frame + couple names
 * - Scene 4 (14–18s): Date, Muhurtham, family wording & venue in EN / Tamil
 * - Scene 5 (18–22s): Final balanced composition hold + interactive actions
 */
export function evaluateMayilTimeline(seconds: number): MayilTimelineState {
  const t = Math.max(0, Math.min(MAYIL_DURATION, seconds))
  const progress = clamp01(t / MAYIL_DURATION)

  const gardenReveal = smoothstep(t, 4.4, 8.8)
  const frameDraw = smoothstep(t, 9.8, 13.4)
  const mistDensity = smoothstep(t, 3.8, 7.2) * mix(1.0, 0.55, smoothstep(t, 14.0, 20.0))

  // Depth focus: starts on macro feather eye (z=0.1), expands through garden foliage (z=-0.5), settles cleanly on focal plane
  const focusZ = mix(0.12, -0.35, smoothstep(t, 4.0, 12.0))

  const coupleIn = smoothstep(t, 10.6, 12.8)
  const detailsIn = smoothstep(t, 14.0, 16.4)
  const finaleHold = smoothstep(t, 18.0, 20.2)
  const actionsIn = smoothstep(t, 19.6, 21.2)

  return {
    progress,
    timeSec: t,
    scene: sceneAtMayilTime(t),
    gardenReveal,
    focusZ,
    frameDraw,
    mistDensity,
    layers: {
      couple: coupleIn,
      coupleReveal: coupleIn,
      details: detailsIn,
      finale: finaleHold,
      actions: actionsIn,
    },
  }
}

export const MAYIL_AUDIO_CUES: readonly number[] = [0.6, 5.2, 10.4, 14.2, 18.4]
