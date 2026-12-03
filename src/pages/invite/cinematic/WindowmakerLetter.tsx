import { Component, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useLenis } from "lenis/react"
import { useReducedMotion } from "motion/react"
import { Icon } from "../../../components/Icon"
import { LangToggle } from "../../../components/layout/Nav"
import { dateParts } from "../../../lib/invite"
import type { Lang } from "../../../lib/i18n"
import { ensureFonts } from "../themes"
import { MasterClock, canUseWebGL, detectQuality, span } from "./madurai/timeline"
import { WindowmakerPage, WindowmakerStill } from "./windowmaker/Letter"
import { WindowmakerAudio } from "./windowmaker/audio"
import { COLOR, FILM_LENGTH, LETTER_ASPECT, layoutFor, progressAt, storyAt, type Handoff } from "./windowmaker/story"
import type { SceneInput } from "./windowmaker/scene"
import type { CinematicSceneProps } from "./types"

/*
 * THE WINDOWMAKER'S LETTER
 *
 * The opening is pinned, not played. The worktable holds still at the top of the page
 * and the guest's scroll moves the camera through the whole sequence, forward and back:
 * along the glass, into the cross, down to the reflection, across the letter. At the end
 * of the track the sheet lands on the real HTML letter, which is revealed in place, and
 * the page then scrolls on as normal. Reduced motion and devices without WebGL get the
 * composed page directly; the builder's preview and the PNG use a dedicated still.
 */

const Film = lazy(() => import("./windowmaker/Film"))

const ui = {
  title: { en: "The Windowmaker’s Letter", ta: "கண்ணாடிக் கலைஞரின் கடிதம்" },
  scroll: { en: "Scroll to begin", ta: "தொடங்க மெல்ல நகர்த்துங்கள்" },
  details: { en: "View details", ta: "விவரங்களைப் பார்க்க" },
  skip: { en: "Skip", ta: "தவிர்க்க" },
  mute: { en: "Mute", ta: "ஒலியை நிறுத்து" },
  unmute: { en: "Turn sound on", ta: "ஒலியை இயக்கு" },
  replay: { en: "Back to start", ta: "தொடக்கத்திற்கு" },
  sample: { en: "Sample invite", ta: "மாதிரி அழைப்பிதழ்" },
}

/** Story time at which the real letter has fully taken over from the 3D sheet. */
const REVEAL_FROM = 19.35
const REVEAL_TO = 19.9

export class FilmBoundary extends Component<{ onError: () => void; children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onError() }
  render() { return this.state.failed ? null : this.props.children }
}

