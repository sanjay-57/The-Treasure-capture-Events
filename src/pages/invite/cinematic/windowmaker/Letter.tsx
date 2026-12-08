import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react"
import { useLenis } from "lenis/react"
import { Icon } from "../../../../components/Icon"
import { Qr } from "../../../../components/Qr"
import type { Lang } from "../../../../lib/i18n"
import { countdown, dateParts, directionsUrl, mapEmbedUrl, rsvpUrl, timeLabel, type Invite } from "../../../../lib/invite"
import { COLOR, LAYOUTS, LETTER_ASPECT, TRACK_SCREENS, deckle, leafPath, oliveBranch, panelPieces, type Pt } from "./story"

/*
 * The invitation itself: real, selectable HTML. The hero is a deckled sheet whose
 * outline the 3D letter shares, so the scroll sequence can land on it exactly. Every section is
 * complete without script; scroll progress only adds reversible motion, through one
 * CSS variable (--p) written by one listener. Invite links keep their data in the
 * URL fragment, so the section links scroll with buttons: a #anchor would erase it.
 */

const copy = {
  invite: { en: "Together they invite you to their wedding", ta: "தங்கள் திருமணத்திற்கு அன்புடன் அழைக்கிறார்கள்" },
  and: { en: "and", ta: "மற்றும்" },
  weds: { en: "weds", ta: "திருமணம்" },
  ceremony: { en: "Ceremony", ta: "நிகழ்வு" },
  rsvp: { en: "RSVP", ta: "வருகை" },
  rsvpLong: { en: "RSVP on WhatsApp", ta: "WhatsApp-ல் வருகை" },
  directions: { en: "Get directions", ta: "வழி காண்க" },
  blessing: { en: "A blessing", ta: "ஆசி" },
  couple: { en: "The couple", ta: "மணமக்கள்" },
  join: { en: "Please join us", ta: "வருகை தாருங்கள்" },
  days: { en: "days", ta: "நாள்" },
  hrs: { en: "hrs", ta: "மணி" },
  min: { en: "min", ta: "நிமி" },
  sec: { en: "sec", ta: "விநா" },
  married: { en: "Just married", ta: "திருமணம் நடந்தேறியது" },
  time: { en: "Time", ta: "நேரம்" },
  map: { en: "Map & QR", ta: "வரைபடம்" },
  scan: { en: "Scan for directions", ta: "வழிக்கு ஸ்கேன் செய்யுங்கள்" },
  share: { en: "Share or download", ta: "பகிர் / சேமி" },
  close: { en: "Close", ta: "மூடு" },
}

const serif = (lang: Lang): CSSProperties => ({ fontFamily: lang === "ta" ? "'Noto Serif Tamil', serif" : "'Cormorant Garamond', serif" })
const nameStyle = (lang: Lang): CSSProperties =>
  lang === "ta"
    ? { fontFamily: "'Noto Serif Tamil', serif", fontWeight: 600 }
    : { fontFamily: "'Cormorant Garamond', serif", fontWeight: 500, fontStyle: "italic" }
const STRIP_FEATHER = "linear-gradient(180deg, transparent, #000 22%, #000 78%, transparent)"
const TAMIL_TRACKING = `[data-wm-ta] [class*="tracking-"]{letter-spacing:normal!important}`

/** Long names step down rather than overflow, counted in graphemes so Tamil is measured fairly. */
export function nameSize(names: [string, string], lang: Lang) {
  const Seg = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: string }) => { segment: (s: string) => Iterable<unknown> } }).Segmenter
  const seg = Seg ? new Seg(lang === "ta" ? "ta" : "en", { granularity: "grapheme" }) : null
  const len = (s: string) => (seg ? [...seg.segment(s)].length : [...s].length)
  const longest = Math.max(len(names[0]), len(names[1]))
  const base = lang === "ta" ? 34 : 50
  return longest > 28 ? base * 0.58 : longest > 20 ? base * 0.68 : longest > 14 ? base * 0.82 : base
}

