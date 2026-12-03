import { Component, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Canvas, useThree } from "@react-three/fiber"
import { useReducedMotion } from "motion/react"
import * as THREE from "three"
import { Icon } from "../../../components/Icon"
import { LangToggle } from "../../../components/layout/Nav"
import type { Lang } from "../../../lib/i18n"
import { dateParts, isPremium, timeLabel } from "../../../lib/invite"
import { coupleUrl } from "../caricature"
import { Invocation } from "../story/motifs"
import { ensureFonts } from "../themes"
import { V2BottomDock, V2Sheets, type V2SheetKind } from "../cinematic-v2/components/V2Chrome"
import { V2ReadingSurface } from "../cinematic-v2/components/V2ReadingSurface"
import { CAMERA_PRESETS, createTypographyConfig, LIGHTING_PRESETS, MATERIAL_PRESETS } from "../cinematic-v2/core/designTokens"
import { DEFAULT_V2_TRANSITION } from "../cinematic-v2/core/TimelineClock"
import type { V2ThemeConfig } from "../cinematic-v2/core/types"
import { canUseWebGLV2, computeResponsiveFraming, detectV2Quality } from "../cinematic-v2/responsive/framing"
import { mix } from "../cinematic-v2/utils/easings"
import { DeepamAudio } from "./deepam/audio"
import { DEEPAM_DURATION, DEEPAM_PALETTE, evaluateDeepamTimeline, type DeepamTimelineState } from "./deepam/story"
import type { CinematicSceneProps } from "./types"

const DeepamScene = lazy(() =>
  import("./deepam/DeepamScene").then((m) => ({ default: m.DeepamScene })),
)

const copy = {
  sample: { en: "Sample invite", ta: "மாதிரி அழைப்பிதழ்" },
  replay: { en: "Replay film", ta: "மீண்டும் காண்க" },
  mute: { en: "Mute", ta: "ஒலியை நிறுத்து" },
  unmute: { en: "Sound", ta: "ஒலி" },
  weds: { en: "weds", ta: "திருமணம்" },
  muhurtham: { en: "Muhurtham", ta: "முகூர்த்தம்" },
  inviteLine: { en: "Together with their families, invite you to share in their joy", ta: "குடும்பத்தினருடன் இணைந்து தங்களின் இன்ப விழாவில் பங்கேற்க அன்புடன் அழைக்கிறார்கள்" },
} as const

const DEEPAM_THEME_CONFIG: V2ThemeConfig = {
  id: "thamira",
  name: { en: "DEEPAM", ta: "தீபம்" },
  subtitle: { en: "The Golden Lamp Ceremony", ta: "குத்துவிளக்குத் திருவிழா" },
  mood: "Antique brass, warm flame gold, deep brown, charcoal and candlelit ivory",
  palette: {
    ground: DEEPAM_PALETTE.charcoal,
    surface: DEEPAM_PALETTE.surface,
    wash: DEEPAM_PALETTE.wash,
    ink: DEEPAM_PALETTE.ink,
    muted: DEEPAM_PALETTE.muted,
    accent: DEEPAM_PALETTE.antiqueBrass,
    accentSoft: "rgba(197, 155, 78, 0.28)",
    onAccent: "#18100B",
    metallic: DEEPAM_PALETTE.brassHighlight,
    border: DEEPAM_PALETTE.border,
    scene: {
      primary: "#C59B4E",
      secondary: "#1C120D",
      rim: "#E4BE74",
      atmosphere: "#0B0806",
      mote: "#F2A83B",
    },
  },
  lighting: LIGHTING_PRESETS.heritageLamp,
  material: MATERIAL_PRESETS.antiqueBrass,
  camera: CAMERA_PRESETS.heritageApproach,
  typography: createTypographyConfig(false, false),
  shadows: {
    groundOpacity: 0.42,
    groundColor: "#060403",
    cardShadow: "0 36px 84px -22px rgba(6, 4, 3, 0.78), 0 0 48px -12px rgba(242, 168, 59, 0.16)",
    textHalo: "0 1px 12px rgba(250, 243, 228, 0.4)",
  },
  background: {
    cssGradient: "linear-gradient(180deg, #160F0B 0%, #0B0806 58%, #070504 100%)",
    atmosphereRadial: "radial-gradient(60% 50% at 32% 48%, rgba(212, 140, 48, 0.18), transparent 76%)",
    vignetteOpacity: 0.34,
    webglClearColor: "#0B0806",
    webglClearAlpha: 0,
  },
  transition: DEFAULT_V2_TRANSITION,
  easing: { cameraCurve: "silk", motionEase: [0.22, 1, 0.36, 1] },
}

