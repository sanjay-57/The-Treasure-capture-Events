import { Component, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useLenis } from "lenis/react"
import { useReducedMotion } from "motion/react"
import { Icon } from "../../../../components/Icon"
import { LangToggle } from "../../../../components/layout/Nav"
import { dateParts } from "../../../../lib/invite"
import type { Lang } from "../../../../lib/i18n"
import { ensureFonts } from "../../themes"
import { canUseWebGL, detectQuality } from "../madurai/timeline"
import type { CinematicSceneProps } from "../types"
import { VIGNETTES, type VignetteDef, type VignetteId } from "./defs"
import { VignetteDetails, VignetteStill, copy, nameFit, nameStyle, serif } from "./Details"
import type { Builder, WorldCopy } from "./kit"
import { Ornament } from "./ornaments"
import { Progress } from "./progress"

/*
 * A short 3D invitation: one pinned stage, a three-second film, then the invitation.
 *
 *  scroll  The stage stays pinned for one screen of scrolling. Scroll sets the target and the
 *          film chases it at its own pace, so a slow scroll scrubs, a flick plays the whole
 *          three seconds, and scrolling back rewinds.
 *  tap     The guest taps (or simply starts scrolling) and the film plays once.
 *
 * The names are HTML over the final frame, never baked into the render. Without WebGL the
 * stage is a drawn poster; under reduced motion it opens at the final frame. Three.js is
 * fetched only for the stage, the builder's preview and the PNG use a dedicated still.
 */

const Stage = lazy(() => import("./Stage"))

const ui = {
  sample: { en: "Sample invite", ta: "மாதிரி அழைப்பிதழ்" },
  details: { en: "Scroll for the details", ta: "விவரங்களுக்கு நகர்த்துங்கள்" },
  wedding: { en: "The wedding of", ta: "திருமண விழா" },
}

class StageBoundary extends Component<{ onError: () => void; children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onError() }
  render() { return this.state.failed ? null : this.props.children }
}

const span = (p: number, a: number, b: number) => {
  const x = Math.min(1, Math.max(0, (p - a) / (b - a)))
  return x * x * (3 - 2 * x)
}