// ─── Vector glass, for marks and the cover ──────────────────────────────────

const poly = (p: Pt[]) => p.map(([x, y]) => `${x.toFixed(3)},${(-y).toFixed(3)}`).join(" ")

/** The complete artwork seen straight on: the same pieces as the 3D panels, so the cross is the finished one. */
export function MakersMark({ size = 96, style }: { size?: number; style?: CSSProperties }) {
  const L = LAYOUTS.wide
  const { near, mid } = panelPieces(L)
  const edge = `M${-L.shaft} ${L.H}L${-L.shaft} ${-(L.barY - L.bar)}`
  return (
    <svg role="img" aria-label="Glass artwork with a cross" viewBox={`${-L.W - 0.08} ${-L.H - 0.08} ${L.W * 2 + 0.16} ${L.H * 2 + 0.16}`} width={size} height={size * (L.H / L.W)} style={{ display: "block", ...style }}>
      <rect x={-L.W} y={-L.H} width={L.W * 2} height={L.H * 2} fill={COLOR.paper} />
      <polygon points={poly(near)} fill={COLOR.honey} stroke={COLOR.charcoal} strokeWidth="0.03" strokeLinejoin="round" />
      <polygon points={poly(mid)} fill={COLOR.sage} stroke={COLOR.charcoal} strokeWidth="0.03" strokeLinejoin="round" />
      <path d={edge} stroke={COLOR.ruby} strokeWidth="0.09" fill="none" transform="translate(-0.045 0)" />
      <rect x={-L.W} y={-L.H} width={L.W * 2} height={L.H * 2} fill="none" stroke={COLOR.charcoal} strokeWidth="0.05" />
    </svg>
  )
}

/** A vector olive spray, split at its centre line so the two halves can align as a section enters. */
export function OliveHalf({ flip = false, style }: { flip?: boolean; style?: CSSProperties }) {
  const leaves = Array.from({ length: 7 }, (_, i) => {
    const y = 8 + i * 15
    const a = flip ? (i % 2 ? 2.62 : 3.66) : i % 2 ? 0.52 : -0.52
    return <path key={i} d={leafPath(flip ? 30 : 0, y, a, 26 - i * 1.2)} fill={i % 2 ? "#8E9C6E" : "#A5B286"} />
  })
  return (
    <svg aria-hidden="true" viewBox="0 0 30 116" width="30" height="116" style={{ display: "block", ...style }}>
      <path d={flip ? "M30 0V116" : "M0 0V116"} stroke="#7D8D57" strokeWidth="1.6" />
      {leaves}
    </svg>
  )
}

const SmallCross = ({ size = 22, color = COLOR.charcoal }: { size?: number; color?: string }) => (
  <svg aria-hidden="true" viewBox="0 0 24 36" width={size * 0.67} height={size} style={{ display: "block" }}>
    <rect x="10.4" y="0" width="3.2" height="36" fill={color} />
    <rect x="2" y="9.5" width="20" height="3.2" fill={color} />
  </svg>
)

export function Countdown({ invite, lang }: { invite: Invite; lang: Lang }) {
  const [c, setC] = useState(() => countdown(invite))
  useEffect(() => {
    setC(countdown(invite))
    const id = window.setInterval(() => setC(countdown(invite)), 1000)
    return () => window.clearInterval(id)
  }, [invite])
  if (c.done) return <p className="text-[15px]" style={{ color: COLOR.ruby }}>{copy.married[lang]}</p>
  const cells: [number, string][] = [[c.days, copy.days[lang]], [c.hours, copy.hrs[lang]], [c.minutes, copy.min[lang]], [c.seconds, copy.sec[lang]]]
  return (
    <div className="flex justify-center gap-5" role="timer" aria-live="off">
      {cells.map(([n, l]) => (
        <div key={l} className="flex flex-col items-center">
          <span className="font-['Cormorant_Garamond'] text-[26px] font-semibold leading-none tabular-nums">{String(n).padStart(2, "0")}</span>
          <span className="mt-1 text-[10px] uppercase tracking-[0.1em]" style={{ color: COLOR.muted }}>{l}</span>
        </div>
      ))}
    </div>
  )
}

