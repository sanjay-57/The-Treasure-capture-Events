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
import { MayilAudio } from "./mayil/audio"
import { evaluateMayilTimeline, MAYIL_DURATION, MAYIL_PALETTE, type MayilTimelineState } from "./mayil/story"
import type { CinematicSceneProps } from "./types"

const MayilScene = lazy(() =>
  import("./mayil/MayilScene").then((m) => ({ default: m.MayilScene })),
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

const MAYIL_THEME_CONFIG: V2ThemeConfig = {
  id: "celeste",
  name: { en: "MAYIL", ta: "மயில்" },
  subtitle: { en: "The Peacock Garden", ta: "மயிற்தோகைத் தோட்டம்" },
  mood: "Emerald green, peacock blue, muted teal, antique gold and ivory",
  palette: {
    ground: MAYIL_PALETTE.deepEmerald,
    surface: MAYIL_PALETTE.surface,
    wash: MAYIL_PALETTE.wash,
    ink: MAYIL_PALETTE.ink,
    muted: MAYIL_PALETTE.muted,
    accent: MAYIL_PALETTE.antiqueGold,
    accentSoft: "rgba(197, 160, 89, 0.30)",
    onAccent: "#091E17",
    metallic: "#D6B778",
    border: MAYIL_PALETTE.border,
    scene: {
      primary: "#12382B",
      secondary: "#0F4C5C",
      rim: "#C5A059",
      atmosphere: "#091E17",
      mote: "#C5A059",
    },
  },
  lighting: LIGHTING_PRESETS.midnightSilver,
  material: MATERIAL_PRESETS.antiqueBrass,
  camera: CAMERA_PRESETS.heritageApproach,
  typography: createTypographyConfig(true, true),
  shadows: {
    groundOpacity: 0.36,
    groundColor: "#040D09",
    cardShadow: "0 32px 72px -24px rgba(3, 12, 9, 0.72)",
    textHalo: "0 2px 26px rgba(6, 22, 16, 0.92)",
  },
  background: {
    cssGradient: "linear-gradient(180deg, #0B261C 0%, #091E17 56%, #06140F 100%)",
    atmosphereRadial: "radial-gradient(64% 52% at 50% 42%, rgba(20, 74, 62, 0.36), transparent 76%)",
    vignetteOpacity: 0.24,
    webglClearColor: "#091E17",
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

/** Ocellus-inspired emerald & antique gold heirloom SVG border drawn across Scene 3 (10–14s). */
function MayilOrnamentalFrame({ draw }: { draw: number }) {
  const dash = 1480
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 640 780"
      className="pointer-events-none absolute inset-0 z-[15] m-auto h-[84svh] w-[92vw] max-w-[600px]"
      preserveAspectRatio="xMidYMid meet"
      style={{ opacity: Math.min(0.9, draw * 1.1) }}
    >
      {/* Outer oval inspired by the feather's eye curve */}
      <ellipse
        cx="320"
        cy="390"
        rx="282"
        ry="354"
        fill="none"
        stroke={MAYIL_PALETTE.antiqueGold}
        strokeWidth="1.1"
        strokeDasharray={dash}
        strokeDashoffset={dash * (1 - draw)}
        opacity="0.62"
      />
      {/* Delicate inner peacock-teal hairline echo */}
      <ellipse
        cx="320"
        cy="390"
        rx="268"
        ry="340"
        fill="none"
        stroke="#2B7A72"
        strokeWidth="0.7"
        strokeDasharray={dash}
        strokeDashoffset={dash * (1 - draw)}
        opacity="0.55"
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
    gl.toneMappingExposure = 1.02
    const canvas = gl.domElement
    const lost = (e: Event) => {
      e.preventDefault()
      onContextLost()
    }
    canvas.addEventListener("webglcontextlost", lost)
    return () => canvas.removeEventListener("webglcontextlost", lost)
  }, [gl, onContextLost])

  useEffect(() => {
    const framing = computeResponsiveFraming(size.width, size.height, MAYIL_THEME_CONFIG.camera, quality)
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
 * MAYIL — The Peacock Garden (22-second automatic cinematic wedding invitation film).
 */
export function MayilFilm({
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
    return Number.isFinite(n) ? Math.max(0, Math.min(MAYIL_DURATION, n)) : null
  }, [])

  const timeRef = useRef(devSeek ?? 0)
  const audio = useMemo(() => new MayilAudio(), [])
  const [tl, setTl] = useState<MayilTimelineState>(() => evaluateMayilTimeline(timeRef.current))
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
      timeRef.current = MAYIL_DURATION
      setTl(evaluateMayilTimeline(MAYIL_DURATION))
      return
    }
    if (devSeek !== null) {
      timeRef.current = devSeek
      setTl(evaluateMayilTimeline(devSeek))
      return
    }

    let raf = 0
    let last = performance.now()
    let lastUi = 0

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      if (timeRef.current < MAYIL_DURATION) {
        timeRef.current = Math.min(MAYIL_DURATION, timeRef.current + dt)
        audio.update(timeRef.current)
        if (timeRef.current >= MAYIL_DURATION) {
          audio.fadeDown()
        }
      }
      if (now - lastUi > 32 || timeRef.current >= MAYIL_DURATION) {
        lastUi = now
        setTl(evaluateMayilTimeline(timeRef.current))
      }
      if (timeRef.current < MAYIL_DURATION) {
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
    setTl(evaluateMayilTimeline(0))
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
          background: MAYIL_THEME_CONFIG.background.cssGradient,
          color: MAYIL_PALETTE.ink,
        }}
      >
        <MayilOrnamentalFrame draw={1} />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: MAYIL_THEME_CONFIG.background.atmosphereRadial }}
        />
        <div className="relative z-10 w-full">
          <V2ReadingSurface
            config={MAYIL_THEME_CONFIG}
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

  const names = lang === "ta" ? invite.ta : invite.en
  const otherLang: Lang = lang === "ta" ? "en" : "ta"
  const otherNames = otherLang === "ta" ? invite.ta : invite.en
  const displayFont = lang === "ta" ? "'Noto Serif Tamil', 'Cormorant Garamond', serif" : "'Cormorant Garamond', Georgia, serif"
  const uiFont = lang === "ta" ? "'Hind Madurai', sans-serif" : "'Inter', system-ui, sans-serif"
  const d = dateParts(invite.date, lang)
  const premium = isPremium(invite.theme)
  const pic = premium ? art || invite.caricature || coupleUrl(MAYIL_PALETTE.antiqueGold) : undefined

  if (!webglOk || prefersReduced) {
    return (
      <div
        lang={lang}
        className="relative isolate min-h-[100svh] w-full overflow-x-clip px-4 pt-20 pb-24"
        style={{ background: MAYIL_THEME_CONFIG.background.cssGradient, color: MAYIL_PALETTE.ink, fontFamily: uiFont }}
      >
        <MayilOrnamentalFrame draw={1} />
        <header className="fixed inset-x-0 top-0 z-30 flex items-center justify-between px-4 pt-[calc(env(safe-area-inset-top)+14px)]">
          <div>
            {sample && (
              <span
                className="rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em]"
                style={{ borderColor: MAYIL_PALETTE.border, background: MAYIL_PALETTE.surface, color: MAYIL_PALETTE.muted }}
              >
                {copy.sample[lang]}
              </span>
            )}
          </div>
          <LangToggle dark />
        </header>
        <div className="relative z-10 mx-auto max-w-[440px]">
          <V2ReadingSurface config={MAYIL_THEME_CONFIG} invite={invite} lang={lang} handoffProgress={1} reducedMotion />
        </div>
        <V2BottomDock config={MAYIL_THEME_CONFIG} invite={invite} lang={lang} settled share={share} onOpenSheet={setSheet} />
        <V2Sheets config={MAYIL_THEME_CONFIG} invite={invite} lang={lang} sheet={sheet} share={share} onClose={() => setSheet(null)} />
      </div>
    )
  }

  const trackingEm = lang === "ta" ? "0" : `${mix(0.085, 0.008, tl.layers.coupleReveal).toFixed(3)}em`
  const coupleRise = (1 - tl.layers.couple) * 18
  const detailsRise = (1 - tl.layers.details) * 16

  return (
    <div
      lang={lang}
      className="fixed inset-0 isolate overflow-hidden select-none"
      style={{
        background: MAYIL_THEME_CONFIG.background.cssGradient,
        color: MAYIL_PALETTE.ink,
        fontFamily: uiFont,
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: MAYIL_THEME_CONFIG.background.atmosphereRadial }}
      />

      {/* Full-Bleed WebGL Peacock Feather & Emerald Garden Film Canvas */}
      <div
        className="pointer-events-none absolute inset-0 z-[1] transition-opacity duration-700"
        style={{ opacity: canvasReady ? 1 : 0 }}
      >
        <WebGLBoundary onError={() => setWebglOk(false)}>
          <Canvas
            dpr={[1, detectV2Quality() === "high" ? 2 : 1.5]}
            camera={{ fov: 34, near: 0.08, far: 30, position: [0.08, 0.04, 1.52] }}
            gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
          >
            <CanvasSetup
              onFirstFrame={() => setCanvasReady(true)}
              onContextLost={() => setWebglOk(false)}
            />
            <Suspense fallback={null}>
              <MayilScene timeRef={timeRef} />
            </Suspense>
          </Canvas>
        </WebGLBoundary>
      </div>

      {/* Restraint Emerald & Antique-Gold Concentric Eye Frame (Scene 3+) */}
      {tl.frameDraw > 0.01 && <MayilOrnamentalFrame draw={tl.frameDraw} />}

      {/* Top Cinema Controls */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between gap-2 px-3 pt-[calc(env(safe-area-inset-top)+12px)] sm:px-5">
        <div className="pointer-events-auto flex items-center gap-1.5">
          {sample && (
            <span
              className="hidden rounded-full border border-white/15 bg-black/35 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] text-white/75 backdrop-blur-md sm:inline-flex"
            >
              {copy.sample[lang]}
            </span>
          )}
          <button
            type="button"
            onClick={toggleSound}
            aria-label={muted ? copy.unmute[lang] : copy.mute[lang]}
            className="flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-black/40 px-3 text-[11px] font-medium text-white/90 backdrop-blur-md transition hover:bg-black/60"
          >
            <SoundGlyph muted={muted} />
            <span>{muted ? copy.unmute[lang] : copy.mute[lang]}</span>
          </button>
          <button
            type="button"
            onClick={handleReplay}
            className="flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-black/40 px-3 text-[11px] font-medium text-white/90 backdrop-blur-md transition hover:bg-black/60"
          >
            <Icon name="clock" size={12} />
            <span>{copy.replay[lang]}</span>
          </button>
        </div>

        <div className="pointer-events-auto">
          <LangToggle dark />
        </div>
      </header>

      {/* SCENES 3–5 OVERLAY: Couple & Details Centered Within the Ocellus Garden Frame */}
      {tl.layers.couple > 0.01 && (
        <main className="pointer-events-none relative z-20 flex h-full w-full flex-col items-center justify-center px-5 pb-16 text-center">
          <div
            className="max-w-[500px] rounded-[34px] px-6 py-6 sm:px-9 sm:py-8"
            style={{
              background: "radial-gradient(ellipse at 50% 50%, rgba(8,26,20,0.82) 0%, rgba(8,26,20,0.52) 60%, transparent 86%)",
              opacity: tl.layers.couple,
              transform: `translate3d(0, ${coupleRise.toFixed(1)}px, 0)`,
            }}
          >
            {invite.tradition && invite.tradition !== "none" && (
              <div className="mb-2.5 flex justify-center">
                <Invocation
                  tradition={invite.tradition}
                  lang={lang}
                  color={MAYIL_PALETTE.antiqueGold}
                  muted={MAYIL_PALETTE.muted}
                  serif={displayFont}
                />
              </div>
            )}

            {invite.parents?.[lang] && (
              <p className="mb-2.5 text-[12px] leading-relaxed sm:text-[12.5px]" style={{ color: MAYIL_PALETTE.muted }}>
                {invite.parents[lang]}
              </p>
            )}

            {pic && (
              <div
                className="mx-auto mb-3 h-14 w-14 overflow-hidden rounded-full border shadow-sm sm:h-16 sm:w-16"
                style={{ borderColor: MAYIL_PALETTE.border }}
              >
                <img
                  src={pic}
                  alt={lang === "ta" ? "மணமக்கள்" : "The couple"}
                  className="h-full w-full object-cover object-top"
                />
              </div>
            )}

            <h1
              className="text-[40px] leading-[1.06] sm:text-[56px]"
              style={{
                fontFamily: displayFont,
                fontStyle: lang === "ta" ? "normal" : "italic",
                fontWeight: lang === "ta" ? 600 : 500,
                letterSpacing: trackingEm,
                color: MAYIL_PALETTE.ivory,
                textShadow: MAYIL_THEME_CONFIG.shadows.textHalo,
              }}
            >
              {names[0]}
            </h1>

            <div className="my-2 flex items-center justify-center gap-3">
              <span className="h-px w-10" style={{ background: "rgba(197,160,89,0.48)" }} />
              <span
                className="text-[10.5px] font-medium uppercase"
                style={{ color: MAYIL_PALETTE.antiqueGold, letterSpacing: lang === "ta" ? "0" : "0.28em" }}
              >
                {copy.weds[lang]}
              </span>
              <span className="h-px w-10" style={{ background: "rgba(197,160,89,0.48)" }} />
            </div>

            <h2
              className="text-[40px] leading-[1.06] sm:text-[56px]"
              style={{
                fontFamily: displayFont,
                fontStyle: lang === "ta" ? "normal" : "italic",
                fontWeight: lang === "ta" ? 600 : 500,
                letterSpacing: trackingEm,
                color: MAYIL_PALETTE.ivory,
                textShadow: MAYIL_THEME_CONFIG.shadows.textHalo,
              }}
            >
              {names[1]}
            </h2>

            <p
              className="mt-2 text-[13px]"
              style={{
                color: MAYIL_PALETTE.muted,
                fontFamily: otherLang === "ta" ? "'Noto Serif Tamil', serif" : "'Cormorant Garamond', serif",
              }}
            >
              {otherNames[0]} &amp; {otherNames[1]}
            </p>

            {/* SCENE 4 (14–18s): Date, Muhurtham, Wording & Venue */}
            {tl.layers.details > 0.01 && (
              <div
                className="mt-5 border-t pt-4"
                style={{
                  borderColor: MAYIL_PALETTE.border,
                  opacity: tl.layers.details,
                  transform: `translate3d(0, ${detailsRise.toFixed(1)}px, 0)`,
                }}
              >
                <p className="text-[11.5px] leading-relaxed" style={{ color: MAYIL_PALETTE.muted }}>
                  {copy.inviteLine[lang]}
                </p>

                <p className="mt-2.5 text-[16px] font-semibold sm:text-[18px]" style={{ fontFamily: displayFont, color: MAYIL_PALETTE.ivory }}>
                  {d.weekday}, {d.day} {d.month} {d.year}
                </p>

                {invite.time && (
                  <p className="mt-0.5 text-[12px] font-medium uppercase tracking-[0.14em]" style={{ color: MAYIL_PALETTE.antiqueGold, letterSpacing: lang === "ta" ? "0" : "0.14em" }}>
                    {copy.muhurtham[lang]} · {timeLabel(invite.time, lang)}
                  </p>
                )}

                <p className="mt-2.5 text-[18px] font-medium" style={{ fontFamily: displayFont, fontStyle: lang === "ta" ? "normal" : "italic", color: MAYIL_PALETTE.ivory }}>
                  {invite.venue}
                </p>
                {invite.address && (
                  <p className="mt-0.5 text-[12px]" style={{ color: MAYIL_PALETTE.muted }}>
                    {invite.address}
                  </p>
                )}
              </div>
            )}
          </div>
        </main>
      )}

      {/* Subtle Bottom Film Playback Hairline */}
      {tl.timeSec < MAYIL_DURATION && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-[2px]">
          <div
            className="h-full origin-left"
            style={{ background: MAYIL_PALETTE.antiqueGold, transform: `scaleX(${tl.progress})` }}
          />
        </div>
      )}

      {/* SCENE 5 (19.6s+): Interactive Invitation Actions */}
      <V2BottomDock
        config={MAYIL_THEME_CONFIG}
        invite={invite}
        lang={lang}
        settled={tl.layers.actions > 0.35}
        share={share}
        onOpenSheet={setSheet}
      />

      <V2Sheets
        config={MAYIL_THEME_CONFIG}
        invite={invite}
        lang={lang}
        sheet={sheet}
        share={share}
        onClose={() => setSheet(null)}
      />
    </div>
  )
}
