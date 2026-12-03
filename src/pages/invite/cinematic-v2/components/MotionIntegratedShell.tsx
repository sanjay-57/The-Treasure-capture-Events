import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useLenis } from "lenis/react"
import { useReducedMotion } from "motion/react"
import { Icon } from "../../../../components/Icon"
import { LangToggle } from "../../../../components/layout/Nav"
import { Qr } from "../../../../components/Qr"
import type { Lang } from "../../../../lib/i18n"
import {
  countdown,
  dateParts,
  directionsUrl,
  inviteDay,
  isPremium,
  rsvpUrl,
  timeLabel,
  type Invite,
} from "../../../../lib/invite"
import { coupleUrl } from "../../caricature"
import { Invocation } from "../../story/motifs"
import { ensureFonts } from "../../themes"
import { ScrollClock, TOTAL_TIMELINE_SECONDS, type ScrollSnapshot } from "../core/ScrollClock"
import { StageCanvas } from "../core/StageCanvas"
import type { V2ThemeConfig, V2ThemeId } from "../core/types"
import { canUseWebGLV2 } from "../responsive/framing"
import { clamp01 } from "../utils/easings"
import { ThemeOrnaments } from "./ThemeOrnaments"
import { V2BottomDock, V2Sheets, type V2SheetKind } from "./V2Chrome"
import { V2PostScrollDetails } from "./V2PostScrollDetails"
import { V2ReadingSurface } from "./V2ReadingSurface"

const PHASE_TARGETS = {
  establishment: 0.06,
  transformation: 0.30,
  couple: 0.50,
  event: 0.70,
  landing: 0.92,
} as const

const THEME_TRANSFORM_WHISPER: Record<V2ThemeId, { en: string; ta: string }> = {
  aura: {
    en: "Translucent silk parts on the studio breeze",
    ta: "மெல்லிய காற்றில் பட்டுத் திரை விலகி ஒளிர்கிறது",
  },
  solenne: {
    en: "Sunlight awakens the sandstone colonnade",
    ta: "மணற்கல் வளைவுகளில் காலை ஒளி தவழ்கிறது",
  },
  petalia: {
    en: "Blossom petals drift wide across the garden",
    ta: "மலர் இதழ்கள் தோட்டக் காற்றில் அசைந்து விரிகின்றன",
  },
  celeste: {
    en: "Luminous dust gathers into an orbital crown",
    ta: "விண்ணொளித் துகள்கள் வட்ட மகுடமாக இணைகின்றன",
  },
  thamira: {
    en: "Turned bronze portals widen with jasmine garlands",
    ta: "மல்லிகை மாலையுடன் பாரம்பரியப் பித்தளை வாயில் திறக்கிறது",
  },
}

interface ArtDirectionSpec {
  crestClass: string
  crestInnerClass?: string
  plaqueClass: string
  coupleMotion: (mask: number) => {
    clipPath?: string
    name1Transform?: string
    name2Transform?: string
    wrapperTransform?: string
    filter?: string
  }
}

const ART_DIRECTION: Record<V2ThemeId, ArtDirectionSpec> = {
  aura: {
    crestClass: "mt-3 flex h-12 px-6 items-center justify-center rounded-full border backdrop-blur-xs",
    plaqueClass: "rounded-[34px] sm:rounded-[38px]",
    coupleMotion: (mask) => ({
      clipPath: `inset(0% 0% ${((1 - mask) * 18).toFixed(1)}% 0%)`,
      name1Transform: `translate3d(${(-(1 - mask) * 26).toFixed(1)}px, 0, 0)`,
      name2Transform: `translate3d(${((1 - mask) * 26).toFixed(1)}px, 0, 0)`,
      filter: mask < 0.98 ? `blur(${((1 - mask) * 2.2).toFixed(2)}px)` : undefined,
    }),
  },
  solenne: {
    crestClass: "mt-3 flex h-20 w-16 items-center justify-center rounded-t-[40px] rounded-b-[6px] border backdrop-blur-xs",
    plaqueClass: "rounded-t-[130px] rounded-b-[18px] sm:rounded-t-[160px] sm:rounded-b-[22px] pt-10 sm:pt-12",
    coupleMotion: (mask) => ({
      clipPath: `inset(${((1 - mask) * 65).toFixed(1)}% 0% 0% 0%)`,
      wrapperTransform: `translate3d(0, ${((1 - mask) * 22).toFixed(1)}px, 0)`,
    }),
  },
  petalia: {
    crestClass: "mt-3 flex h-16 w-16 items-center justify-center rounded-full border backdrop-blur-xs",
    plaqueClass: "rounded-[38px]",
    coupleMotion: (mask) => ({
      wrapperTransform: `scale(${(0.92 + 0.08 * mask).toFixed(3)})`,
      filter: mask < 0.98 ? `blur(${((1 - mask) * 3.2).toFixed(2)}px)` : undefined,
    }),
  },
  celeste: {
    crestClass: "mt-3 flex h-[70px] w-[70px] items-center justify-center rounded-full border ring-1 ring-white/15 backdrop-blur-xs",
    plaqueClass: "rounded-[32px] ring-1 ring-[#D4B679]/25",
    coupleMotion: (mask) => ({
      clipPath: `circle(${(14 + mask * 86).toFixed(1)}% at 50% 50%)`,
    }),
  },
  thamira: {
    crestClass: "mt-4 flex h-14 w-14 rotate-45 items-center justify-center rounded-[10px] border backdrop-blur-xs",
    crestInnerClass: "-rotate-45",
    plaqueClass: "rounded-[14px] ring-1 ring-[#9D7C47]/35 ring-offset-2 ring-offset-transparent",
    coupleMotion: (mask) => {
      const edge = ((1 - mask) * 48).toFixed(1)
      return {
        clipPath: `inset(0% ${edge}% 0% ${edge}%)`,
      }
    },
  },
}

