import { Component, Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useLenis } from "lenis/react"
import { useReducedMotion } from "motion/react"
import { Icon } from "../../../components/Icon"
import { LangToggle } from "../../../components/layout/Nav"
import { dateParts } from "../../../lib/invite"
import type { Lang } from "../../../lib/i18n"
import { ensureFonts } from "../themes"
import { MasterClock, canUseWebGL, detectQuality, span, type ClockState } from "./madurai/timeline"
import { LensAudio } from "./lens/audio"
import { LensArt, LensInvitation, LensStill, TamilTracking } from "./lens/LensInvitation"
import { CHAPTERS, COLOR, LENS_DURATION, LENS_LANDED, TAGLINE } from "./lens/story"
import type { CinematicSceneProps } from "./types"

/*
 * LOVE, THROUGH THE LENS
 *
 * A finished cover, then the guest's choice: enter, or go straight to the details.
 * Entering pins one canvas while the page scrolls past it: scroll position sets story
 * time and the camera glides a moment behind it, through a lens, a shutter and a flash,
 * past prints and a gallery, along a filmstrip and into an album, whose last page becomes
 * the invitation's page. Each chapter's line is HTML over the film, faded straight from
 * the clock without React state. Three.js loads only on entering. Under reduced motion
 * the sections are complete and still; the preview and PNG use a dedicated still.
 */

const Film = lazy(() => import("./lens/Film"))

const ui = {
  title: { en: "Love, Through the Lens", ta: "லென்ஸ் வழியே காதல்" },
  enter: { en: "Step through the lens", ta: "லென்ஸ் வழியே உள்ளே செல்லுங்கள்" },
  details: { en: "View wedding details", ta: "திருமண விவரங்களைப் பார்க்க" },
  sound: { en: "Sound", ta: "ஒலி" },
  on: { en: "On", ta: "உண்டு" },
  off: { en: "Off", ta: "இல்லை" },
  noFilm: { en: "The cinematic version isn’t available on this device.", ta: "இந்தக் கருவியில் திரைப்படப் பதிப்பு இயங்காது." },
  skip: { en: "Skip", ta: "தவிர்க்க" },
  mute: { en: "Mute", ta: "ஒலியை நிறுத்து" },
  unmute: { en: "Unmute", ta: "ஒலியை இயக்கு" },
  replay: { en: "Replay", ta: "மீண்டும்" },
  loading: { en: "Preparing…", ta: "தயாராகிறது…" },
  hint: { en: "Scroll to open the aperture", ta: "துளையைத் திறக்க மெல்ல நகர்த்துங்கள்" },
  sample: { en: "Sample invite", ta: "மாதிரி அழைப்பிதழ்" },
  studio: { en: "The Treasure Captures Events", ta: "The Treasure Captures Events" },
}

/** Length of the pinned scroll track, in screens: about 30 seconds of unhurried scrolling for seven chapters. */
const TRACK_SCREENS = 5.6
const LOAD_TIMEOUT = 25000

/** Remembered per tab and per invite, so Back or a return from WhatsApp never restarts the journey. */
/**
 * When each chapter's line is on screen, in story time: [in from, in to, out from, out to].
 * By default the middle of the chapter; the capture line waits until after the flash,
 * and the album's arrives with its last page.
 */
const TITLE_WINDOWS: [number, number, number, number][] = CHAPTERS.map(c => {
  if (c.id === "capture") return [6.85, 7.4, 8.45, 9.0]
  if (c.id === "album") return [29.4, 30.1, 32.2, 33.0]
  const a = c.from * LENS_LANDED
  const b = c.to * LENS_LANDED
  const len = b - a
  return c.id === "darkroom" ? [0.35, 1.0, b - len * 0.2, b - len * 0.04] : [a + len * 0.14, a + len * 0.3, b - len * 0.22, b - len * 0.05]
})

const seenKey = (hash: string) => `ttc-lens-seen:${hash.slice(0, 80)}`
const readSeen = (k: string) => {
  try { return sessionStorage.getItem(k) === "1" } catch { return false }
}
const writeSeen = (k: string) => {
  try { sessionStorage.setItem(k, "1") } catch { /* storage blocked */ }
}

