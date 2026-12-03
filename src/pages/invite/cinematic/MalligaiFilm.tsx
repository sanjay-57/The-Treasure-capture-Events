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
import { createTypographyConfig, LIGHTING_PRESETS, MATERIAL_PRESETS, CAMERA_PRESETS } from "../cinematic-v2/core/designTokens"
import { DEFAULT_V2_TRANSITION } from "../cinematic-v2/core/TimelineClock"
import type { V2ThemeConfig } from "../cinematic-v2/core/types"
import { canUseWebGLV2, computeResponsiveFraming, detectV2Quality } from "../cinematic-v2/responsive/framing"
import { mix } from "../cinematic-v2/utils/easings"
import { MalligaiAudio } from "./malligai/audio"
import { evaluateMalligaiTimeline, MALLIGAI_DURATION, MALLIGAI_PALETTE, type MalligaiTimelineState } from "./malligai/story"
import type { CinematicSceneProps } from "./types"

const MalligaiScene = lazy(() =>
  import("./malligai/MalligaiScene").then((m) => ({ default: m.MalligaiScene })),
)

const copy = {
  sample: { en: "Sample invite", ta: "மாதிரி அழைப்பிதழ்" },
  replay: { en: "Replay film", ta: "மீண்டும் காண்க" },
  mute: { en: "Mute", ta: "ஒலியை நிறுத்து" },
  unmute: { en: "Sound", ta: "ஒலி" },
  weds: { en: "weds", ta: "திருமணம்" },
  muhurtham: { en: "Muhurtham", ta: "முகூர்த்தம்" },
  inviteLine: { en: "Together with their families, invite you to celebrate their wedding", ta: "குடும்பத்தினருடன் இணைந்து தங்களின் திருமண விழாவிற்கு அன்புடன் அழைக்கிறார்கள்" },
} as const

