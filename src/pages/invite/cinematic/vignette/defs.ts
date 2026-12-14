import type { FilmLook } from "../cinema/post"
import type { Bi } from "../../../../lib/i18n"
import type { Builder } from "./kit"

/*
 * Short invitations, each a single 3D moment of three to four seconds:
 *
 *  mangalyam    scroll  the thali's thread ties its three knots; akshathai falls on silk
 *  mothiram     tap     a velvet ring box opens; two rings rise and link
 *  thaambulam   scroll  the seer plate is set: betel, areca, fruit, flowers, kumkum
 *  madal        tap     a brass seal presses the wax; the envelope opens and the card rises
 *  aura         tap     ivory silk lifts off a card on a marble plinth and floats away
 *  solenne      scroll  low sun through an arched window walks across the floor to the card
 *  petalia      scroll  a blush bud blooms ring by ring; a gilt medallion rises from its heart
 *  celeste      tap     the rings of a brass armillary sphere spin, lock, and the stars join
 *  thamira      scroll  Chola-style copper plates fan open on their ring; the initials kindle
 *  valayal      tap     glass bangles drop and stack on a velvet stand; a gold kada lands last
 *  thoranam     scroll  a mango-leaf toran flips into place and the carved doors open
 *  padam        tap     an instant camera flashes; the print drops and develops
 *  pallanguzhi  tap     seeds are sown round the board; the last pit glows, the initials light
 *  panneer      scroll  a silver sprinkler tips; rosewater turns to petals round the card
 *
 * Definitions hold no Three.js: the scene for each is imported only once a guest
 * reaches the film.
 */

