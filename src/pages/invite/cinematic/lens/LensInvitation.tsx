import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { useLenis } from "lenis/react"
import { Icon } from "../../../../components/Icon"
import { Qr } from "../../../../components/Qr"
import type { Lang } from "../../../../lib/i18n"
import { calendarUrl, countdown, dateParts, directionsUrl, mapEmbedUrl, rsvpUrl, timeLabel, type Invite } from "../../../../lib/invite"
import { COLOR, TAGLINE } from "./story"

/*
 * The invitation as a page of connected sections, plus `LensStill`, the dedicated
 * composition for the builder's preview and the 1080px PNG. Every block is plain,
 * complete HTML: scroll motion is only added on top by `useScrollMotion`, so if it
 * never runs, or the guest prefers reduced motion, everything is simply there.
 *
 * The film ends on the album's ivory page; this page begins on the same ivory and warms
 * into champagne and blush: the celebratory palette after the darkroom's charcoal.
 *
 * Invite links keep their data in the URL fragment, so the section menu scrolls with
 * buttons. A native #anchor would overwrite the invitation itself.
 */

const copy = {
  weds: { en: "weds", ta: "திருமணம்" },
  discover: { en: "Scroll to discover", ta: "தொடர்ந்து காண நகர்த்துங்கள்" },
  request: { en: "Together with their families, request the pleasure of your company at their wedding", ta: "தங்கள் குடும்பத்தினருடன், தங்கள் திருமணத்திற்கு உங்களை அன்புடன் அழைக்கின்றனர்" },
  story: { en: "Our story, in frames", ta: "சட்டகங்களில் எங்கள் கதை" },
  muhurtham: { en: "The Muhurtham", ta: "முகூர்த்தம்" },
  muhurthamAt: { en: "Muhurtham", ta: "முகூர்த்த நேரம்" },
  also: { en: "Also celebrating", ta: "மேலும் நிகழ்வுகள்" },
  blessing: { en: "With the blessings of", ta: "இவர்களின் நல்லாசியுடன்" },
  join: { en: "Be in the picture", ta: "எங்கள் படத்தில் நீங்களும்" },
  menuCeremony: { en: "Muhurtham", ta: "முகூர்த்தம்" },
  menuRsvp: { en: "RSVP", ta: "வருகை" },
  days: { en: "days", ta: "நாள்" },
  hrs: { en: "hrs", ta: "மணி" },
  min: { en: "min", ta: "நிமி" },
  sec: { en: "sec", ta: "விநா" },
  married: { en: "Happily married", ta: "இனிதே திருமணம் நடந்தேறியது" },
  directions: { en: "Directions", ta: "வழி" },
  calendar: { en: "Add to calendar", ta: "நாட்காட்டியில் சேர்" },
  rsvp: { en: "RSVP on WhatsApp", ta: "WhatsApp-ல் வருகை" },
  map: { en: "Map & QR", ta: "வரைபடம்" },
  scan: { en: "Scan for directions", ta: "வழிக்கு ஸ்கேன் செய்யுங்கள்" },
  share: { en: "Share or download", ta: "பகிர் / சேமி" },
  close: { en: "Close", ta: "மூடு" },
  portrait: { en: "The couple", ta: "மணமக்கள்" },
  venueSoon: { en: "Venue to be announced", ta: "இடம் விரைவில் அறிவிக்கப்படும்" },
}

const nameStyle = (lang: Lang): CSSProperties =>
  lang === "ta"
    ? { fontFamily: "'Noto Serif Tamil', serif", fontWeight: 600 }
    : { fontFamily: "'Cormorant Garamond', serif", fontWeight: 500, fontStyle: "italic" }
const serif = (lang: Lang): CSSProperties => ({ fontFamily: lang === "ta" ? "'Noto Serif Tamil', serif" : "'Cormorant Garamond', serif" })

/** Long names step down rather than overflow; counted in graphemes, so Tamil is measured fairly. */
function nameSize(names: [string, string], lang: Lang, fixed: boolean) {
  const Seg = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: string }) => { segment: (s: string) => Iterable<unknown> } }).Segmenter
  const seg = Seg ? new Seg(lang === "ta" ? "ta" : "en", { granularity: "grapheme" }) : null
  const len = (s: string) => (seg ? [...seg.segment(s)].length : [...s].length)
  const longest = Math.max(len(names[0]), len(names[1]))
  const base = lang === "ta" ? 40 : 58
  const size = longest > 28 ? base * 0.56 : longest > 20 ? base * 0.68 : longest > 14 ? base * 0.82 : base
  // No single word may be wider than the column: Tamil clusters run about 1.3 em, Latin letters about 0.5 em.
  const word = Math.max(...names.flatMap(n => n.split(/\s+/)).map(len), 1)
  const em = lang === "ta" ? 1.3 : 0.52
  if (fixed) return Math.min(size * 0.82, 300 / (word * em))
  return `min(clamp(${Math.round(size * 0.74)}px, ${(size / 3.9).toFixed(1)}vw, ${Math.round(size * 1.2)}px), ${(86 / (word * em)).toFixed(2)}vw, ${Math.round(500 / (word * em))}px)`
}