const copy = {
  scrollPrompt: { en: "Scroll gently · 0–10s story", ta: "மெல்ல நகர்த்துங்கள் · 0–10 விநாடி" },
  autoGlide: { en: "Auto-glide (10s)", ta: "தானியங்கி ஓட்டம்" },
  pauseGlide: { en: "Pause", ta: "நிறுத்து" },
  skipToDetails: { en: "Skip to RSVP", ta: "இடம் & வருகை" },
  replay: { en: "Back to top", ta: "தொடக்கத்திற்கு" },
  continueDetails: { en: "Keep scrolling for map, itinerary & RSVP", ta: "வரைபடம், நிகழ்வு நிரல் & வருகைக்குக் கீழே நகர்த்தவும்" },
  sample: { en: "Sample invite", ta: "மாதிரி அழைப்பிதழ்" },
  phases: [
    { key: "establishment", target: PHASE_TARGETS.establishment, en: "Atmosphere", ta: "சூழல்" },
    { key: "transformation", target: PHASE_TARGETS.transformation, en: "Reveal", ta: "திறப்பு" },
    { key: "couple", target: PHASE_TARGETS.couple, en: "Couple", ta: "மணமக்கள்" },
    { key: "event", target: PHASE_TARGETS.event, en: "Ceremony", ta: "நிகழ்வு" },
    { key: "landing", target: PHASE_TARGETS.landing, en: "Venue", ta: "இடம்" },
  ] as const,
  weds: { en: "weds", ta: "திருமணம்" },
  muhurtham: { en: "Muhurtham", ta: "முகூர்த்தம்" },
  celebrations: { en: "Celebrations", ta: "நிகழ்வுகள்" },
  venueLabel: { en: "The Venue", ta: "திருமண மண்டபம்" },
  directions: { en: "Get Directions", ta: "வழி காண்க" },
  rsvp: { en: "RSVP on WhatsApp", ta: "WhatsApp வருகை" },
  scan: { en: "Scan for directions", ta: "வழிக்கு ஸ்கேன் செய்யவும்" },
  married: { en: "Happily married", ta: "திருமணம் நடந்தேறியது" },
  days: { en: "days", ta: "நாள்" },
  hrs: { en: "hrs", ta: "மணி" },
  min: { en: "min", ta: "நிமி" },
  sec: { en: "sec", ta: "விநா" },
} as const

export interface MotionIntegratedShellProps {
  config: V2ThemeConfig
  invite: Invite
  lang: Lang
  sample?: boolean
  size?: { w: number; h: number }
  still?: boolean
  art?: string
  share?: ReactNode
  onReady?: () => void
  renderScene: (ctx: { scrollClock: ScrollClock; config: V2ThemeConfig }) => ReactNode
  renderBackdrop?: (progress: number) => ReactNode
  fallbackArtwork?: ReactNode
}

/**
 * Motion-Integrated 5-Phase (0–10s) Scroll-Driven Cinematic Invitation Shell:
 * Coordinates a sticky WebGL 3D scene, lighting evolution, SVG borders, and
 * deterministic 5-phase editorial choreography across `0..1`, then hands off
 * seamlessly into natural scrolling for full RSVP, Map, Itinerary & Calendar.
 */