export function Sheet({ label, close, onClose, children }: { label: string; close: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", k)
    return () => window.removeEventListener("keydown", k)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center">
      <button type="button" aria-label={close} onClick={onClose} className="absolute inset-0 cursor-default bg-[#29262A]/40" />
      <div role="dialog" aria-modal="true" aria-label={label} data-lenis-prevent className="relative max-h-[88%] w-full max-w-[520px] overflow-y-auto rounded-t-[22px] bg-white px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-4" style={{ color: COLOR.charcoal }}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-[12px] uppercase tracking-[0.2em]" style={{ color: COLOR.muted }}>{label}</p>
          <button type="button" autoFocus onClick={onClose} aria-label={close} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full" style={{ background: COLOR.ground }}>
            <Icon name="x" size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

/** One listener: each [data-scrub] gets --p, 0 entering to 1 leaving the screen. Exact in both directions. */
export function useScrub(root: RefObject<HTMLDivElement | null>, enabled: boolean) {
  useEffect(() => {
    const el = root.current
    if (!el) return
    const nodes = [...el.querySelectorAll<HTMLElement>("[data-scrub]")]
    if (!enabled) {
      for (const n of nodes) n.style.setProperty("--p", n.dataset.scrub === "rest" ? "0.5" : "1")
      return
    }
    let raf = 0
    const paint = () => {
      raf = 0
      const vh = window.innerHeight || 1
      for (const n of nodes) {
        const r = n.getBoundingClientRect()
        const p = (vh - r.top) / (vh + r.height)
        n.style.setProperty("--p", Math.min(1, Math.max(0, p)).toFixed(4))
      }
    }
    const req = () => {
      if (!raf) raf = requestAnimationFrame(paint)
    }
    paint()
    window.addEventListener("scroll", req, { passive: true })
    window.addEventListener("resize", req)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener("scroll", req)
      window.removeEventListener("resize", req)
    }
  }, [root, enabled])
}

/** The clip-path shared with the 3D sheet. */
export const useDeckleClip = () =>
  useMemo(() => `polygon(${deckle(LETTER_ASPECT).map(([x, y]) => `${(x * 100).toFixed(2)}% ${(y * 100).toFixed(2)}%`).join(",")})`, [])

/** The face of the letter: the words the film's sheet carries, and the page keeps. */
function LetterFace({ invite, lang }: { invite: Invite; lang: Lang }) {
  const names = invite[lang]
  const other: Lang = lang === "ta" ? "en" : "ta"
  const d = dateParts(invite.date, lang)
  const size = nameSize(names, lang)
  return (
    <div data-letter-face className="relative flex flex-col items-center px-[11%] py-[7%] text-center" style={{ color: COLOR.charcoal, textRendering: "geometricPrecision" }}>
      <SmallCross />
      <p className="mt-3 text-[13px] leading-snug" style={{ color: COLOR.muted }}>{copy.invite[lang]}</p>
      <h1 className="mt-4 w-full">
        <span className="block break-words leading-[1.06]" style={{ ...nameStyle(lang), fontSize: size }}>{names[0]}</span>
        <span className="my-1 block text-[11px] uppercase tracking-[0.3em]" style={{ color: COLOR.muted }}>{copy.weds[lang]}</span>
        <span className="block break-words leading-[1.06]" style={{ ...nameStyle(lang), fontSize: size }}>{names[1]}</span>
      </h1>
      <p className="mt-2 max-w-full break-words text-[13px]" style={{ ...serif(other), color: COLOR.muted }}>{invite[other][0]} · {invite[other][1]}</p>
      <p className="mt-5 font-['Cormorant_Garamond'] text-[25px] font-semibold leading-tight" style={{ ...serif(lang), color: COLOR.ruby, fontSize: lang === "ta" ? 19 : 25 }}>{d.day} {d.month} {d.year}</p>
      <p className="mt-0.5 text-[13px]" style={{ color: COLOR.muted }}>{d.weekday}{invite.time ? ` · ${timeLabel(invite.time, lang)}` : ""}</p>
      <p className="mt-3 max-w-full break-words font-['Cormorant_Garamond'] text-[20px] font-semibold leading-tight">{invite.venue}</p>
      {invite.address && <p className="mt-0.5 max-w-full break-words text-[13px]" style={{ color: COLOR.muted }}>{invite.address}</p>}
    </div>
  )
}

/** The blind-embossed branch as it rests on the finished page. */
function EmbossedBranch({ aspect }: { aspect: number }) {
  const b = useMemo(() => oliveBranch(aspect), [aspect])
  const k = 1 / aspect
  return (
    <svg aria-hidden="true" viewBox={`0 0 1 ${k}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
      <path d={`M${b.stem.map(([x, y]) => `${x.toFixed(4)} ${(y * k).toFixed(4)}`).join("L")}`} fill="none" stroke="rgba(120,100,72,0.1)" strokeWidth="0.003" />
      {b.leaves.map((l, i) => <path key={i} d={leafPath(l.x, l.y * k, l.angle, l.length)} fill="rgba(120,100,72,0.06)" stroke="rgba(255,255,255,0.8)" strokeWidth="0.0012" />)}
    </svg>
  )
}

export function WindowmakerPage({ invite, lang, art, share, topBar, motion = true, letterRef, aspect, stage }: {
  invite: Invite
  lang: Lang
  art?: string
  share?: ReactNode
  topBar?: ReactNode
  motion?: boolean
  letterRef?: RefObject<HTMLDivElement | null>
  aspect: number
  /** When present, the letter section is pinned over this 3D backdrop and revealed by the scroll. */
  stage?: { backdrop: ReactNode; overlay: ReactNode; trackRef: RefObject<HTMLDivElement | null>; heroRef: RefObject<HTMLElement | null> }
}) {
  const root = useRef<HTMLDivElement>(null)
  const lenis = useLenis()
  const [sheet, setSheet] = useState<"map" | "share" | null>(null)
  useScrub(root, motion)
  const clip = useDeckleClip()
  const names = invite[lang]
  const d = dateParts(invite.date, lang)
  const rsvp = rsvpUrl(invite, lang)
  const go = (id: string) => {
    const el = root.current?.querySelector<HTMLElement>(`[data-section="${id}"]`)
    if (!el) return
    if (lenis && motion) lenis.scrollTo(el, { duration: 1 })
    else el.scrollIntoView()
  }
  const size = nameSize(names, lang)
  const section = "relative px-6 py-[11svh]"
  const label = "text-[12px] uppercase tracking-[0.24em]"
  const blessing = invite.parents?.[lang]
  const heroSection = (
      <section ref={stage?.heroRef} data-section="letter" className="relative z-10 flex min-h-[100svh] flex-col items-center justify-center gap-5 px-4 pb-8 pt-[calc(env(safe-area-inset-top)+72px)]" style={stage ? { opacity: 0 } : undefined}>
        {topBar}
        <div className="w-full" style={{ maxWidth: `min(520px, calc((100svh - 248px) * ${LETTER_ASPECT}))`, minWidth: "min(330px, 100%)", filter: "drop-shadow(0 18px 26px rgba(70,55,40,0.17))" }}>
          <div ref={letterRef} data-letter className="relative flex w-full items-center justify-center" style={{ background: COLOR.paper, clipPath: clip, aspectRatio: String(LETTER_ASPECT) }}>
            <EmbossedBranch aspect={aspect} />
            <div data-letter-ink className="relative w-full"><LetterFace invite={invite} lang={lang} /></div>
          </div>
        </div>
        <Countdown invite={invite} lang={lang} />
        <nav aria-label="Sections" className="flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => go("ceremony")} className="min-h-11 cursor-pointer rounded-full px-5 text-[14px] font-semibold text-white transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2" style={{ background: COLOR.ruby, outlineColor: COLOR.ruby }}>{copy.ceremony[lang]}</button>
          <button type="button" onClick={() => go("rsvp")} className="min-h-11 cursor-pointer rounded-full border bg-white/70 px-5 text-[14px] font-medium transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2" style={{ borderColor: COLOR.line, outlineColor: COLOR.ruby }}>{copy.rsvp[lang]}</button>
        </nav>
      </section>
  )

  return (
    <div ref={root} lang={lang} data-wm-ta={lang === "ta" ? "" : undefined} className="relative isolate overflow-x-clip" style={{ color: COLOR.charcoal, background: COLOR.ground }}>
      <style>{TAMIL_TRACKING}</style>

      {stage ? (
        <div className="relative">
          {/* Pinned while the track passes beneath it. When the track ends it scrolls away with the page. */}
          <div className="sticky top-0 min-h-[100svh] overflow-hidden" style={{ background: COLOR.ground }}>
            {stage.backdrop}
            {heroSection}
            {stage.overlay}
          </div>
          <div ref={stage.trackRef} aria-hidden="true" style={{ height: `${TRACK_SCREENS * 100}svh` }} />
        </div>
      ) : heroSection}

      {/* 1. The couple. A ruby strip in the margin; its coloured shadow crosses the blank margin toward the portrait. */}
      <section data-section="couple" data-scrub className={`${section} overflow-hidden`} style={{ background: `linear-gradient(180deg, ${COLOR.ground}, ${COLOR.paper} 22%)` }}>
        <div aria-hidden="true" className="absolute inset-y-0 left-[max(14px,calc(50%-330px))] w-[7px]" style={{ background: `linear-gradient(90deg, ${COLOR.ruby}, #C93A4E 55%, ${COLOR.ruby})`, maskImage: STRIP_FEATHER, WebkitMaskImage: STRIP_FEATHER }} />
        <div aria-hidden="true" className="absolute inset-y-0 left-[max(21px,calc(50%-323px))] w-[min(62vw,380px)]" style={{ background: "linear-gradient(90deg, rgba(170,16,39,0.3), rgba(170,16,39,0))", transformOrigin: "0 50%", transform: "scaleX(calc(0.12 + var(--p, 1) * 1.1))", opacity: "calc(0.3 + var(--p, 1) * 0.5)", maskImage: STRIP_FEATHER, WebkitMaskImage: STRIP_FEATHER }} />
        <div className="relative mx-auto flex max-w-[560px] flex-col items-center pl-6 text-center">
          <h2 className={label} style={{ color: COLOR.muted }}>{copy.couple[lang]}</h2>
          {art ? (
            <figure className="mt-7 border bg-white p-2.5 shadow-[0_22px_44px_-30px_rgba(41,38,42,0.6)]" style={{ borderColor: COLOR.line }}>
              {/* Contain, not cover: a chosen portrait keeps its proportions and is never cropped through a face. */}
              <img src={art} alt={copy.couple[lang]} draggable={false} crossOrigin={art.startsWith("http") ? "anonymous" : undefined} className="block max-h-[58svh] max-w-full object-contain" />
            </figure>
          ) : (
            <div className="mt-7 w-full">
              <p className="break-words leading-[1.08]" style={{ ...nameStyle(lang), fontSize: size * 1.12 }}>{names[0]}</p>
              <p className="my-2 text-[12px] uppercase tracking-[0.3em]" style={{ color: COLOR.ruby }}>{copy.and[lang]}</p>
              <p className="break-words leading-[1.08]" style={{ ...nameStyle(lang), fontSize: size * 1.12 }}>{names[1]}</p>
            </div>
          )}
        </div>
      </section>

      {/* 2. The ceremony. A small panel turns a few degrees with the scroll; its highlight travels, the words stay still. */}
      <section data-section="ceremony" data-scrub className={section} style={{ background: COLOR.paper }}>
        <div className="mx-auto grid max-w-[720px] items-center gap-8 sm:grid-cols-[150px_1fr]">
          <div aria-hidden="true" className="relative mx-auto h-[190px] w-[120px]" style={{ perspective: "520px" }}>
            <div className="absolute inset-0 overflow-hidden border-2" style={{ borderColor: COLOR.charcoal, background: `linear-gradient(160deg, ${COLOR.blush}, ${COLOR.paper} 55%, ${COLOR.sage})`, transform: "rotateY(calc(-11deg + var(--p, 0.5) * 22deg))", transformStyle: "preserve-3d" }}>
              <div className="absolute inset-y-[-20%] w-[26%] rotate-12" style={{ left: "calc(-30% + var(--p, 0.5) * 150%)", background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.95), rgba(255,255,255,0))" }} />
              <div className="absolute inset-y-0 left-1/2 w-[8%] -translate-x-1/2" style={{ background: COLOR.paper, boxShadow: `0 0 0 1px ${COLOR.charcoal}` }} />
              <div className="absolute inset-x-[14%] top-[28%] h-[8%]" style={{ background: COLOR.paper, boxShadow: `0 0 0 1px ${COLOR.charcoal}` }} />
            </div>
          </div>
          <div className="text-center sm:text-left">
            <h2 className={label} style={{ color: COLOR.muted }}>{copy.ceremony[lang]}</h2>
            <p className="mt-4 font-['Cormorant_Garamond'] text-[34px] font-semibold leading-tight" style={{ ...serif(lang), color: COLOR.ruby, fontSize: lang === "ta" ? 25 : 34 }}>{d.day} {d.month} {d.year}</p>
            <p className="mt-1 text-[15px]" style={{ color: COLOR.muted }}>{d.weekday}{invite.time ? ` · ${copy.time[lang]} ${timeLabel(invite.time, lang)}` : ""}</p>
            <p className="mt-5 break-words font-['Cormorant_Garamond'] text-[27px] font-semibold leading-tight">{invite.venue}</p>
            {invite.address && <p className="mt-1 break-words text-[14px]" style={{ color: COLOR.muted }}>{invite.address}</p>}
            <a href={directionsUrl(invite)} target="_blank" rel="noreferrer" className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-full border bg-white px-6 text-[14px] font-semibold transition hover:bg-[#F7F2E8]" style={{ borderColor: COLOR.charcoal }}>
              <Icon name="arrowUpRight" size={15} /> {copy.directions[lang]}
            </a>
          </div>
        </div>
      </section>

      {/* 3. The blessing: only if supplied, set exactly as written, revealed as one whole block. */}
      {blessing && (
        <section data-section="blessing" data-scrub className={`${section} overflow-hidden text-center`} style={{ background: COLOR.ground }}>
          <div className="relative mx-auto flex max-w-[640px] items-center justify-center gap-5">
            <div className="flex shrink-0" style={{ transform: "translateX(calc((1 - min(1, var(--p, 1) * 2.4)) * -34px))", opacity: "min(1, calc(var(--p, 1) * 3))" }}><OliveHalf flip /></div>
            <div className="min-w-0">
              <h2 className={label} style={{ color: COLOR.muted }}>{copy.blessing[lang]}</h2>
              <p className="mt-4 break-words text-[23px] leading-snug" style={{ ...serif(lang), opacity: "min(1, calc(var(--p, 1) * 3))" }}>{blessing}</p>
            </div>
            <div className="flex shrink-0" style={{ transform: "translateX(calc((1 - min(1, var(--p, 1) * 2.4)) * 34px))", opacity: "min(1, calc(var(--p, 1) * 3))" }}><OliveHalf /></div>
          </div>
        </section>
      )}

      {/* The reception has no field in the invitation data, so nothing is shown and no gap is left. */}

      {/* 4. RSVP: names, date and actions lead; the finished glass is a modest maker's mark. */}
      <section data-section="rsvp" className="relative px-6 pb-10 pt-[11svh]" style={{ background: `linear-gradient(180deg, ${COLOR.ground}, ${COLOR.paper})` }}>
        <div className="mx-auto flex max-w-[620px] flex-col items-center gap-6 text-center sm:flex-row sm:items-center sm:gap-10 sm:text-left">
          <div className="min-w-0 flex-1">
            <h2 className={label} style={{ color: COLOR.muted }}>{copy.join[lang]}</h2>
            <p className="mt-3 break-words leading-[1.1]" style={{ ...nameStyle(lang), fontSize: size * 0.86 }}>{names[0]} &amp; {names[1]}</p>
            <p className="mt-2 text-[16px] font-semibold" style={{ color: COLOR.ruby }}>{d.day} {d.month} {d.year}</p>
            <div className="mt-5 flex flex-col items-center gap-2.5 sm:items-start">
              {rsvp && (
                <a href={rsvp} target="_blank" rel="noreferrer" className="flex min-h-12 w-full max-w-[300px] items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold text-white transition hover:brightness-110" style={{ background: COLOR.ruby }}>
                  <Icon name="whatsapp" size={15} /> {copy.rsvpLong[lang]}
                </a>
              )}
              <a href={directionsUrl(invite)} target="_blank" rel="noreferrer" className="flex min-h-12 w-full max-w-[300px] items-center justify-center gap-2 rounded-full border bg-white/85 px-5 text-[14px] font-semibold transition hover:bg-white" style={{ borderColor: COLOR.charcoal }}>
                <Icon name="arrowUpRight" size={15} /> {copy.directions[lang]}
              </a>
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" onClick={() => setSheet("map")} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border bg-white/85 px-4 text-[13px] font-medium transition hover:bg-white" style={{ borderColor: COLOR.line }}><Icon name="mapPin" size={15} /> {copy.map[lang]}</button>
                {share && <button type="button" onClick={() => setSheet("share")} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border bg-white/85 px-4 text-[13px] font-medium transition hover:bg-white" style={{ borderColor: COLOR.line }}><Icon name="share" size={15} /> {copy.share[lang]}</button>}
              </div>
            </div>
          </div>
          <MakersMark size={108} />
        </div>
        <p className="mt-9 text-center text-[11px]" style={{ color: COLOR.muted }}>The Treasure Captures Events · Madurai</p>
      </section>

      {sheet === "map" && (
        <Sheet label={copy.map[lang]} close={copy.close[lang]} onClose={() => setSheet(null)}>
          <p className="font-['Cormorant_Garamond'] text-[22px] font-semibold leading-tight">{invite.venue}</p>
          {invite.address && <p className="mt-1 text-[13px]" style={{ color: COLOR.muted }}>{invite.address}</p>}
          <iframe title={invite.venue} src={mapEmbedUrl(invite)} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="mt-3 block h-56 w-full rounded-2xl border" style={{ borderColor: COLOR.line }} />
          <div className="mt-4 flex items-center gap-4">
            <Qr text={directionsUrl(invite)} size={104} color={COLOR.charcoal} background="#ffffff" label={copy.scan[lang]} className="shrink-0 rounded-xl" />
            <div className="flex flex-1 flex-col gap-2">
              <p className="text-[13px]" style={{ color: COLOR.muted }}>{copy.scan[lang]}</p>
              <a href={directionsUrl(invite)} target="_blank" rel="noreferrer" className="flex min-h-11 items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-white" style={{ background: COLOR.ruby }}><Icon name="mapPin" size={15} /> {copy.directions[lang]}</a>
            </div>
          </div>
        </Sheet>
      )}
      {sheet === "share" && <Sheet label={copy.share[lang]} close={copy.close[lang]} onClose={() => setSheet(null)}>{share}</Sheet>}
    </div>
  )
}

/** The dedicated still: builder's preview and the 1080px PNG, with the finished cross and no controls. */
export function WindowmakerStill({ invite, lang, art, size }: { invite: Invite; lang: Lang; art?: string; size?: { w: number; h: number } }) {
  const names = invite[lang]
  const other: Lang = lang === "ta" ? "en" : "ta"
  const d = dateParts(invite.date, lang)
  const px = nameSize(names, lang) * 0.86
  return (
    <div lang={lang} data-wm-ta={lang === "ta" ? "" : undefined} className="relative isolate flex flex-col items-center overflow-hidden px-7 text-center" style={{ ...(size ? { width: size.w, height: size.h } : { minHeight: "100svh" }), color: COLOR.charcoal, background: `linear-gradient(180deg, ${COLOR.paper}, ${COLOR.ground})` }}>
      <style>{TAMIL_TRACKING}</style>
      <div aria-hidden="true" className="absolute inset-[11px] border" style={{ borderColor: COLOR.line }} />
      <div className="relative mt-7 shrink-0"><MakersMark size={art ? 76 : 108} /></div>
      <div className="relative flex min-h-0 w-full flex-1 flex-col items-center justify-center py-2">
        {art && <img src={art} alt="" crossOrigin={art.startsWith("http") ? "anonymous" : undefined} className="mb-2.5 block max-h-[118px] max-w-[190px] border bg-white object-contain p-1" style={{ borderColor: COLOR.line }} />}
        {invite.parents?.[lang] && <p className="mb-2 max-w-full break-words text-[12.5px] leading-snug" style={{ color: COLOR.muted }}>{invite.parents[lang]}</p>}
        <h1 className="w-full">
          <span className="block break-words leading-[1.08]" style={{ ...nameStyle(lang), fontSize: px }}>{names[0]}</span>
          <span className="my-0.5 block text-[10px] uppercase tracking-[0.3em]" style={{ color: COLOR.muted }}>{copy.weds[lang]}</span>
          <span className="block break-words leading-[1.08]" style={{ ...nameStyle(lang), fontSize: px }}>{names[1]}</span>
        </h1>
        <p className="mt-1.5 max-w-full break-words text-[12.5px]" style={{ ...serif(other), color: COLOR.muted }}>{invite[other][0]} · {invite[other][1]}</p>
        <p className="mt-3 font-semibold" style={{ ...serif(lang), color: COLOR.ruby, fontSize: lang === "ta" ? 17 : 23 }}>{d.day} {d.month} {d.year}</p>
        <p className="text-[12.5px]" style={{ color: COLOR.muted }}>{d.weekday}{invite.time ? ` · ${timeLabel(invite.time, lang)}` : ""}</p>
        <p className="mt-2 max-w-full break-words font-['Cormorant_Garamond'] text-[20px] font-semibold leading-tight">{invite.venue}</p>
        {invite.address && <p className="mt-0.5 max-w-full break-words text-[12px] leading-snug" style={{ color: COLOR.muted }}>{invite.address}</p>}
      </div>
      <div className="relative mb-7 flex shrink-0 items-center justify-center gap-3">
        <Qr text={directionsUrl(invite)} size={80} color={COLOR.charcoal} background="#ffffff" label={copy.scan[lang]} className="rounded-lg" />
        <div className="max-w-[140px] text-left text-[10.5px] leading-snug" style={{ color: COLOR.muted }}>
          <p style={{ color: COLOR.charcoal }}>{copy.scan[lang]}</p>
          <p className="mt-1">The Treasure Captures Events</p>
        </div>
      </div>
    </div>
  )
}
