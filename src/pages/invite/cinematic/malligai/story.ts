import { clamp01, mix, smoothstep } from "../../cinematic-v2/utils/easings"

export const MALLIGAI_DURATION = 20.0

export type MalligaiSceneId = "atmosphere" | "passage" | "couple" | "details" | "finale"

export const MALLIGAI_PALETTE = {
  ivory: "#FCF9F3",
  pearlWhite: "#FBF9F4",
  champagne: "#F2E6D5",
  warmGold: "#B89352",
  calyxGreen: "#B6BC97",
  ink: "#26201B",
  muted: "#6F6459",
  surface: "rgba(253, 250, 244, 0.88)",
  wash: "rgba(235, 219, 194, 0.36)",
  border: "rgba(184, 147, 82, 0.24)",
} as const

export interface MalligaiTimelineState {
  /** Normalized film playback progress 0..1 */
  progress: number
  /** Current elapsed seconds 0..20 */
  timeSec: number
  /** Active 20-second scene */
  scene: MalligaiSceneId
  /** Warmth mix from morning pearl-white (0) -> warm champagne (1) during Scene 2 (4-8s) */
  champagneWarmth: number
  /** Visibility of the silk backdrop emerging behind flowers (4-8s) */
  silkMix: number
  /** How wide the jasmine strands part to reveal center composition (6-11.5s) */
  garlandPart: number
  /** Focal Z plane in camera space for depth-of-field bokeh cues */
  focusZ: number
  /** Coordinated editorial typography opacities */
  layers: {
    couple: number
    coupleReveal: number
    details: number
    finale: number
    actions: number
  }
}

export function sceneAtTime(t: number): MalligaiSceneId {
  if (t >= 17.0) return "finale"
  if (t >= 13.0) return "details"
  if (t >= 8.0) return "couple"
  if (t >= 4.0) return "passage"
  return "atmosphere"
}

/**
 * Pure, deterministic evaluation of the 20-second MALLIGAI wedding film timeline:
 * - Scene 1 (0–4s):  Macro jasmine atmosphere & gentle pull-back
 * - Scene 2 (4–8s):  Passage through strands + foreground drifting petals + ivory silk + champagne light
 * - Scene 3 (8–13s): Strands part; couple names emerge cleanly in serif & Tamil pairing
 * - Scene 4 (13–17s): Wording, date, Muhurtham & venue reveal coherently
 * - Scene 5 (17–20s): Balanced resting composition + smooth reveal of interactive actions
 */
export function evaluateMalligaiTimeline(seconds: number): MalligaiTimelineState {
  const t = Math.max(0, Math.min(MALLIGAI_DURATION, seconds))
  const progress = clamp01(t / MALLIGAI_DURATION)

  const champagneWarmth = smoothstep(t, 4.2, 8.2)
  const silkMix = smoothstep(t, 4.4, 7.8)
  const garlandPart = smoothstep(t, 6.8, 10.6)

  // Macro focus starts tight on foreground jasmine bud (z ≈ 0.3) and settles onto center silk & couple frame (z ≈ -0.4)
  const focusZ = mix(0.35, -0.45, smoothstep(t, 1.5, 9.5))

  const coupleIn = smoothstep(t, 8.2, 10.2)
  const detailsIn = smoothstep(t, 13.0, 15.2)
  const finaleHold = smoothstep(t, 17.0, 18.6)
  const actionsIn = smoothstep(t, 18.2, 19.6)

  return {
    progress,
    timeSec: t,
    scene: sceneAtTime(t),
    champagneWarmth,
    silkMix,
    garlandPart,
    focusZ,
    layers: {
      couple: coupleIn,
      coupleReveal: coupleIn,
      details: detailsIn,
      finale: finaleHold,
      actions: actionsIn,
    },
  }
}

export const AUDIO_CUES: readonly number[] = [0.8, 4.3, 8.4, 13.2, 17.2]
