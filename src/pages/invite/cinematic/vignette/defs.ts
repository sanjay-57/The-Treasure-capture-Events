import type { FilmLook } from "../cinema/post"
import type { Bi } from "../../../../lib/i18n"
import type { Builder } from "./kit"

/*
 * Four short invitations, each a single 3D moment of about three seconds:
 *
 *  mangalyam   scroll   the thali's turmeric thread draws itself and ties its three knots,
 *                       then akshathai (blessed rice) falls on Kanjivaram silk
 *  mothiram    tap      a velvet ring box opens; two rings rise and link
 *  thaambulam  scroll   the seer plate is set: betel leaves, areca, fruit, flowers, kumkum
 *  madal       tap      a brass seal presses the wax; the envelope opens and the card rises
 *
 * Definitions hold no Three.js: the scene for each is imported only once a guest
 * reaches the film.
 */

export type VignetteId = "mangalyam" | "mothiram" | "thaambulam" | "madal"

export interface Palette {
  /** Behind the canvas while it loads, and the no-WebGL poster. */
  stage: string
  stageGlow: string
  /** The invitation page below the film. */
  paper: string
  paper2: string
  ink: string
  muted: string
  accent: string
  onAccent: string
  gold: string
  line: string
  /** Text set over the film. */
  overlay: string
  overlayMuted: string
}

export interface VignetteDef {
  id: VignetteId
  mode: "scroll" | "tap"
  /** Seconds of film from first frame to last. */
  duration: number
  title: Bi
  kicker: Bi
  hint: Bi
  tagline: Bi
  palette: Palette
  look: FilmLook
  fov: [number, number]
  /** Where the names sit over the final frame. */
  textAt: "top" | "bottom"
  load: () => Promise<Builder>
}

const look = (o: Partial<FilmLook>): FilmLook => ({
  contrast: 0.26,
  saturation: 1.04,
  shadowTint: [0.97, 0.97, 1.02],
  highlightTint: [1.04, 1.0, 0.94],
  vignette: 0.55,
  grain: 0.022,
  bloom: { strength: 0.38, radius: 0.5, threshold: 1.6 },
  ao: { radius: 0.18, intensity: 0.8, thickness: 0.4 },
  ...o,
})

