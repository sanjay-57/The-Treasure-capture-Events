import { Component, Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useLenis } from "lenis/react"
import { useReducedMotion } from "motion/react"
import { Icon } from "../../../components/Icon"
import { LangToggle } from "../../../components/layout/Nav"
import { dateParts } from "../../../lib/invite"
import type { Lang } from "../../../lib/i18n"
import { ensureFonts } from "../themes"
import { MaduraiAudio } from "./madurai/audio"
import { INK, MaduraiInvitation } from "./madurai/MaduraiInvitation"
import { DURATION, MasterClock, canUseWebGL, detectQuality, span, type ClockState } from "./madurai/timeline"
import type { CinematicSceneProps } from "./types"

/*
 * MADURAI: A STORY WRITTEN IN LIGHT
 *
 * The guest chooses first: begin the film, read directly, sound on or off. Three.js
 * loads only after "begin". The film is driven by the page's own scroll: the canvas
 * is pinned while a tall track passes, scroll position sets story time, and the
 * camera glides a moment behind it. When the camera reaches the keepsake's ivory
 * page, the invitation scrolls up over it as the next part of the same page, so
 * there is no cut, no timed reveal and nothing to wait for. Under reduced motion,
 * in the builder's preview and in the PNG the finished invitation shows at once.
 */

const Film = lazy(() => import("./madurai/Film"))

const ui = {
  title: { en: "A Story Written in Light", ta: "ஒளியில் எழுதப்பட்ட ஒரு கதை" },
  city: { en: "Madurai", ta: "மதுரை" },
  play: { en: "Begin cinematic invitation", ta: "திரைப்பட அழைப்பிதழைத் தொடங்கு" },
  direct: { en: "View invitation directly", ta: "அழைப்பிதழை நேரடியாகப் பார்க்க" },
  sound: { en: "Sound", ta: "ஒலி" },
  on: { en: "On", ta: "உண்டு" },
  off: { en: "Off", ta: "இல்லை" },
  noFilm: { en: "The cinematic version isn’t available on this device.", ta: "இந்தக் கருவியில் திரைப்படப் பதிப்பு இயங்காது." },
  skip: { en: "Skip intro", ta: "தவிர்க்க" },
  mute: { en: "Mute", ta: "ஒலியை நிறுத்து" },
  unmute: { en: "Unmute", ta: "ஒலியை இயக்கு" },
  replay: { en: "Replay film", ta: "மீண்டும் பார்க்க" },
  loading: { en: "Preparing…", ta: "தயாராகிறது…" },
  intro: { en: "An invitation, written in light", ta: "ஒளியில் எழுதப்பட்ட ஓர் அழைப்பிதழ்" },
  hint: { en: "Scroll to move through the story", ta: "கதையில் பயணிக்க மெல்ல நகர்த்துங்கள்" },
  sample: { en: "Sample invite", ta: "மாதிரி அழைப்பிதழ்" },
}

/** Length of the pinned scroll track, in screens. */
const TRACK_SCREENS = 6.2
/** Story time when the camera has fully landed on the keepsake's page and the invitation starts to rise. */
const LANDED = 41.6
const LOAD_TIMEOUT = 25000

/** Remembered per tab and per invite, so a guest coming back from WhatsApp or Maps never sits through it twice. */
const seenKey = (hash: string) => `ttc-madurai-seen:${hash.slice(0, 80)}`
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

/** The choice screen's picture: the temple clip behind warm, dark gradients, so the white type stays readable. */
function GateArt({ still }: { still: boolean }) {
  return (
    <>
      <video
        autoPlay={!still}
        loop
        muted
        playsInline
        preload={still ? "none" : "auto"}
        poster="/cinematic/madurai-temple.poster.jpg"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35 blur-[0.5px]"
      >
        <source src="/cinematic/madurai-temple.mp4" type="video/mp4" />
        <source src="/cinematic/madurai-temple.webm" type="video/webm" />
      </video>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#160c07]/80 via-[#160c07]/50 to-[#160c07]/90" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse 75% 55% at 50% 65%, rgba(255,190,95,0.22), transparent 75%)" }} />
    </>
  )
}

