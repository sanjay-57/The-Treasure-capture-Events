import { MOTION_EASE } from "../utils/easings"
import { DEFAULT_V2_TRANSITION } from "./TimelineClock"
import type {
  V2CameraConfig,
  V2LightingConfig,
  V2MaterialConfig,
  V2ThemeConfig,
  V2ThemeId,
  V2TypographyConfig,
} from "./types"

/**
 * Shared editorial typography system: every theme shares the same serif/Tamil
 * scale and hierarchy while switching light vs. midnight ink tokens cleanly.
 */
export function createTypographyConfig(isDarkSurface: boolean, italic = true): V2TypographyConfig {
  return {
    displayEn: "'Cormorant Garamond', Georgia, serif",
    displayTa: "'Noto Serif Tamil', 'Cormorant Garamond', serif",
    uiEn: "'Inter', system-ui, -apple-system, sans-serif",
    uiTa: "'Hind Madurai', 'Inter', system-ui, sans-serif",
    nameItalic: italic,
    nameWeight: 500,
    eyebrowTracking: "0.28em",
    isDarkSurface,
  }
}

/**
 * Reusable lighting rig presets — restrained studio and daylight illumination,
 * explicitly tuned with low bloom/specular clipping so silk, stone, and brass read naturally.
 */
export const LIGHTING_PRESETS: Record<"silkDaylight" | "sunlitStone" | "gardenMorning" | "midnightSilver" | "heritageLamp", V2LightingConfig> = {
  silkDaylight: {
    toneMappingExposure: 1.0,
    ambient: { color: "#FFFDF9", intensity: 0.65 },
    hemisphere: { sky: "#FFF9F0", ground: "#E6D9C8", intensity: 0.55 },
    key: { position: [-3.5, 4.5, 5.0], color: "#FFF6E8", intensity: 1.05 },
    rim: { position: [3.2, 2.0, -3.5], color: "#F2DFC4", intensity: 0.48 },
  },
  sunlitStone: {
    toneMappingExposure: 1.02,
    ambient: { color: "#FBF7F0", intensity: 0.52 },
    hemisphere: { sky: "#FFF5E4", ground: "#C9B9A6", intensity: 0.5 },
    key: { position: [4.2, 5.2, 4.0], color: "#FFE8C4", intensity: 1.35 },
    rim: { position: [-3.5, 2.4, -3.0], color: "#E7CFA9", intensity: 0.42 },
  },
  gardenMorning: {
    toneMappingExposure: 1.0,
    ambient: { color: "#FDF9F8", intensity: 0.72 },
    hemisphere: { sky: "#FFF9F7", ground: "#EAD7D5", intensity: 0.6 },
    key: { position: [-2.8, 4.8, 4.6], color: "#FFF5F0", intensity: 0.98 },
    rim: { position: [3.0, 2.6, -3.2], color: "#F5DCD8", intensity: 0.45 },
  },
  midnightSilver: {
    toneMappingExposure: 0.96,
    ambient: { color: "#192642", intensity: 0.42 },
    hemisphere: { sky: "#3A507A", ground: "#0B1120", intensity: 0.45 },
    key: { position: [-2.5, 4.4, 4.8], color: "#DCE6F5", intensity: 0.95 },
    rim: { position: [3.4, 2.2, -2.8], color: "#D4B679", intensity: 0.58 },
  },
  heritageLamp: {
    toneMappingExposure: 0.98,
    ambient: { color: "#FAF1E2", intensity: 0.54 },
    hemisphere: { sky: "#FFF3DE", ground: "#C7B299", intensity: 0.48 },
    key: { position: [-3.2, 4.2, 4.6], color: "#FFE7C2", intensity: 1.15 },
    rim: { position: [3.6, 2.5, -3.2], color: "#C8A464", intensity: 0.52 },
  },
}

/**
 * Reusable material presets calibrated to avoid plastic or cartoonish specular spikes.
 */