class WebGLBoundary extends Component<{ onError: () => void; children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onError()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

function SoundGlyph({ muted }: { muted: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" />
      {muted ? <path d="m16 9.5 5 5m0-5-5 5" /> : <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" />}
    </svg>
  )
}

/** Restrained antique-brass double hairline border with delicate arch shoulder corners. */
function DeepamOrnamentalBorder({ draw }: { draw: number }) {
  const perimeter = 2200
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 460 590"
      className="pointer-events-none absolute inset-0 h-full w-full p-3.5 sm:p-4"
      preserveAspectRatio="none"
      style={{ opacity: Math.min(0.92, draw * 1.1) }}
    >
      <rect
        x="2"
        y="2"
        width="456"
        height="586"
        rx="8"
        fill="none"
        stroke={DEEPAM_PALETTE.antiqueBrass}
        strokeWidth="1.15"
        strokeDasharray={perimeter}
        strokeDashoffset={perimeter * (1 - draw)}
        opacity="0.72"
      />
      <rect
        x="10"
        y="10"
        width="440"
        height="570"
        rx="4"
        fill="none"
        stroke={DEEPAM_PALETTE.antiqueBrass}
        strokeWidth="0.65"
        strokeDasharray={perimeter}
        strokeDashoffset={perimeter * (1 - draw)}
        opacity="0.45"
      />
    </svg>
  )
}

function CanvasSetup({ onFirstFrame, onContextLost }: { onFirstFrame: () => void; onContextLost: () => void }) {
  const gl = useThree((s) => s.gl)
  const size = useThree((s) => s.size)
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const reported = useRef(false)
  const quality = useMemo(() => detectV2Quality(), [])

  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping
    gl.toneMappingExposure = 1.04
    const canvas = gl.domElement
    const lost = (e: Event) => {
      e.preventDefault()
      onContextLost()
    }
    canvas.addEventListener("webglcontextlost", lost)
    return () => canvas.removeEventListener("webglcontextlost", lost)
  }, [gl, onContextLost])

  useEffect(() => {
    const framing = computeResponsiveFraming(size.width, size.height, DEEPAM_THEME_CONFIG.camera, quality)
    camera.fov = framing.fov
    camera.updateProjectionMatrix()
    if (!reported.current) {
      reported.current = true
      onFirstFrame()
    }
  }, [camera, size.width, size.height, quality, onFirstFrame])

  return null
}

/**
 * DEEPAM — The Golden Lamp Ceremony (18-second automatic cinematic wedding invitation film).
 */