export function MaduraiLight({ invite, lang, sample = false, size, still = false, art, share, onReady }: CinematicSceneProps) {
  const prefersReduced = useReducedMotion()
  const lenis = useLenis()
  const skipAll = !!size || still
  const own = art || invite.caricature || undefined
  const hash = typeof window === "undefined" ? "" : window.location.hash || invite.theme
  const key = seenKey(hash)

  const clock = useMemo(() => new MasterClock(), [])
  const audio = useMemo(() => new MaduraiAudio(), [])
  const [state, setState] = useState<ClockState>("idle")
  const [view, setView] = useState<"gate" | "film" | "read">(() => (skipAll || (typeof window !== "undefined" && readSeen(key)) ? "read" : "gate"))
  const [arrived, setArrived] = useState(false)
  const [sound, setSound] = useState(false)
  const [webgl, setWebgl] = useState(true)
  const [failed, setFailed] = useState(false)
  const [filmKey, setFilmKey] = useState(0)
  const track = useRef<HTMLDivElement>(null)
  const introRef = useRef<HTMLParagraphElement>(null)
  const hintRef = useRef<HTMLParagraphElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const lastT = useRef(0)
  const landed = useRef(false)

  // Reduced motion lands on the finished invitation, whatever the first render guessed.
  useEffect(() => {
    if (prefersReduced && view !== "read") setView("read")
    if (!skipAll && !canUseWebGL()) setWebgl(false)
  }, [prefersReduced, skipAll, view])

  // PNG: wait for the faces the composition uses.
  useEffect(() => {
    let live = true
    void ensureFonts(["Cormorant Garamond", "Noto Serif Tamil"]).then(() => { if (live) onReady?.() })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Jump the page with no smoothing, through Lenis where it is running. */
  const jump = useCallback((y: number) => {
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true })
    else window.scrollTo(0, y)
  }, [lenis])

  /** Everything outside the 3D scene that follows story time. */
  const paint = useCallback((t: number) => {
    if (introRef.current) introRef.current.style.opacity = String(span(t, 1, 2.4) * (1 - span(t, 5.4, 6.6)))
    if (hintRef.current) hintRef.current.style.opacity = String(1 - span(t, 0.1, 1))
    if (barRef.current) barRef.current.style.transform = `scaleX(${Math.min(1, t / LANDED)})`
  }, [])

  useEffect(() => clock.subscribe((t, s) => {
    setState(s)
    paint(t)
    if (s !== "playing") return
    // Scrolling back rewinds the cues; forward fires each once.
    if (t < lastT.current - 0.02) audio.seek(t)
    else audio.update(t)
    lastT.current = t
    const now = t >= LANDED - 0.2
    if (now !== landed.current) {
      landed.current = now
      setArrived(now)
      if (now) {
        writeSeen(key)
        audio.fadeOut(0.9)
      } else {
        audio.resume()
      }
    }
  }), [audio, clock, key, paint])

  // The page's scroll position is the film's clock.
  useEffect(() => {
    if (view !== "film") return
    const read = () => {
      const el = track.current
      if (!el) return
      const T = el.offsetHeight
      const y = Math.max(0, window.scrollY)
      const vh = window.innerHeight || 1
      clock.scrub(y <= T ? (y / T) * LANDED : LANDED + Math.min(1, (y - T) / vh) * (DURATION - LANDED))
    }
    read()
    window.addEventListener("scroll", read, { passive: true })
    window.addEventListener("resize", read)
    return () => {
      window.removeEventListener("scroll", read)
      window.removeEventListener("resize", read)
    }
  }, [clock, view])

  // A hidden page goes quiet and picks up the same place on return.
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) audio.pause()
      else if (clock.state === "playing" && !landed.current) audio.resume()
    }
    document.addEventListener("visibilitychange", onVis)
    return () => document.removeEventListener("visibilitychange", onVis)
  }, [audio, clock])

  // Free timers and audio when the page goes away.
  useEffect(() => () => {
    clock.reset()
    audio.dispose()
  }, [audio, clock])

  // Internal seeking, for development and verification only.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const w = window as unknown as { __madurai?: unknown }
    w.__madurai = {
      clock,
      /** Moves the page to where story time `t` lives, then lands on it with no glide. */
      seek: (t: number) => {
        const T = track.current?.offsetHeight ?? 0
        jump(t <= LANDED ? (t / LANDED) * T : T + ((t - LANDED) / (DURATION - LANDED)) * window.innerHeight)
        clock.seek(t)
        audio.seek(t)
      },
    }
    return () => { delete w.__madurai }
  }, [audio, clock, jump])

  const fallBack = useCallback(() => {
    setFailed(true)
    setView("read")
    clock.reset()
    audio.fadeOut(0.3)
  }, [audio, clock])

  // Do not leave an empty screen behind a stalled download.
  useEffect(() => {
    if (state !== "loading") return
    const id = window.setTimeout(fallBack, LOAD_TIMEOUT)
    return () => window.clearTimeout(id)
  }, [state, fallBack])

  // Every entry to the film, and every exit, starts at the top of the page.
  useLayoutEffect(() => {
    if (view !== "gate") jump(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view])

  const start = () => {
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
  const replayHere = () => {
    jump(0)
    clock.seek(0)
    audio.resume()
    audio.seek(0)
  }
  const skip = () => {
    const el = track.current
    if (el) jump(el.offsetHeight + window.innerHeight)
    clock.seek(DURATION)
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
    return { names: invite[lang] as [string, string], dateLine: `${d.day} ${d.month} ${d.year}`, ta: lang === "ta", photo: own }
    // The film keeps the language it started with: switching language must not rebuild or replay it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filmKey])

  const quality = useMemo(() => (typeof navigator === "undefined" ? "medium" : detectQuality(navigator as Navigator & { deviceMemory?: number })), [])
  const t = (k: keyof typeof ui) => ui[k][lang as Lang]
  const ghost = "flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full bg-white/55 px-3.5 text-[12.5px] font-medium backdrop-blur-sm transition hover:bg-white/85 focus-visible:outline-2 focus-visible:outline-offset-2"
  const ghostStyle = { color: INK.charcoal, outlineColor: INK.ruby }

  const topBar = !size && !still && (
    <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 px-4 pt-[calc(env(safe-area-inset-top)+14px)]">
      <div className="flex items-center gap-2">
        {sample && <span className="whitespace-nowrap rounded-full bg-white/70 px-2.5 py-1 text-[10px] uppercase tracking-[0.12em]" style={{ color: INK.muted }}>{t("sample")}</span>}
        {webgl && !prefersReduced && !failed && (
          <button type="button" onClick={view === "film" ? replayHere : start} className={`${ghost} whitespace-nowrap`} style={ghostStyle}>
            <Icon name="clock" size={13} /> {t("replay")}
          </button>
        )}
      </div>
      <LangToggle />
    </div>
  )

  if (view === "read") {
    return <MaduraiInvitation invite={invite} lang={lang} art={own} still={still} size={size} share={share} topBar={topBar || undefined} />
  }

  if (view === "gate") {
    const d = dateParts(invite.date, lang)
    return (
      <div className="relative isolate flex min-h-[100svh] flex-col items-center justify-center overflow-hidden px-6 pb-20 pt-16 text-center text-white" style={{ background: "#160c07" }}>
        <GateArt still={!!prefersReduced} />
        <div className="absolute right-4 top-[calc(env(safe-area-inset-top)+14px)] z-10"><LangToggle /></div>
        {sample && <span className="absolute left-4 top-[calc(env(safe-area-inset-top)+18px)] z-10 whitespace-nowrap rounded-full border border-white/20 bg-black/50 px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-white/80 backdrop-blur-md">{t("sample")}</span>}
        <div className="relative z-[1] flex w-full max-w-[440px] flex-col items-center">
          <p className="text-[12px] font-semibold uppercase tracking-[0.42em] text-[#FFB055] drop-shadow-sm">{t("city")}</p>
          <h1 className={`mt-2 text-[34px] leading-[1.1] text-white drop-shadow-md sm:text-[44px] ${lang === "ta" ? "font-['Noto_Serif_Tamil'] font-medium" : "font-['Cormorant_Garamond'] font-medium italic"}`}>{t("title")}</h1>
          <p className={`mt-4 break-words text-[20px] text-[#FDF9F3] drop-shadow ${lang === "ta" ? "font-['Noto_Serif_Tamil']" : "font-['Cormorant_Garamond']"}`}>{invite[lang][0]} &amp; {invite[lang][1]}</p>
          <p className="mt-1 text-[13px] text-white/70 drop-shadow-sm">{d.day} {d.month} {d.year} · {invite.venue}</p>
          <div className="mt-7 flex w-full max-w-[330px] flex-col gap-2.5">
            {webgl ? (
              <button type="button" autoFocus onClick={start} className="min-h-12 cursor-pointer rounded-full px-5 text-[14.5px] font-semibold text-white shadow-xl transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2" style={{ background: INK.ruby, outlineColor: INK.ruby }}>
                {t("play")}
              </button>
            ) : (
              <p className="text-[13px] text-white/70">{t("noFilm")}</p>
            )}
            <button type="button" onClick={() => setView("read")} className="min-h-12 cursor-pointer rounded-full border border-white/25 bg-black/35 px-5 text-[14px] font-medium text-white shadow-md backdrop-blur-md transition hover:bg-black/55 focus-visible:outline-2 focus-visible:outline-offset-2" style={{ outlineColor: INK.ruby }}>
              {t("direct")}
            </button>
          </div>
          {webgl && (
            <button type="button" role="switch" aria-checked={sound} onClick={() => setSound(s => !s)} className="mt-3 flex min-h-10 cursor-pointer items-center gap-2 text-[13px] text-white/80 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2" style={{ outlineColor: INK.ruby }}>
              <SoundIcon on={sound} /> {t("sound")}: {sound ? t("on") : t("off")}
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="relative isolate w-full" style={{ background: INK.ivory }}>
      {/* Pinned while the track passes beneath it; the invitation below then rises over it. */}
      <div className="sticky top-0 z-0 h-[100svh] w-full overflow-hidden" style={{ background: "#fbf4ea" }}>
        <FilmBoundary onError={fallBack}>
          <Suspense fallback={null}>
            <Film key={filmKey} clock={clock} quality={quality} copy={filmCopy} onReady={onFilmReady} onError={fallBack} />
          </Suspense>
        </FilmBoundary>
        {state === "loading" && (
          <p role="status" className={`absolute inset-x-0 top-1/2 text-center text-[18px] ${lang === "ta" ? "font-['Noto_Serif_Tamil']" : "font-['Cormorant_Garamond'] italic"}`} style={{ color: INK.muted }}>{t("loading")}</p>
        )}
        <p ref={introRef} className={`pointer-events-none absolute inset-x-6 bottom-[14%] text-center text-[24px] leading-snug opacity-0 sm:text-[30px] ${lang === "ta" ? "font-['Noto_Serif_Tamil']" : "font-['Cormorant_Garamond'] italic"}`} style={{ color: INK.charcoal, textShadow: "0 0 18px rgba(252,248,247,0.9)" }}>
          {t("intro")}
        </p>
        <p ref={hintRef} className="pointer-events-none absolute inset-x-6 bottom-[6%] text-center text-[12px] tracking-[0.06em]" style={{ color: INK.charcoal }}>
          {t("hint")}
        </p>
      </div>
      <div ref={track} aria-hidden="true" style={{ height: `${TRACK_SCREENS * 100}svh` }} />
      <div className="relative z-10">
        <MaduraiInvitation invite={invite} lang={lang} art={own} share={share} topBar={topBar || undefined} film />
      </div>
      {!arrived && (
        <div className="fixed right-4 top-[calc(env(safe-area-inset-top)+14px)] z-30 flex items-center gap-1.5">
          <button type="button" onClick={toggleSound} aria-pressed={sound} aria-label={sound ? t("mute") : t("unmute")} title={sound ? t("mute") : t("unmute")} className={`${ghost} w-10 justify-center !px-0`} style={ghostStyle}><SoundIcon on={sound} /></button>
          <button type="button" onClick={skip} className={ghost} style={ghostStyle}>{t("skip")}</button>
        </div>
      )}
      {!arrived && (
        <div aria-hidden="true" className="fixed inset-x-0 top-0 z-30 h-[2px]">
          <div ref={barRef} className="h-full origin-left" style={{ background: INK.ruby, transform: "scaleX(0)" }} />
        </div>
      )}
    </div>
  )
}
