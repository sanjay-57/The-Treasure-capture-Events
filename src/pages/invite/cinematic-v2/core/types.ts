import type { ReactNode } from "react"
import type { Bi, Lang } from "../../../../lib/i18n"
import type { Invite } from "../../../../lib/invite"

export type V2ThemeId = "aura" | "solenne" | "petalia" | "celeste" | "thamira"

export type V2Phase = "intro" | "focus" | "handoff" | "settled"

export interface V2PaletteConfig {
  /** Primary page & HTML ground */
  ground: string
  /** Elevated card / veil surface */
  surface: string
  /** Translucent glass / tint wash */
  wash: string
  /** Primary display & body ink */
  ink: string
  /** Secondary metadata ink */
  muted: string
  /** Primary editorial accent */
  accent: string
  /** Soft accent tint for rules & borders */
  accentSoft: string
  /** Text color placed on solid accent fills */
  onAccent: string
  /** Metallic / stone highlight token */
  metallic: string
  /** Hairline border color */
  border: string
  /** WebGL scene tint tokens */
  scene: {
    primary: string
    secondary: string
    rim: string
    atmosphere: string
    mote: string
  }
}

export interface V2LightingConfig {
  toneMappingExposure: number
  ambient: { color: string; intensity: number }
  hemisphere: { sky: string; ground: string; intensity: number }
  key: { position: readonly [number, number, number]; color: string; intensity: number }
  rim: { position: readonly [number, number, number]; color: string; intensity: number }
}

export interface V2MaterialConfig {
  /** Base roughness for matte stone / silk / satin (0..1) */
  roughness: number
  /** Restrained metallic response (0..0.55 to avoid harsh chrome) */
  metalness: number
  /** Translucency for silk/veil/glass forms */
  opacity: number
  /** Fresnel edge response power & intensity (restrained <= 0.35) */
  fresnelPower: number
  fresnelIntensity: number
  /** Microscopic editorial grain strength (0.01..0.035) */
  grainStrength: number
  /** Wave/drape amplitude for organic surfaces */
  drapeAmplitude: number
}

export interface V2CameraConfig {
  startPos: readonly [number, number, number]
  endPos: readonly [number, number, number]
  startLook: readonly [number, number, number]
  endLook: readonly [number, number, number]
  fovDesktop: number
  fovMobile: number
  /** Gentle breathing drift amplitude */
  swayAmplitude: number
  swayFrequency: number
}

export interface V2TypographyConfig {
  displayEn: string
  displayTa: string
  uiEn: string
  uiTa: string
  nameItalic: boolean
  nameWeight: number
  eyebrowTracking: string
  isDarkSurface: boolean
}

export interface V2ShadowConfig {
  /** Grounded subtle shadow beneath 3D centerpiece */
  groundOpacity: number
  groundColor: string
  /** HTML card elevation after handoff */
  cardShadow: string
  /** Subtle legibility halo behind overlaid names */
  textHalo: string
}

export interface V2BackgroundConfig {
  cssGradient: string
  atmosphereRadial: string
  vignetteOpacity: number
  webglClearColor: string
  webglClearAlpha: number
}

export interface V2TransitionConfig {
  totalDuration: number
  introEnd: number
  handoffStart: number
  handoffEnd: number
  cardEnterY: number
  cardBlurPx: number
}

export interface V2EasingConfig {
  /** Primary camera & 3D drift curve */
  cameraCurve: "silk" | "editorial" | "settle"
  /** CSS cubic-bezier tuple for Motion handoff */
  motionEase: readonly [number, number, number, number]
}

export interface V2ThemeConfig {
  id: V2ThemeId
  name: Bi
  subtitle: Bi
  mood: string
  palette: V2PaletteConfig
  lighting: V2LightingConfig
  material: V2MaterialConfig
  camera: V2CameraConfig
  typography: V2TypographyConfig
  shadows: V2ShadowConfig
  background: V2BackgroundConfig
  transition: V2TransitionConfig
  easing: V2EasingConfig
}

export interface V2SceneProps {
  invite: Invite
  lang: Lang
  sample?: boolean
  size?: { w: number; h: number }
  still?: boolean
  art?: string
  share?: ReactNode
  onReady?: () => void
}
