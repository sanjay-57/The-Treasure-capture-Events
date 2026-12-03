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
import { NilavuAudio } from "./nilavu/audio"
import { evaluateNilavuTimeline, NILAVU_DURATION, NILAVU_PALETTE, type NilavuTimelineState } from "./nilavu/story"
import type { CinematicSceneProps } from "./types"

const NilavuScene = lazy(() =>
  import("./nilavu/NilavuScene").then((m) => ({ default: m.NilavuScene })),
)

const copy = {
  sample: { en: "Sample invite", ta: "மாதிரி அழைப்பிதழ்" },
  replay: { en: "Replay film", ta: "மீண்டும் காண்க" },
  mute: { en: "Mute", ta: "ஒலியை நிறுத்து" },
  unmute: { en: "Sound", ta: "ஒலி" },
  weds: { en: "weds", ta: "திருமணம்" },
  muhurtham: { en: "Muhurtham", ta: "முகூர்த்தம்" },
  inviteLine: {
    en: "Together with their families, invite you to share in their joy",
    ta: "குடும்பத்தினருடன் இணைந்து தங்களின் இன்ப விழாவில் பங்கேற்க அன்புடன் அழைக்கிறார்கள்",
  },
} as const

const NILAVU_THEME_CONFIG: V2ThemeConfig = {
  id: "celeste",
  name: { en: "NILAVU", ta: "நிலவு" },
  subtitle: { en: "The Moonlit Jasmine Invitation", ta: "நிலா மல்லிகைத் தோட்டம்" },
  mood: "Midnight navy, silver, ivory, muted champagne and deep botanical green",
  palette: {
    ground: NILAVU_PALETTE.midnightNavy,
    surface: NILAVU_PALETTE.surface,
    wash: NILAVU_PALETTE.wash,
    ink: NILAVU_PALETTE.ivory,
    muted: NILAVU_PALETTE.muted,
    accent: NILAVU_PALETTE.champagne,
    accentSoft: "rgba(216, 199, 166, 0.28)",
    onAccent: "#070E1B",
    metallic: NILAVU_PALETTE.moonSilver,
    border: NILAVU_PALETTE.champagneBorder,
    scene: {
      primary: "#0D271E",
      secondary: "#0D1B30",
      rim: "#DCE5F2",
      atmosphere: "#070E1B",
      mote: "#DCE5F2",
    },
  },
  lighting: LIGHTING_PRESETS.midnightSilver,
  material: MATERIAL_PRESETS.celestialGlass,
  camera: CAMERA_PRESETS.heritageApproach,
  typography: createTypographyConfig(true, true),
  shadows: {
    groundOpacity: 0.42,
    groundColor: "#040811",
    cardShadow: "0 34px 80px -22px rgba(4, 8, 17, 0.78), 0 0 46px -14px rgba(220, 229, 242, 0.14)",
    textHalo: "0 2px 24px rgba(4, 9, 19, 0.85)",
  },
  background: {
    cssGradient: "linear-gradient(180deg, #0D1B30 0%, #070E1B 58%, #040811 100%)",
    atmosphereRadial: "radial-gradient(64% 48% at 50% 24%, rgba(204, 219, 240, 0.16), transparent 76%)",
    vignetteOpacity: 0.28,
    webglClearColor: "#070E1B",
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

/** Delicate moonlit silver & champagne double hairline border closing around the card. */
function NilavuMoonBorder({ draw }: { draw: number }) {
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
        rx="10"
        fill="none"
        stroke={NILAVU_PALETTE.moonSilver}
        strokeWidth="1.05"
        strokeDasharray={perimeter}
        strokeDashoffset={perimeter * (1 - draw)}
        opacity="0.54"
      />
      <rect
        x="10"
        y="10"
        width="440"
        height="570"
        rx="6"
        fill="none"
        stroke={NILAVU_PALETTE.champagne}
        strokeWidth="0.65"
        strokeDasharray={perimeter}
        strokeDashoffset={perimeter * (1 - draw)}
        opacity="0.38"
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
    gl.toneMappingExposure = 1.05
    const canvas = gl.domElement
    const lost = (e: Event) => {
      e.preventDefault()
      onContextLost()
    }
    canvas.addEventListener("webglcontextlost", lost)
    return () => canvas.removeEventListener("webglcontextlost", lost)
  }, [gl, onContextLost])

  useEffect(() => {
    const framing = computeResponsiveFraming(size.width, size.height, NILAVU_THEME_CONFIG.camera, quality)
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
 * NILAVU — The Moonlit Jasmine Invitation (20-second automatic cinematic film).
 */
export function NilavuFilm({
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
    return Number.isFinite(n) ? Math.max(0, Math.min(NILAVU_DURATION, n)) : null
  }, [])

  const timeRef = useRef(devSeek ?? 0)
  const audio = useMemo(() => new NilavuAudio(), [])
  const [tl, setTl] = useState<NilavuTimelineState>(() => evaluateNilavuTimeline(timeRef.current))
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
      timeRef.current = NILAVU_DURATION
      setTl(evaluateNilavuTimeline(NILAVU_DURATION))
      return
    }
    if (devSeek !== null) {
      timeRef.current = devSeek
      setTl(evaluateNilavuTimeline(devSeek))
      return
    }

    let raf = 0
    let last = performance.now()
    let lastUi = 0

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      if (timeRef.current < NILAVU_DURATION) {
        timeRef.current = Math.min(NILAVU_DURATION, timeRef.current + dt)
        audio.update(timeRef.current)
        if (timeRef.current >= NILAVU_DURATION) {
          audio.fadeDown()
        }
      }
      if (now - lastUi > 32 || timeRef.current >= NILAVU_DURATION) {
        lastUi = now
        setTl(evaluateNilavuTimeline(timeRef.current))
      }
      if (timeRef.current < NILAVU_DURATION) {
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
    setTl(evaluateNilavuTimeline(0))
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
  const premium = isPremium(invite.theme)
  const pic = premium ? art || invite.caricature || coupleUrl(NILAVU_PALETTE.champagne) : undefined
  const qualityTier = detectV2Quality()
  const sceneQuality: "high" | "balanced" = qualityTier === "high" ? "high" : "balanced"
  const dprMax = qualityTier === "high" ? 2 : 1.5

  if (still || size) {
    return (
      <div
        lang={lang}
        className="relative flex flex-col items-center justify-center overflow-hidden px-4 py-6"
        style={{
          width: size ? size.w : "100%",
          height: size ? size.h : "100svh",
          background: NILAVU_THEME_CONFIG.background.cssGradient,
          color: NILAVU_PALETTE.ivory,
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: NILAVU_THEME_CONFIG.background.atmosphereRadial }}
        />
        <div className="relative z-10 w-full max-w-[460px]">
          <V2ReadingSurface
            config={NILAVU_THEME_CONFIG}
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

  if (prefersReduced || !webglOk) {
    return (
      <div
        lang={lang}
        className="relative isolate min-h-[100svh] w-full overflow-x-clip px-4 pt-20 pb-24"
        style={{ background: NILAVU_THEME_CONFIG.background.cssGradient, color: NILAVU_PALETTE.ivory }}
      >
        <header className="fixed inset-x-0 top-0 z-30 flex items-center justify-between px-4 pt-[calc(env(safe-area-inset-top)+14px)]">
          <div>
            {sample && (
              <span
                className="rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em]"
                style={{
                  borderColor: NILAVU_PALETTE.border,
                  background: "rgba(9, 18, 33, 0.72)",
                  color: NILAVU_PALETTE.moonSilver,
                }}
              >
                {copy.sample[activeLang]}
              </span>
            )}
          </div>
          <LangToggle dark />
        </header>
        <div className="relative z-10 mx-auto max-w-[460px]">
          <V2ReadingSurface config={NILAVU_THEME_CONFIG} invite={invite} lang={lang} handoffProgress={1} reducedMotion />
        </div>
        <V2BottomDock config={NILAVU_THEME_CONFIG} invite={invite} lang={lang} settled share={share} onOpenSheet={setSheet} />
        <V2Sheets config={NILAVU_THEME_CONFIG} invite={invite} lang={lang} sheet={sheet} share={share} onClose={() => setSheet(null)} />
      </div>
    )
  }

  return (
    <div
      lang={lang}
      className="relative h-[100svh] w-full overflow-hidden select-none"
      style={{
        background: NILAVU_THEME_CONFIG.background.cssGradient,
        color: NILAVU_PALETTE.ivory,
      }}
    >
      {/* Interactive 3D Moonlit Jasmine Garden Layer */}
      <WebGLBoundary onError={() => setWebglOk(false)}>
        <div className="absolute inset-0 z-0">
          <Canvas
            dpr={[1, dprMax]}
            camera={{ position: [0, 0.32, 5.4], fov: 44, near: 0.08, far: 26 }}
            gl={{ antialias: true, powerPreference: "high-performance", alpha: false }}
          >
            <CanvasSetup onFirstFrame={() => setCanvasReady(true)} onContextLost={() => setWebglOk(false)} />
            <Suspense fallback={null}>
              <NilavuScene timeRef={timeRef} quality={sceneQuality} />
            </Suspense>
          </Canvas>
        </div>
      </WebGLBoundary>

      {!canvasReady && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1]"
          style={{ background: NILAVU_THEME_CONFIG.background.cssGradient }}
        />
      )}

      {/* Subtle Peripheral Night Vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[8]"
        style={{
          background: "radial-gradient(70% 62% at 50% 42%, transparent 44%, rgba(4, 8, 17, 0.56) 100%)",
        }}
      />

      {/* Top Navigation & Playback Utility Controls */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between px-4 py-3.5 sm:px-6 sm:py-4">
        <div className="pointer-events-auto flex items-center gap-2">
          {sample && (
            <span
              className="hidden rounded-full px-3 py-1 text-[10px] font-medium uppercase tracking-[0.24em] backdrop-blur-md sm:inline-flex"
              style={{
                background: "rgba(9, 18, 33, 0.74)",
                border: "1px solid rgba(220, 229, 242, 0.30)",
                color: NILAVU_PALETTE.moonSilver,
              }}
            >
              {copy.sample[activeLang]}
            </span>
          )}
          <button
            type="button"
            onClick={toggleSound}
            aria-label={muted ? copy.unmute[activeLang] : copy.mute[activeLang]}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium backdrop-blur-md transition-colors hover:opacity-90"
            style={{
              background: "rgba(9, 18, 33, 0.76)",
              border: "1px solid rgba(220, 229, 242, 0.30)",
              color: NILAVU_PALETTE.moonSilver,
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
              background: "rgba(9, 18, 33, 0.76)",
              border: "1px solid rgba(220, 229, 242, 0.30)",
              color: NILAVU_PALETTE.moonSilver,
            }}
          >
            <Icon name="clock" size={13} />
            <span>{copy.replay[activeLang]}</span>
          </button>
        </div>

        <div className="pointer-events-auto">
          <LangToggle dark />
        </div>
      </header>

      {/* Scene 3–5 Moonlit Invitation Sanctuary Emerging Out of the Full Moon */}
      {tl.cardReveal > 0.01 && (
        <main className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center px-4 pb-[136px] pt-16 sm:px-6 sm:pb-24 sm:pt-14">
          {/* Radiant silver lunar corona halo visible softly crowning behind the emerging invite */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-[43%] -z-10 h-[360px] w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-full sm:h-[520px] sm:w-[520px]"
            style={{
              opacity: mix(0.85, 0.42, tl.finaleSettle) * Math.min(1, tl.cardReveal * 1.6),
              transform: `translate(-50%, -50%) scale(${mix(0.45, 1.12, tl.cardReveal).toFixed(3)})`,
              background:
                "radial-gradient(circle, rgba(238,243,252,0.52) 0%, rgba(220,229,242,0.22) 42%, transparent 72%)",
            }}
          />

          <section
            aria-label="Wedding Invitation"
            className="relative w-full max-w-[356px] overflow-hidden rounded-xl px-6 py-6 text-center backdrop-blur-[10px] sm:max-w-[465px] sm:px-10 sm:py-10"
            style={{
              opacity: Math.min(1, tl.cardReveal * 1.18),
              transform: `scale(${mix(0.62, 1, tl.cardReveal).toFixed(3)})`,
              background: `linear-gradient(165deg, rgba(12, 24, 44, ${mix(0.28, 0.78, tl.cardReveal).toFixed(2)}) 0%, rgba(8, 16, 30, ${mix(0.34, 0.85, tl.cardReveal).toFixed(2)}) 55%, rgba(6, 12, 23, ${mix(0.38, 0.89, tl.cardReveal).toFixed(2)}) 100%)`,
              boxShadow: `${NILAVU_THEME_CONFIG.shadows.cardShadow}, 0 0 ${Math.round(mix(90, 26, tl.cardReveal))}px rgba(220, 232, 248, ${mix(0.45, 0.12, tl.cardReveal).toFixed(2)})`,
              border: `1px solid rgba(220, 229, 242, ${mix(0.55, 0.28, tl.cardReveal).toFixed(2)})`,
            }}
          >
            {/* Soft Silver Moonbeam Wash Grazing Top Rim of Invitation */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "radial-gradient(88% 65% at 50% 0%, rgba(220, 229, 242, 0.14), transparent 72%)",
              }}
            />

            <NilavuMoonBorder draw={tl.borderDraw} />

            <div className="relative z-10 flex flex-col items-center">
              {invite.tradition && invite.tradition !== "none" && (
                <div
                  className="mb-1.5 flex justify-center"
                  style={{ opacity: Math.min(1, tl.namesReveal * 1.15) }}
                >
                  <Invocation
                    tradition={invite.tradition}
                    lang={activeLang}
                    color={NILAVU_PALETTE.champagne}
                    muted={NILAVU_PALETTE.muted}
                    serif={displayFont}
                  />
                </div>
              )}

              {familyLine && (
                <p
                  className="max-w-[330px] text-[10px] font-medium uppercase tracking-[0.2em] sm:text-[11px]"
                  style={{ color: NILAVU_PALETTE.muted, opacity: tl.namesReveal }}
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
                    border: "1px solid rgba(220, 229, 242, 0.45)",
                    opacity: tl.namesReveal,
                  }}
                />
              )}

              {/* Scene 3: Couple names emerging in muted champagne / moonlight silver typography */}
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
                    color: NILAVU_PALETTE.ivory,
                    textShadow: NILAVU_THEME_CONFIG.shadows.textHalo,
                  }}
                >
                  {names[0]}
                </h1>

                <span
                  className="my-1 flex items-center gap-2.5 text-[10px] font-medium uppercase tracking-[0.34em]"
                  style={{ color: NILAVU_PALETTE.champagne }}
                >
                  <span className="h-px w-6 bg-[#DCE5F2]/45" />
                  {copy.weds[activeLang]}
                  <span className="h-px w-6 bg-[#DCE5F2]/45" />
                </span>

                <p
                  className="text-[clamp(2rem,6vw,3.15rem)] font-medium leading-[1.03] tracking-[0.015em]"
                  style={{
                    fontFamily: displayFont,
                    fontStyle: activeLang === "ta" ? "normal" : "italic",
                    color: NILAVU_PALETTE.ivory,
                    textShadow: NILAVU_THEME_CONFIG.shadows.textHalo,
                  }}
                >
                  {names[1]}
                </p>

                <p
                  className="mt-1.5 text-[11px] tracking-[0.16em]"
                  style={{
                    color: NILAVU_PALETTE.muted,
                    fontFamily:
                      otherLang === "ta"
                        ? "'Noto Serif Tamil', serif"
                        : "'Cormorant Garamond', serif",
                  }}
                >
                  {otherNames[0]} &amp; {otherNames[1]}
                </p>
              </div>

              {/* Scene 4: Event Details with Delicate Dividers */}
              <div
                className="mt-4 flex flex-col items-center sm:mt-5"
                style={{
                  opacity: tl.detailsReveal,
                  transform: `translate3d(0, ${mix(10, 0, tl.detailsReveal).toFixed(1)}px, 0)`,
                }}
              >
                <div className="mb-3 h-px w-24 bg-gradient-to-r from-transparent via-[#DCE5F2]/55 to-transparent" />

                <p
                  className="mb-2 max-w-[300px] text-[11.5px] leading-relaxed sm:text-[12.5px]"
                  style={{ color: NILAVU_PALETTE.muted }}
                >
                  {copy.inviteLine[activeLang]}
                </p>

                <p
                  className="text-[16px] font-semibold tracking-[0.02em] sm:text-[19px]"
                  style={{ fontFamily: displayFont, color: NILAVU_PALETTE.ivory }}
                >
                  {dp.weekday}, {dp.day} {dp.month} {dp.year}
                </p>

                {muhurthamTime && (
                  <p
                    className="mt-1 text-[10.5px] font-semibold uppercase tracking-[0.24em]"
                    style={{ color: NILAVU_PALETTE.champagne }}
                  >
                    {copy.muhurtham[activeLang]} · {muhurthamTime}
                  </p>
                )}

                <div className="mt-3 flex flex-col items-center">
                  <p
                    className="text-[14px] font-semibold sm:text-[16px]"
                    style={{
                      fontFamily: displayFont,
                      fontStyle: activeLang === "ta" ? "normal" : "italic",
                      color: NILAVU_PALETTE.ivory,
                    }}
                  >
                    {invite.venue}
                  </p>
                  {invite.address && (
                    <p
                      className="mt-0.5 max-w-[290px] text-[11px] leading-snug"
                      style={{ color: NILAVU_PALETTE.muted }}
                    >
                      {invite.address}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* Quiet Bottom Film Timeline Progress Bar */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[2px] bg-[#FAF6EE]/10">
        <div
          className="h-full transition-[width] duration-75"
          style={{
            width: `${(tl.progress * 100).toFixed(1)}%`,
            background: "linear-gradient(90deg, #9BB0CF, #DCE5F2)",
          }}
        />
      </div>

      {/* Scene 5: Action Dock & Modal Sheets */}
      <V2BottomDock
        config={NILAVU_THEME_CONFIG}
        invite={invite}
        lang={lang}
        settled={tl.dockReveal > 0.25}
        share={share}
        onOpenSheet={setSheet}
      />

      <V2Sheets
        config={NILAVU_THEME_CONFIG}
        invite={invite}
        lang={lang}
        sheet={sheet}
        share={share}
        onClose={() => setSheet(null)}
      />
    </div>
  )
}
