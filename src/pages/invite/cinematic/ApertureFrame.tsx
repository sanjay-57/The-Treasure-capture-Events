import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useLenis } from "lenis/react"
import { useReducedMotion } from "motion/react"
import { Icon } from "../../../components/Icon"
import { LangToggle } from "../../../components/layout/Nav"
import { dateParts } from "../../../lib/invite"
import type { Lang } from "../../../lib/i18n"
import { ensureFonts } from "../themes"
import { MasterClock, canUseWebGL, detectQuality, span } from "./madurai/timeline"
import { FilmBoundary, SoundIcon } from "./WindowmakerLetter"
import { WindowmakerAudio } from "./windowmaker/audio"
import { ApertureStill, AperturePage } from "./aperture/Page"
import { Hud, createHud } from "./aperture/Hud"
import { COLOR, FILM_LENGTH, REVEAL_FROM, REVEAL_TO, SOUND_CUES, layoutFor, progressAt, storyAt, type Handoff } from "./aperture/story"
import type { SceneInput } from "./aperture/scene"
import type { CinematicSceneProps } from "./types"

/*
 * APERTURE: THE PERFECT FRAME
 *
 * The standard wedding-photography invitation. The opening is pinned, not played: the
 * 3D darkroom holds still at the top of the page and the guest's scroll moves the camera
 * through it, forward and back. At the end of the track the 3D print lands exactly on the
 * real HTML letter, which is revealed in place, and the page scrolls on as normal. Reduced
 * motion and devices without WebGL get the composed page directly; the builder's preview
 * and the PNG use a dedicated still.
 */

const Film = lazy(() => import("./aperture/Film"))

const ui = {
  title: { en: "Aperture", ta: "ஆப்பர்ச்சர்" },
  tagline: { en: "The perfect frame", ta: "நிறைவான சட்டகம்" },
  scroll: { en: "Scroll to begin", ta: "தொடங்க மெல்ல நகர்த்துங்கள்" },
  details: { en: "View details", ta: "விவரங்களைப் பார்க்க" },
  skip: { en: "Skip", ta: "தவிர்க்க" },
  mute: { en: "Mute", ta: "ஒலியை நிறுத்து" },
  unmute: { en: "Turn sound on", ta: "ஒலியை இயக்கு" },
  replay: { en: "Back to start", ta: "தொடக்கத்திற்கு" },
  sample: { en: "Sample invite", ta: "மாதிரி அழைப்பிதழ்" },
}