// ─── Marks, in SVG so the PNG captures them exactly ──────────────────────────

/** A nine-bladed iris, half open. The page's mark. */
export function ApertureMark({ size = 30, color = COLOR.bronze }: { size?: number; color?: string }) {
  const blades = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * Math.PI * 2
    const r = 5.2
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    const tx = -Math.sin(a)
    const ty = Math.cos(a)
    return `M${(x - tx * 6).toFixed(2)} ${(y - ty * 6).toFixed(2)}L${(x + tx * 9).toFixed(2)} ${(y + ty * 9).toFixed(2)}`
  })
  return (
    <svg aria-hidden="true" viewBox="-12 -12 24 24" width={size} height={size} style={{ display: "block" }}>
      <defs>
        <clipPath id="ttc-iris-clip"><circle r="10.4" /></clipPath>
      </defs>
      <circle r="11" fill="none" stroke={color} strokeWidth="1.1" />
      <g clipPath="url(#ttc-iris-clip)" stroke={color} strokeWidth="0.8" fill="none">{blades.map(d => <path key={d} d={d} />)}</g>
      <circle r="1.1" fill={color} />
    </svg>
  )
}

/** A short run of 35 mm film: frames and sprocket holes. Decorative edges between sections. */
export function FilmBand({ className = "", style, frames = 7 }: { className?: string; style?: CSSProperties; frames?: number }) {
  const fw = 60
  const w = frames * fw
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${w} 40`} preserveAspectRatio="xMidYMid slice" className={`pointer-events-none block w-full ${className}`} style={style}>
      <rect width={w} height="40" fill={COLOR.charcoal} />
      {Array.from({ length: frames * 6 }, (_, i) => (
        <g key={i}>
          <rect x={i * 10 + 3} y="3" width="4.5" height="4" rx="1" fill={COLOR.ivory} opacity="0.9" />
          <rect x={i * 10 + 3} y="33" width="4.5" height="4" rx="1" fill={COLOR.ivory} opacity="0.9" />
        </g>
      ))}
      {Array.from({ length: frames }, (_, i) => (
        <rect key={i} x={i * fw + 3} y="10" width={fw - 6} height="20" rx="1.5" fill={i % 2 ? "#3a3028" : "#4a3d31"} stroke={COLOR.champagne} strokeOpacity="0.35" strokeWidth="0.6" />
      ))}
    </svg>
  )
}

/** The lens seen head on: coated glass, a lettered ring and the iris. The cover's picture. */
export function LensArt({ className = "", style }: { className?: string; style?: CSSProperties }) {
  const blades = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * Math.PI * 2 + 0.3
    const r = 34
    const x = 160 + Math.cos(a) * r
    const y = 160 + Math.sin(a) * r
    const tx = -Math.sin(a)
    const ty = Math.cos(a)
    const ox = Math.cos(a)
    const oy = Math.sin(a)
    return `M${x - tx * 30} ${y - ty * 30}L${x + tx * 70} ${y + ty * 70}L${x + tx * 70 + ox * 60} ${y + ty * 70 + oy * 60}L${x - tx * 30 + ox * 60} ${y - ty * 30 + oy * 60}Z`
  })
  return (
    <svg aria-hidden="true" viewBox="0 0 320 320" className={className} style={style}>
      <defs>
        <radialGradient id="ttc-lens-glass" cx="0.42" cy="0.36" r="0.75">
          <stop offset="0" stopColor="#4b4f62" />
          <stop offset="0.45" stopColor="#14151c" />
          <stop offset="1" stopColor="#050506" />
        </radialGradient>
        <linearGradient id="ttc-lens-ring" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#2a2a2d" />
          <stop offset="0.5" stopColor="#0d0d0f" />
          <stop offset="1" stopColor="#1f1f22" />
        </linearGradient>
        <linearGradient id="ttc-lens-coat" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#7a5bd0" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#3fb38f" stopOpacity="0.35" />
          <stop offset="1" stopColor="#d6a35a" stopOpacity="0.4" />
        </linearGradient>
        <clipPath id="ttc-lens-clip"><circle cx="160" cy="160" r="100" /></clipPath>
        <path id="ttc-lens-text" d="M160 160m-128 0a128 128 0 1 1 256 0a128 128 0 1 1 -256 0" />
      </defs>
      <circle cx="160" cy="160" r="156" fill="url(#ttc-lens-ring)" />
      <circle cx="160" cy="160" r="150" fill="none" stroke={COLOR.silver} strokeOpacity="0.5" strokeWidth="1.5" />
      {Array.from({ length: 120 }, (_, i) => {
        const a = (i / 120) * Math.PI * 2
        return <line key={i} x1={160 + Math.cos(a) * 140} y1={160 + Math.sin(a) * 140} x2={160 + Math.cos(a) * 148} y2={160 + Math.sin(a) * 148} stroke="#000" strokeWidth="2.2" />
      })}
      <text fill={COLOR.ivory} fontSize="11" letterSpacing="2.5" fontFamily="'Helvetica Neue', Arial, sans-serif"><textPath href="#ttc-lens-text" startOffset="6%">TREASURE CAPTURE OPTIC · 1:1.2 · f = 50 mm</textPath></text>
      <text fill={COLOR.champagne} fontSize="10" letterSpacing="2.5" fontFamily="'Helvetica Neue', Arial, sans-serif"><textPath href="#ttc-lens-text" startOffset="60%">LOVE · THROUGH · THE · LENS</textPath></text>
      <circle cx="160" cy="160" r="108" fill="#08080a" />
      <circle cx="160" cy="160" r="100" fill="url(#ttc-lens-glass)" />
      <g clipPath="url(#ttc-lens-clip)">
        {blades.map(d => <path key={d} d={d} fill="#0c0c0e" stroke="#2c2c30" strokeWidth="0.8" />)}
        <circle cx="160" cy="160" r="100" fill="url(#ttc-lens-coat)" opacity="0.35" />
        <ellipse cx="128" cy="118" rx="38" ry="20" fill="#ffffff" opacity="0.18" transform="rotate(-32 128 118)" />
        <ellipse cx="204" cy="208" rx="16" ry="7" fill="#ffffff" opacity="0.1" transform="rotate(-32 204 208)" />
      </g>
      <circle cx="160" cy="160" r="100" fill="none" stroke="#000" strokeWidth="3" />
    </svg>
  )
}

/** Wide tracking pulls Tamil letters apart, so inside a Tamil invitation it is switched off. */
export const TamilTracking = () => <style>{`[data-ln-ta] [class*="tracking-"]{letter-spacing:normal!important}`}</style>

const Rule = () => (
  <span aria-hidden="true" className="mx-auto flex items-center justify-center gap-2">
    <span className="h-px w-9" style={{ background: COLOR.champagne }} />
    <ApertureMark size={12} />
    <span className="h-px w-9" style={{ background: COLOR.champagne }} />
  </span>
)

function Countdown({ invite, lang }: { invite: Invite; lang: Lang }) {
  const [c, setC] = useState(() => countdown(invite))
  useEffect(() => {
    setC(countdown(invite))
    const id = window.setInterval(() => setC(countdown(invite)), 1000)
    return () => window.clearInterval(id)
  }, [invite])
  if (c.done) return <p className="text-[15px]" style={{ color: COLOR.deepBronze }}>{copy.married[lang]}</p>
  const cells: [number, string][] = [[c.days, copy.days[lang]], [c.hours, copy.hrs[lang]], [c.minutes, copy.min[lang]], [c.seconds, copy.sec[lang]]]
  return (
    <div className="flex justify-center gap-2" role="timer" aria-live="off">
      {cells.map(([n, l]) => (
        <div key={l} className="flex min-w-[60px] flex-col items-center rounded-lg border bg-white/80 px-2 py-1.5" style={{ borderColor: COLOR.line }}>
          <span className="font-['Cormorant_Garamond'] text-[23px] font-semibold leading-none tabular-nums" style={{ color: COLOR.charcoal }}>{String(n).padStart(2, "0")}</span>
          <span className="mt-1 text-[10px] uppercase tracking-[0.1em]" style={{ color: COLOR.muted }}>{l}</span>
        </div>
      ))}
    </div>
  )
}

function Sheet({ label, close, onClose, children }: { label: string; close: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", k)
    return () => window.removeEventListener("keydown", k)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center">
      <button type="button" aria-label={close} onClick={onClose} className="absolute inset-0 cursor-default bg-[#111112]/45" />
      <div role="dialog" aria-modal="true" aria-label={label} data-lenis-prevent className="relative max-h-[88%] w-full max-w-[520px] overflow-y-auto rounded-t-[26px] bg-white px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-4" style={{ color: COLOR.charcoal }}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-[12px] uppercase tracking-[0.22em]" style={{ color: COLOR.deepBronze }}>{label}</p>
          <button type="button" autoFocus onClick={onClose} aria-label={close} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full" style={{ background: COLOR.ivory }}>
            <Icon name="x" size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

/**
 * The one system for section motion: scroll position, written directly to transforms.
 *  data-rise   text and panels ease up and in as they enter, and are fully at rest by mid-screen
 *  data-depth  restrained parallax, in pixels per screen of travel
 *  data-tilt   a print that turns gently into alignment, as if laid on a table
 *  data-leave  the hero's names moving gently up and away as the guest moves on
 * Positions are read on scroll only, so it is exact in both directions and after any jump.
 */
function useScrollMotion(root: React.RefObject<HTMLDivElement | null>, enabled: boolean) {
  useEffect(() => {
    const el = root.current
    if (!el || !enabled) return
    const ease = (x: number) => x * x * (3 - 2 * x)
    const clamp = (x: number) => Math.min(1, Math.max(0, x))
    const rise = [...el.querySelectorAll<HTMLElement>("[data-rise]")]
    const depth = [...el.querySelectorAll<HTMLElement>("[data-depth]")]
    const tilt = [...el.querySelectorAll<HTMLElement>("[data-tilt]")]
    const leave = [...el.querySelectorAll<HTMLElement>("[data-leave]")]
    const offsets = new Map<HTMLElement, number>()
    let raf = 0
    const paint = () => {
      raf = 0
      const vh = window.innerHeight || 1
      const remaining = Math.max(0, document.documentElement.scrollHeight - vh - window.scrollY)
      for (const n of rise) {
        const top = n.getBoundingClientRect().top - (offsets.get(n) ?? 0)
        const done = Math.min(vh * 0.5, top + remaining - 4)
        const p = ease(clamp((vh * 1.02 - top) / Math.max(1, vh * 1.02 - done)))
        const y = (1 - p) * 12
        offsets.set(n, y)
        n.style.opacity = String(p)
        n.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`
        if (n.dataset.rise === "mask") n.style.clipPath = `inset(-6px 0 ${((1 - p) * 100).toFixed(1)}% 0)`
      }
      for (const n of depth) {
        const r = n.getBoundingClientRect()
        const off = (r.top + r.height / 2 - vh / 2) / vh
        n.style.translate = `0 ${(off * Number(n.dataset.depth)).toFixed(1)}px`
      }
      for (const n of tilt) {
        const r = n.getBoundingClientRect()
        const p = ease(clamp((vh * 0.95 - r.top) / (vh * 0.6)))
        const a = Number(n.dataset.tilt)
        n.style.transform = `perspective(900px) rotateX(${((1 - p) * a * 0.8).toFixed(2)}deg) rotateZ(${((1 - p) * -a * 0.2).toFixed(2)}deg) translate3d(0, ${((1 - p) * 18).toFixed(1)}px, ${((1 - p) * -30).toFixed(1)}px)`
        n.style.opacity = String(0.2 + 0.8 * p)
      }
      for (const n of leave) {
        const box = (n.closest("section") ?? n).getBoundingClientRect()
        const p = clamp(-box.top / Math.max(1, box.height))
        n.style.transform = `translate3d(0, ${(-p * 60).toFixed(1)}px, 0)`
        n.style.opacity = String(1 - ease(clamp((p - 0.25) / 0.6)))
      }
    }
    const request = () => {
      if (!raf) raf = requestAnimationFrame(paint)
    }
    paint()
    window.addEventListener("scroll", request, { passive: true })
    window.addEventListener("resize", request)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener("scroll", request)
      window.removeEventListener("resize", request)
      for (const n of [...rise, ...depth, ...tilt, ...leave]) {
        n.style.opacity = ""
        n.style.transform = ""
        n.style.translate = ""
        n.style.clipPath = ""
      }
    }
  }, [root, enabled])
}