export type VignetteId =
  | "mangalyam" | "mothiram" | "thaambulam" | "madal"
  | "aura" | "solenne" | "petalia" | "celeste" | "thamira"
  | "valayal" | "thoranam" | "padam" | "pallanguzhi" | "panneer"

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
  aura: {
    id: "aura",
    mode: "tap",
    duration: 3.4,
    title: { en: "Aura", ta: "ஆரா" },
    kicker: { en: "Unveiled in silk", ta: "பட்டு விலகும் அழைப்பு" },
    hint: { en: "Tap to lift the silk", ta: "பட்டை விலக்கத் தொடுங்கள்" },
    tagline: { en: "Some things are worth the wait. So is this day, with you in it.", ta: "காத்திருந்த நாள் இது, நீங்களும் உடனிருக்க." },
    palette: {
      stage: "#E8DDCF", stageGlow: "#FFF6EA",
      paper: "#FBF7F0", paper2: "#F1E8DB", ink: "#2A221C", muted: "#776A5D", accent: "#9A7444", onAccent: "#FFFBF4",
      gold: "#B48A4E", line: "rgba(180,138,78,0.34)", overlay: "#2A221C", overlayMuted: "rgba(42,34,28,0.7)",
    },
    look: look({ contrast: 0.18, saturation: 0.98, shadowTint: [1.0, 0.98, 0.96], highlightTint: [1.03, 1.0, 0.96], vignette: 0.32, bloom: { strength: 0.22, radius: 0.5, threshold: 1.8 } }),
    fov: [32, 44],
    textAt: "top",
    load: () => import("./scenes/aura").then(m => m.buildAura),
  },
  solenne: {
    id: "solenne",
    mode: "scroll",
    duration: 3.6,
    title: { en: "Solenne", ta: "சோலென்" },
    kicker: { en: "The golden hour", ta: "பொன்மாலைப் பொழுது" },
    hint: { en: "Scroll to bring the light", ta: "ஒளியைக் கொண்டுவர நகர்த்துங்கள்" },
    tagline: { en: "The light found its way to us. We hope you will too.", ta: "ஒளி எங்களைத் தேடி வந்தது; நீங்களும் வருவீர்கள் என நம்புகிறோம்." },
    palette: {
      stage: "#2B1A10", stageGlow: "#7A4418",
      paper: "#FBF3E6", paper2: "#F1E0C6", ink: "#2E1C10", muted: "#7E6550", accent: "#A2541C", onAccent: "#FFF7EC",
      gold: "#C08A3E", line: "rgba(192,138,62,0.4)", overlay: "#FFF1DC", overlayMuted: "rgba(255,236,206,0.8)",
    },
    look: look({ contrast: 0.3, saturation: 1.1, shadowTint: [0.98, 0.95, 1.02], highlightTint: [1.08, 1.0, 0.86], vignette: 0.6, bloom: { strength: 0.5, radius: 0.55, threshold: 1.3 } }),
    fov: [32, 46],
    textAt: "top",
    load: () => import("./scenes/solenne").then(m => m.buildSolenne),
  },
  petalia: {
    id: "petalia",
    mode: "scroll",
    duration: 3.6,
    title: { en: "Petalia", ta: "பெட்டாலியா" },
    kicker: { en: "A garden in bloom", ta: "மலரும் தோட்டம்" },
    hint: { en: "Scroll to bloom", ta: "மலர நகர்த்துங்கள்" },
    tagline: { en: "Love, in full bloom, and a place for you in our garden.", ta: "முழுதாய் மலர்ந்த அன்பு; எங்கள் தோட்டத்தில் உங்களுக்கும் இடம்." },
    palette: {
      stage: "#F3E7E1", stageGlow: "#FFF6F2",
      paper: "#FFF9F6", paper2: "#F8E7E3", ink: "#3A1F25", muted: "#836A6E", accent: "#B4556A", onAccent: "#FFF8F8",
      gold: "#B98A4E", line: "rgba(180,85,106,0.3)", overlay: "#3A1F25", overlayMuted: "rgba(58,31,37,0.72)",
    },
    look: look({ contrast: 0.16, saturation: 1.02, shadowTint: [1.0, 0.97, 0.98], highlightTint: [1.03, 1.0, 0.98], vignette: 0.3, bloom: { strength: 0.2, radius: 0.5, threshold: 1.8 } }),
    fov: [32, 44],
    textAt: "bottom",
    load: () => import("./scenes/petalia").then(m => m.buildPetalia),
  },
  celeste: {
    id: "celeste",
    mode: "tap",
    duration: 3.6,
    title: { en: "Celeste", ta: "செலெஸ்ட்" },
    kicker: { en: "Written in the stars", ta: "நட்சத்திரங்களில் எழுதியது" },
    hint: { en: "Tap to align the stars", ta: "நட்சத்திரங்களை இணைக்கத் தொடுங்கள்" },
    tagline: { en: "Every star fell into place. Come and see it with us.", ta: "எல்லா நட்சத்திரங்களும் இடம் சேர்ந்தன; எங்களுடன் கண்டு மகிழ வாருங்கள்." },
    palette: {
      stage: "#070B1F", stageGlow: "#1E2A5A",
      paper: "#F7F5EF", paper2: "#E9E6DA", ink: "#141A33", muted: "#636A84", accent: "#2C3A78", onAccent: "#F7F3E6",
      gold: "#C2A060", line: "rgba(194,160,96,0.4)", overlay: "#F6EEDB", overlayMuted: "rgba(246,238,219,0.75)",
    },
    look: look({ contrast: 0.3, saturation: 1.02, shadowTint: [0.94, 0.97, 1.08], highlightTint: [1.05, 1.0, 0.92], vignette: 0.7, bloom: { strength: 0.55, radius: 0.5, threshold: 1.2 } }),
    fov: [32, 46],
    textAt: "top",
    load: () => import("./scenes/celeste").then(m => m.buildCeleste),
  },
  thamira: {
    id: "thamira",
    mode: "scroll",
    duration: 3.6,
    title: { en: "Thamira", ta: "தாமிரா" },
    kicker: { en: "Inscribed in copper", ta: "செப்பேட்டில் பொறித்தது" },
    hint: { en: "Scroll to open the plates", ta: "செப்பேடுகளைத் திறக்க நகர்த்துங்கள்" },
    tagline: { en: "Written to last, like the old grants in copper. Be our witness.", ta: "செப்பேட்டுச் சாசனம் போல் நிலைத்திருக்க; எங்கள் சாட்சியாக வாருங்கள்." },
    palette: {
      stage: "#120A06", stageGlow: "#4A2410",
      paper: "#FAF2E8", paper2: "#EFDDC8", ink: "#2A170C", muted: "#7A604C", accent: "#A04E22", onAccent: "#FFF5EA",
      gold: "#B87A45", line: "rgba(184,122,69,0.4)", overlay: "#FFEBD4", overlayMuted: "rgba(255,232,206,0.78)",
    },
    look: look({ contrast: 0.32, saturation: 1.06, highlightTint: [1.08, 1.0, 0.86], vignette: 0.72, bloom: { strength: 0.45, radius: 0.5, threshold: 1.3 } }),
    fov: [32, 46],
    textAt: "bottom",
    load: () => import("./scenes/thamira").then(m => m.buildThamira),
  },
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
  valayal: {
    id: "valayal",
    mode: "tap",
    duration: 3.4,
    title: { en: "Valayal", ta: "வளையல்" },
    kicker: { en: "Glass, gold and a promise", ta: "கண்ணாடி, பொன், ஒரு வாக்கு" },
    hint: { en: "Tap to stack the bangles", ta: "வளையல்களை அடுக்கத் தொடுங்கள்" },
    tagline: { en: "Every bangle a blessing. Come and hear them chime.", ta: "ஒவ்வொரு வளையலும் ஒரு வாழ்த்து; அவற்றின் ஒலி கேட்க வாருங்கள்." },
    palette: {
      stage: "#24121B", stageGlow: "#5A2238",
      paper: "#FCF5F4", paper2: "#F4E2E2", ink: "#2A1219", muted: "#7F6168", accent: "#A3173A", onAccent: "#FFF5F7",
      gold: "#C49A52", line: "rgba(196,154,82,0.4)", overlay: "#FFEFF2", overlayMuted: "rgba(255,236,240,0.78)",
    },
    look: look({ contrast: 0.3, saturation: 1.1, shadowTint: [1.0, 0.95, 1.02], highlightTint: [1.05, 1.0, 0.95], vignette: 0.66, bloom: { strength: 0.45, radius: 0.45, threshold: 1.4 } }),
    fov: [30, 44],
    textAt: "top",
    load: () => import("./scenes/valayal").then(m => m.buildValayal),
  },
  thoranam: {
    id: "thoranam",
    mode: "scroll",
    duration: 3.6,
    title: { en: "Thoranam", ta: "தோரணம்" },
    kicker: { en: "The door is open", ta: "வாசல் திறந்திருக்கிறது" },
    hint: { en: "Scroll to open the doors", ta: "கதவுகளைத் திறக்க நகர்த்துங்கள்" },
    tagline: { en: "The toran is up and the door is open. Do come in.", ta: "தோரணம் கட்டி, வாசல் திறந்து காத்திருக்கிறோம்; உள்ளே வாருங்கள்." },
    palette: {
      stage: "#F2E6CF", stageGlow: "#FFF6E4",
      paper: "#FBF6EC", paper2: "#F0E4CC", ink: "#2C2014", muted: "#7A6A52", accent: "#3F7A2E", onAccent: "#FBF8F0",
      gold: "#C08A2E", line: "rgba(63,122,46,0.3)", overlay: "#2C2014", overlayMuted: "rgba(44,32,20,0.75)",
    },
    look: look({ contrast: 0.2, saturation: 1.08, shadowTint: [0.98, 0.98, 1.0], highlightTint: [1.04, 1.0, 0.94], vignette: 0.36, bloom: { strength: 0.3, radius: 0.5, threshold: 1.5 } }),
    fov: [34, 48],
    textAt: "bottom",
    load: () => import("./scenes/thoranam").then(m => m.buildThoranam),
  },
  padam: {
    id: "padam",
    mode: "tap",
    duration: 3.2,
    title: { en: "Padam", ta: "படம்" },
    kicker: { en: "Say cheese", ta: "சிரியுங்கள்" },
    hint: { en: "Tap to take the picture", ta: "படம் எடுக்கத் தொடுங்கள்" },
    tagline: { en: "Our favourite picture is still to be taken, with you in it.", ta: "எங்களுக்குப் பிடித்த படம் இனிமேல்தான்; அதில் நீங்களும் இருக்க வேண்டும்." },
    palette: {
      stage: "#E3EEE6", stageGlow: "#F6FBF7",
      paper: "#FAFBF7", paper2: "#E9F1EB", ink: "#1E2A26", muted: "#64746D", accent: "#2E7D68", onAccent: "#F6FBF8",
      gold: "#C08A52", line: "rgba(46,125,104,0.28)", overlay: "#1E2A26", overlayMuted: "rgba(30,42,38,0.72)",
    },
    look: look({ contrast: 0.18, saturation: 1.02, shadowTint: [0.97, 1.0, 0.99], highlightTint: [1.02, 1.0, 0.97], vignette: 0.3, bloom: { strength: 0.35, radius: 0.5, threshold: 1.5 } }),
    fov: [32, 46],
    textAt: "top",
    load: () => import("./scenes/padam").then(m => m.buildPadam),
  },
  pallanguzhi: {
    id: "pallanguzhi",
    mode: "tap",
    duration: 3.6,
    title: { en: "Pallanguzhi", ta: "பல்லாங்குழி" },
    kicker: { en: "Every seed in its place", ta: "ஒவ்வொரு விதையும் தன் இடத்தில்" },
    hint: { en: "Tap to sow the seeds", ta: "விதைகளை இடத் தொடுங்கள்" },
    tagline: { en: "Two families, one board, and a seat at it for you.", ta: "இரு குடும்பங்கள், ஒரே பலகை; அதில் உங்களுக்கும் ஓர் இடம்." },
    palette: {
      stage: "#ECE0CC", stageGlow: "#FBF3E4",
      paper: "#FBF6EC", paper2: "#F0E3CB", ink: "#2C1A10", muted: "#7A6450", accent: "#7A3418", onAccent: "#FFF6EA",
      gold: "#B88A3E", line: "rgba(122,52,24,0.28)", overlay: "#2C1A10", overlayMuted: "rgba(44,26,16,0.75)",
    },
    look: look({ contrast: 0.22, saturation: 1.04, highlightTint: [1.04, 1.0, 0.94], vignette: 0.4, bloom: { strength: 0.35, radius: 0.5, threshold: 1.4 } }),
    fov: [32, 46],
    textAt: "top",
    load: () => import("./scenes/pallanguzhi").then(m => m.buildPallanguzhi),
  },
  panneer: {
    id: "panneer",
    mode: "scroll",
    duration: 3.6,
    title: { en: "Panneer", ta: "பன்னீர்" },
    kicker: { en: "A rosewater welcome", ta: "பன்னீர் வரவேற்பு" },
    hint: { en: "Scroll to sprinkle", ta: "தெளிக்க நகர்த்துங்கள்" },
    tagline: { en: "Rosewater at the door, and a warm welcome waiting for you.", ta: "வாசலில் பன்னீர், உங்களுக்காகக் காத்திருக்கும் அன்பான வரவேற்பு." },
    palette: {
      stage: "#F5E3E0", stageGlow: "#FFF5F3",
      paper: "#FFF8F6", paper2: "#F7E4E1", ink: "#3A1C22", muted: "#86686C", accent: "#B2405A", onAccent: "#FFF7F8",
      gold: "#B98A5A", line: "rgba(178,64,90,0.28)", overlay: "#3A1C22", overlayMuted: "rgba(58,28,34,0.72)",
    },
    look: look({ contrast: 0.16, saturation: 1.04, shadowTint: [1.0, 0.97, 0.98], highlightTint: [1.03, 1.0, 0.98], vignette: 0.32, bloom: { strength: 0.25, radius: 0.5, threshold: 1.7 } }),
    fov: [32, 46],
    textAt: "bottom",
    load: () => import("./scenes/panneer").then(m => m.buildPanneer),
  },
}
