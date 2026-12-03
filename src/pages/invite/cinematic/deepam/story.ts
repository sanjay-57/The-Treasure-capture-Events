export type DeepamSceneId =
  | "flame-in-darkness"
  | "brass-reveal"
  | "light-creates-invitation"
  | "ceremony-details"
  | "final-invitation"

export const DEEPAM_DURATION = 18.0

export const DEEPAM_PALETTE = {
  charcoal: "#0B0806",
  deepBrown: "#1C120D",
  bronzeShadow: "#2A1B12",
  antiqueBrass: "#C59B4E",
  brassHighlight: "#E4BE74",
  flameAmber: "#F2A83B",
  ivory: "#FAF3E4",
  warmParchment: "#EFE3CC",
  surface: "rgba(250, 243, 228, 0.94)",
  wash: "rgba(239, 227, 204, 0.88)",
  ink: "#241A13",
  ivoryInk: "#FAF3E4",
  muted: "#6B5848",
  mutedLight: "#CBBAA4",
  brassInk: "#8D6324",
  border: "rgba(197, 155, 78, 0.44)",
} as const

export interface DeepamTimelineState {
  time: number
  progress: number
  scene: DeepamSceneId
  /** 0..1 ignition of the wick flame across Scene 1 (0–4s). */
  flameIgnite: number
  /** 0..1 smoke & macro heat distortion visibility strongest in Scenes 1–2. */
  macroSmoke: number
  /** 0..1 brass Kuthu Vilakku & jasmine base reveal across Scene 2 (4–8s). */
  brassReveal: number
  /** 0..1 warm flame light sweep across the ivory invitation surface in Scene 3 (8–12s). */
  lightSweep: number
  /** 0..1 ivory invitation panel & antique-brass border appearance (8–12s). */
  cardReveal: number
  /** 0..1 ornamental hairline border trace across Scene 3 (8.6–12s). */
  borderDraw: number
  /** 0..1 couple names reveal inside the illuminated ivory surface (9.4–12s). */
  namesReveal: number
  /** 0..1 ceremony date, Muhurtham, family wording & venue reveal (12–15s). */
  detailsReveal: number
  /** 0..1 final invitation settle & bottom action dock entrance (15–18s). */
  finaleReveal: number
  /** 0..1 interactive dock visibility after 15.2s. */
  dockReveal: number
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

const smooth = (t: number, start: number, end: number) => {
  const x = clamp01((t - start) / Math.max(0.0001, end - start))
  return x * x * (3 - 2 * x)
}

/** Maps playback elapsed seconds (0–18s) onto the five Deepam ceremony scenes. */
export function sceneAtDeepamTime(seconds: number): DeepamSceneId {
  const t = Math.max(0, Math.min(DEEPAM_DURATION, seconds))
  if (t < 4) return "flame-in-darkness"
  if (t < 8) return "brass-reveal"
  if (t < 12) return "light-creates-invitation"
  if (t < 15) return "ceremony-details"
  return "final-invitation"
}

/** Evaluates continuous deterministic choreography channels for the 18s Deepam film. */
export function evaluateDeepamTimeline(seconds: number): DeepamTimelineState {
  const t = Math.max(0, Math.min(DEEPAM_DURATION, seconds))

  return {
    time: t,
    progress: clamp01(t / DEEPAM_DURATION),
    scene: sceneAtDeepamTime(t),
    flameIgnite: Math.max(0.18, smooth(t, 0.0, 2.2)),
    macroSmoke: smooth(t, 0.4, 2.2) * (1 - 0.55 * smooth(t, 8.0, 12.0)),
    brassReveal: smooth(t, 3.6, 7.6),
    lightSweep: smooth(t, 8.0, 11.8),
    cardReveal: smooth(t, 8.2, 11.4),
    borderDraw: smooth(t, 8.8, 12.0),
    namesReveal: smooth(t, 9.6, 12.0),
    detailsReveal: smooth(t, 12.0, 14.8),
    finaleReveal: smooth(t, 15.0, 18.0),
    dockReveal: smooth(t, 15.2, 17.6),
  }
}

export const DEEPAM_AUDIO_CUES = [
  { time: 0.4, freq: 146.83, gain: 0.055, label: "Deep ceremonial tanpura D3 drone" },
  { time: 2.0, freq: 220.0, gain: 0.04, label: "Warm A3 harmonic shimmer as flame settles" },
  { time: 4.5, freq: 440.0, gain: 0.05, label: "Soft temple brass bell harmonic on Kuthu Vilakku reveal" },
  { time: 8.6, freq: 587.33, gain: 0.045, label: "Warm D5 resonance as candlelight crosses ivory card" },
  { time: 12.4, freq: 659.25, gain: 0.038, label: "Gentle E5 chime for ceremony details" },
  { time: 15.4, freq: 880.0, gain: 0.042, label: "Quiet A5 temple bell resolve" },
] as const