class FilmBoundary extends Component<{ onError: () => void; children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onError() }
  render() { return this.state.failed ? null : this.props.children }
}

const SoundIcon = ({ on }: { on: boolean }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" />
    {on ? <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" /> : <path d="m16 9.5 5 5m0-5-5 5" />}
  </svg>
)

export function LensLight({ invite, lang, sample = false, size, still = false, art, share, onReady }: CinematicSceneProps) {
  const prefersReduced = useReducedMotion()
  const lenis = useLenis()
  const skipAll = !!size || still
  const own = art || invite.caricature || undefined
  const hash = typeof window === "undefined" ? "" : window.location.hash || invite.theme
  const key = seenKey(hash)

  const clock = useMemo(() => new MasterClock(LENS_DURATION, 0.2), [])
  const audio = useMemo(() => new LensAudio(), [])
  const [state, setState] = useState<ClockState>("idle")
  const [view, setView] = useState<"cover" | "film" | "read">(() => (!skipAll && typeof window !== "undefined" && readSeen(key) ? "read" : "cover"))
  const [arrived, setArrived] = useState(false)
  const [sound, setSound] = useState(false)
  const [webgl, setWebgl] = useState(true)
  const [failed, setFailed] = useState(false)
  const [filmKey, setFilmKey] = useState(0)
  const track = useRef<HTMLDivElement>(null)
  const hintRef = useRef<HTMLParagraphElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const titleRefs = useRef<(HTMLDivElement | null)[]>([])
  const lastT = useRef(0)
  const landed = useRef(false)

  useEffect(() => {
    if (prefersReduced && view !== "read") setView("read")
    if (!skipAll && !canUseWebGL()) setWebgl(false)
  }, [prefersReduced, skipAll, view])

  // The PNG waits for the faces the composition uses, then for its images.
  useEffect(() => {
    let live = true
    void ensureFonts(["Cormorant Garamond", "Noto Serif Tamil"]).then(() => { if (live) onReady?.() })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const jump = useCallback((y: number) => {
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true })
    else window.scrollTo(0, y)
  }, [lenis])

  useEffect(() => clock.subscribe((t, s) => {
    setState(s)
    if (hintRef.current) hintRef.current.style.opacity = String(1 - span(t, 0.1, 0.8))
    if (barRef.current) barRef.current.style.transform = `scaleX(${Math.min(1, t / LENS_LANDED)})`
    TITLE_WINDOWS.forEach(([a, b, c, d], i) => {
      const el = titleRefs.current[i]
      if (!el) return
      const o = span(t, a, b) * (1 - span(t, c, d))
      el.style.opacity = o.toFixed(3)
      el.style.transform = `translate3d(0, ${((1 - span(t, a, b)) * 14 - span(t, c, d) * 10).toFixed(1)}px, 0)`
      el.style.visibility = o > 0.001 ? "visible" : "hidden"
    })
    if (s !== "playing") return
    // Scrolling back rewinds the cues; sound is never played in reverse.
    if (t < lastT.current - 0.02) audio.seek(t)
    else audio.update(t)
    lastT.current = t
    const now = t >= LENS_LANDED - 0.15
    if (now !== landed.current) {
      landed.current = now
      setArrived(now)
      if (now) {
        writeSeen(key)
        audio.fadeOut(1)
      } else {
        audio.resume()
      }
    }
  }), [audio, clock, key])

  // The page's scroll position is the film's clock, exactly as in Madurai.
  useEffect(() => {
    if (view !== "film") return
    const read = () => {
      const el = track.current
      if (!el) return
      const T = el.offsetHeight
      const y = Math.max(0, window.scrollY)
      const vh = window.innerHeight || 1
      clock.scrub(y <= T ? (y / T) * LENS_LANDED : LENS_LANDED + Math.min(1, (y - T) / vh) * (LENS_DURATION - LENS_LANDED))
    }
    read()
    window.addEventListener("scroll", read, { passive: true })
    window.addEventListener("resize", read)
    return () => {
      window.removeEventListener("scroll", read)
      window.removeEventListener("resize", read)
    }
  }, [clock, view])

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) audio.pause()
      else if (clock.state === "playing" && !landed.current) audio.resume()
    }
    document.addEventListener("visibilitychange", onVis)
    return () => document.removeEventListener("visibilitychange", onVis)
  }, [audio, clock])

  useEffect(() => () => {
    clock.reset()
    audio.dispose()
  }, [audio, clock])

  // Internal seeking, for development and verification only.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const w = window as unknown as { __lens?: unknown }
    w.__lens = {
      clock,
      seek: (t: number) => {
        const T = track.current?.offsetHeight ?? 0
        jump(t <= LENS_LANDED ? (t / LENS_LANDED) * T : T + ((t - LENS_LANDED) / (LENS_DURATION - LENS_LANDED)) * window.innerHeight)
        clock.seek(t)
        audio.seek(t)
      },
    }
    return () => { delete w.__lens }
  }, [audio, clock, jump])

  const fallBack = useCallback(() => {
    setFailed(true)
    setView("read")
    clock.reset()
    audio.fadeOut(0.3)
  }, [audio, clock])

  useEffect(() => {
    if (state !== "loading") return
    const id = window.setTimeout(fallBack, LOAD_TIMEOUT)
    return () => window.clearTimeout(id)
  }, [state, fallBack])

  useLayoutEffect(() => {
    if (view !== "cover") jump(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view])

  const enter = () => {
    // Audio must be created inside this click for browsers to allow it.
    if (sound) audio.ensure()
    audio.setMuted(!sound)
    audio.resume()
    audio.seek(0)
    lastT.current = 0
    landed.current = false
    setArrived(false)
    clock.reset()
    clock.load()
    setFilmKey(k => k + 1)
    setView("film")
  }
  const details = () => {
    writeSeen(key)
    setView("read")
  }
  const replayHere = () => {
    jump(0)
    clock.seek(0)
    audio.resume()
    audio.seek(0)
  }
  const skip = () => {
    const el = track.current
    if (el) jump(el.offsetHeight + window.innerHeight)
    clock.seek(LENS_DURATION)
  }
  const onFilmReady = useCallback(() => clock.ready(), [clock])
  const toggleSound = () => {
    const next = !sound
    setSound(next)
    if (next) audio.ensure()
    audio.setMuted(!next)
    if (next && !landed.current) {
      audio.resume()
      audio.seek(clock.time)
    }
  }

  const filmCopy = useMemo(() => {
    const d = dateParts(invite.date, lang)
    return {
      names: invite[lang] as [string, string],
      dateLine: `${d.day} ${d.month} ${d.year}`,
      heading: lang === "ta" ? "திருமண விழா" : "The wedding of",
      ta: lang === "ta",
      photos: own ? [own] : [],
    }
    // The film keeps the language it started with: switching language must not rebuild or replay it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filmKey])

  const quality = useMemo(() => {
    if (typeof navigator === "undefined") return "medium" as const
    const nav = navigator as Navigator & { deviceMemory?: number }
    const q = detectQuality(nav)
    // Core count alone is a poor signal: keep a sharp tier unless memory is truly short.
    return q === "low" && (nav.deviceMemory ?? 4) > 2 ? ("medium" as const) : q
  }, [])
  const t = (k: keyof typeof ui) => ui[k][lang as Lang]
  const focus = "focus-visible:outline-2 focus-visible:outline-offset-2"
  const ghost = `flex min-h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-white/65 px-3.5 text-[12.5px] font-medium backdrop-blur-sm transition hover:bg-white/90 ${focus}`
  const ghostStyle = { color: COLOR.charcoal, outlineColor: COLOR.champagne }

  if (skipAll) return <LensStill invite={invite} lang={lang} art={own} size={size} />

  const topBar = (
    <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 px-4 pt-[calc(env(safe-area-inset-top)+14px)]">
      <div className="flex items-center gap-2">
        {sample && <span className="whitespace-nowrap rounded-full bg-white/70 px-2.5 py-1 text-[10px] uppercase tracking-[0.12em]" style={{ color: COLOR.muted }}>{t("sample")}</span>}
        {webgl && !prefersReduced && !failed && (
          <button type="button" onClick={view === "film" ? replayHere : enter} className={ghost} style={ghostStyle}><Icon name="clock" size={13} /> {t("replay")}</button>
        )}
      </div>
      <LangToggle />
    </div>
  )

  if (view === "read") {
    return <LensInvitation invite={invite} lang={lang} art={own} share={share} topBar={topBar} motion={!prefersReduced} />
  }

  if (view === "cover") {
    const d = dateParts(invite.date, lang)
    return (
      <div lang={lang} data-ln-ta={lang === "ta" ? "" : undefined} className="relative isolate min-h-[100svh] overflow-hidden" style={{ color: COLOR.ivory, background: `radial-gradient(120% 80% at 70% 30%, #23211f 0%, ${COLOR.charcoal} 45%, ${COLOR.black} 100%)` }}>
        <TamilTracking />
        <div className="absolute right-4 top-[calc(env(safe-area-inset-top)+14px)] z-10"><LangToggle dark /></div>
        {sample && <span className="absolute left-4 top-[calc(env(safe-area-inset-top)+18px)] z-10 whitespace-nowrap rounded-full bg-white/10 px-2.5 py-1 text-[10px] uppercase tracking-[0.12em]" style={{ color: COLOR.silver }}>{t("sample")}</span>}
        <div className="mx-auto flex min-h-[100svh] max-w-[1120px] flex-col-reverse items-center justify-end gap-4 px-6 pb-[calc(env(safe-area-inset-bottom)+22px)] pt-[calc(env(safe-area-inset-top)+62px)] lg:flex-row lg:justify-between lg:gap-10 lg:pb-8">
          <div className="flex w-full max-w-[460px] flex-col items-center text-center lg:items-start lg:text-left">
            <p className="text-[11px] uppercase tracking-[0.3em]" style={{ color: COLOR.champagne }}>{t("title")}</p>
            <h1 className="mt-2 break-words text-[36px] leading-[1.08] sm:text-[52px]" style={lang === "ta" ? { fontFamily: "'Noto Serif Tamil', serif", fontWeight: 600, fontSize: 30 } : { fontFamily: "'Cormorant Garamond', serif", fontStyle: "italic", fontWeight: 500 }}>
              {invite[lang][0]} &amp; {invite[lang][1]}
            </h1>
            <p className="mt-2.5 text-[15px] leading-snug" style={{ fontFamily: lang === "ta" ? "'Noto Serif Tamil', serif" : "'Cormorant Garamond', serif", fontStyle: lang === "ta" ? "normal" : "italic", color: COLOR.champagne }}>{TAGLINE[lang]}</p>
            <p className="mt-2.5 text-[13px]" style={{ color: COLOR.silver }}>{d.day} {d.month} {d.year}{invite.venue?.trim() ? ` · ${invite.venue}` : ""}</p>
            <div className="mt-5 flex w-full max-w-[340px] flex-col gap-2">
              {webgl ? (
                <button type="button" autoFocus onClick={enter} className={`min-h-12 cursor-pointer rounded-full px-5 text-[14.5px] font-semibold transition hover:brightness-105 ${focus}`} style={{ background: COLOR.champagne, color: COLOR.charcoal, outlineColor: COLOR.champagne }}>{t("enter")}</button>
              ) : (
                <p className="text-[13px]" style={{ color: COLOR.silver }}>{t("noFilm")}</p>
              )}
              <button type="button" autoFocus={!webgl} onClick={details} className={`min-h-12 cursor-pointer rounded-full border bg-white/5 px-5 text-[14px] font-medium transition hover:bg-white/10 ${focus}`} style={{ borderColor: "rgba(214,193,160,0.55)", outlineColor: COLOR.champagne }}>{t("details")}</button>
            </div>
            <div className="mt-2 flex w-full max-w-[340px] items-center justify-between gap-3">
              {webgl ? (
                <button type="button" role="switch" aria-checked={sound} onClick={() => setSound(s => !s)} className={`flex min-h-10 cursor-pointer items-center gap-2 text-[13px] ${focus}`} style={{ color: COLOR.silver, outlineColor: COLOR.champagne }}>
                  <SoundIcon on={sound} /> {t("sound")}: {sound ? t("on") : t("off")}
                </button>
              ) : <span />}
              <p className="text-[10.5px]" style={{ color: COLOR.silver }}>{t("studio")}</p>
            </div>
          </div>
          {/* The lens, head on, under a soft key light. */}
          <div aria-hidden="true" className="relative w-[min(64vw,34svh)] shrink-0 lg:w-[min(42vw,440px)]">
            <div className="absolute inset-[-18%] rounded-full" style={{ background: "radial-gradient(circle at 40% 35%, rgba(214,193,160,0.16), rgba(0,0,0,0) 62%)" }} />
            <LensArt className="relative block w-full drop-shadow-[0_30px_50px_rgba(0,0,0,0.6)]" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="relative isolate w-full" style={{ background: COLOR.ivory }}>
      {/* Pinned while the track passes beneath it; the invitation below then rises over it. */}
      <div className="sticky top-0 z-0 h-[100svh] w-full overflow-hidden" style={{ background: COLOR.black }}>
        <FilmBoundary onError={fallBack}>
          <Suspense fallback={null}>
            <Film key={filmKey} clock={clock} quality={quality} copy={filmCopy} onReady={onFilmReady} onError={fallBack} />
          </Suspense>
        </FilmBoundary>
        {state === "loading" && (
          <p role="status" className={`absolute inset-x-0 top-1/2 text-center text-[18px] ${lang === "ta" ? "font-['Noto_Serif_Tamil']" : "font-['Cormorant_Garamond'] italic"}`} style={{ color: COLOR.silver }}>{t("loading")}</p>
        )}
        <p ref={hintRef} className="pointer-events-none absolute inset-x-6 bottom-[6%] text-center text-[12.5px] tracking-[0.06em]" style={{ color: COLOR.ivory, textShadow: "0 1px 10px rgba(0,0,0,0.8)" }}>
          {t("hint")}
        </p>
        {/* Each chapter's line, over the film. Faded by the clock; never React state per frame. */}
        <div lang={lang} data-ln-ta={lang === "ta" ? "" : undefined} className="pointer-events-none absolute inset-x-0 bottom-[11%] sm:bottom-[9%]">
          {CHAPTERS.map((c, i) => c.title && (
            <div key={c.id} ref={el => { titleRefs.current[i] = el }} className="absolute inset-x-6 bottom-0 mx-auto max-w-[620px] text-center sm:inset-x-[7vw] sm:mx-0 sm:text-left" style={{ opacity: 0, visibility: "hidden", color: COLOR.ivory, textShadow: "0 2px 18px rgba(0,0,0,0.75), 0 0 2px rgba(0,0,0,0.6)" }}>
              <p className="text-[10.5px] uppercase tracking-[0.32em]" style={{ color: COLOR.champagne }}>{String(i + 1).padStart(2, "0")} · {c.label[lang as Lang]}</p>
              <p className={lang === "ta" ? "mt-2 text-[19px] leading-snug sm:text-[24px]" : "mt-2 text-[22px] uppercase leading-[1.18] tracking-[0.1em] sm:text-[32px]"} style={{ fontFamily: lang === "ta" ? "'Noto Serif Tamil', serif" : "'Cormorant Garamond', serif", fontWeight: 500 }}>{c.title[lang as Lang]}</p>
            </div>
          ))}
        </div>
      </div>
      <div ref={track} aria-hidden="true" style={{ height: `${TRACK_SCREENS * 100}svh` }} />
      <div className="relative z-10">
        <LensInvitation invite={invite} lang={lang} art={own} share={share} topBar={topBar} film motion />
      </div>
      {!arrived && (
        <>
          <div className="fixed right-4 top-[calc(env(safe-area-inset-top)+14px)] z-30 flex items-center gap-1.5">
            <button type="button" onClick={toggleSound} aria-pressed={sound} aria-label={sound ? t("mute") : t("unmute")} title={sound ? t("mute") : t("unmute")} className={`${ghost} w-10 justify-center !px-0`} style={ghostStyle}><SoundIcon on={sound} /></button>
            <button type="button" onClick={skip} className={ghost} style={ghostStyle}>{t("skip")}</button>
          </div>
          <div aria-hidden="true" className="fixed inset-x-0 top-0 z-30 h-[2px]">
            <div ref={barRef} className="h-full origin-left" style={{ background: COLOR.champagne, transform: "scaleX(0)" }} />
          </div>
        </>
      )}
    </div>
  )
}