export function ApertureFrame({ invite, lang, sample = false, size, still = false, art, share, onReady }: CinematicSceneProps) {
  const prefersReduced = useReducedMotion()
  const lenis = useLenis()
  const skipAll = !!size || still
  const own = art || invite.caricature || undefined

  const clock = useMemo(() => new MasterClock(FILM_LENGTH, 0.16), [])
  const audio = useMemo(() => new WindowmakerAudio(SOUND_CUES), [])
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
  const hudRoot = useRef<HTMLDivElement>(null)
  const hudFn = useRef<ReturnType<typeof createHud> | null>(null)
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

  /** The couple's names, in the coordinates of the pinned stage, for the autofocus box. */
  const namesRect = useCallback(() => {
    const names = heroRef.current?.querySelector<HTMLElement>("[data-hero-names]")
    const stage = backdropRef.current
    if (!names || !stage) return null
    const a = names.getBoundingClientRect()
    const b = stage.getBoundingClientRect()
    return { x: a.x - b.x, y: a.y - b.y, width: a.width, height: a.height }
  }, [])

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
    const stage = backdropRef.current
    if (hudFn.current && stage) hudFn.current(t, { names: namesRect, width: stage.clientWidth, height: stage.clientHeight })
    setArrived(t >= REVEAL_FROM)
    // Scrolling back rewinds the cues; sound never plays in reverse.
    if (t < lastT.current - 0.02) audio.seek(t)
    else audio.update(t)
    lastT.current = t
  }), [audio, clock, namesRect])

  useEffect(() => {
    if (scrolling && hudRoot.current) hudFn.current = createHud(hudRoot.current)
    return () => { hudFn.current = null }
  }, [scrolling])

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

  /** Measures where the print sits on the page, so the camera can land the 3D print exactly on it. */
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

  /** Photographs the print's words for the 3D print. Slow, so it never holds up the first frame. */
  const capture = useCallback(async (): Promise<HTMLCanvasElement | null> => {
    const el = letterRef.current
    if (!el) return null
    try {
      const rect = el.getBoundingClientRect()
      const { toCanvas } = await import("html-to-image")
      const pixelRatio = Math.min(4, 2048 / Math.max(1, rect.width))
      const shot = toCanvas(el, { pixelRatio, width: rect.width, height: rect.height, cacheBust: false, style: { background: "transparent", borderRadius: "0", boxShadow: "none" } })
      const out = await Promise.race([shot, new Promise<null>(r => window.setTimeout(() => r(null), 8000))])
      return out && out.width > 0 && out.height > 0 ? out : null
    } catch {
      return null
    }
  }, [])

  const fail = useCallback(() => {
    clock.reset()
    setInput(null)
    setScrolling(false)
  }, [clock])

  // Prepares on arrival, and again if the language or the width changes the print. The scroll position is never touched.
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

  // Development only: lets a test see whether the print's words were captured.
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __apertureInk?: HTMLCanvasElement | null }).__apertureInk = ink
  }, [ink])

    // Internal seeking, for development and verification only.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const w = window as unknown as { __aperture?: unknown }
    w.__aperture = {
      clock,
      hold: (t: number) => {
        const T = trackRef.current?.offsetHeight ?? 0
        jump(progressAt(t) * T)
        clock.seek(t)
      },
    }
    return () => { delete w.__aperture }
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
  const ghost = `flex min-h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-white/85 px-3.5 text-[12.5px] font-medium backdrop-blur-sm transition hover:bg-white ${focus}`
  const ghostStyle = { color: COLOR.ink, outlineColor: COLOR.ruby }

  if (skipAll) return <ApertureStill invite={invite} lang={lang} art={own} size={size} />

  const topBar = (
    <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 px-4 pt-[calc(env(safe-area-inset-top)+14px)]">
      <div className="flex items-center gap-2">
        {sample && <span className="whitespace-nowrap rounded-full bg-white/80 px-2.5 py-1 text-[10px] uppercase" style={{ color: COLOR.muted }}>{t("sample")}</span>}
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
            <div ref={hudRoot}><Hud /></div>
            {/* The title rests on the pinned opening, then lifts away with the first of the scroll. */}
            <div ref={titleRef} className="pointer-events-none absolute inset-x-0 top-0 z-20 flex h-[100svh] flex-col items-center justify-end px-6 pb-[calc(env(safe-area-inset-bottom)+22px)] text-center text-white">
              <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[58%]" style={{ background: `linear-gradient(180deg, rgba(10,10,11,0), rgba(10,10,11,0.78) 45%, rgba(10,10,11,0.94))` }} />
              <p className="relative text-[11.5px] uppercase tracking-[0.3em]" style={{ color: COLOR.goldBright }}>{t("title")} · {t("tagline")}</p>
              <h1 className="relative mt-2 max-w-[560px] break-words text-[30px] leading-[1.1] sm:text-[40px]" style={lang === "ta" ? { fontFamily: "'Noto Serif Tamil', serif", fontWeight: 600, fontSize: 25 } : { fontFamily: "'Cormorant Garamond', serif", fontStyle: "italic", fontWeight: 500 }}>
                {invite[lang][0]} &amp; {invite[lang][1]}
              </h1>
              <p className="relative mt-1.5 text-[15px] font-semibold" style={{ color: COLOR.goldBright }}>{d.day} {d.month} {d.year}</p>
              <p className="relative mt-3 flex items-center gap-2 text-[13.5px] font-medium">
                {t("scroll")}
                <svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke={COLOR.goldBright} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M6 13l6 6 6-6" /></svg>
              </p>
              <button type="button" onClick={toEnd} className={`pointer-events-auto relative mt-2 min-h-11 cursor-pointer rounded-full border px-5 text-[13.5px] font-medium text-white transition hover:bg-white/10 ${focus}`} style={{ borderColor: "rgba(255,255,255,0.7)", outlineColor: "#fff" }}>{t("details")}</button>
            </div>
            {!arrived && (
              <div className="absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 px-4 pt-[calc(env(safe-area-inset-top)+14px)]">
                <div>{sample && <span className="whitespace-nowrap rounded-full bg-white/80 px-2.5 py-1 text-[10px] uppercase" style={{ color: COLOR.muted }}>{t("sample")}</span>}</div>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={toggleSound} aria-pressed={sound} aria-label={sound ? t("mute") : t("unmute")} title={sound ? t("mute") : t("unmute")} className={`${ghost} w-10 justify-center !px-0`} style={ghostStyle}><SoundIcon on={sound} /></button>
                  <button type="button" onClick={toEnd} className={ghost} style={ghostStyle}>{t("skip")}</button>
                  <div className="rounded-full bg-white/85 backdrop-blur-sm"><LangToggle /></div>
                </div>
              </div>
            )}
            <div aria-hidden="true" className="absolute inset-x-0 top-0 z-30 h-[2px]" style={{ opacity: arrived ? 0 : 1 }}>
              <div ref={barRef} className="h-full origin-left" style={{ background: COLOR.rubyBright, transform: "scaleX(0)" }} />
            </div>
          </>
        ),
      }
    : undefined

  return <AperturePage invite={invite} lang={lang} art={own} share={share} topBar={topBar} motion={!prefersReduced} letterRef={letterRef} stage={stage} />
}