export const VIGNETTES: Record<VignetteId, VignetteDef> = {
  mangalyam: {
    id: "mangalyam",
    mode: "scroll",
    duration: 3.4,
    title: { en: "Mangalyam", ta: "மாங்கல்யம்" },
    kicker: { en: "Three knots, one life", ta: "மூன்று முடிச்சு, ஒரு வாழ்க்கை" },
    hint: { en: "Scroll to tie the knot", ta: "முடிச்சிட நகர்த்துங்கள்" },
    tagline: { en: "Bound by three sacred knots, blessed by all of you.", ta: "மூன்று புனித முடிச்சுகளால் இணைந்து, உங்கள் ஆசியுடன்." },
    palette: {
      stage: "#1A0608", stageGlow: "#5A1018",
      paper: "#FBF4E8", paper2: "#F3E4CC", ink: "#2A0A0E", muted: "#7A5A50", accent: "#8E1B24", onAccent: "#FFF6E8",
      gold: "#B8862E", line: "rgba(184,134,46,0.38)", overlay: "#FFF3DE", overlayMuted: "rgba(255,236,206,0.78)",
    },
    look: look({ contrast: 0.3, saturation: 1.08, highlightTint: [1.06, 1.0, 0.9], vignette: 0.68, bloom: { strength: 0.32, radius: 0.45, threshold: 1.5 } }),
    fov: [34, 48],
    textAt: "bottom",
    load: () => import("./scenes/mangalyam").then(m => m.buildMangalyam),
  },
  mothiram: {
    id: "mothiram",
    mode: "tap",
    duration: 3.2,
    title: { en: "Mothiram", ta: "மோதிரம்" },
    kicker: { en: "A promise, in gold", ta: "பொன்னில் ஒரு வாக்குறுதி" },
    hint: { en: "Tap to open", ta: "திறக்கத் தொடுங்கள்" },
    tagline: { en: "Two rings, one promise, and a seat for you beside us.", ta: "இரு மோதிரங்கள், ஒரு வாக்குறுதி, எங்களுடன் உங்களுக்கும் ஓர் இடம்." },
    palette: {
      stage: "#120A11", stageGlow: "#3C1830",
      paper: "#FAF6F2", paper2: "#EFE3E4", ink: "#241520", muted: "#7A6470", accent: "#6B2340", onAccent: "#FFF5F7",
      gold: "#B88A5A", line: "rgba(184,138,90,0.4)", overlay: "#FBEFF2", overlayMuted: "rgba(251,235,240,0.74)",
    },
    look: look({ contrast: 0.32, saturation: 1.0, shadowTint: [0.98, 0.95, 1.03], highlightTint: [1.04, 1.0, 0.96], vignette: 0.7, bloom: { strength: 0.4, radius: 0.4, threshold: 1.9 } }),
    fov: [30, 44],
    textAt: "top",
    load: () => import("./scenes/mothiram").then(m => m.buildMothiram),
  },
  thaambulam: {
    id: "thaambulam",
    mode: "scroll",
    duration: 3.6,
    title: { en: "Thaambulam", ta: "தாம்பூலம்" },
    kicker: { en: "The seer plate is set", ta: "சீர்த் தட்டு தயார்" },
    hint: { en: "Scroll to set the plate", ta: "தட்டை அலங்கரிக்க நகர்த்துங்கள்" },
    tagline: { en: "With betel, turmeric and flowers, we welcome you.", ta: "வெற்றிலை பாக்கு, மஞ்சள் குங்குமம், மலர்களுடன் உங்களை வரவேற்கிறோம்." },
    palette: {
      stage: "#120C06", stageGlow: "#4A2A0C",
      paper: "#FBF6EA", paper2: "#F2E6C8", ink: "#2B1A08", muted: "#7B6448", accent: "#9C4A12", onAccent: "#FFF7EA",
      gold: "#B8862E", line: "rgba(184,134,46,0.4)", overlay: "#FFF4DC", overlayMuted: "rgba(255,240,210,0.78)",
    },
    look: look({ contrast: 0.28, saturation: 1.1, highlightTint: [1.06, 1.0, 0.9], vignette: 0.62 }),
    fov: [32, 46],
    textAt: "bottom",
    load: () => import("./scenes/thaambulam").then(m => m.buildThaambulam),
  },
  madal: {
    id: "madal",
    mode: "tap",
    duration: 3.6,
    title: { en: "Madal", ta: "மடல்" },
    kicker: { en: "Sealed with love", ta: "அன்பால் முத்திரையிட்டது" },
    hint: { en: "Tap the seal", ta: "முத்திரையைத் தொடுங்கள்" },
    tagline: { en: "A letter we have waited a lifetime to send you.", ta: "வாழ்நாள் காத்திருந்து உங்களுக்கு அனுப்பும் மடல்." },
    palette: {
      stage: "#16100C", stageGlow: "#3E2A1C",
      paper: "#F8F2E6", paper2: "#EEE2CC", ink: "#2A211B", muted: "#76685A", accent: "#8C1C1C", onAccent: "#FFF6EE",
      gold: "#A8803F", line: "rgba(168,128,63,0.4)", overlay: "#FFF5E6", overlayMuted: "rgba(255,240,222,0.78)",
    },
    look: look({ contrast: 0.26, saturation: 1.02, vignette: 0.64, bloom: { strength: 0.3, radius: 0.5, threshold: 1.6 } }),
    fov: [32, 46],
    textAt: "bottom",
    load: () => import("./scenes/madal").then(m => m.buildMadal),
  },
}