const MALLIGAI_THEME_CONFIG: V2ThemeConfig = {
  id: "aura",
  name: { en: "MALLIGAI", ta: "மல்லிகை" },
  subtitle: { en: "The Jasmine Film", ta: "மல்லிகை அழைப்பிதழ்" },
  mood: "Ivory, pearl white, champagne and warm gold",
  palette: {
    ground: MALLIGAI_PALETTE.pearlWhite,
    surface: MALLIGAI_PALETTE.surface,
    wash: MALLIGAI_PALETTE.wash,
    ink: MALLIGAI_PALETTE.ink,
    muted: MALLIGAI_PALETTE.muted,
    accent: MALLIGAI_PALETTE.warmGold,
    accentSoft: "rgba(184, 147, 82, 0.28)",
    onAccent: "#FCF9F3",
    metallic: "#DFC89B",
    border: MALLIGAI_PALETTE.border,
    scene: {
      primary: "#FFFDF9",
      secondary: "#F2E6D5",
      rim: "#FFEEC9",
      atmosphere: "#FCF9F3",
      mote: "#B89352",
    },
  },
  lighting: LIGHTING_PRESETS.silkDaylight,
  material: MATERIAL_PRESETS.translucentSilk,
  camera: CAMERA_PRESETS.silkDrift,
  typography: createTypographyConfig(false, true),
  shadows: {
    groundOpacity: 0.12,
    groundColor: "#78664E",
    cardShadow: "0 28px 66px -26px rgba(56, 42, 24, 0.16)",
    textHalo: "0 2px 26px rgba(252, 249, 243, 0.94)",
  },
  background: {
    cssGradient: "linear-gradient(180deg, #FCFBF7 0%, #FAF5EC 58%, #F2E7D6 100%)",
    atmosphereRadial: "radial-gradient(66% 52% at 50% 42%, rgba(235, 215, 180, 0.34), transparent 76%)",
    vignetteOpacity: 0.08,
    webglClearColor: "#FCF9F3",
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

function MalligaiFallbackArt({ accent }: { accent: string }) {
  const buds = [0.1, 0.22, 0.35, 0.5, 0.65, 0.78, 0.9]
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 140"
      className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-[22%] w-full max-w-[460px] opacity-85"
    >
      <path d="M18,10 Q200,82 382,10" fill="none" stroke={accent} strokeWidth="0.9" strokeOpacity="0.45" />
      {buds.map((u, idx) => {
        const x = 18 + u * 364
        const y = 10 + 4 * u * (1 - u) * 36
        return (
          <g key={idx} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
            <ellipse cx="0" cy="10" rx="5" ry="9" fill="#FFFDF9" stroke="#E4DAC7" strokeWidth="0.7" />
            <circle cx="0" cy="2" r="2.2" fill="#B7BF9B" />
          </g>
        )
      })}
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
    const framing = computeResponsiveFraming(size.width, size.height, MALLIGAI_THEME_CONFIG.camera, quality)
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
 * MALLIGAI — The Jasmine Wedding Film (20-second automatic cinematic experience).
 * No scroll interaction or scene scrubbing: plays linearly 0s -> 20s as a cohesive
 * film opening in macro jasmine garlands, passing through drifting petals onto
 * champagne silk, and resolving into legible English & Tamil wedding typography.
 */
export function MalligaiFilm({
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
    return Number.isFinite(n) ? Math.max(0, Math.min(MALLIGAI_DURATION, n)) : null
  }, [])

  const timeRef = useRef(devSeek ?? 0)
  const audio = useMemo(() => new MalligaiAudio(), [])
  const [tl, setTl] = useState<MalligaiTimelineState>(() => evaluateMalligaiTimeline(timeRef.current))
  const [playNonce, setPlayNonce] = useState(0)

  // Font loading + PNG export readiness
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

  // Cleanup audio on unmount
  useEffect(() => () => audio.dispose(), [audio])

  // Automatic 20-second linear playback (unless paused at `?t=` in dev or fallback mode)
  useEffect(() => {
    if (skipFilm || !webglOk) {
      timeRef.current = MALLIGAI_DURATION
      setTl(evaluateMalligaiTimeline(MALLIGAI_DURATION))
      return
    }
    if (devSeek !== null) {
      timeRef.current = devSeek
      setTl(evaluateMalligaiTimeline(devSeek))
      return
    }

    let raf = 0
    let last = performance.now()
    let lastUi = 0

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      if (timeRef.current < MALLIGAI_DURATION) {
        timeRef.current = Math.min(MALLIGAI_DURATION, timeRef.current + dt)
        audio.update(timeRef.current)
        if (timeRef.current >= MALLIGAI_DURATION) {
          audio.fadeDown()
        }
      }
      if (now - lastUi > 32 || timeRef.current >= MALLIGAI_DURATION) {
        lastUi = now
        setTl(evaluateMalligaiTimeline(timeRef.current))
      }
      if (timeRef.current < MALLIGAI_DURATION) {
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
    setTl(evaluateMalligaiTimeline(0))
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

  // Static PNG export / InviteBuilder preview
  if (still || size) {
    return (
      <div
        lang={lang}
        className="relative flex flex-col items-center justify-center overflow-hidden px-4 py-6"
        style={{
          width: size ? size.w : "100%",
          height: size ? size.h : "100svh",
          background: MALLIGAI_THEME_CONFIG.background.cssGradient,
          color: MALLIGAI_PALETTE.ink,
        }}
      >
        <MalligaiFallbackArt accent={MALLIGAI_PALETTE.warmGold} />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: MALLIGAI_THEME_CONFIG.background.atmosphereRadial }}
        />
        <div className="relative z-10 w-full">
          <V2ReadingSurface
            config={MALLIGAI_THEME_CONFIG}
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
  const pic = premium ? art || invite.caricature || coupleUrl(MALLIGAI_PALETTE.warmGold) : undefined

  // Accessible fallback if WebGL is unavailable or reduced motion is preferred
  if (!webglOk || prefersReduced) {
    return (
      <div
        lang={lang}
        className="relative isolate min-h-[100svh] w-full overflow-x-clip px-4 pt-20 pb-24"
        style={{ background: MALLIGAI_THEME_CONFIG.background.cssGradient, color: MALLIGAI_PALETTE.ink, fontFamily: uiFont }}
      >
        <MalligaiFallbackArt accent={MALLIGAI_PALETTE.warmGold} />
        <header className="fixed inset-x-0 top-0 z-30 flex items-center justify-between px-4 pt-[calc(env(safe-area-inset-top)+14px)]">
          <div>
            {sample && (
              <span
                className="rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em]"
                style={{ borderColor: MALLIGAI_PALETTE.border, background: MALLIGAI_PALETTE.surface, color: MALLIGAI_PALETTE.muted }}
              >
                {copy.sample[lang]}
              </span>
            )}
          </div>
          <LangToggle dark={false} />
        </header>
        <div className="relative z-10 mx-auto max-w-[440px]">
          <V2ReadingSurface config={MALLIGAI_THEME_CONFIG} invite={invite} lang={lang} handoffProgress={1} reducedMotion />
        </div>
        <V2BottomDock config={MALLIGAI_THEME_CONFIG} invite={invite} lang={lang} settled share={share} onOpenSheet={setSheet} />
        <V2Sheets config={MALLIGAI_THEME_CONFIG} invite={invite} lang={lang} sheet={sheet} share={share} onClose={() => setSheet(null)} />
      </div>
    )
  }

  const morningBg = `linear-gradient(180deg, #FCFBF9 0%, #FAF8F3 58%, #F4EEE3 100%)`
  const champagneBg = `linear-gradient(180deg, #FCF9F2 0%, #F7EFE2 56%, #EDE0CA 100%)`
  const trackingEm = lang === "ta" ? "0" : `${mix(0.085, 0.006, tl.layers.coupleReveal).toFixed(3)}em`
  const coupleRise = (1 - tl.layers.couple) * 18
  const detailsRise = (1 - tl.layers.details) * 16

  return (
    <div
      lang={lang}
      className="fixed inset-0 isolate overflow-hidden select-none"
      style={{
        background: tl.champagneWarmth > 0.5 ? champagneBg : morningBg,
        color: MALLIGAI_PALETTE.ink,
        fontFamily: uiFont,
        transition: "background 1.2s ease",
      }}
    >
      {/* Atmosphere background glow transitioning from cool dawn pearl to warm champagne */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(66% 52% at 50% 42%, rgba(230,206,166,${(0.16 + tl.champagneWarmth * 0.24).toFixed(3)}), transparent 76%)`,
        }}
      />

      {/* Full-Bleed WebGL Photorealistic Jasmine Film Canvas */}
      <div
        className="pointer-events-none absolute inset-0 z-[1] transition-opacity duration-700"
        style={{ opacity: canvasReady ? 1 : 0 }}
      >
        <WebGLBoundary onError={() => setWebglOk(false)}>
          <Canvas
            dpr={[1, detectV2Quality() === "high" ? 2 : 1.5]}
            camera={{ fov: 34, near: 0.08, far: 30, position: [0.06, 0.08, 1.42] }}
            gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
          >
            <CanvasSetup
              onFirstFrame={() => setCanvasReady(true)}
              onContextLost={() => setWebglOk(false)}
            />
            <Suspense fallback={null}>
              <MalligaiScene timeRef={timeRef} />
            </Suspense>
          </Canvas>
        </WebGLBoundary>
      </div>

      {/* Film Top Controls: Audio Mute/Unmute, Replay Film, & Language */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between gap-2 px-3 pt-[calc(env(safe-area-inset-top)+12px)] sm:px-5">
        <div className="pointer-events-auto flex items-center gap-1.5">
          {sample && (
            <span
              className="hidden rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] backdrop-blur-md sm:inline-flex"
              style={{ borderColor: MALLIGAI_PALETTE.border, background: MALLIGAI_PALETTE.surface, color: MALLIGAI_PALETTE.muted }}
            >
              {copy.sample[lang]}
            </span>
          )}
          <button
            type="button"
            onClick={toggleSound}
            aria-label={muted ? copy.unmute[lang] : copy.mute[lang]}
            className="flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-black/10 bg-white/80 px-3 text-[11px] font-medium backdrop-blur-md transition hover:bg-white"
            style={{ color: MALLIGAI_PALETTE.ink }}
          >
            <SoundGlyph muted={muted} />
            <span>{muted ? copy.unmute[lang] : copy.mute[lang]}</span>
          </button>
          <button
            type="button"
            onClick={handleReplay}
            className="flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-black/10 bg-white/80 px-3 text-[11px] font-medium backdrop-blur-md transition hover:bg-white"
            style={{ color: MALLIGAI_PALETTE.ink }}
          >
            <Icon name="clock" size={12} />
            <span>{copy.replay[lang]}</span>
          </button>
        </div>

        <div className="pointer-events-auto">
          <LangToggle dark={false} />
        </div>
      </header>

      {/* SCENES 3–5 OVERLAY: Integrated Couple & Wedding Details Typography */}
      {tl.layers.couple > 0.01 && (
        <main className="pointer-events-none relative z-20 flex h-full w-full flex-col items-center justify-center px-5 pb-16 text-center">
          <div
            className="max-w-[540px] rounded-[34px] px-6 py-6 sm:px-9 sm:py-8"
            style={{
              background: "radial-gradient(ellipse at 50% 50%, rgba(252,249,243,0.82) 0%, rgba(252,249,243,0.46) 62%, transparent 86%)",
              opacity: tl.layers.couple,
              transform: `translate3d(0, ${coupleRise.toFixed(1)}px, 0)`,
            }}
          >
            {invite.tradition && invite.tradition !== "none" && (
              <div className="mb-2.5 flex justify-center">
                <Invocation
                  tradition={invite.tradition}
                  lang={lang}
                  color={MALLIGAI_PALETTE.warmGold}
                  muted={MALLIGAI_PALETTE.muted}
                  serif={displayFont}
                />
              </div>
            )}

            {invite.parents?.[lang] && (
              <p className="mb-2.5 text-[12px] leading-relaxed sm:text-[12.5px]" style={{ color: MALLIGAI_PALETTE.muted }}>
                {invite.parents[lang]}
              </p>
            )}

            {pic && (
              <div
                className="mx-auto mb-3 h-14 w-14 overflow-hidden rounded-full border shadow-xs sm:h-16 sm:w-16"
                style={{ borderColor: MALLIGAI_PALETTE.border }}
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
                textShadow: MALLIGAI_THEME_CONFIG.shadows.textHalo,
              }}
            >
              {names[0]}
            </h1>

            {/* Delicate Ornamental Gold Hairline Divider */}
            <div className="my-2 flex items-center justify-center gap-3">
              <span className="h-px w-10" style={{ background: "rgba(184,147,82,0.45)" }} />
              <span
                className="text-[10.5px] font-medium uppercase"
                style={{ color: MALLIGAI_PALETTE.warmGold, letterSpacing: lang === "ta" ? "0" : "0.28em" }}
              >
                {copy.weds[lang]}
              </span>
              <span className="h-px w-10" style={{ background: "rgba(184,147,82,0.45)" }} />
            </div>

            <h2
              className="text-[40px] leading-[1.06] sm:text-[56px]"
              style={{
                fontFamily: displayFont,
                fontStyle: lang === "ta" ? "normal" : "italic",
                fontWeight: lang === "ta" ? 600 : 500,
                letterSpacing: trackingEm,
                textShadow: MALLIGAI_THEME_CONFIG.shadows.textHalo,
              }}
            >
              {names[1]}
            </h2>

            <p
              className="mt-2 text-[13px]"
              style={{
                color: MALLIGAI_PALETTE.muted,
                fontFamily: otherLang === "ta" ? "'Noto Serif Tamil', serif" : "'Cormorant Garamond', serif",
              }}
            >
              {otherNames[0]} &amp; {otherNames[1]}
            </p>

            {/* SCENE 4 (13–17s): Wedding Wording, Date, Muhurtham & Venue */}
            {tl.layers.details > 0.01 && (
              <div
                className="mt-5 border-t pt-4"
                style={{
                  borderColor: MALLIGAI_PALETTE.border,
                  opacity: tl.layers.details,
                  transform: `translate3d(0, ${detailsRise.toFixed(1)}px, 0)`,
                }}
              >
                <p className="text-[11.5px] leading-relaxed" style={{ color: MALLIGAI_PALETTE.muted }}>
                  {copy.inviteLine[lang]}
                </p>

                <p className="mt-2.5 text-[16px] font-semibold sm:text-[18px]" style={{ fontFamily: displayFont, color: MALLIGAI_PALETTE.ink }}>
                  {d.weekday}, {d.day} {d.month} {d.year}
                </p>

                {invite.time && (
                  <p className="mt-0.5 text-[12px] font-medium uppercase tracking-[0.14em]" style={{ color: MALLIGAI_PALETTE.warmGold, letterSpacing: lang === "ta" ? "0" : "0.14em" }}>
                    {copy.muhurtham[lang]} · {timeLabel(invite.time, lang)}
                  </p>
                )}

                <p className="mt-2.5 text-[18px] font-medium" style={{ fontFamily: displayFont, fontStyle: lang === "ta" ? "normal" : "italic" }}>
                  {invite.venue}
                </p>
                {invite.address && (
                  <p className="mt-0.5 text-[12px]" style={{ color: MALLIGAI_PALETTE.muted }}>
                    {invite.address}
                  </p>
                )}
              </div>
            )}
          </div>
        </main>
      )}

      {/* Subtle Bottom Film Playback Hairline */}
      {tl.timeSec < MALLIGAI_DURATION && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-[2px]">
          <div
            className="h-full origin-left"
            style={{ background: MALLIGAI_PALETTE.warmGold, transform: `scaleX(${tl.progress})` }}
          />
        </div>
      )}

      {/* SCENE 5 (18.2s+): Smooth Transition to Interactive Invitation Actions */}
      <V2BottomDock
        config={MALLIGAI_THEME_CONFIG}
        invite={invite}
        lang={lang}
        settled={tl.layers.actions > 0.35}
        share={share}
        onOpenSheet={setSheet}
      />

      <V2Sheets
        config={MALLIGAI_THEME_CONFIG}
        invite={invite}
        lang={lang}
        sheet={sheet}
        share={share}
        onClose={() => setSheet(null)}
      />
    </div>
  )
}