/** A supplied photograph as a real print: white border, soft shadow. Contained, never cropped through a face. */
const Print = ({ src, alt, className = "", imgClass = "", tilt }: { src: string; alt: string; className?: string; imgClass?: string; tilt?: number }) => (
  <figure data-tilt={tilt} className={`border bg-white p-3 pb-4 shadow-[0_26px_50px_-28px_rgba(17,17,18,0.65)] ${className}`} style={{ borderColor: "rgba(17,17,18,0.08)" }}>
    <img src={src} alt={alt} draggable={false} crossOrigin={src.startsWith("http") ? "anonymous" : undefined} className={`block object-contain ${imgClass}`} />
  </figure>
)

export function LensInvitation({ invite, lang, art, share, topBar, film = false, motion = true }: {
  invite: Invite
  lang: Lang
  art?: string
  share?: ReactNode
  topBar?: ReactNode
  /** Follows the film in the page: the hero's top edge melts into the album's ivory page beneath. */
  film?: boolean
  /** False under reduced motion: every section is simply complete and still. */
  motion?: boolean
}) {
  const root = useRef<HTMLDivElement>(null)
  const lenis = useLenis()
  const [sheet, setSheet] = useState<"map" | "share" | null>(null)
  useScrollMotion(root, motion)
  const names = invite[lang]
  const other: Lang = lang === "ta" ? "en" : "ta"
  const d = dateParts(invite.date, lang)
  const rsvp = rsvpUrl(invite, lang)
  const size = nameSize(names, lang, false)
  const venue = invite.venue?.trim()
  const go = (id: string) => {
    const el = root.current?.querySelector<HTMLElement>(`[data-section="${id}"]`)
    if (!el) return
    if (lenis && motion) lenis.scrollTo(el, { duration: 1.1 })
    else el.scrollIntoView()
  }
  const dateLine = `${d.weekday}, ${d.day} ${d.month} ${d.year}`
  const pad = "relative px-6 py-[12svh]"
  const pill = "flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border bg-white/85 px-4 text-[13px] font-medium transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2"
  const events = (invite.events ?? []).filter(e => e.name?.trim())

  return (
    <div ref={root} lang={lang} data-ln-ta={lang === "ta" ? "" : undefined} className="relative isolate overflow-x-clip" style={{ color: COLOR.charcoal, background: COLOR.ivory }}>
      <TamilTracking />
      {/* A: the invitation */}
      <section data-section="hero" className="relative flex min-h-[100svh] flex-col items-center justify-center overflow-hidden px-6 pb-20 pt-24 text-center" style={film ? { background: `linear-gradient(180deg, rgba(244,240,232,0), ${COLOR.ivory} 70px, ${COLOR.ivory})` } : undefined}>
        {topBar}
        <div data-leave className="relative flex w-full max-w-[540px] flex-col items-center">
          <ApertureMark size={34} />
          <p className="mt-4 text-[15px] italic leading-snug sm:text-[17px]" style={{ ...serif(lang), color: COLOR.deepBronze, fontStyle: lang === "ta" ? "normal" : "italic" }}>{TAGLINE[lang]}</p>
          <p className="mt-3 max-w-[400px] text-[11.5px] uppercase leading-relaxed tracking-[0.16em]" style={{ color: COLOR.muted }}>{copy.request[lang]}</p>
          {art && <Print src={art} alt={copy.portrait[lang]} className="mt-5" imgClass="max-h-[180px] max-w-[250px]" />}
          <h1 className="mt-5 w-full">
            <span className="block break-words leading-[1.06]" style={{ ...nameStyle(lang), fontSize: size }}>{names[0]}</span>
            <span className="my-1.5 flex items-center justify-center gap-3 text-[11px] uppercase tracking-[0.32em]" style={{ color: COLOR.bronze }}>
              <span className="h-px w-9" style={{ background: COLOR.line }} />{copy.weds[lang]}<span className="h-px w-9" style={{ background: COLOR.line }} />
            </span>
            <span className="block break-words leading-[1.06]" style={{ ...nameStyle(lang), fontSize: size }}>{names[1]}</span>
          </h1>
          <p className="mt-2 max-w-full break-words text-[14px]" style={{ ...serif(other), color: COLOR.muted }}>{invite[other][0]} · {invite[other][1]}</p>
          <p className="mt-4 text-[14px]" style={{ color: COLOR.charcoal }}>{dateLine}</p>
          {invite.time && <p className="mt-0.5 text-[13px]" style={{ color: COLOR.muted }}>{copy.muhurthamAt[lang]} · {timeLabel(invite.time, lang)}</p>}
          <div className="mt-4"><Countdown invite={invite} lang={lang} /></div>
          <nav aria-label="Sections" className="mt-5 flex flex-wrap justify-center gap-2">
            {([["ceremony", copy.menuCeremony[lang]], ["rsvp", copy.menuRsvp[lang]]] as const).map(([id, label]) => (
              <button key={id} type="button" onClick={() => go(id)} className="min-h-10 cursor-pointer rounded-full border bg-white/70 px-4 text-[13px] transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2" style={{ borderColor: COLOR.line, outlineColor: COLOR.bronze }}>{label}</button>
            ))}
          </nav>
        </div>
        <p className="absolute inset-x-0 bottom-5 text-[12px] tracking-[0.06em]" style={{ color: COLOR.muted }}>{copy.discover[lang]}</p>
      </section>

      {/* B: their story, as prints laid on the page */}
      <section data-section="couple" className={`${pad} overflow-hidden text-center`} style={{ background: `linear-gradient(180deg, ${COLOR.ivory}, #FBF7F0 40%, ${COLOR.ivory})` }}>
        <div className="mx-auto flex max-w-[640px] flex-col items-center">
          <div data-rise><ApertureMark /></div>
          <h2 data-rise="mask" className="mt-4 text-[13px] uppercase tracking-[0.24em]" style={{ color: COLOR.deepBronze }}>{copy.story[lang]}</h2>
          {art ? (
            <Print src={art} alt={copy.portrait[lang]} tilt={10} className="mt-8" imgClass="max-h-[56svh] max-w-full" />
          ) : (
            <div data-tilt="8" className="mt-8 w-full max-w-[520px] border bg-white px-6 py-10 shadow-[0_26px_50px_-30px_rgba(17,17,18,0.6)]" style={{ borderColor: "rgba(17,17,18,0.08)" }}>
              <p className="break-words leading-[1.1]" style={{ ...nameStyle(lang), fontSize: lang === "ta" ? 28 : 40 }}>{names[0]}</p>
              <p className="my-3 text-[20px]" style={{ ...serif("en"), color: COLOR.bronze, fontStyle: "italic" }}>&amp;</p>
              <p className="break-words leading-[1.1]" style={{ ...nameStyle(lang), fontSize: lang === "ta" ? 28 : 40 }}>{names[1]}</p>
            </div>
          )}
        </div>
      </section>

      {/* C: the muhurtham. The venue is shown exactly as supplied. */}
      <section data-section="ceremony" className={`${pad} overflow-hidden text-center`} style={{ background: `linear-gradient(180deg, ${COLOR.ivory}, ${COLOR.blush}55 50%, ${COLOR.ivory})` }}>
        <div data-depth="-30" className="pointer-events-none absolute inset-x-0 top-0 opacity-90"><FilmBand className="h-[34px]" frames={9} /></div>
        <div className="relative mx-auto mt-8 flex max-w-[460px] flex-col items-center border bg-white/85 px-7 pb-10 pt-12 shadow-[0_26px_60px_-44px_rgba(17,17,18,0.6)]" style={{ borderColor: COLOR.line }}>
          <div data-rise><ApertureMark size={30} /></div>
          <h2 data-rise="mask" className="mt-4 text-[13px] uppercase tracking-[0.24em]" style={{ color: COLOR.deepBronze }}>{copy.muhurtham[lang]}</h2>
          <div data-rise className="mt-5">
            <p className="font-['Cormorant_Garamond'] text-[62px] font-semibold leading-none tabular-nums">{d.day}</p>
            <p className="mt-1 text-[13px] uppercase tracking-[0.16em]">{d.month} {d.year}</p>
            <p className="mt-0.5 text-[13px]" style={{ color: COLOR.muted }}>{d.weekday}</p>
            {invite.time && <p className="mt-3 text-[15px]" style={{ color: COLOR.muted }}>{copy.muhurthamAt[lang]} · <span style={{ color: COLOR.charcoal }}>{timeLabel(invite.time, lang)}</span></p>}
          </div>
          <div data-rise className="my-5 w-full"><Rule /></div>
          <div data-rise className="w-full">
            <p className="break-words font-['Cormorant_Garamond'] text-[25px] font-semibold leading-tight">{venue || copy.venueSoon[lang]}</p>
            {invite.address && <p className="mt-1 break-words text-[13.5px]" style={{ color: COLOR.muted }}>{invite.address}</p>}
          </div>
          <div data-rise className="mt-6 flex flex-wrap justify-center gap-2">
            {venue && (
              <a href={directionsUrl(invite)} target="_blank" rel="noreferrer" className={pill} style={{ borderColor: COLOR.champagne, outlineColor: COLOR.bronze }}>
                <Icon name="arrowUpRight" size={15} /> {copy.directions[lang]}
              </a>
            )}
            <a href={calendarUrl(invite)} target="_blank" rel="noreferrer" className={pill} style={{ borderColor: COLOR.champagne, outlineColor: COLOR.bronze }}>
              <Icon name="calendar" size={15} /> {copy.calendar[lang]}
            </a>
          </div>
          {events.length > 0 && (
            <div data-rise className="mt-8 w-full text-left">
              <p className="text-center text-[11px] uppercase tracking-[0.22em]" style={{ color: COLOR.deepBronze }}>{copy.also[lang]}</p>
              <ul className="mt-3 divide-y" style={{ borderColor: COLOR.line }}>
                {events.map((e, i) => {
                  const ed = dateParts(e.date, lang)
                  return (
                    <li key={i} className="flex items-center justify-between gap-3 py-2.5" style={{ borderColor: COLOR.line }}>
                      <div className="min-w-0">
                        <p className="break-words text-[15px] font-medium" style={serif(lang)}>{e.name}</p>
                        <p className="text-[12.5px]" style={{ color: COLOR.muted }}>{ed.day} {ed.month}{e.time ? ` · ${timeLabel(e.time, lang)}` : ""}{e.venue ? ` · ${e.venue}` : ""}</p>
                      </div>
                      <a href={calendarUrl(invite, e)} target="_blank" rel="noreferrer" aria-label={`${copy.calendar[lang]}: ${e.name}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border" style={{ borderColor: COLOR.line }}><Icon name="calendar" size={15} /></a>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* D: the family's blessing line, only when they supplied one */}
      {invite.parents?.[lang] && (
        <section data-section="blessing" className={`${pad} overflow-hidden text-center`} style={{ background: COLOR.ivory }}>
          <div data-depth="120" aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(60% 70% at 35% 45%, rgba(255,232,200,0.55), rgba(255,240,214,0) 70%)" }} />
          <div className="relative mx-auto max-w-[520px]">
            <div data-rise><Rule /></div>
            {/* Families often write the phrase themselves; never say it twice. */}
            {!invite.parents[lang]!.toLowerCase().startsWith(copy.blessing[lang].toLowerCase()) && (
              <h2 data-rise="mask" className="mt-5 text-[13px] uppercase tracking-[0.24em]" style={{ color: COLOR.deepBronze }}>{copy.blessing[lang]}</h2>
            )}
            <p data-rise className="mt-5 text-[23px] leading-snug" style={serif(lang)}>{invite.parents[lang]}</p>
            <div data-rise className="mt-6"><Rule /></div>
          </div>
        </section>
      )}

      {/* E: be in the picture */}
      <section data-section="rsvp" className="relative overflow-hidden px-6 pb-10 pt-[10svh] text-center" style={{ background: `linear-gradient(180deg, ${COLOR.ivory}, ${COLOR.champagne}66)` }}>
        <div className="relative mx-auto flex max-w-[520px] flex-col items-center">
          <div data-depth="30"><LensArt className="block w-[150px] drop-shadow-[0_18px_30px_rgba(17,17,18,0.35)]" /></div>
          <h2 data-rise="mask" className="mt-5 text-[13px] uppercase tracking-[0.24em]" style={{ color: COLOR.deepBronze }}>{copy.join[lang]}</h2>
          <p data-rise className="mt-3 max-w-full break-words leading-[1.12]" style={{ ...nameStyle(lang), fontSize: `min(32px, ${(86 / (Math.max(...names.flatMap(n => n.split(/\s+/)).map(w => [...w].length)) * (lang === "ta" ? 0.95 : 0.52))).toFixed(2)}vw)` }}>{names[0]} &amp; {names[1]}</p>
          <p data-rise className="mt-2 text-[14px]" style={{ color: COLOR.muted }}>{dateLine}</p>
          <div className="mt-6 flex w-full flex-col items-center gap-2.5">
            {rsvp && (
              <a href={rsvp} target="_blank" rel="noreferrer" className="flex min-h-12 w-full max-w-[320px] items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold transition hover:brightness-125" style={{ background: COLOR.charcoal, color: COLOR.ivory }}>
                <Icon name="whatsapp" size={15} /> {copy.rsvp[lang]}
              </a>
            )}
            {venue && (
              <a href={directionsUrl(invite)} target="_blank" rel="noreferrer" className="flex min-h-12 w-full max-w-[320px] items-center justify-center gap-2 rounded-full border bg-white/85 px-5 text-[14px] font-semibold transition hover:bg-white" style={{ borderColor: COLOR.bronze }}>
                <Icon name="arrowUpRight" size={15} /> {copy.directions[lang]}
              </a>
            )}
            <div className="flex flex-wrap justify-center gap-2">
              <a href={calendarUrl(invite)} target="_blank" rel="noreferrer" className={pill} style={{ borderColor: COLOR.line }}><Icon name="calendar" size={15} /> {copy.calendar[lang]}</a>
              {venue && <button type="button" onClick={() => setSheet("map")} className={pill} style={{ borderColor: COLOR.line }}><Icon name="mapPin" size={15} /> {copy.map[lang]}</button>}
              {share && <button type="button" onClick={() => setSheet("share")} className={pill} style={{ borderColor: COLOR.line }}><Icon name="share" size={15} /> {copy.share[lang]}</button>}
            </div>
          </div>
          <p className="mt-8 text-[11px]" style={{ color: COLOR.muted }}>The Treasure Captures Events · Madurai</p>
        </div>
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
              <a href={directionsUrl(invite)} target="_blank" rel="noreferrer" className="flex min-h-11 items-center justify-center gap-2 rounded-full text-[14px] font-semibold" style={{ background: COLOR.charcoal, color: COLOR.ivory }}><Icon name="mapPin" size={15} /> {copy.directions[lang]}</a>
            </div>
          </div>
        </Sheet>
      )}
      {sheet === "share" && <Sheet label={copy.share[lang]} close={copy.close[lang]} onClose={() => setSheet(null)}>{share}</Sheet>}
    </div>
  )
}

/** The dedicated still: builder's preview and the 1080px PNG. No controls, no motion, no transitional geometry. */
export function LensStill({ invite, lang, art, size }: { invite: Invite; lang: Lang; art?: string; size?: { w: number; h: number } }) {
  const names = invite[lang]
  const other: Lang = lang === "ta" ? "en" : "ta"
  const d = dateParts(invite.date, lang)
  const px = nameSize(names, lang, true)
  const venue = invite.venue?.trim()
  return (
    <div lang={lang} data-ln-ta={lang === "ta" ? "" : undefined} className="relative isolate flex flex-col items-center overflow-hidden text-center" style={{ ...(size ? { width: size.w, height: size.h } : { minHeight: "100svh" }), color: COLOR.charcoal, background: `linear-gradient(180deg, #FBF8F2, ${COLOR.ivory} 55%, ${COLOR.champagne}88)` }}>
      <TamilTracking />
      <div aria-hidden="true" className="absolute inset-[10px] border" style={{ borderColor: COLOR.line }} />
      <FilmBand className="h-[30px] shrink-0" frames={9} />
      <div className="relative flex min-h-0 w-full flex-1 flex-col items-center justify-center px-7">
        <ApertureMark size={26} />
        <p className="mt-2 text-[13px] leading-snug" style={{ ...serif(lang), color: COLOR.deepBronze, fontStyle: lang === "ta" ? "normal" : "italic" }}>{TAGLINE[lang]}</p>
        {art && <img src={art} alt="" crossOrigin={art.startsWith("http") ? "anonymous" : undefined} className="mt-3 block max-h-[120px] max-w-[190px] border bg-white object-contain p-1.5 shadow-md" style={{ borderColor: "rgba(17,17,18,0.08)" }} />}
        <h1 className="mt-3 w-full">
          <span className="block break-words leading-[1.06]" style={{ ...nameStyle(lang), fontSize: px }}>{names[0]}</span>
          <span className="my-1 block text-[10px] uppercase tracking-[0.3em]" style={{ color: COLOR.bronze }}>{copy.weds[lang]}</span>
          <span className="block break-words leading-[1.06]" style={{ ...nameStyle(lang), fontSize: px }}>{names[1]}</span>
        </h1>
        <p className="mt-1.5 max-w-full break-words text-[12.5px]" style={{ ...serif(other), color: COLOR.muted }}>{invite[other][0]} · {invite[other][1]}</p>
        <div className="my-3"><Rule /></div>
        <p className="text-[13px]">{d.weekday}, {d.day} {d.month} {d.year}</p>
        {invite.time && <p className="mt-0.5 text-[13px]" style={{ color: COLOR.muted }}>{copy.muhurthamAt[lang]} · {timeLabel(invite.time, lang)}</p>}
        <p className="mt-2 max-w-full break-words font-['Cormorant_Garamond'] text-[20px] font-semibold leading-tight">{venue || copy.venueSoon[lang]}</p>
        {invite.address && <p className="mt-0.5 max-w-full break-words text-[12px]" style={{ color: COLOR.muted }}>{invite.address}</p>}
      </div>
      <div className="relative mb-[26px] flex shrink-0 items-center justify-center gap-3">
        <LensArt className="block w-[78px]" />
        {venue && <Qr text={directionsUrl(invite)} size={78} color={COLOR.charcoal} background="#ffffff" label={copy.scan[lang]} className="rounded-lg" />}
        <div className="max-w-[110px] text-left text-[10.5px] leading-snug" style={{ color: COLOR.muted }}>
          {venue && <p style={{ color: COLOR.charcoal }}>{copy.scan[lang]}</p>}
          <p className="mt-1">The Treasure Captures Events</p>
        </div>
      </div>
    </div>
  )
}