export function DeepamFilm({
  invite,
  lang,
  sample = false,
  size,
  still = false,
  art,
  share,
  onReady,
}: CinematicSceneProps) {
  const prefersReduced = !!useReducedMotion()
  const skipFilm = !!size || still || prefersReduced

  const [webglOk, setWebglOk] = useState(() => !skipFilm && canUseWebGLV2())
  const [canvasReady, setCanvasReady] = useState(false)
  const [muted, setMuted] = useState(true)
  const [sheet, setSheet] = useState<V2SheetKind>(null)

  const devSeek = useMemo(() => {
    if (!import.meta.env.DEV || typeof window === "undefined") return null
    const raw = new URLSearchParams(window.location.search).get("t")
    if (raw === null) return null
    const n = Number(raw)
    return Number.isFinite(n) ? Math.max(0, Math.min(DEEPAM_DURATION, n)) : null
  }, [])

  const timeRef = useRef(devSeek ?? 0)
  const audio = useMemo(() => new DeepamAudio(), [])
  const [tl, setTl] = useState<DeepamTimelineState>(() => evaluateDeepamTimeline(timeRef.current))
  const [playNonce, setPlayNonce] = useState(0)

  useEffect(() => {
    let live = true
    void ensureFonts(["Cormorant Garamond", "Noto Serif Tamil", "Hind Madurai", "Inter"]).then(() => {
      if (live) onReady?.()
    })
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => () => audio.dispose(), [audio])

  useEffect(() => {
    if (skipFilm || !webglOk) {
      timeRef.current = DEEPAM_DURATION
      setTl(evaluateDeepamTimeline(DEEPAM_DURATION))
      return
    }
    if (devSeek !== null) {
      timeRef.current = devSeek
      setTl(evaluateDeepamTimeline(devSeek))
      return
    }

    let raf = 0
    let last = performance.now()
    let lastUi = 0

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      if (timeRef.current < DEEPAM_DURATION) {
        timeRef.current = Math.min(DEEPAM_DURATION, timeRef.current + dt)
        audio.update(timeRef.current)
        if (timeRef.current >= DEEPAM_DURATION) {
          audio.fadeDown()
        }
      }
      if (now - lastUi > 32 || timeRef.current >= DEEPAM_DURATION) {
        lastUi = now
        setTl(evaluateDeepamTimeline(timeRef.current))
      }
      if (timeRef.current < DEEPAM_DURATION) {
        raf = requestAnimationFrame(step)
      }
    }

    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [skipFilm, webglOk, devSeek, playNonce, audio])

  const handleReplay = useCallback(() => {
    timeRef.current = 0
    audio.reset(0)
    setSheet(null)
    setTl(evaluateDeepamTimeline(0))
    setPlayNonce((n) => n + 1)
  }, [audio])

  const toggleSound = useCallback(() => {
    setMuted((prev) => {
      const next = !prev
      audio.setMuted(next)
      if (!next) audio.reset(timeRef.current)
      return next
    })
  }, [audio])

  if (still || size) {
    return (
      <div
        lang={lang}
        className="relative flex flex-col items-center justify-center overflow-hidden px-4 py-6"
        style={{
          width: size ? size.w : "100%",
          height: size ? size.h : "100svh",
          background: DEEPAM_THEME_CONFIG.background.cssGradient,
          color: DEEPAM_PALETTE.ink,
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: DEEPAM_THEME_CONFIG.background.atmosphereRadial }}
        />
        <div className="relative z-10 w-full max-w-[500px]">
          <V2ReadingSurface
            config={DEEPAM_THEME_CONFIG}
            invite={invite}
            lang={lang}
            handoffProgress={1}
            still={still}
            reducedMotion
          />
        </div>
      </div>
    )
  }

  const activeLang: Lang = lang
  const names = activeLang === "ta" ? invite.ta : invite.en
  const otherLang: Lang = activeLang === "ta" ? "en" : "ta"
  const otherNames = otherLang === "ta" ? invite.ta : invite.en
  const displayFont =
    activeLang === "ta"
      ? "'Noto Serif Tamil', 'Cormorant Garamond', serif"
      : "'Cormorant Garamond', Georgia, serif"
  const familyLine = invite.parents?.[activeLang]?.trim()
  const dp = dateParts(invite.date, activeLang)
  const muhurthamTime = invite.time ? timeLabel(invite.time, activeLang) : ""
  const venue = invite.venue
  const address = invite.address
  const premium = isPremium(invite.theme)
  const pic = premium ? art || invite.caricature || coupleUrl(DEEPAM_PALETTE.antiqueBrass) : undefined
  const qualityTier = detectV2Quality()
  const sceneQuality: "high" | "balanced" = qualityTier === "high" ? "high" : "balanced"
  const dprMax = qualityTier === "high" ? 2 : 1.5

  const showReducedFallback = prefersReduced || !webglOk

  if (showReducedFallback) {
    return (
      <div
        lang={lang}
        className="relative isolate min-h-[100svh] w-full overflow-x-clip px-4 pt-20 pb-24"
        style={{ background: DEEPAM_THEME_CONFIG.background.cssGradient, color: DEEPAM_PALETTE.ink }}
      >
        <header className="fixed inset-x-0 top-0 z-30 flex items-center justify-between px-4 pt-[calc(env(safe-area-inset-top)+14px)]">
          <div>
            {sample && (
              <span
                className="rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em]"
                style={{
                  borderColor: "rgba(197, 155, 78, 0.34)",
                  background: "rgba(18, 12, 9, 0.72)",
                  color: DEEPAM_PALETTE.ivory,
                }}
              >
                {copy.sample[activeLang]}
              </span>
            )}
          </div>
          <LangToggle dark />
        </header>
        <div className="relative z-10 mx-auto max-w-[460px]">
          <V2ReadingSurface config={DEEPAM_THEME_CONFIG} invite={invite} lang={lang} handoffProgress={1} reducedMotion />
        </div>
        <V2BottomDock config={DEEPAM_THEME_CONFIG} invite={invite} lang={lang} settled share={share} onOpenSheet={setSheet} />
        <V2Sheets config={DEEPAM_THEME_CONFIG} invite={invite} lang={lang} sheet={sheet} share={share} onClose={() => setSheet(null)} />
      </div>
    )
  }

  return (
    <div
      lang={lang}
      className="relative h-[100svh] w-full overflow-hidden select-none"
      style={{
        background: DEEPAM_THEME_CONFIG.background.cssGradient,
        color: DEEPAM_PALETTE.ink,
      }}
    >
      {/* Interactive 3D Kuthu Vilakku & Live Flame Layer */}
      {!showReducedFallback && (
        <WebGLBoundary onError={() => setWebglOk(false)}>
          <div className="absolute inset-0 z-0">
            <Canvas
              dpr={[1, dprMax]}
              camera={{ position: [0.32, 0.56, 1.42], fov: 44, near: 0.08, far: 24 }}
              gl={{ antialias: true, powerPreference: "high-performance", alpha: false }}
            >
              <CanvasSetup onFirstFrame={() => setCanvasReady(true)} onContextLost={() => setWebglOk(false)} />
              <Suspense fallback={null}>
                <DeepamScene timeRef={timeRef} quality={sceneQuality} />
              </Suspense>
            </Canvas>
          </div>
        </WebGLBoundary>
      )}

      {/* Fallback or Reduced-Motion Static Ceremony Backdrop */}
      {(showReducedFallback || !canvasReady) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1]"
          style={{ background: DEEPAM_THEME_CONFIG.background.cssGradient }}
        />
      )}

      {/* Subtle Low-Key Vignette & Warm Flame Diffusion */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[8]"
        style={{
          background:
            "radial-gradient(66% 58% at 32% 48%, transparent 40%, rgba(7, 5, 4, 0.52) 100%)",
        }}
      />

      {/* Top Navigation & Playback Utility Strip */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between px-4 py-3.5 sm:px-6 sm:py-4">
        <div className="pointer-events-auto flex items-center gap-2">
          {sample && (
            <span
              className="hidden rounded-full px-3 py-1 text-[10px] font-medium uppercase tracking-[0.24em] backdrop-blur-md sm:inline-flex"
              style={{
                background: "rgba(18, 12, 9, 0.72)",
                border: "1px solid rgba(197, 155, 78, 0.34)",
                color: DEEPAM_PALETTE.ivory,
              }}
            >
              {copy.sample[activeLang]}
            </span>
          )}
          {!showReducedFallback && (
            <>
              <button
                type="button"
                onClick={toggleSound}
                aria-label={muted ? copy.unmute[activeLang] : copy.mute[activeLang]}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium backdrop-blur-md transition-colors hover:opacity-90"
                style={{
                  background: "rgba(18, 12, 9, 0.74)",
                  border: "1px solid rgba(197, 155, 78, 0.34)",
                  color: DEEPAM_PALETTE.ivory,
                }}
              >
                <SoundGlyph muted={muted} />
                <span>{muted ? copy.unmute[activeLang] : copy.mute[activeLang]}</span>
              </button>
              <button
                type="button"
                onClick={handleReplay}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium backdrop-blur-md transition-colors hover:opacity-90"
                style={{
                  background: "rgba(18, 12, 9, 0.74)",
                  border: "1px solid rgba(197, 155, 78, 0.34)",
                  color: DEEPAM_PALETTE.ivory,
                }}
              >
                <Icon name="clock" size={13} />
                <span>{copy.replay[activeLang]}</span>
              </button>
            </>
          )}
        </div>

        <div className="pointer-events-auto">
          <LangToggle dark />
        </div>
      </header>

      {/* Scene 3–5 Ivory Invitation Surface Illuminated from Left by the Kuthu Vilakku Flame */}
      {tl.cardReveal > 0.01 && (
        <main
          className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-end px-4 pb-[148px] pt-16 sm:justify-center sm:px-6 sm:pb-24 sm:pt-14 md:items-end md:pr-[7vw] lg:pr-[10vw]"
        >
          <section
            aria-label="Wedding Invitation"
            className="relative w-full max-w-[356px] overflow-hidden rounded-xl px-6 py-5 text-center sm:max-w-[465px] sm:px-10 sm:py-10"
            style={{
              opacity: Math.min(1, tl.cardReveal * 1.15),
              transform: `translate3d(${mix(-18, 0, tl.cardReveal).toFixed(1)}px, ${mix(10, 0, tl.cardReveal).toFixed(1)}px, 0)`,
              background:
                "linear-gradient(155deg, #FCF7EC 0%, #F7EEDB 54%, #EDE0C7 100%)",
              boxShadow: DEEPAM_THEME_CONFIG.shadows.cardShadow,
              border: "1px solid rgba(197, 155, 78, 0.38)",
              clipPath: `inset(0 ${Math.max(0, (1 - tl.lightSweep) * 100).toFixed(1)}% 0 0 round 12px)`,
            }}
          >
            {/* Moving warm flame light sheen travelling left-to-right across the ivory paper */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(85% 95% at ${(tl.lightSweep * 100 - 15).toFixed(1)}% 42%, rgba(255, 210, 130, 0.36), transparent 68%)`,
                opacity: 0.45 + 0.55 * (1 - tl.finaleReveal * 0.4),
              }}
            />

            <DeepamOrnamentalBorder draw={tl.borderDraw} />

            {/* Crisp Dynamic EN + தமிழ் Typography */}
            <div className="relative z-10 flex flex-col items-center">
              {invite.tradition && invite.tradition !== "none" && (
                <div
                  className="mb-1.5 flex justify-center"
                  style={{ opacity: Math.min(1, tl.namesReveal * 1.15) }}
                >
                  <Invocation
                    tradition={invite.tradition}
                    lang={activeLang}
                    color={DEEPAM_PALETTE.brassInk}
                    muted={DEEPAM_PALETTE.muted}
                    serif={displayFont}
                  />
                </div>
              )}

              {familyLine && (
                <p
                  className="max-w-[330px] text-[10px] font-medium uppercase tracking-[0.2em] sm:text-[11px]"
                  style={{
                    color: DEEPAM_PALETTE.muted,
                    opacity: tl.namesReveal,
                  }}
                >
                  {familyLine}
                </p>
              )}

              {pic && (
                <img
                  src={pic}
                  alt={activeLang === "ta" ? "மணமக்கள்" : "The couple"}
                  className="mt-2 h-11 w-11 rounded-full object-cover object-top sm:mt-2.5 sm:h-12 sm:w-12"
                  style={{
                    border: "1px solid rgba(197, 155, 78, 0.52)",
                    opacity: tl.namesReveal,
                  }}
                />
              )}

              {/* Scene 3: Couple names emerging in gold/antique-bronze editorial typography */}
              <div
                className="mt-2.5 flex flex-col items-center sm:mt-3"
                style={{
                  opacity: tl.namesReveal,
                  transform: `translate3d(0, ${mix(10, 0, tl.namesReveal).toFixed(1)}px, 0)`,
                }}
              >
                <h1
                  className="text-[clamp(2rem,6vw,3.15rem)] font-medium leading-[1.03] tracking-[0.015em]"
                  style={{
                    fontFamily: displayFont,
                    fontStyle: activeLang === "ta" ? "normal" : "italic",
                    color: DEEPAM_PALETTE.brassInk,
                  }}
                >
                  {names[0]}
                </h1>

                <span
                  className="my-1 flex items-center gap-2.5 text-[10px] font-semibold uppercase tracking-[0.34em]"
                  style={{ color: DEEPAM_PALETTE.antiqueBrass }}
                >
                  <span className="h-px w-6 bg-[#C59B4E]/55" />
                  {copy.weds[activeLang]}
                  <span className="h-px w-6 bg-[#C59B4E]/55" />
                </span>

                <p
                  className="text-[clamp(2rem,6vw,3.15rem)] font-medium leading-[1.03] tracking-[0.015em]"
                  style={{
                    fontFamily: displayFont,
                    fontStyle: activeLang === "ta" ? "normal" : "italic",
                    color: DEEPAM_PALETTE.brassInk,
                  }}
                >
                  {names[1]}
                </p>

                <p
                  className="mt-1.5 text-[11px] tracking-[0.16em]"
                  style={{
                    color: DEEPAM_PALETTE.muted,
                    fontFamily:
                      otherLang === "ta"
                        ? "'Noto Serif Tamil', serif"
                        : "'Cormorant Garamond', serif",
                  }}
                >
                  {otherNames[0]} &amp; {otherNames[1]}
                </p>
              </div>

              {/* Scene 4: Date, Muhurtham, family wording & venue on steady warm ivory */}
              <div
                className="mt-4 flex flex-col items-center sm:mt-5"
                style={{
                  opacity: tl.detailsReveal,
                  transform: `translate3d(0, ${mix(10, 0, tl.detailsReveal).toFixed(1)}px, 0)`,
                }}
              >
                <div className="mb-3 h-px w-24 bg-gradient-to-r from-transparent via-[#C59B4E]/60 to-transparent" />

                <p
                  className="mb-2 max-w-[300px] text-[11.5px] leading-relaxed sm:text-[12.5px]"
                  style={{ color: DEEPAM_PALETTE.muted }}
                >
                  {copy.inviteLine[activeLang]}
                </p>

                <p
                  className="text-[16px] font-semibold tracking-[0.02em] sm:text-[19px]"
                  style={{
                    fontFamily:
                      activeLang === "ta"
                        ? "'Noto Serif Tamil', serif"
                        : "'Cormorant Garamond', Georgia, serif",
                    color: DEEPAM_PALETTE.ink,
                  }}
                >
                  {dp.weekday}, {dp.day} {dp.month} {dp.year}
                </p>

                {muhurthamTime && (
                  <p
                    className="mt-1 text-[10.5px] font-semibold uppercase tracking-[0.24em]"
                    style={{ color: DEEPAM_PALETTE.brassInk }}
                  >
                    {copy.muhurtham[activeLang]} · {muhurthamTime}
                  </p>
                )}

                <div className="mt-3 flex flex-col items-center">
                  <p
                    className="text-[14px] font-semibold sm:text-[16px]"
                    style={{
                      fontFamily:
                        activeLang === "ta"
                          ? "'Noto Serif Tamil', serif"
                          : "'Cormorant Garamond', Georgia, serif",
                      fontStyle: activeLang === "ta" ? "normal" : "italic",
                      color: DEEPAM_PALETTE.ink,
                    }}
                  >
                    {venue}
                  </p>
                  {address && (
                    <p
                      className="mt-0.5 max-w-[290px] text-[11px] leading-snug"
                      style={{ color: DEEPAM_PALETTE.muted }}
                    >
                      {address}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* Quiet Bottom Film Timeline Progress Bar */}
      {!showReducedFallback && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[2px] bg-[#FAF3E4]/10"
        >
          <div
            className="h-full transition-[width] duration-75"
            style={{
              width: `${(tl.progress * 100).toFixed(1)}%`,
              background: "linear-gradient(90deg, #8D6324, #E4BE74)",
            }}
          />
        </div>
      )}

      {/* Scene 5: Action Dock & Modal Sheets */}
      <V2BottomDock
        config={DEEPAM_THEME_CONFIG}
        invite={invite}
        lang={lang}
        settled={tl.dockReveal > 0.25 || showReducedFallback}
        share={share}
        onOpenSheet={setSheet}
      />

      <V2Sheets
        config={DEEPAM_THEME_CONFIG}
        invite={invite}
        lang={lang}
        sheet={sheet}
        share={share}
        onClose={() => setSheet(null)}
      />
    </div>
  )
}