export function Vignette({ def, invite, lang, sample = false, size, still = false, art, share, onReady }: CinematicSceneProps & { def: VignetteDef }) {
  const prefersReduced = useReducedMotion()
  const lenis = useLenis()
  const skipAll = !!size || still
  const own = art || invite.caricature || undefined
  const p = def.palette
  const names = invite[lang]

  // The PNG waits for the faces it uses.
  useEffect(() => {
    let live = true
    void ensureFonts(["Cormorant Garamond", "Noto Serif Tamil"]).then(() => { if (live) onReady?.() })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const progress = useMemo(() => new Progress(def.duration), [def.duration])
  const quality = useMemo(() => (typeof navigator === "undefined" ? "medium" : detectQuality(navigator as Navigator & { deviceMemory?: number })), [])
  const [webgl] = useState(() => typeof window === "undefined" || canUseWebGL())
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)
  const [build, setBuild] = useState<Builder | null>(null)
  const [opened, setOpened] = useState(false)
  const track = useRef<HTMLElement>(null)
  const textRef = useRef<HTMLDivElement>(null)
  const hintRef = useRef<HTMLDivElement>(null)
  const doneRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const visible = useRef(true)
  const showFilm = webgl && !failed && !skipAll

  useEffect(() => {
    if (!showFilm) return
    let live = true
    def.load().then(b => { if (live) setBuild(() => b) }, () => { if (live) setFailed(true) })
    return () => { live = false }
  }, [def, showFilm])

  // Reduced motion, or no film at all: open on the final frame.
  useEffect(() => {
    if (prefersReduced || !showFilm) progress.jump(1)
  }, [prefersReduced, showFilm, progress])

  // The overlay follows the film directly, with no React state per frame.
  useEffect(() => progress.subscribe(v => {
    const t = textRef.current
    if (t) {
      const k = span(v, 0.72, 0.98)
      t.style.opacity = String(k)
      t.style.transform = `translate3d(0, ${((1 - k) * 14).toFixed(1)}px, 0)`
    }
    if (hintRef.current) hintRef.current.style.opacity = String(1 - span(v, 0.02, 0.16))
    if (hintRef.current) hintRef.current.style.pointerEvents = v > 0.1 ? "none" : "auto"
    if (doneRef.current) doneRef.current.style.opacity = String(span(v, 0.94, 1))
    if (barRef.current) barRef.current.style.transform = `scaleX(${v.toFixed(4)})`
  }), [progress])

  // One loop while the stage is on screen: advance the film and keep its light alive.
  useEffect(() => {
    if (skipAll) return
    let raf = 0
    let last = performance.now()
    const idle = quality !== "low" && showFilm
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const moving = progress.step(dt)
      if (moving || idle) progress.emit()
      raf = visible.current && !document.hidden ? requestAnimationFrame(frame) : 0
    }
    const wake = () => {
      if (!raf && visible.current && !document.hidden) {
        last = performance.now()
        raf = requestAnimationFrame(frame)
      }
    }
    const el = track.current
    const io = el && typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver(([e]) => { visible.current = e.isIntersecting; wake() })
      : null
    if (io && el) io.observe(el)
    document.addEventListener("visibilitychange", wake)
    wake()
    progress.emit()
    return () => {
      cancelAnimationFrame(raf)
      io?.disconnect()
      document.removeEventListener("visibilitychange", wake)
    }
  }, [progress, quality, showFilm, skipAll])

  // Scroll sets the target: a position in scroll mode, a trigger in tap mode.
  useEffect(() => {
    if (skipAll || prefersReduced || !showFilm) return
    const onScroll = () => {
      const el = track.current
      if (!el) return
      const r = el.getBoundingClientRect()
      if (def.mode === "scroll") {
        const travel = Math.max(1, r.height - window.innerHeight)
        progress.target = Math.min(1, Math.max(0, -r.top / (travel * 0.82)))
      } else if (-r.top > 8) setOpened(true)
    }
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
    }
  }, [def.mode, progress, skipAll, prefersReduced, showFilm])

  useEffect(() => {
    if (def.mode === "tap" && opened) progress.target = 1
  }, [def.mode, opened, progress])

  // Inspection, for development and verification only.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const w = window as unknown as { __vignette?: unknown }
    w.__vignette = { progress, seek: (v: number) => { visible.current = true; progress.jump(v) } }
    return () => { delete w.__vignette }
  }, [progress])

  const scrollTo = useCallback((y: number, smooth: boolean) => {
    if (lenis) lenis.scrollTo(y, { immediate: !smooth, duration: 1.4 })
    else window.scrollTo({ top: y, behavior: smooth ? "smooth" : "auto" })
  }, [lenis])

  const start = () => {
    if (def.mode === "tap") setOpened(true)
    else {
      const el = track.current
      if (el) scrollTo(el.offsetTop + (el.offsetHeight - window.innerHeight) * 0.85, true)
    }
  }

  const replay = () => {
    scrollTo(0, false)
    progress.jump(0)
    setOpened(false)
    if (def.mode === "tap") window.setTimeout(() => setOpened(true), 700)
  }

  const copyForWorld: WorldCopy = useMemo(() => {
    const d = dateParts(invite.date, lang)
    const initial = (s: string) => [...(s.trim() || "·")][0].toUpperCase()
    return {
      names: [names[0], names[1]],
      initials: [initial(invite.en[0]), initial(invite.en[1])],
      lang,
      dateLine: `${d.day} ${d.month} ${d.year}`,
    }
  }, [invite.date, invite.en, names, lang])

  const fallBack = useCallback(() => setFailed(true), [])
  const filmReady = useCallback(() => setReady(true), [])

  if (skipAll) return <VignetteStill def={def} invite={invite} lang={lang} art={own} size={size} />

  const d = dateParts(invite.date, lang)
  const fit = nameFit(names, lang, lang === "ta" ? 36 : 52)
  const top = def.textAt === "top"
  const tap = def.mode === "tap"

  return (
    <div lang={lang} data-ln-ta={lang === "ta" ? "" : undefined} style={{ background: p.stage }}>
      <style>{`[data-ln-ta] [class*="tracking-"]{letter-spacing:normal!important}@keyframes vg-cue{0%,100%{transform:translateY(0);opacity:.55}50%{transform:translateY(6px);opacity:1}}`}</style>
      <section ref={track} data-section="film" className="relative" style={{ height: def.mode === "scroll" && showFilm && !prefersReduced ? "205svh" : "100svh" }}>
        <div className="sticky top-0 h-[100svh] overflow-hidden" style={{ background: `radial-gradient(110% 70% at 50% 38%, ${p.stageGlow} 0%, ${p.stage} 70%)`, color: p.overlay }}>
          {/* The drawn poster: while the film loads, and in place of it without WebGL. */}
          <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center transition-opacity duration-700" style={{ opacity: ready && showFilm ? 0 : 1 }}>
            <Ornament id={def.id} color={p.gold} accent={p.overlay} className={`w-[min(62vw,300px)] ${showFilm ? "animate-pulse opacity-40" : "opacity-90"}`} />
          </div>
          {showFilm && build && (
            <div className="absolute inset-0 transition-opacity duration-700" style={{ opacity: ready ? 1 : 0 }} onClick={tap ? start : undefined}>
              <StageBoundary onError={fallBack}>
                <Suspense fallback={null}>
                  <Stage build={build} progress={progress} quality={quality} look={def.look} copy={copyForWorld} fov={def.fov} onReady={filmReady} onError={fallBack} />
                </Suspense>
              </StageBoundary>
            </div>
          )}

          {/* Scrims keep the text legible over any frame. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-28" style={{ background: `linear-gradient(180deg, ${p.stage}cc, transparent)` }} />
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0" style={{ [top ? "top" : "bottom"]: 0, height: "46%", background: `linear-gradient(${top ? "180deg" : "0deg"}, ${p.stage}e6 8%, ${p.stage}80 50%, transparent)` }} />

          <div className="absolute inset-x-4 top-[calc(env(safe-area-inset-top)+14px)] z-10 flex items-center justify-between gap-3">
            {sample ? <span className="whitespace-nowrap rounded-full bg-white/10 px-2.5 py-1 text-[10px] uppercase tracking-[0.12em]" style={{ color: p.overlayMuted }}>{ui.sample[lang]}</span> : <span />}
            <LangToggle dark />
          </div>

          {/* The names, over the last frame. */}
          <div ref={textRef} className={`pointer-events-none absolute inset-x-6 z-10 flex flex-col items-center text-center ${top ? "top-[calc(env(safe-area-inset-top)+70px)]" : "bottom-[calc(env(safe-area-inset-bottom)+64px)]"}`} style={{ opacity: 0 }}>
            <p className="text-[11px] uppercase tracking-[0.3em]" style={{ color: p.overlayMuted }}>{ui.wedding[lang]}</p>
            <h1 className="mt-3 w-full max-w-[640px]" style={{ textShadow: "0 2px 18px rgba(0,0,0,0.45)" }}>
              <span className="block leading-[1.06]" style={{ ...nameStyle(lang), fontSize: fit.css }}>{names[0]}</span>
              <span className="my-1.5 block text-[12px] uppercase tracking-[0.3em]" style={{ color: p.gold }}>{copy.weds[lang]}</span>
              <span className="block leading-[1.06]" style={{ ...nameStyle(lang), fontSize: fit.css }}>{names[1]}</span>
            </h1>
            <p className="mt-3 text-[14px]" style={{ ...serif(lang), color: p.overlayMuted, fontStyle: lang === "ta" ? "normal" : "italic" }}>{def.kicker[lang]} · {d.day} {d.month} {d.year}</p>
          </div>

          {/* How to begin. */}
          {showFilm && !prefersReduced && (
            <div ref={hintRef} className={`absolute inset-x-0 z-10 flex justify-center ${top ? "bottom-[calc(env(safe-area-inset-bottom)+40px)]" : "bottom-[calc(env(safe-area-inset-bottom)+40px)]"}`}>
              <button type="button" onClick={start} className="flex cursor-pointer flex-col items-center gap-2 rounded-full px-5 py-3 text-[13px] font-medium" style={{ color: p.overlay, background: tap ? "rgba(255,255,255,0.12)" : "transparent", backdropFilter: tap ? "blur(8px)" : undefined }}>
                <span className="text-[11px] uppercase tracking-[0.26em]" style={{ color: p.overlayMuted }}>{def.title[lang]}</span>
                <span className="flex items-center gap-2">{tap ? <Icon name="sparkle" size={15} /> : null}{def.hint[lang]}</span>
                {!tap && <span aria-hidden="true" className="mt-1 block h-7 w-px" style={{ background: p.overlay, animation: "vg-cue 1.8s ease-in-out infinite" }} />}
              </button>
            </div>
          )}

          {/* Once it has played: on to the details. */}
          <div ref={doneRef} className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+14px)] z-10 flex justify-center" style={{ opacity: showFilm && !prefersReduced ? 0 : 1 }}>
            <span className="flex items-center gap-1.5 text-[11.5px]" style={{ color: p.overlayMuted }}>{ui.details[lang]} <Icon name="chevronDown" size={14} /></span>
          </div>
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[2px] bg-white/10">
            <div ref={barRef} className="h-full origin-left" style={{ background: p.gold, transform: "scaleX(0)" }} />
          </div>
        </div>
      </section>

      <VignetteDetails def={def} invite={invite} lang={lang as Lang} art={own} share={share} motion={!prefersReduced} onReplay={showFilm && !prefersReduced ? replay : undefined} />
    </div>
  )
}

const of = (id: VignetteId) => (props: CinematicSceneProps) => <Vignette def={VIGNETTES[id]!} {...props} />
export const MangalyamInvite = of("mangalyam")
export const MothiramInvite = of("mothiram")
export const ThaambulamInvite = of("thaambulam")
export const MadalInvite = of("madal")
export const AuraInvite = of("aura")
export const SolenneInvite = of("solenne")
export const PetaliaInvite = of("petalia")
export const CelesteInvite = of("celeste")
export const ThamiraInvite = of("thamira")
export const ValayalInvite = of("valayal")
export const ThoranamInvite = of("thoranam")
export const PadamInvite = of("padam")
export const PallanguzhiInvite = of("pallanguzhi")
export const PanneerInvite = of("panneer")
