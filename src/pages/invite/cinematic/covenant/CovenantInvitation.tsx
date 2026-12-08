import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { useLenis } from "lenis/react"
import { Icon } from "../../../../components/Icon"
import { Qr } from "../../../../components/Qr"
import type { Lang } from "../../../../lib/i18n"
import { countdown, dateParts, directionsUrl, mapEmbedUrl, rsvpUrl, timeLabel, type Invite } from "../../../../lib/invite"
import { COLOR, VERSE } from "./story"

/*
 * The invitation as a page of connected sections, plus `CovenantStill`, the dedicated
 * composition for the builder's preview and the 1080px PNG. Every block is plain,
 * complete HTML: scroll motion is only added on top by `useScrollMotion`, so if it
 * never runs, or the guest prefers reduced motion, everything is simply there.
 *
 * Invite links keep their data in the URL fragment, so the section menu scrolls with
 * buttons. A native #anchor would overwrite the invitation itself.
 */

const copy = {
  weds: { en: "weds", ta: "திருமணம்" },
  discover: { en: "Scroll to discover", ta: "தொடர்ந்து காண நகர்த்துங்கள்" },
  twoLives: { en: "Two lives, one celebration", ta: "இரு வாழ்வு, ஒரே கொண்டாட்டம்" },
  ceremony: { en: "The ceremony", ta: "திருமண நிகழ்வு" },
  blessing: { en: "A blessing", ta: "ஆசி" },
  join: { en: "Join the celebration", ta: "கொண்டாட்டத்தில் இணையுங்கள்" },
  menuCeremony: { en: "Ceremony", ta: "நிகழ்வு" },
  menuRsvp: { en: "RSVP", ta: "வருகை" },
  days: { en: "days", ta: "நாள்" },
  hrs: { en: "hrs", ta: "மணி" },
  min: { en: "min", ta: "நிமி" },
  sec: { en: "sec", ta: "விநா" },
  married: { en: "Just married", ta: "திருமணம் நடந்தேறியது" },
  time: { en: "Time", ta: "நேரம்" },
  directions: { en: "Directions", ta: "வழி" },
  rsvp: { en: "RSVP on WhatsApp", ta: "WhatsApp-ல் வருகை" },
  map: { en: "Map & QR", ta: "வரைபடம்" },
  scan: { en: "Scan for directions", ta: "வழிக்கு ஸ்கேன் செய்யுங்கள்" },
  share: { en: "Share or download", ta: "பகிர் / சேமி" },
  close: { en: "Close", ta: "மூடு" },
  portrait: { en: "The couple", ta: "மணமக்கள்" },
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
  const base = lang === "ta" ? 40 : 56
  const size = longest > 28 ? base * 0.56 : longest > 20 ? base * 0.68 : longest > 14 ? base * 0.82 : base
  return fixed ? size * 0.82 : `clamp(${Math.round(size * 0.74)}px, ${(size / 3.9).toFixed(1)}vw, ${Math.round(size * 1.2)}px)`
}

// ─── Accents, in SVG so the PNG captures them exactly ────────────────────────