export const SoundIcon = ({ on }: { on: boolean }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" />
    {on ? <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" /> : <path d="m16 9.5 5 5m0-5-5 5" />}
  </svg>
)

export function WindowmakerLetter({ invite, lang, sample = false, size, still = false, art, share, onReady }: CinematicSceneProps) {
  const prefersReduced = useReducedMotion()
  const lenis = useLenis()
  const skipAll = !!size || still
  const own = art || invite.caricature || undefined

  const clock = useMemo(() => new MasterClock(FILM_LENGTH, 0.16), [])
  const audio = useMemo(() => new WindowmakerAudio(), [])
  const [scrolling, setScrolling] = useState(true)
  const [input, setInput] = useState<SceneInput | null>(null)
  const [ink, setInk] = useState<HTMLCanvasElement | null>(null)
  const [drawn, setDrawn] = useState(false)
  const [sound, setSound] = useState(false)
  const [arrived, setArrived] = useState(false)
  const [filmKey, setFilmKey] = useState(0)
  const letterRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const heroRef = useRef<HTMLElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const lastT = useRef(0)

  // Without motion or WebGL, the same page simply opens composed and still.
  useEffect(() => {
    if (prefersReduced || (!skipAll && !canUseWebGL())) setScrolling(false)
  }, [prefersReduced, skipAll])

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

  // Everything outside the 3D scene that follows story time. All of it is reversible.
  useEffect(() => clock.subscribe((t, s) => {
    if (s !== "playing") return
    if (titleRef.current) {
      const o = 1 - span(t, 0.15, 1.1)
      titleRef.current.style.opacity = String(o)
      titleRef.current.style.visibility = o <= 0.001 ? "hidden" : "visible"
    }
    if (barRef.current) barRef.current.style.transform = `scaleX(${Math.min(1, t / REVEAL_TO)})`
    const hero = heroRef.current
    if (hero) {
      hero.style.opacity = String(span(t, REVEAL_FROM, REVEAL_TO))
      hero.inert = t < REVEAL_FROM
    }
    setArrived(t >= REVEAL_FROM)
    // Scrolling back rewinds the cues; sound never plays in reverse.
    if (t < lastT.current - 0.02) audio.seek(t)
    else audio.update(t)
    lastT.current = t
  }), [audio, clock])

  // The page's scroll position is the only clock.
  useEffect(() => {
    if (!scrolling) return
    const read = () => {
      const T = trackRef.current?.offsetHeight
      if (T) clock.scrub(storyAt(Math.max(0, window.scrollY) / T))
    }
    read()
    window.addEventListener("scroll", read, { passive: true })
    return () => window.removeEventListener("scroll", read)
  }, [clock, scrolling])

  /** Measures where the letter sits, so the camera can land the 3D sheet exactly on it. */
  const measure = useCallback(async (): Promise<SceneInput | null> => {
    const el = letterRef.current
    const backdrop = backdropRef.current
    if (!el || !backdrop) return null
    await ensureFonts(["Cormorant Garamond", "Noto Serif Tamil"])
    await document.fonts.ready
    const rect = el.getBoundingClientRect()
    const base = backdrop.getBoundingClientRect()
    const vh = backdrop.clientHeight
    const handoff: Handoff = { rect: { x: rect.x - base.x, y: rect.y - base.y, width: rect.width, height: rect.height }, vw: base.width, vh }
    const nav = navigator as Navigator & { deviceMemory?: number }
    const q = detectQuality(nav)
    return {
      layout: layoutFor(base.width / vh),
      handoff,
      aspect: rect.width / rect.height,
      quality: q === "low" && (nav.deviceMemory ?? 4) > 2 ? "medium" : q,
    }
  }, [])

  /** Photographs the letter's words for the 3D sheet. Slow, so it never holds up the first frame. */
  const capture = useCallback(async (): Promise<HTMLCanvasElement | null> => {
    const el = letterRef.current
    const face = el?.querySelector<HTMLElement>("[data-letter-ink]")
    if (!el || !face) return null
    try {
      const rect = el.getBoundingClientRect()
      const { toCanvas } = await import("html-to-image")
      const fr = face.getBoundingClientRect()
      const pixelRatio = Math.min(4, 2048 / Math.max(1, rect.width))
      const shot = toCanvas(face, { pixelRatio, width: fr.width, height: fr.height, cacheBust: false })
      const raw = await Promise.race([shot, new Promise<null>(r => window.setTimeout(() => r(null), 8000))])
      if (!raw) return null
      const sheet = document.createElement("canvas")
      sheet.width = Math.round(rect.width * pixelRatio)
      sheet.height = Math.round(rect.height * pixelRatio)
      sheet.getContext("2d")!.drawImage(raw, (fr.x - rect.x) * pixelRatio, (fr.y - rect.y) * pixelRatio)
      return sheet
    } catch {
      return null
    }
  }, [])

  const fail = useCallback(() => {
    clock.reset()
    setInput(null)
    setScrolling(false)
  }, [clock])

  // Prepares on arrival, and again if the language or the width changes the letter. The scroll position is never touched.
  const [widthKey, setWidthKey] = useState(0)
  useEffect(() => {
    if (!scrolling || skipAll) return
    let live = true
    if (clock.state === "idle") clock.load()
    void measure().then(
      s => {
        if (!live) return
        if (!s) return fail()
        setInk(null)
        setInput(s)
        setFilmKey(k => k + 1)
        void capture().then(c => { if (live) setInk(c) })
      },
      () => { if (live) fail() },
    )
    return () => { live = false }
  }, [scrolling, skipAll, lang, widthKey, measure, capture, fail, clock])

  useEffect(() => {
    if (!scrolling || skipAll) return
    let w = window.innerWidth
    let timer = 0
    const onResize = () => {
      if (window.innerWidth === w) return // A phone's address bar changes the height only.
      w = window.innerWidth
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setWidthKey(k => k + 1), 260)
    }
    window.addEventListener("resize", onResize)
    return () => {
      window.removeEventListener("resize", onResize)
      window.clearTimeout(timer)
    }
  }, [scrolling, skipAll])

  const onFilmReady = useCallback(() => {
    clock.ready()
    const T = trackRef.current?.offsetHeight
    if (T) clock.seek(storyAt(Math.max(0, window.scrollY) / T))
    setDrawn(true)
  }, [clock])

  // A hidden page goes quiet; the picture has nothing to do until the scroll moves.
  useEffect(() => {
    const onVis = () => (document.hidden ? audio.pause() : audio.resume())
    document.addEventListener("visibilitychange", onVis)
    return () => document.removeEventListener("visibilitychange", onVis)
  }, [audio])

  useEffect(() => () => {
    clock.reset()
    audio.dispose()
  }, [audio, clock])

  // Internal seeking, for development and verification only.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const w = window as unknown as { __windowmaker?: unknown }
    w.__windowmaker = {
      clock,
      hold: (t: number) => {
        const T = trackRef.current?.offsetHeight ?? 0
        jump(progressAt(t) * T)
        clock.seek(t)
      },
    }
    return () => { delete w.__windowmaker }
  }, [clock, jump])

  const toEnd = () => {
    const T = trackRef.current?.offsetHeight ?? 0
    jump(T)
    clock.seek(FILM_LENGTH)
  }
  const toStart = () => {
    jump(0)
    clock.seek(0)
    audio.seek(0)
    lastT.current = 0
  }
  const toggleSound = () => {
    const next = !sound
    setSound(next)
    if (next) audio.ensure()
    audio.setMuted(!next)
    if (next) {
      audio.resume()
      audio.seek(clock.time)
    }
  }

  const t = (k: keyof typeof ui) => ui[k][lang as Lang]
  const focus = "focus-visible:outline-2 focus-visible:outline-offset-2"
  const ghost = `flex min-h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-white/75 px-3.5 text-[12.5px] font-medium backdrop-blur-sm transition hover:bg-white ${focus}`
  const ghostStyle = { color: COLOR.charcoal, outlineColor: COLOR.ruby }

  if (skipAll) return <WindowmakerStill invite={invite} lang={lang} art={own} size={size} />

  const topBar = (
    <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 px-4 pt-[calc(env(safe-area-inset-top)+14px)]">
      <div className="flex items-center gap-2">
        {sample && <span className="whitespace-nowrap rounded-full bg-white/70 px-2.5 py-1 text-[10px] uppercase" style={{ color: COLOR.muted }}>{t("sample")}</span>}
        {scrolling && <button type="button" onClick={toStart} className={ghost} style={ghostStyle}><Icon name="clock" size={13} /> {t("replay")}</button>}
      </div>
      <LangToggle />
    </div>
  )

  const d = dateParts(invite.date, lang)
  const stage = scrolling
    ? {
        trackRef,
        heroRef,
        backdrop: (
          <div ref={backdropRef} className="absolute inset-x-0 top-0 h-[100svh]" style={{ opacity: drawn ? 1 : 0, transition: "opacity .6s ease" }}>
            {input && (
              <FilmBoundary onError={fail}>
                <Suspense fallback={null}>
                  <Film key={filmKey} clock={clock} input={input} ink={ink} onReady={onFilmReady} onError={fail} />
                </Suspense>
              </FilmBoundary>
            )}
          </div>
        ),
        overlay: (
          <>
            {/* The title rests on the pinned opening, then lifts away with the first of the scroll. */}
            <div ref={titleRef} className="pointer-events-none absolute inset-x-0 top-0 z-20 flex h-[100svh] flex-col items-center justify-end px-6 pb-[calc(env(safe-area-inset-bottom)+22px)] text-center" style={{ color: COLOR.charcoal }}>
              <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[52%]" style={{ background: `linear-gradient(180deg, rgba(247,242,232,0), rgba(247,242,232,0.94) 34%, ${COLOR.ground} 58%)` }} />
              <p className="relative text-[11.5px]" style={{ color: COLOR.muted }}>{t("title")}</p>
              <h1 className="relative mt-1.5 max-w-[560px] break-words text-[30px] leading-[1.1] sm:text-[40px]" style={lang === "ta" ? { fontFamily: "'Noto Serif Tamil', serif", fontWeight: 600, fontSize: 25 } : { fontFamily: "'Cormorant Garamond', serif", fontStyle: "italic", fontWeight: 500 }}>
                {invite[lang][0]} &amp; {invite[lang][1]}
              </h1>
              <p className="relative mt-1.5 text-[15px] font-semibold" style={{ color: COLOR.ruby }}>{d.day} {d.month} {d.year}</p>
              <p className="relative mt-3 flex items-center gap-2 text-[13.5px] font-medium">
                {t("scroll")}
                <svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke={COLOR.ruby} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M6 13l6 6 6-6" /></svg>
              </p>
              <button type="button" onClick={toEnd} className={`pointer-events-auto relative mt-2 min-h-11 cursor-pointer rounded-full border bg-white/80 px-5 text-[13.5px] font-medium transition hover:bg-white ${focus}`} style={{ borderColor: COLOR.charcoal, outlineColor: COLOR.ruby }}>{t("details")}</button>
            </div>
            {!arrived && (
              <div className="absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 px-4 pt-[calc(env(safe-area-inset-top)+14px)]">
                <div>{sample && <span className="whitespace-nowrap rounded-full bg-white/70 px-2.5 py-1 text-[10px] uppercase" style={{ color: COLOR.muted }}>{t("sample")}</span>}</div>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={toggleSound} aria-pressed={sound} aria-label={sound ? t("mute") : t("unmute")} title={sound ? t("mute") : t("unmute")} className={`${ghost} w-10 justify-center !px-0`} style={ghostStyle}><SoundIcon on={sound} /></button>
                  <button type="button" onClick={toEnd} className={ghost} style={ghostStyle}>{t("skip")}</button>
                  <LangToggle />
                </div>
              </div>
            )}
            <div aria-hidden="true" className="absolute inset-x-0 top-0 z-30 h-[2px]" style={{ opacity: arrived ? 0 : 1 }}>
              <div ref={barRef} className="h-full origin-left" style={{ background: COLOR.ruby, transform: "scaleX(0)" }} />
            </div>
          </>
        ),
      }
    : undefined

  return <WindowmakerPage invite={invite} lang={lang} art={own} share={share} topBar={topBar} motion={!prefersReduced} letterRef={letterRef} aspect={LETTER_ASPECT} stage={stage} />
}