export const MATERIAL_PRESETS: Record<"translucentSilk" | "honedSandstone" | "petalVelvet" | "celestialGlass" | "antiqueBrass", V2MaterialConfig> = {
  translucentSilk: {
    roughness: 0.44,
    metalness: 0.04,
    opacity: 0.88,
    fresnelPower: 2.8,
    fresnelIntensity: 0.26,
    grainStrength: 0.014,
    drapeAmplitude: 0.18,
  },
  honedSandstone: {
    roughness: 0.82,
    metalness: 0.06,
    opacity: 0.96,
    fresnelPower: 3.4,
    fresnelIntensity: 0.16,
    grainStrength: 0.024,
    drapeAmplitude: 0.05,
  },
  petalVelvet: {
    roughness: 0.62,
    metalness: 0.02,
    opacity: 0.9,
    fresnelPower: 2.4,
    fresnelIntensity: 0.28,
    grainStrength: 0.016,
    drapeAmplitude: 0.14,
  },
  celestialGlass: {
    roughness: 0.32,
    metalness: 0.22,
    opacity: 0.84,
    fresnelPower: 3.2,
    fresnelIntensity: 0.32,
    grainStrength: 0.012,
    drapeAmplitude: 0.11,
  },
  antiqueBrass: {
    roughness: 0.48,
    metalness: 0.38,
    opacity: 0.95,
    fresnelPower: 3.0,
    fresnelIntensity: 0.24,
    grainStrength: 0.02,
    drapeAmplitude: 0.08,
  },
}

/**
 * Reusable camera movement profiles — calm, slow, unhurried drifts.
 */
export const CAMERA_PRESETS: Record<"silkDrift" | "archDolly" | "gardenFloat" | "celestialArc" | "heritageApproach", V2CameraConfig> = {
  silkDrift: {
    startPos: [-0.28, 0.22, 4.95],
    endPos: [0.0, 0.04, 4.2],
    startLook: [0.0, 0.05, 0.0],
    endLook: [0.0, 0.0, 0.0],
    fovDesktop: 34,
    fovMobile: 46,
    swayAmplitude: 0.035,
    swayFrequency: 0.55,
  },
  archDolly: {
    startPos: [0.22, -0.14, 5.2],
    endPos: [0.0, 0.03, 4.3],
    startLook: [0.0, 0.08, 0.0],
    endLook: [0.0, 0.0, 0.0],
    fovDesktop: 32,
    fovMobile: 44,
    swayAmplitude: 0.02,
    swayFrequency: 0.42,
  },
  gardenFloat: {
    startPos: [0.0, -0.22, 4.85],
    endPos: [0.0, 0.03, 4.18],
    startLook: [0.0, -0.04, 0.0],
    endLook: [0.0, 0.0, 0.0],
    fovDesktop: 34,
    fovMobile: 46,
    swayAmplitude: 0.03,
    swayFrequency: 0.6,
  },
  celestialArc: {
    startPos: [-0.32, 0.16, 5.1],
    endPos: [0.0, 0.02, 4.25],
    startLook: [0.0, 0.04, 0.0],
    endLook: [0.0, 0.0, 0.0],
    fovDesktop: 33,
    fovMobile: 45,
    swayAmplitude: 0.025,
    swayFrequency: 0.45,
  },
  heritageApproach: {
    startPos: [0.0, 0.14, 4.9],
    endPos: [0.0, 0.02, 4.22],
    startLook: [0.0, 0.02, 0.0],
    endLook: [0.0, 0.0, 0.0],
    fovDesktop: 33,
    fovMobile: 45,
    swayAmplitude: 0.018,
    swayFrequency: 0.4,
  },
}

export const V2_THEME_ORDER: readonly V2ThemeId[] = [
  "aura",
  "solenne",
  "petalia",
  "celeste",
  "thamira",
] as const

/**
 * Complete shared visual language configurations for all five Cinematic v2 themes.
 */