const Rose = ({ x, y, r, ruby = false }: { x: number; y: number; r: number; ruby?: boolean }) => (
  <g transform={`translate(${x} ${y})`}>
    {[0, 72, 144, 216, 288].map(a => (
      <ellipse key={a} cy={-r * 0.56} rx={r * 0.56} ry={r * 0.62} fill={ruby ? COLOR.ruby : "#FFFFFF"} stroke={ruby ? "#7E0B1D" : "#D9D2C4"} strokeWidth="0.6" transform={`rotate(${a})`} />
    ))}
    {[36, 156, 276].map(a => (
      <ellipse key={a} cy={-r * 0.26} rx={r * 0.34} ry={r * 0.36} fill={ruby ? "#BE2238" : "#FDFBF7"} stroke={ruby ? "#7E0B1D" : "#D9D2C4"} strokeWidth="0.5" transform={`rotate(${a})`} />
    ))}
    <circle r={r * 0.15} fill={ruby ? "#7E0B1D" : "#EADFC6"} />
  </g>
)
const Leaf = ({ x, y, a, s = 1, dark = false }: { x: number; y: number; a: number; s?: number; dark?: boolean }) => (
  <path d="M0 0Q6-8 0-20Q-6-8 0 0Z" transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`} fill={dark ? "#8BA587" : "#A9BDA4"} />
)

/** White roses on sage foliage. The same spray continues across sections, so the border reads as one garland. */
export function FloralBand({ flip = false, className = "", style }: { flip?: boolean; className?: string; style?: CSSProperties }) {
  const left = (
    <>
      <path d="M-6 44C40 18 92 50 150 28" fill="none" stroke="#A9BDA4" strokeWidth="1.2" />
      <Leaf x={22} y={32} a={-30} s={1.2} dark />
      <Leaf x={22} y={32} a={110} />
      <Leaf x={62} y={36} a={150} s={1.1} dark />
      <Leaf x={92} y={38} a={30} s={1.05} />
      <Leaf x={128} y={34} a={120} dark />
      <Rose x={14} y={30} r={16} />
      <Rose x={48} y={24} r={11} ruby />
      <Rose x={80} y={40} r={13} />
      <Rose x={118} y={32} r={8} />
    </>
  )
  return (
    <svg aria-hidden="true" viewBox="0 0 390 64" preserveAspectRatio="xMidYMid slice" className={`pointer-events-none block w-full ${className}`} style={{ transform: flip ? "scaleY(-1)" : undefined, ...style }}>
      {left}
      <g transform="matrix(-1 0 0 1 390 0)">{left}</g>
    </svg>
  )
}

/** A small, simple cross. No figure. */
export const SmallCross = ({ size = 26, color = COLOR.champagne }: { size?: number; color?: string }) => (
  <svg aria-hidden="true" viewBox="0 0 24 36" width={size * 0.67} height={size} style={{ display: "block" }}>
    <rect x="10.2" y="0" width="3.6" height="36" fill={color} />
    <rect x="1.5" y="9.5" width="21" height="3.6" fill={color} />
  </svg>
)

export const Rings = ({ size = 56 }: { size?: number }) => (
  <svg aria-hidden="true" viewBox="0 0 64 40" width={size} height={size * 0.625} style={{ display: "block" }}>
    <circle cx="25" cy="20" r="14" fill="none" stroke={COLOR.champagne} strokeWidth="2.4" />
    <circle cx="39" cy="20" r="14" fill="none" stroke="#B5A072" strokeWidth="2.4" />
  </svg>
)

/** The chapel in line: gable, bellcote, cross, pointed door and windows. Also the cover's picture. */
export function ChapelArt({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 320 300" className={className} style={style}>
      <defs>
        <linearGradient id="cv-wall" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#F1E9DB" />
        </linearGradient>
      </defs>
      <ellipse cx="160" cy="286" rx="158" ry="13" fill="#DCE4DA" />
      <path d="M58 280V150L160 78L262 150V280Z" fill="url(#cv-wall)" stroke={COLOR.champagne} strokeWidth="1.2" />
      <path d="M44 156L160 72L276 156" fill="none" stroke="#C9CCC5" strokeWidth="6" strokeLinejoin="round" />
      {[176, 196, 216, 236, 256].map(y => <path key={y} d={`M60 ${y}H118M202 ${y}H260`} stroke="#E7DFCF" strokeWidth="0.8" />)}
      <path d="M144 86V52L160 38L176 52V86L160 76Z" fill="#FBF7EE" stroke={COLOR.champagne} strokeWidth="1" />
      <path d="M154 72V58Q154 52 160 47Q166 52 166 58V72Z" fill="#E7E3D6" />
      <rect x="158.6" y="4" width="2.8" height="36" fill={COLOR.champagne} />
      <rect x="150" y="13" width="20" height="2.8" fill={COLOR.champagne} />
      <circle cx="160" cy="130" r="15" fill="#F3F7EF" stroke={COLOR.champagne} strokeWidth="1.1" />
      <path d="M160 115V145M145 130H175M149.4 119.4L170.6 140.6M149.4 140.6L170.6 119.4" stroke="#BDB39C" strokeWidth="0.7" />
      <path d="M128 280V212Q128 180 160 165Q192 180 192 212V280Z" fill="#FBF7EE" stroke={COLOR.champagne} strokeWidth="1.1" />
      <path d="M135 280V213Q135 187 160 174Q185 187 185 213V280Z" fill="#A9794F" />
      <path d="M160 174V280" stroke="#7E5836" strokeWidth="1.2" />
      {[220, 252].map(y => <path key={y} d={`M137 ${y}H157M163 ${y}H183`} stroke={COLOR.champagne} strokeWidth="1.5" />)}
      {[86, 234].map(x => (
        <g key={x}>
          <path d={`M${x - 12} 246V190Q${x - 12} 174 ${x} 165Q${x + 12} 174 ${x + 12} 190V246Z`} fill="#EFF4EA" stroke={COLOR.champagne} strokeWidth="1" />
          <path d={`M${x} 166V246M${x - 12} 196L${x} 208L${x + 12} 196M${x - 12} 220L${x} 232L${x + 12} 220`} fill="none" stroke="#BDB39C" strokeWidth="0.7" />
        </g>
      ))}
      <g>
        <Leaf x={36} y={276} a={-40} s={1.5} dark />
        <Leaf x={60} y={280} a={30} s={1.3} />
        <Leaf x={100} y={282} a={-20} s={1.3} dark />
        <Leaf x={222} y={282} a={20} s={1.3} dark />
        <Leaf x={266} y={280} a={-30} s={1.3} />
        <Leaf x={290} y={276} a={40} s={1.5} dark />
        <Rose x={32} y={272} r={13} />
        <Rose x={62} y={278} r={15} />
        <Rose x={94} y={280} r={11} ruby />
        <Rose x={118} y={284} r={8} />
        <Rose x={202} y={284} r={8} />
        <Rose x={226} y={280} r={11} ruby />
        <Rose x={258} y={278} r={15} />
        <Rose x={288} y={272} r={13} />
      </g>
    </svg>
  )
}

const Verse = ({ lang, compact = false }: { lang: Lang; compact?: boolean }) => (
  <figure className="relative mx-auto max-w-[440px]">
    <blockquote className={`leading-snug ${compact ? "text-[15px]" : "text-[19px] sm:text-[21px]"}`} style={{ ...serif(lang), fontStyle: lang === "ta" ? "normal" : "italic", color: COLOR.charcoal }}>
      {VERSE[lang].text}
    </blockquote>
    <figcaption className="mt-1.5 text-[11px] uppercase tracking-[0.2em]" style={{ color: COLOR.ruby }}>{VERSE[lang].ref}</figcaption>
  </figure>
)

/** Wide tracking pulls Tamil letters apart, so inside a Tamil invitation it is switched off. */
export const TamilTracking = () => <style>{`[data-cv-ta] [class*="tracking-"]{letter-spacing:normal!important}`}</style>

const Rule = () => (
  <span aria-hidden="true" className="mx-auto flex items-center justify-center gap-2">
    <span className="h-px w-9" style={{ background: COLOR.champagne }} />
    <span className="h-1.5 w-1.5 rotate-45" style={{ background: COLOR.ruby }} />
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
  if (c.done) return <p className="text-[15px]" style={{ color: COLOR.ruby }}>{copy.married[lang]}</p>
  const cells: [number, string][] = [[c.days, copy.days[lang]], [c.hours, copy.hrs[lang]], [c.minutes, copy.min[lang]], [c.seconds, copy.sec[lang]]]
  return (
    <div className="flex justify-center gap-2" role="timer" aria-live="off">
      {cells.map(([n, l]) => (
        <div key={l} className="flex min-w-[60px] flex-col items-center rounded-xl border bg-white/80 px-2 py-1.5" style={{ borderColor: COLOR.line }}>
          <span className="font-['Cormorant_Garamond'] text-[23px] font-semibold leading-none tabular-nums" style={{ color: COLOR.ruby }}>{String(n).padStart(2, "0")}</span>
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
      <button type="button" aria-label={close} onClick={onClose} className="absolute inset-0 cursor-default bg-[#29262A]/40" />
      <div role="dialog" aria-modal="true" aria-label={label} data-lenis-prevent className="relative max-h-[88%] w-full max-w-[520px] overflow-y-auto rounded-t-[26px] bg-white px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-4" style={{ color: COLOR.charcoal }}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-[12px] uppercase tracking-[0.22em]" style={{ color: "#8F7F58" }}>{label}</p>
          <button type="button" autoFocus onClick={onClose} aria-label={close} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full" style={{ background: COLOR.blush }}>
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
 *  data-tilt   a frame that rotates gently into alignment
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
        // Measure without the offset this system itself applied last frame.
        const top = n.getBoundingClientRect().top - (offsets.get(n) ?? 0)
        // Always at rest by the end of the page, however little scroll is left to get there.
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
        n.style.transform = `perspective(900px) rotateY(${((1 - p) * a * 0.7).toFixed(2)}deg) rotateZ(${((1 - p) * a * 0.12).toFixed(2)}deg) translate3d(0, ${((1 - p) * 16).toFixed(1)}px, ${((1 - p) * -28).toFixed(1)}px)`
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
      // Leave the content complete if the motion ever stops.
      for (const n of [...rise, ...depth, ...tilt, ...leave]) {
        n.style.opacity = ""
        n.style.transform = ""
        n.style.translate = ""
        n.style.clipPath = ""
      }
    }
  }, [root, enabled])
}

export function CovenantInvitation({ invite, lang, art, share, topBar, film = false, motion = true }: {
  invite: Invite
  lang: Lang
  art?: string
  share?: ReactNode
  topBar?: ReactNode
  /** Follows the film in the page: the hero's top edge melts into the folio's ivory page beneath. */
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
  const go = (id: string) => {
    const el = root.current?.querySelector<HTMLElement>(`[data-section="${id}"]`)
    if (!el) return
    if (lenis && motion) lenis.scrollTo(el, { duration: 1.1 })
    else el.scrollIntoView()
  }
  const dateLine = `${d.weekday}, ${d.day} ${d.month} ${d.year}`
  const pad = "relative px-6 py-[12svh]"

  return (
    <div ref={root} lang={lang} data-cv-ta={lang === "ta" ? "" : undefined} className="relative isolate overflow-x-clip" style={{ color: COLOR.charcoal, background: COLOR.ivory }}>
      <TamilTracking />
      {/* A: the invitation */}
      <section data-section="hero" className="relative flex min-h-[100svh] flex-col items-center justify-center overflow-hidden px-6 pb-20 pt-24 text-center" style={film ? { background: `linear-gradient(180deg, rgba(252,248,244,0), ${COLOR.ivory} 70px, ${COLOR.ivory})` } : undefined}>
        {topBar}
        <div data-leave className="relative flex w-full max-w-[520px] flex-col items-center">
          <FloralBand className="mb-4 h-[52px] max-w-[440px]" />
          <SmallCross />
          <div className="mt-4"><Verse lang={lang} /></div>
          {art && (
            <div className="relative mt-5 border bg-white p-[7px] shadow-[0_14px_34px_-22px_rgba(41,38,42,0.6)]" style={{ borderColor: COLOR.line }}>
              {/* Contain, not cover: a supplied portrait is never stretched or cropped through a face. */}
              <img src={art} alt={copy.portrait[lang]} draggable={false} crossOrigin={art.startsWith("http") ? "anonymous" : undefined} className="block max-h-[170px] max-w-[240px] object-contain" />
            </div>
          )}
          <h1 className="mt-5 w-full">
            <span className="block break-words leading-[1.06]" style={{ ...nameStyle(lang), fontSize: size }}>{names[0]}</span>
            <span className="my-1.5 flex items-center justify-center gap-3 text-[11px] uppercase tracking-[0.32em]" style={{ color: COLOR.ruby }}>
              <span className="h-px w-9" style={{ background: COLOR.line }} />{copy.weds[lang]}<span className="h-px w-9" style={{ background: COLOR.line }} />
            </span>
            <span className="block break-words leading-[1.06]" style={{ ...nameStyle(lang), fontSize: size }}>{names[1]}</span>
          </h1>
          <p className="mt-2 max-w-full break-words text-[14px]" style={{ ...serif(other), color: COLOR.muted }}>{invite[other][0]} · {invite[other][1]}</p>
          <p className="mt-4 text-[14px]" style={{ color: COLOR.muted }}>{dateLine}</p>
          <div className="mt-4"><Countdown invite={invite} lang={lang} /></div>
          <nav aria-label="Sections" className="mt-5 flex flex-wrap justify-center gap-2">
            {([["ceremony", copy.menuCeremony[lang]], ["rsvp", copy.menuRsvp[lang]]] as const).map(([id, label]) => (
              <button key={id} type="button" onClick={() => go(id)} className="min-h-10 cursor-pointer rounded-full border bg-white/70 px-4 text-[13px] transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2" style={{ borderColor: COLOR.line, outlineColor: COLOR.ruby }}>{label}</button>
            ))}
          </nav>
        </div>
        <p className="absolute inset-x-0 bottom-5 text-[12px] tracking-[0.06em]" style={{ color: COLOR.muted }}>{copy.discover[lang]}</p>
      </section>

      {/* B: two lives, one celebration */}
      <section data-section="couple" className={`${pad} text-center`} style={{ background: `linear-gradient(180deg, ${COLOR.ivory}, ${COLOR.porcelain} 30%, ${COLOR.porcelain})` }}>
        <div className="mx-auto flex max-w-[640px] flex-col items-center">
          <div data-rise><Rings /></div>
          <h2 data-rise="mask" className="mt-4 text-[13px] uppercase tracking-[0.24em]" style={{ color: "#8F7F58" }}>{copy.twoLives[lang]}</h2>
          {art ? (
            <figure data-tilt="10" className="mt-8 border bg-white p-3 shadow-[0_24px_50px_-30px_rgba(41,38,42,0.6)]" style={{ borderColor: COLOR.line }}>
              <img src={art} alt={copy.portrait[lang]} draggable={false} crossOrigin={art.startsWith("http") ? "anonymous" : undefined} className="block max-h-[56svh] max-w-full object-contain" />
            </figure>
          ) : (
            <div data-tilt="8" className="mt-8 w-full max-w-[520px] border bg-[#FCF8F4] px-6 py-10 shadow-[0_24px_50px_-34px_rgba(41,38,42,0.55)]" style={{ borderColor: COLOR.line }}>
              <p className="break-words leading-[1.1]" style={{ ...nameStyle(lang), fontSize: lang === "ta" ? 28 : 40 }}>{names[0]}</p>
              <p className="my-3 text-[20px]" style={{ ...serif("en"), color: COLOR.champagne, fontStyle: "italic" }}>&amp;</p>
              <p className="break-words leading-[1.1]" style={{ ...nameStyle(lang), fontSize: lang === "ta" ? 28 : 40 }}>{names[1]}</p>
            </div>
          )}
        </div>
      </section>

      {/* C: the ceremony. The venue is shown exactly as supplied; nothing assumes it is a church. */}
      <section data-section="ceremony" className={`${pad} overflow-hidden text-center`} style={{ background: `linear-gradient(180deg, ${COLOR.porcelain}, ${COLOR.sage}66 45%, ${COLOR.ivory})` }}>
        <div data-depth="-40" className="pointer-events-none absolute inset-x-0 top-0"><FloralBand className="h-[56px]" flip /></div>
        <div className="relative mx-auto mt-6 flex max-w-[460px] flex-col items-center rounded-t-[220px] border bg-white/80 px-7 pb-10 pt-16 shadow-[0_26px_60px_-44px_rgba(41,38,42,0.6)]" style={{ borderColor: COLOR.line }}>
          <div data-rise><SmallCross size={30} /></div>
          <h2 data-rise="mask" className="mt-4 text-[13px] uppercase tracking-[0.24em]" style={{ color: "#8F7F58" }}>{copy.ceremony[lang]}</h2>
          <div data-rise className="mt-5">
            <p className="font-['Cormorant_Garamond'] text-[62px] font-semibold leading-none tabular-nums">{d.day}</p>
            <p className="mt-1 text-[13px] uppercase tracking-[0.16em]">{d.month} {d.year}</p>
            <p className="mt-0.5 text-[13px]" style={{ color: COLOR.muted }}>{d.weekday}</p>
            {invite.time && <p className="mt-3 text-[15px]" style={{ color: COLOR.muted }}>{copy.time[lang]} · <span style={{ color: COLOR.charcoal }}>{timeLabel(invite.time, lang)}</span></p>}
          </div>
          <div data-rise className="my-5 w-full"><Rule /></div>
          <div data-rise className="w-full">
            <p className="break-words font-['Cormorant_Garamond'] text-[25px] font-semibold leading-tight">{invite.venue}</p>
            {invite.address && <p className="mt-1 break-words text-[13.5px]" style={{ color: COLOR.muted }}>{invite.address}</p>}
          </div>
          <div data-rise className="mt-6">
            <a href={directionsUrl(invite)} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center gap-2 rounded-full border bg-white px-6 text-[14px] font-semibold transition hover:bg-[#FCF8F4]" style={{ borderColor: COLOR.champagne }}>
              <Icon name="arrowUpRight" size={15} /> {copy.directions[lang]}
            </a>
          </div>
        </div>
      </section>

      {/* D, the reception, has no field in the invite model, so it is omitted without a gap. */}

      {/* E: the couple's own blessing line, only when they supplied one */}
      {invite.parents?.[lang] && (
        <section data-section="blessing" className={`${pad} overflow-hidden text-center`} style={{ background: COLOR.ivory }}>
          <div data-depth="120" aria-hidden="true" className="pointer-events-none absolute inset-y-[-20%] left-[20%] w-[34%] rotate-12" style={{ background: "linear-gradient(90deg, rgba(255,246,222,0), rgba(255,246,222,0.75), rgba(255,246,222,0))" }} />
          <div className="relative mx-auto max-w-[520px]">
            <div data-rise><Rule /></div>
            <h2 data-rise="mask" className="mt-5 text-[13px] uppercase tracking-[0.24em]" style={{ color: "#8F7F58" }}>{copy.blessing[lang]}</h2>
            <p data-rise className="mt-5 text-[23px] leading-snug" style={serif(lang)}>{invite.parents[lang]}</p>
            <div data-rise className="mt-6"><Rule /></div>
          </div>
        </section>
      )}

      {/* F: join the celebration */}
      <section data-section="rsvp" className="relative overflow-hidden px-6 pb-10 pt-[10svh] text-center" style={{ background: `linear-gradient(180deg, ${COLOR.ivory}, ${COLOR.blush})` }}>
        <div className="relative mx-auto flex max-w-[520px] flex-col items-center">
          <div data-depth="30"><ChapelArt className="block w-[210px]" /></div>
          <h2 data-rise="mask" className="mt-4 text-[13px] uppercase tracking-[0.24em]" style={{ color: "#8F7F58" }}>{copy.join[lang]}</h2>
          <p data-rise className="mt-3 max-w-full break-words text-[32px] leading-[1.12]" style={nameStyle(lang)}>{names[0]} &amp; {names[1]}</p>
          <p data-rise className="mt-2 text-[14px]" style={{ color: COLOR.muted }}>{dateLine}</p>
          <div className="mt-6 flex w-full flex-col items-center gap-2.5">
            {rsvp && (
              <a href={rsvp} target="_blank" rel="noreferrer" className="flex min-h-12 w-full max-w-[320px] items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold text-white transition hover:brightness-110" style={{ background: COLOR.ruby }}>
                <Icon name="whatsapp" size={15} /> {copy.rsvp[lang]}
              </a>
            )}
            <a href={directionsUrl(invite)} target="_blank" rel="noreferrer" className="flex min-h-12 w-full max-w-[320px] items-center justify-center gap-2 rounded-full border bg-white/85 px-5 text-[14px] font-semibold transition hover:bg-white" style={{ borderColor: COLOR.champagne }}>
              <Icon name="arrowUpRight" size={15} /> {copy.directions[lang]}
            </a>
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => setSheet("map")} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border bg-white/85 px-4 text-[13px] font-medium transition hover:bg-white" style={{ borderColor: COLOR.line }}><Icon name="mapPin" size={15} /> {copy.map[lang]}</button>
              {share && <button type="button" onClick={() => setSheet("share")} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border bg-white/85 px-4 text-[13px] font-medium transition hover:bg-white" style={{ borderColor: COLOR.line }}><Icon name="share" size={15} /> {copy.share[lang]}</button>}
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
              <a href={directionsUrl(invite)} target="_blank" rel="noreferrer" className="flex min-h-11 items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-white" style={{ background: COLOR.ruby }}><Icon name="mapPin" size={15} /> {copy.directions[lang]}</a>
            </div>
          </div>
        </Sheet>
      )}
      {sheet === "share" && <Sheet label={copy.share[lang]} close={copy.close[lang]} onClose={() => setSheet(null)}>{share}</Sheet>}
    </div>
  )
}

/** The dedicated still: builder's preview and the 1080px PNG. No controls, no motion, no transitional geometry. */
export function CovenantStill({ invite, lang, art, size }: { invite: Invite; lang: Lang; art?: string; size?: { w: number; h: number } }) {
  const names = invite[lang]
  const other: Lang = lang === "ta" ? "en" : "ta"
  const d = dateParts(invite.date, lang)
  const px = nameSize(names, lang, true)
  return (
    <div lang={lang} data-cv-ta={lang === "ta" ? "" : undefined} className="relative isolate flex flex-col items-center overflow-hidden text-center" style={{ ...(size ? { width: size.w, height: size.h } : { minHeight: "100svh" }), color: COLOR.charcoal, background: `linear-gradient(180deg, ${COLOR.porcelain}, ${COLOR.ivory} 55%, ${COLOR.blush})` }}>
      <TamilTracking />
      <div aria-hidden="true" className="absolute inset-[10px] border" style={{ borderColor: COLOR.line }} />
      <FloralBand className="h-[52px] shrink-0" />
      <div className="relative flex min-h-0 w-full flex-1 flex-col items-center justify-center px-7">
        <SmallCross size={24} />
        <div className="mt-2.5"><Verse lang={lang} compact /></div>
        {art && <img src={art} alt="" crossOrigin={art.startsWith("http") ? "anonymous" : undefined} className="mt-3 block max-h-[120px] max-w-[190px] border bg-white object-contain p-1" style={{ borderColor: COLOR.line }} />}
        <h1 className="mt-3 w-full">
          <span className="block break-words leading-[1.06]" style={{ ...nameStyle(lang), fontSize: px }}>{names[0]}</span>
          <span className="my-1 block text-[10px] uppercase tracking-[0.3em]" style={{ color: COLOR.ruby }}>{copy.weds[lang]}</span>
          <span className="block break-words leading-[1.06]" style={{ ...nameStyle(lang), fontSize: px }}>{names[1]}</span>
        </h1>
        <p className="mt-1.5 max-w-full break-words text-[12.5px]" style={{ ...serif(other), color: COLOR.muted }}>{invite[other][0]} · {invite[other][1]}</p>
        <div className="my-3"><Rule /></div>
        <p className="text-[13px]">{d.weekday}, {d.day} {d.month} {d.year}</p>
        {invite.time && <p className="mt-0.5 text-[13px]" style={{ color: COLOR.muted }}>{timeLabel(invite.time, lang)}</p>}
        <p className="mt-2 max-w-full break-words font-['Cormorant_Garamond'] text-[20px] font-semibold leading-tight">{invite.venue}</p>
        {invite.address && <p className="mt-0.5 max-w-full break-words text-[12px]" style={{ color: COLOR.muted }}>{invite.address}</p>}
      </div>
      <div className="relative mb-[26px] flex shrink-0 items-center justify-center gap-3">
        <ChapelArt className="block w-[86px]" />
        <Qr text={directionsUrl(invite)} size={78} color={COLOR.charcoal} background="#ffffff" label={copy.scan[lang]} className="rounded-lg" />
        <div className="max-w-[110px] text-left text-[10.5px] leading-snug" style={{ color: COLOR.muted }}>
          <p style={{ color: COLOR.charcoal }}>{copy.scan[lang]}</p>
          <p className="mt-1">The Treasure Captures Events</p>
        </div>
      </div>
    </div>
  )
}
