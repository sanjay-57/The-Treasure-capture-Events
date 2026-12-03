export type NilavuSceneId =
  | "moonlight"
  | "jasmine-passage"
  | "moonlit-invitation"
  | "event-details"
  | "final-composition"

export const NILAVU_DURATION = 12.0

export const NILAVU_PALETTE = {
  midnightNavy: "#070E1B",
  twilightBlue: "#0D1B30",
  botanicalGreen: "#0D271E",
  leafHighlight: "#174233",
  moonSilver: "#DCE5F2",
  champagne: "#D8C7A6",
  ivory: "#FAF6EE",
  surface: "rgba(9, 18, 33, 0.80)",
  wash: "rgba(13, 27, 48, 0.72)",
  ink: "#FAF6EE",
  muted: "#B4C2D6",
  border: "rgba(220, 229, 242, 0.34)",
  champagneBorder: "rgba(216, 199, 166, 0.42)",
} as const

export interface NilavuTimelineState {
  time: number
  progress: number
  scene: NilavuSceneId
  /** 0..1 moonlight beam & full-moon radiance across Scene 1 (0–2.4s). */
  moonGlow: number
  /** 0..1 close jasmine passage travel (2.4–5.0s). */
  passageFocus: number
  /** 0..1 full-moon bloom driving circular emergence of the invitation (4.8–7.8s). */
  cardReveal: number
  /** 0..1 hairline silver-champagne frame trace across Scene 3 (5.4–7.8s). */
  borderDraw: number
  /** 0..1 couple names reveal inside emerging moonlit invitation (5.8–7.8s). */
  namesReveal: number
  /** 0..1 date, Muhurtham, family text & venue reveal across Scene 4 (7.8–10.2s). */
  detailsReveal: number
  /** 0..1 balanced final pullback settle (10.2–12.0s). */
  finaleSettle: number
  /** 0..1 bottom action dock visibility after 10.2s. */
  dockReveal: number
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

const smooth = (t: number, start: number, end: number) => {
  const x = clamp01((t - start) / Math.max(0.0001, end - start))
  return x * x * (3 - 2 * x)
}

/** Maps playback elapsed seconds (0–12s) onto the five Nilavu moon-garden scenes. */
export function sceneAtNilavuTime(seconds: number): NilavuSceneId {
  const t = Math.max(0, Math.min(NILAVU_DURATION, seconds))
  if (t < 2.4) return "moonlight"
  if (t < 5.0) return "jasmine-passage"
  if (t < 7.8) return "moonlit-invitation"
  if (t < 10.2) return "event-details"
  return "final-composition"
}

/** Evaluates continuous deterministic choreography channels for the 12s Nilavu film. */
export function evaluateNilavuTimeline(seconds: number): NilavuTimelineState {
  const t = Math.max(0, Math.min(NILAVU_DURATION, seconds))

  return {
    time: t,
    progress: clamp01(t / NILAVU_DURATION),
    scene: sceneAtNilavuTime(t),
    moonGlow: Math.max(0.45, smooth(t, 0.0, 1.8)),
    passageFocus: smooth(t, 2.2, 3.8) * (1 - 0.35 * smooth(t, 5.0, 7.2)),
    cardReveal: smooth(t, 4.8, 7.2),
    borderDraw: smooth(t, 5.0, 7.4),
    namesReveal: smooth(t, 5.2, 7.4),
    detailsReveal: smooth(t, 7.8, 10.0),
    finaleSettle: smooth(t, 10.2, 12.0),
    dockReveal: smooth(t, 10.2, 11.6),
  }
}

export const NILAVU_AUDIO_CUES = [
  { time: 0.25, freq: 196.0, gain: 0.045, label: "Quiet midnight G3 drone" },
  { time: 1.6, freq: 293.66, gain: 0.036, label: "Soft silver D4 overtone under full moon" },
  { time: 3.1, freq: 392.0, gain: 0.038, label: "G4 nocturne harmonic for jasmine passage" },
  { time: 5.2, freq: 493.88, gain: 0.044, label: "Serene B4 bell note as invite emerges from full moon" },
  { time: 8.1, freq: 587.33, gain: 0.036, label: "Gentle D5 chime for event details" },
  { time: 10.4, freq: 783.99, gain: 0.032, label: "Quiet G5 moonlight resolve" },
] as const