export const V2_THEMES: Record<V2ThemeId, V2ThemeConfig> = {
  aura: {
    id: "aura",
    name: { en: "AURA", ta: "ஆரா" },
    subtitle: { en: "Floating Silk", ta: "மிதக்கும் பட்டு" },
    mood: "Ivory, champagne, warm beige and translucent silk",
    palette: {
      ground: "#FAF7F2",
      surface: "rgba(255, 253, 249, 0.86)",
      wash: "rgba(234, 219, 200, 0.36)",
      ink: "#231F1D",
      muted: "#70665E",
      accent: "#B59467",
      accentSoft: "rgba(181, 148, 103, 0.24)",
      onAccent: "#FAF7F2",
      metallic: "#D8C19D",
      border: "rgba(35, 31, 29, 0.10)",
      scene: {
        primary: "#FBF8F3",
        secondary: "#EFE4D6",
        rim: "#FBF6EE",
        atmosphere: "#FAF7F2",
        mote: "#CDB38B",
      },
    },
    lighting: LIGHTING_PRESETS.silkDaylight,
    material: MATERIAL_PRESETS.translucentSilk,
    camera: CAMERA_PRESETS.silkDrift,
    typography: createTypographyConfig(false, true),
    shadows: {
      groundOpacity: 0.12,
      groundColor: "#8A7763",
      cardShadow: "0 28px 64px -28px rgba(45, 34, 24, 0.18)",
      textHalo: "0 2px 24px rgba(250, 247, 242, 0.85)",
    },
    background: {
      cssGradient: "linear-gradient(180deg, #FDFBF7 0%, #FAF7F2 55%, #F2EAE0 100%)",
      atmosphereRadial: "radial-gradient(68% 54% at 50% 42%, rgba(235, 220, 200, 0.42), transparent 75%)",
      vignetteOpacity: 0.08,
      webglClearColor: "#FAF7F2",
      webglClearAlpha: 0,
    },
    transition: DEFAULT_V2_TRANSITION,
    easing: {
      cameraCurve: "silk",
      motionEase: MOTION_EASE.silk,
    },
  },

  solenne: {
    id: "solenne",
    name: { en: "SOLENNE", ta: "சோலென்" },
    subtitle: { en: "The Golden Arch", ta: "பொன் வளைவு" },
    mood: "Sandstone, warm taupe, ivory and sunlight",
    palette: {
      ground: "#F8F3EC",
      surface: "rgba(253, 250, 245, 0.88)",
      wash: "rgba(230, 214, 193, 0.40)",
      ink: "#2A231E",
      muted: "#7A6D60",
      accent: "#B88E4F",
      accentSoft: "rgba(184, 142, 79, 0.26)",
      onAccent: "#FDFBF7",
      metallic: "#D6B77E",
      border: "rgba(42, 35, 30, 0.11)",
      scene: {
        primary: "#FBF6EE",
        secondary: "#DFCCB3",
        rim: "#FBF2E1",
        atmosphere: "#F8F3EC",
        mote: "#C8A46B",
      },
    },
    lighting: LIGHTING_PRESETS.sunlitStone,
    material: MATERIAL_PRESETS.honedSandstone,
    camera: CAMERA_PRESETS.archDolly,
    typography: createTypographyConfig(false, false),
    shadows: {
      groundOpacity: 0.18,
      groundColor: "#6B5844",
      cardShadow: "0 30px 68px -28px rgba(52, 38, 22, 0.22)",
      textHalo: "0 2px 22px rgba(248, 243, 236, 0.88)",
    },
    background: {
      cssGradient: "linear-gradient(180deg, #FBF8F3 0%, #F4ECE0 58%, #EAE0D2 100%)",
      atmosphereRadial: "radial-gradient(62% 52% at 62% 32%, rgba(226, 198, 152, 0.34), transparent 72%)",
      vignetteOpacity: 0.1,
      webglClearColor: "#F8F3EC",
      webglClearAlpha: 0,
    },
    transition: DEFAULT_V2_TRANSITION,
    easing: {
      cameraCurve: "editorial",
      motionEase: MOTION_EASE.editorial,
    },
  },

  petalia: {
    id: "petalia",
    name: { en: "PETALIA", ta: "பெட்டாலியா" },
    subtitle: { en: "Garden in Motion", ta: "அசையும் மலர்த்தோட்டம்" },
    mood: "Blush, pearl white, dusty rose and pale champagne",
    palette: {
      ground: "#FCF8F7",
      surface: "rgba(253, 251, 250, 0.88)",
      wash: "rgba(244, 228, 226, 0.42)",
      ink: "#2B2124",
      muted: "#7D6B70",
      accent: "#B87C82",
      accentSoft: "rgba(184, 124, 130, 0.24)",
      onAccent: "#FDFBFA",
      metallic: "#DFC8AA",
      border: "rgba(43, 33, 36, 0.09)",
      scene: {
        primary: "#FCF5F4",
        secondary: "#EBD0D3",
        rim: "#FFF7F6",
        atmosphere: "#FCF8F7",
        mote: "#DEC5A4",
      },
    },
    lighting: LIGHTING_PRESETS.gardenMorning,
    material: MATERIAL_PRESETS.petalVelvet,
    camera: CAMERA_PRESETS.gardenFloat,
    typography: createTypographyConfig(false, true),
    shadows: {
      groundOpacity: 0.11,
      groundColor: "#8E6F73",
      cardShadow: "0 28px 64px -26px rgba(68, 38, 44, 0.15)",
      textHalo: "0 2px 24px rgba(252, 248, 247, 0.90)",
    },
    background: {
      cssGradient: "linear-gradient(180deg, #FDFBFA 0%, #FAF2F1 55%, #F4E8E6 100%)",
      atmosphereRadial: "radial-gradient(66% 52% at 50% 40%, rgba(232, 198, 200, 0.34), transparent 74%)",
      vignetteOpacity: 0.07,
      webglClearColor: "#FCF8F7",
      webglClearAlpha: 0,
    },
    transition: DEFAULT_V2_TRANSITION,
    easing: {
      cameraCurve: "silk",
      motionEase: MOTION_EASE.silk,
    },
  },

  celeste: {
    id: "celeste",
    name: { en: "CELESTE", ta: "செலெஸ்ட்" },
    subtitle: { en: "The Celestial Reveal", ta: "வானொளித் திறப்பு" },
    mood: "Midnight blue, champagne gold, silver and ivory",
    palette: {
      ground: "#0B1221",
      surface: "rgba(16, 25, 45, 0.84)",
      wash: "rgba(28, 42, 74, 0.42)",
      ink: "#F7F4EC",
      muted: "#A7B2C6",
      accent: "#D4B679",
      accentSoft: "rgba(212, 182, 121, 0.24)",
      onAccent: "#0B1221",
      metallic: "#CBD5E1",
      border: "rgba(247, 244, 236, 0.14)",
      scene: {
        primary: "#1C2B4B",
        secondary: "#CBD5E1",
        rim: "#E2C994",
        atmosphere: "#0B1221",
        mote: "#D9C28E",
      },
    },
    lighting: LIGHTING_PRESETS.midnightSilver,
    material: MATERIAL_PRESETS.celestialGlass,
    camera: CAMERA_PRESETS.celestialArc,
    typography: createTypographyConfig(true, true),
    shadows: {
      groundOpacity: 0.36,
      groundColor: "#04070E",
      cardShadow: "0 32px 72px -24px rgba(2, 6, 16, 0.72)",
      textHalo: "0 2px 26px rgba(11, 18, 33, 0.88)",
    },
    background: {
      cssGradient: "linear-gradient(180deg, #0D1628 0%, #0B1221 56%, #070C17 100%)",
      atmosphereRadial: "radial-gradient(64% 52% at 50% 38%, rgba(56, 82, 134, 0.28), transparent 76%)",
      vignetteOpacity: 0.22,
      webglClearColor: "#0B1221",
      webglClearAlpha: 0,
    },
    transition: DEFAULT_V2_TRANSITION,
    easing: {
      cameraCurve: "settle",
      motionEase: MOTION_EASE.veil,
    },
  },

  thamira: {
    id: "thamira",
    name: { en: "THAMIRA", ta: "தாமிரா" },
    subtitle: { en: "The Living Heritage", ta: "வாழும் பாரம்பரியம்" },
    mood: "Antique brass, muted bronze, ivory and restrained maroon",
    palette: {
      ground: "#F7F1E6",
      surface: "rgba(251, 247, 239, 0.89)",
      wash: "rgba(181, 148, 94, 0.18)",
      ink: "#1F1916",
      muted: "#6B5E54",
      accent: "#6A2029",
      accentSoft: "rgba(157, 124, 71, 0.28)",
      onAccent: "#FAF5EB",
      metallic: "#9D7C47",
      border: "rgba(110, 86, 54, 0.18)",
      scene: {
        primary: "#F6EDE0",
        secondary: "#DFCCA8",
        rim: "#EAD2A2",
        atmosphere: "#F7F1E6",
        mote: "#9D7C47",
      },
    },
    lighting: LIGHTING_PRESETS.heritageLamp,
    material: MATERIAL_PRESETS.antiqueBrass,
    camera: CAMERA_PRESETS.heritageApproach,
    typography: createTypographyConfig(false, false),
    shadows: {
      groundOpacity: 0.2,
      groundColor: "#4A3A28",
      cardShadow: "0 28px 66px -26px rgba(42, 24, 18, 0.22)",
      textHalo: "0 2px 22px rgba(247, 241, 230, 0.90)",
    },
    background: {
      cssGradient: "linear-gradient(180deg, #FAF6EE 0%, #F7F1E6 56%, #EDE3D2 100%)",
      atmosphereRadial: "radial-gradient(64% 52% at 50% 42%, rgba(181, 147, 91, 0.24), transparent 75%)",
      vignetteOpacity: 0.1,
      webglClearColor: "#F7F1E6",
      webglClearAlpha: 0,
    },
    transition: DEFAULT_V2_TRANSITION,
    easing: {
      cameraCurve: "editorial",
      motionEase: MOTION_EASE.editorial,
    },
  },
}