export function MotionIntegratedShell({
  config,
  invite,
  lang,
  sample = false,
  size,
  still = false,
  art,
  share,
  onReady,
  renderScene,
  renderBackdrop,
  fallbackArtwork,
}: MotionIntegratedShellProps) {
  const { palette, typography, shadows, background } = config
  const prefersReduced = !!useReducedMotion()
  const lenis = useLenis()
  const skipInteractive3D = !!size || still || prefersReduced

  const [webglOk, setWebglOk] = useState(() => !skipInteractive3D && canUseWebGLV2())
  const [canvasReady, setCanvasReady] = useState(false)
  const [sheet, setSheet] = useState<V2SheetKind>(null)
  const [autoGliding, setAutoGliding] = useState(false)
  const [inDetailsFlow, setInDetailsFlow] = useState(false)
  const [cd, setCd] = useState(() => countdown(invite))

  const trackRef = useRef<HTMLDivElement>(null)
  const detailsRef = useRef<HTMLDivElement>(null)
  const scrollClock = useMemo(() => new ScrollClock(0.13), [])
  const [snap, setSnap] = useState<ScrollSnapshot>(() => scrollClock.snapshot())

  // Optional `?p=0.5` or `?t=5` initial scroll progress in DEV for deterministic inspection
  const initialProgress = useMemo(() => {
    if (!import.meta.env.DEV || typeof window === "undefined") return null
    const sp = new URLSearchParams(window.location.search)
    const rawP = sp.get("p")
    if (rawP !== null && Number.isFinite(Number(rawP))) return clamp01(Number(rawP))
    const rawT = sp.get("t")
    if (rawT !== null && Number.isFinite(Number(rawT))) {
      return clamp01(Number(rawT) / TOTAL_TIMELINE_SECONDS)
    }
    return null
  }, [])

  // Preload Google typography & notify PNG renderer readiness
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

  useEffect(() => {
    setCd(countdown(invite))
    const id = window.setInterval(() => setCd(countdown(invite)), 1000)
    return () => window.clearInterval(id)
  }, [invite])

  const getTrackMaxScroll = useCallback(() => {
    const el = trackRef.current
    if (!el) return Math.max(1, window.innerHeight * 3.2)
    return Math.max(1, el.offsetHeight - window.innerHeight)
  }, [])

  const scrollToY = useCallback(
    (y: number, immediate = false) => {
      if (lenis) {
        lenis.scrollTo(y, { immediate, force: true, duration: immediate ? 0 : 1.1 })
      } else {
        window.scrollTo({ top: y, behavior: immediate ? "auto" : "smooth" })
      }
    },
    [lenis],
  )

  const scrollToProgress = useCallback(
    (p: number, immediate = false) => {
      const y = clamp01(p) * getTrackMaxScroll()
      scrollToY(y, immediate)
    },
    [getTrackMaxScroll, scrollToY],
  )

  const scrollToDetails = useCallback(() => {
    setAutoGliding(false)
    if (detailsRef.current) {
      const top = detailsRef.current.getBoundingClientRect().top + window.scrollY
      scrollToY(top, false)
    } else {
      scrollToProgress(1, false)
    }
  }, [scrollToProgress, scrollToY])

  // Dispose ScrollClock strictly on unmount (never when Lenis/callback refs update)
  useEffect(() => () => scrollClock.dispose(), [scrollClock])

  // Bind normalized window scroll position across trackRef deterministically (reversible up & down)
  useEffect(() => {
    const unsub = scrollClock.subscribe(setSnap)
    if (skipInteractive3D || !webglOk) {
      scrollClock.seek(1)
      return () => unsub()
    }

    const readScroll = () => {
      const maxTrack = getTrackMaxScroll()
      const sy = window.scrollY
      const p = clamp01(sy / maxTrack)
      scrollClock.scrub(p)
      setInDetailsFlow(sy > maxTrack + Math.round(window.innerHeight * 0.25))
    }

    if (initialProgress !== null) {
      scrollClock.seek(initialProgress)
      requestAnimationFrame(() => {
        const y = clamp01(initialProgress) * getTrackMaxScroll()
        window.scrollTo(0, y)
        scrollToProgress(initialProgress, true)
      })
    } else {
      readScroll()
    }

    window.addEventListener("scroll", readScroll, { passive: true })
    window.addEventListener("resize", readScroll)
    return () => {
      unsub()
      window.removeEventListener("scroll", readScroll)
      window.removeEventListener("resize", readScroll)
    }
  }, [scrollClock, skipInteractive3D, webglOk, initialProgress, getTrackMaxScroll, scrollToProgress])

  // Optional 10-second gentle showcase cruise (immediately yields on manual wheel/touch)
  useEffect(() => {
    if (!autoGliding) return
    const stop = () => setAutoGliding(false)
    window.addEventListener("wheel", stop, { passive: true })
    window.addEventListener("touchstart", stop, { passive: true })

    let raf = 0
    let last = performance.now()
    const totalMs = TOTAL_TIMELINE_SECONDS * 1000

    const step = (now: number) => {
      const dt = Math.min(60, now - last)
      last = now
      const maxTrack = getTrackMaxScroll()
      const curP = clamp01(window.scrollY / maxTrack)
      const nextP = Math.min(1, curP + dt / totalMs)
      window.scrollTo(0, nextP * maxTrack)
      if (nextP < 1) {
        raf = requestAnimationFrame(step)
      } else {
        setAutoGliding(false)
      }
    }
    raf = requestAnimationFrame(step)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("wheel", stop)
      window.removeEventListener("touchstart", stop)
    }
  }, [autoGliding, getTrackMaxScroll])

  // Dev inspection handle
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const w = window as unknown as Record<string, unknown>
    w[`__v2_${config.id}`] = {
      scrollClock,
      seek: (p: number) => {
        scrollToProgress(p, true)
        scrollClock.seek(p)
      },
    }
    return () => {
      delete w[`__v2_${config.id}`]
    }
  }, [config.id, scrollClock, scrollToProgress])

  // Static PNG export (`still`) or InviteBuilder phone preview (`size`)
  if (still || size) {
    return (
      <div
        lang={lang}
        className="relative flex flex-col items-center justify-center overflow-hidden px-4 py-6"
        style={{
          width: size ? size.w : "100%",
          height: size ? size.h : "100svh",
          background: background.cssGradient,
          color: palette.ink,
        }}
      >
        {fallbackArtwork}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: background.atmosphereRadial }}
        />
        <div className="relative z-10 w-full">
          <V2ReadingSurface
            config={config}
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

  const d = dateParts(invite.date, lang)
  const names = lang === "ta" ? invite.ta : invite.en
  const otherLang: Lang = lang === "ta" ? "en" : "ta"
  const otherNames = otherLang === "ta" ? invite.ta : invite.en
  const displayFont = lang === "ta" ? typography.displayTa : typography.displayEn
  const uiFont = lang === "ta" ? typography.uiTa : typography.uiEn
  const initials = `${(names[0]?.[0] ?? "A").toUpperCase()} & ${(names[1]?.[0] ?? "B").toUpperCase()}`
  const premium = isPremium(invite.theme)
  const pic = premium ? art || invite.caricature || coupleUrl(palette.accent) : undefined
  const waHref = rsvpUrl(invite, lang)
  const useLiveWebGL = webglOk && !prefersReduced

  const p = useLiveWebGL ? snap.progress : 1
  const w = useLiveWebGL
    ? snap.weights
    : { establishment: 0, transformation: 0, couple: 1, event: 1, landing: 1 }
  const direction = ART_DIRECTION[config.id]
  const coupleAnim = direction.coupleMotion(snap.reveal.coupleMask)

  const dark = typography.isDarkSurface
  const pillClass = dark
    ? "flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-black/40 px-3 text-[11px] font-medium text-white/90 backdrop-blur-md transition hover:bg-black/60"
    : "flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-black/10 bg-white/80 px-3 text-[11px] font-medium backdrop-blur-md transition hover:bg-white"

  // Accessible vertical composition when reduced motion is active or WebGL is unavailable
  if (!useLiveWebGL) {
    return (
      <div
        lang={lang}
        className="relative isolate min-h-[100svh] w-full overflow-x-clip"
        style={{ background: background.cssGradient, color: palette.ink, fontFamily: uiFont }}
      >
        {fallbackArtwork}
        <ThemeOrnaments themeId={config.id} accent={palette.accent} metallic={palette.metallic} progress={1} />
        <header className="fixed inset-x-0 top-0 z-30 flex items-center justify-between px-4 pt-[calc(env(safe-area-inset-top)+14px)]">
          <div>
            {sample && (
              <span
                className="rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em]"
                style={{ borderColor: palette.border, background: palette.surface, color: palette.muted }}
              >
                {copy.sample[lang]}
              </span>
            )}
          </div>
          <LangToggle dark={dark} />
        </header>
        <div className="relative z-10 mx-auto max-w-[440px] px-4 pt-20 pb-8">
          <V2ReadingSurface config={config} invite={invite} lang={lang} handoffProgress={1} reducedMotion />
        </div>
        <V2PostScrollDetails
          config={config}
          invite={invite}
          lang={lang}
          share={share}
          onReplayTop={() => scrollToProgress(0)}
        />
        <V2BottomDock config={config} invite={invite} lang={lang} settled share={share} onOpenSheet={setSheet} />
        <V2Sheets config={config} invite={invite} lang={lang} sheet={sheet} share={share} onClose={() => setSheet(null)} />
      </div>
    )
  }

  return (
    <div
      lang={lang}
      className="relative isolate w-full"
      style={{ background: background.cssGradient, color: palette.ink, fontFamily: uiFont }}
    >
      {/* Top Timeline Controls & Phase Navigation */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between gap-2 px-3 pt-[calc(env(safe-area-inset-top)+12px)] sm:px-4">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          {sample && (
            <span
              className="hidden rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] backdrop-blur-md sm:inline-flex"
              style={{ borderColor: palette.border, background: palette.surface, color: palette.muted }}
            >
              {copy.sample[lang]}
            </span>
          )}
          {!inDetailsFlow && (
            <button
              type="button"
              onClick={() => setAutoGliding((g) => !g)}
              className={pillClass}
              style={{ color: dark ? "#FAF8F5" : palette.ink }}
            >
              <Icon name={autoGliding ? "x" : "sparkle"} size={12} />
              <span>{autoGliding ? copy.pauseGlide[lang] : copy.autoGlide[lang]}</span>
            </button>
          )}
          {!inDetailsFlow ? (
            <button
              type="button"
              onClick={scrollToDetails}
              className={pillClass}
              style={{ color: dark ? "#FAF8F5" : palette.ink }}
            >
              <Icon name="arrowRight" size={12} />
              <span>{copy.skipToDetails[lang]}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAutoGliding(false)
                scrollToProgress(0)
              }}
              className={pillClass}
              style={{ color: dark ? "#FAF8F5" : palette.ink }}
            >
              <Icon name="clock" size={12} />
              <span>{copy.replay[lang]}</span>
            </button>
          )}
        </div>

        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
          {!inDetailsFlow && (
            <div
              className="hidden items-center gap-0.5 rounded-full border p-0.5 backdrop-blur-md md:flex"
              style={{
                borderColor: palette.border,
                background: dark ? "rgba(11,18,33,0.58)" : "rgba(255,253,249,0.78)",
              }}
            >
              {copy.phases.map((ph) => {
                const active = snap.phase === ph.key
                return (
                  <button
                    key={ph.key}
                    type="button"
                    onClick={() => {
                      setAutoGliding(false)
                      scrollToProgress(ph.target)
                    }}
                    className="cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition"
                    style={
                      active
                        ? { background: palette.accent, color: palette.onAccent }
                        : { color: dark ? "#EAE6DC" : palette.ink }
                    }
                  >
                    {ph[lang]}
                  </button>
                )
              })}
            </div>
          )}
          <LangToggle dark={dark} />
        </div>
      </header>

      {/* BAND 1: 0–10s Scroll-Driven Sticky Sequence (340svh mobile so thumbs never trap; 460svh desktop) */}
      <div ref={trackRef} className="relative z-10 h-[340svh] w-full sm:h-[460svh]">
        <div className="sticky top-0 h-[100dvh] w-full overflow-hidden">
          {/* Evolving Environmental Layer */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0"
            style={{
              background: background.atmosphereRadial,
              transform: `scale(${(1 + p * 0.14).toFixed(3)}) translate3d(0, ${(-p * 3).toFixed(2)}%, 0)`,
            }}
          />
          {renderBackdrop?.(p)}

          <div
            className="pointer-events-none absolute inset-0 z-[1] transition-opacity duration-500"
            style={{ opacity: canvasReady ? 1 : 0 }}
          >
            <StageCanvas
              config={config}
              onFirstFrame={() => setCanvasReady(true)}
              onFallback={() => setWebglOk(false)}
            >
              {renderScene({ scrollClock, config })}
            </StageCanvas>
          </div>

          <ThemeOrnaments themeId={config.id} accent={palette.accent} metallic={palette.metallic} progress={p} />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[3]"
            style={{
              background: `radial-gradient(circle at 50% 48%, transparent 56%, rgba(0,0,0,${background.vignetteOpacity}) 100%)`,
            }}
          />

          <div className="relative z-10 h-full w-full">
            {/* PHASE 1 (0–2s, 0.00..0.20): Environmental Establishment */}
            {w.establishment > 0.01 && (
              <section
                aria-hidden={w.establishment < 0.2}
                className="pointer-events-none absolute inset-0 flex flex-col items-center justify-end px-6 pb-[13svh] text-center sm:justify-center sm:pb-0"
                style={{
                  opacity: w.establishment,
                  transform: `translate3d(0, ${(-p * 55).toFixed(1)}px, 0)`,
                }}
              >
                <p
                  className="text-[11px] font-medium uppercase"
                  style={{
                    color: palette.accent,
                    letterSpacing: lang === "ta" ? "0" : typography.eyebrowTracking,
                  }}
                >
                  {config.name[lang]} · {config.subtitle[lang]}
                </p>
                <div
                  className={direction.crestClass}
                  style={{ borderColor: palette.accentSoft, background: palette.wash }}
                >
                  <span
                    className={`text-[20px] ${direction.crestInnerClass ?? ""}`}
                    style={{
                      fontFamily: displayFont,
                      fontStyle: lang === "ta" ? "normal" : "italic",
                      color: palette.ink,
                    }}
                  >
                    {initials}
                  </span>
                </div>
                <p className="mt-4 flex items-center gap-2 text-[12.5px] font-medium" style={{ color: palette.muted }}>
                  <span>{copy.scrollPrompt[lang]}</span>
                  <Icon name="arrowRight" size={13} className="rotate-90" />
                </p>
              </section>
            )}

            {/* PHASE 2 (2–4s, 0.20..0.40): Main Visual Transformation (center open for 3D subject) */}
            {w.transformation > 0.01 && (
              <section
                aria-hidden={w.transformation < 0.2}
                className="pointer-events-none absolute inset-x-0 bottom-[10svh] flex flex-col items-center px-6 text-center sm:bottom-[9vh]"
                style={{
                  opacity: w.transformation,
                  transform: `translate3d(0, ${((0.30 - p) * 44).toFixed(1)}px, 0)`,
                }}
              >
                <p
                  className="rounded-full border px-4 py-1.5 text-[11.5px] font-medium backdrop-blur-sm"
                  style={{
                    borderColor: palette.border,
                    background: palette.surface,
                    color: palette.muted,
                  }}
                >
                  {THEME_TRANSFORM_WHISPER[config.id][lang]}
                </p>
              </section>
            )}

            {/* PHASE 3 (4–6s, 0.40..0.60): Couple Introduction (masked + tracking + depth reveal) */}
            {w.couple > 0.01 && (
              <section
                aria-hidden={w.couple < 0.2}
                className="pointer-events-none absolute inset-0 flex flex-col items-center justify-end px-5 pb-[11svh] text-center sm:justify-center sm:px-6 sm:pb-0"
                style={{
                  opacity: w.couple,
                  transform: `translate3d(0, ${((0.50 - p) * 90).toFixed(1)}px, 0)`,
                }}
              >
                <div
                  className="max-w-[540px] px-4 py-5 sm:px-6 sm:py-7"
                  style={{
                    background: dark
                      ? "radial-gradient(ellipse at 50% 50%, rgba(11,18,33,0.62) 0%, rgba(11,18,33,0.16) 56%, transparent 78%)"
                      : "radial-gradient(ellipse at 50% 50%, rgba(252,248,244,0.70) 0%, rgba(252,248,244,0.18) 56%, transparent 78%)",
                  }}
                >
                  {invite.tradition && invite.tradition !== "none" && (
                    <div className="mb-2.5 flex justify-center sm:mb-3">
                      <Invocation
                        tradition={invite.tradition}
                        lang={lang}
                        color={palette.accent}
                        muted={palette.muted}
                        serif={displayFont}
                      />
                    </div>
                  )}

                  {invite.parents?.[lang] && (
                    <p className="mb-2.5 text-[12px] leading-relaxed sm:mb-3 sm:text-[12.5px]" style={{ color: palette.muted }}>
                      {invite.parents[lang]}
                    </p>
                  )}

                  {pic && (
                    <div
                      className="mx-auto mb-2.5 h-14 w-14 overflow-hidden rounded-full border shadow-sm sm:mb-3 sm:h-16 sm:w-16"
                      style={{ borderColor: palette.accentSoft }}
                    >
                      <img
                        src={pic}
                        alt={lang === "ta" ? "மணமக்கள் ஓவியம்" : "Couple portrait"}
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                  )}

                  <div
                    className="pb-2"
                    style={{
                      clipPath: coupleAnim.clipPath,
                      transform: coupleAnim.wrapperTransform,
                      filter: coupleAnim.filter,
                    }}
                  >
                    <h1
                      className="text-[38px] leading-[1.06] sm:text-[56px]"
                      style={{
                        fontFamily: displayFont,
                        fontStyle: lang === "ta" ? "normal" : typography.nameItalic ? "italic" : "normal",
                        fontWeight: lang === "ta" ? 600 : typography.nameWeight,
                        textShadow: shadows.textHalo,
                        letterSpacing: lang === "ta" ? "0" : `${snap.reveal.coupleTrackingEm.toFixed(3)}em`,
                        transform: coupleAnim.name1Transform,
                      }}
                    >
                      {names[0]}
                    </h1>

                    <div className="my-1.5 flex items-center justify-center gap-3 sm:my-2">
                      <span className="h-px w-8 sm:w-10" style={{ background: palette.accentSoft }} />
                      <span
                        className="text-[11px] font-medium uppercase"
                        style={{ color: palette.accent, letterSpacing: lang === "ta" ? "0" : "0.28em" }}
                      >
                        {copy.weds[lang]}
                      </span>
                      <span className="h-px w-8 sm:w-10" style={{ background: palette.accentSoft }} />
                    </div>

                    <h2
                      className="text-[38px] leading-[1.06] sm:text-[56px]"
                      style={{
                        fontFamily: displayFont,
                        fontStyle: lang === "ta" ? "normal" : typography.nameItalic ? "italic" : "normal",
                        fontWeight: lang === "ta" ? 600 : typography.nameWeight,
                        textShadow: shadows.textHalo,
                        letterSpacing: lang === "ta" ? "0" : `${snap.reveal.coupleTrackingEm.toFixed(3)}em`,
                        transform: coupleAnim.name2Transform,
                      }}
                    >
                      {names[1]}
                    </h2>
                  </div>

                  <p
                    className="mt-2 text-[12.5px] sm:mt-2.5 sm:text-[13px]"
                    style={{
                      color: palette.muted,
                      fontFamily: otherLang === "ta" ? typography.displayTa : typography.displayEn,
                    }}
                  >
                    {otherNames[0]} &amp; {otherNames[1]}
                  </p>
                </div>
              </section>
            )}

            {/* PHASE 4 (6–8s, 0.60..0.80): Event Information (date, time & countdown) */}
            {w.event > 0.01 && (
              <section
                aria-hidden={w.event < 0.2}
                className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center"
                style={{
                  opacity: w.event,
                  transform: `translate3d(0, ${((0.70 - p) * 76).toFixed(1)}px, 0)`,
                }}
              >
                <div
                  className={`w-full max-w-[355px] border px-5 py-5 backdrop-blur-md sm:max-w-[430px] sm:px-6 sm:py-6 ${direction.plaqueClass}`}
                  style={{
                    background: palette.surface,
                    borderColor: palette.border,
                    boxShadow: shadows.cardShadow,
                  }}
                >
                  <p
                    className="text-[10.5px] font-medium uppercase"
                    style={{ color: palette.accent, letterSpacing: lang === "ta" ? "0" : "0.24em" }}
                  >
                    {copy.muhurtham[lang]}
                  </p>

                  <div className="mt-3 flex items-center justify-center gap-3">
                    <span
                      className="text-[40px] leading-none sm:text-[44px]"
                      style={{ fontFamily: typography.displayEn, color: palette.accent }}
                    >
                      {d.day}
                    </span>
                    <div className="text-left text-[12px] leading-snug">
                      <span className="block font-semibold uppercase">{d.month} {d.year}</span>
                      <span className="block" style={{ color: palette.muted }}>{d.weekday}</span>
                    </div>
                  </div>

                  {invite.time && (
                    <p className="mt-2 text-[12.5px]" style={{ color: palette.muted }}>
                      {timeLabel(invite.time, lang)}
                    </p>
                  )}

                  {invite.story && (
                    <p
                      className="mt-3 border-t pt-3 text-[13.5px] leading-relaxed sm:text-[14px]"
                      style={{
                        borderColor: palette.border,
                        fontFamily: displayFont,
                        fontStyle: lang === "ta" ? "normal" : "italic",
                        color: palette.ink,
                      }}
                    >
                      “{invite.story}”
                    </p>
                  )}

                  {invite.events && invite.events.length > 0 && (
                    <div className="mt-3 hidden border-t pt-3 text-left sm:block" style={{ borderColor: palette.border }}>
                      <p
                        className="mb-1.5 text-center text-[10px] font-semibold uppercase"
                        style={{ color: palette.accent, letterSpacing: lang === "ta" ? "0" : "0.2em" }}
                      >
                        {copy.celebrations[lang]}
                      </p>
                      <div className="space-y-1">
                        {invite.events.slice(0, 3).map((ev, idx) => (
                          <div key={idx} className="flex items-center justify-between text-[11.5px]">
                            <span className="font-medium">{ev.name}</span>
                            <span style={{ color: palette.muted }}>
                              {inviteDay(ev.date, lang)} {ev.time ? `· ${timeLabel(ev.time, lang)}` : ""}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="mt-3.5 border-t pt-3.5 sm:mt-4 sm:pt-4" style={{ borderColor: palette.border }}>
                    {cd.done ? (
                      <p className="text-[12.5px] font-medium" style={{ color: palette.accent }}>
                        {copy.married[lang]}
                      </p>
                    ) : (
                      <div className="flex justify-center gap-2">
                        {[
                          [cd.days, copy.days[lang]],
                          [cd.hours, copy.hrs[lang]],
                          [cd.minutes, copy.min[lang]],
                          [cd.seconds, copy.sec[lang]],
                        ].map(([n, label]) => (
                          <div
                            key={label as string}
                            className="min-w-[46px] rounded-xl border px-2 py-1.5"
                            style={{ borderColor: palette.border, background: palette.wash }}
                          >
                            <span
                              className="block text-[15px] font-semibold leading-none tabular-nums"
                              style={{ fontFamily: typography.displayEn, color: palette.accent }}
                            >
                              {String(n).padStart(2, "0")}
                            </span>
                            <span className="mt-1 block text-[9px] uppercase" style={{ color: palette.muted }}>
                              {label}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* PHASE 5 (8–10s, 0.80..1.00): Final Venue Landing + Natural Scroll Exit */}
            {w.landing > 0.01 && (
              <section
                aria-hidden={w.landing < 0.25}
                className="absolute inset-0 flex flex-col items-center justify-center px-5 pb-14 text-center sm:pb-16"
                style={{
                  opacity: w.landing,
                  transform: `translate3d(0, ${((1 - snap.reveal.landingReveal) * 26).toFixed(1)}px, 0)`,
                  pointerEvents: w.landing > 0.6 ? "auto" : "none",
                }}
              >
                <div
                  className={`w-full max-w-[365px] border px-5 py-5 backdrop-blur-md sm:max-w-[430px] sm:px-8 sm:py-7 ${direction.plaqueClass}`}
                  style={{
                    background: palette.surface,
                    borderColor: palette.border,
                    boxShadow: shadows.cardShadow,
                  }}
                >
                  <p
                    className="text-[10.5px] font-medium uppercase"
                    style={{ color: palette.accent, letterSpacing: lang === "ta" ? "0" : "0.24em" }}
                  >
                    {copy.venueLabel[lang]}
                  </p>

                  <h3
                    className="mt-2 text-[25px] leading-tight sm:text-[28px]"
                    style={{
                      fontFamily: displayFont,
                      fontStyle: lang === "ta" ? "normal" : "italic",
                      fontWeight: 600,
                    }}
                  >
                    {invite.venue}
                  </h3>

                  {invite.address && (
                    <p className="mt-1 text-[12px] sm:text-[12.5px]" style={{ color: palette.muted }}>
                      {invite.address}
                    </p>
                  )}

                  <p className="mt-2.5 text-[12.5px] font-medium" style={{ color: palette.ink }}>
                    {names[0]} &amp; {names[1]} · {d.day} {d.month} {d.year}
                  </p>

                  <div
                    className="mt-3.5 flex items-center justify-center gap-3.5 border-y py-3 sm:mt-4 sm:py-3.5"
                    style={{ borderColor: palette.border }}
                  >
                    <div className="rounded-xl bg-white p-1.5 shadow-xs">
                      <Qr
                        text={directionsUrl(invite)}
                        size={64}
                        color="#0A0A0B"
                        background="#FFFFFF"
                        label="Directions"
                      />
                    </div>
                    <div className="text-left text-[11.5px] leading-snug">
                      <p className="font-semibold" style={{ color: palette.ink }}>
                        {copy.scan[lang]}
                      </p>
                      <p style={{ color: palette.muted }}>
                        {invite.time ? `${copy.muhurtham[lang]} · ${timeLabel(invite.time, lang)}` : "The Treasure Capture Events"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 sm:mt-4">
                    <a
                      href={directionsUrl(invite)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-medium transition hover:brightness-105"
                      style={{ background: palette.accent, color: palette.onAccent }}
                    >
                      <Icon name="arrowUpRight" size={14} />
                      <span>{copy.directions[lang]}</span>
                    </a>
                    {waHref && (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-[12.5px] font-medium transition hover:opacity-80"
                        style={{ borderColor: palette.border, color: palette.ink }}
                      >
                        <Icon name="whatsapp" size={14} />
                        <span>{copy.rsvp[lang]}</span>
                      </a>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={scrollToDetails}
                  className="mt-3 inline-flex cursor-pointer items-center gap-1.5 text-[11.5px] font-medium opacity-80 transition hover:opacity-100"
                  style={{ color: dark ? "#FAF8F5" : palette.ink }}
                >
                  <span>{copy.continueDetails[lang]}</span>
                  <Icon name="arrowRight" size={12} className="rotate-90" />
                </button>
              </section>
            )}
          </div>

          {/* Deterministic 0–10s Scroll Progress Track */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[2px]">
            <div
              className="h-full origin-left"
              style={{
                background: palette.accent,
                transform: `scaleX(${p})`,
              }}
            />
          </div>
        </div>
      </div>

      {/* BAND 2: Continuous Natural Scroll Section — RSVP, Map Embed, Itinerary, Fortunes & Share */}
      <div ref={detailsRef}>
        <V2PostScrollDetails
          config={config}
          invite={invite}
          lang={lang}
          share={share}
          onReplayTop={() => scrollToProgress(0)}
        />
      </div>

      {/* Quick Action Dock during Phase 5 & Sheet Modals */}
      <V2BottomDock
        config={config}
        invite={invite}
        lang={lang}
        settled={snap.atLanding && !inDetailsFlow}
        share={share}
        onOpenSheet={setSheet}
      />

      <V2Sheets
        config={config}
        invite={invite}
        lang={lang}
        sheet={sheet}
        share={share}
        onClose={() => setSheet(null)}
      />
    </div>
  )
}
