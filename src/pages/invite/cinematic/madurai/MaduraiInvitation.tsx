import { useEffect, useState, type CSSProperties, type ReactNode } from "react"
import { Icon } from "../../../../components/Icon"
import { Qr } from "../../../../components/Qr"
import { FORTUNES, nextFortune } from "../../../../lib/fortunes"
import type { Lang } from "../../../../lib/i18n"
import { countdown, dateParts, directionsUrl, mapEmbedUrl, rsvpUrl, timeLabel, type Invite } from "../../../../lib/invite"

/*
 * The practical invitation: plain, scrollable HTML in the studio's colours.
 * Used three ways: straight after the film, when a guest chooses to read
 * directly, and (`still`) as the dedicated composition for the PNG export, with
 * the QR in place of the buttons. After the film it simply scrolls up over the
 * keepsake's ivory page, as the next part of the same page.
 */

export const INK = { ivory: "#FCF8F7", blush: "#F3E8E9", ruby: "#AA1027", charcoal: "#211E20", muted: "#6f686b", line: "rgba(170,16,39,0.26)" }

const copy = {
  story: { en: "Madurai · A Story Written in Light", ta: "மதுரை · ஒளியில் எழுதப்பட்ட ஒரு கதை" },
  weds: { en: "weds", ta: "திருமணம்" },
  muhurtham: { en: "Muhurtham", ta: "முகூர்த்தம்" },
  days: { en: "days", ta: "நாள்" },
  hrs: { en: "hrs", ta: "மணி" },
  min: { en: "min", ta: "நிமி" },
  sec: { en: "sec", ta: "விநா" },
  married: { en: "Just married", ta: "திருமணம் நடந்தேறியது" },
  directions: { en: "Directions", ta: "வழி" },
  rsvp: { en: "RSVP", ta: "வருகை" },
  map: { en: "Map & QR", ta: "வரைபடம்" },
  scan: { en: "Scan for directions", ta: "வழிக்கு ஸ்கேன் செய்யுங்கள்" },
  fortune: { en: "A fortune for you", ta: "உங்களுக்கு ஒரு வாழ்த்துச் சீட்டு" },
  fortuneBtn: { en: "Fortune", ta: "வாழ்த்து" },
  another: { en: "Another fortune", ta: "இன்னொரு வாழ்த்து" },
  share: { en: "Share", ta: "பகிர்" },
  close: { en: "Close", ta: "மூடு" },
  portrait: { en: "The couple", ta: "மணமக்கள்" },
}

const nameFont = (lang: Lang): CSSProperties =>
  lang === "ta"
    ? { fontFamily: "'Noto Serif Tamil', serif", fontWeight: 600 }
    : { fontFamily: "'Cormorant Garamond', serif", fontWeight: 500, fontStyle: "italic" }

/** Long names step down rather than overflow; counted in graphemes, so Tamil is measured fairly. */
const nameSize = (names: [string, string], lang: Lang, still: boolean) => {
  const Seg = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: string }) => { segment: (s: string) => Iterable<unknown> } }).Segmenter
  const seg = Seg ? new Seg(lang === "ta" ? "ta" : "en", { granularity: "grapheme" }) : null
  const len = (s: string) => (seg ? [...seg.segment(s)].length : [...s].length)
  const longest = Math.max(len(names[0]), len(names[1]))
  const base = lang === "ta" ? 37 : 50
  const size = longest > 28 ? base * 0.56 : longest > 20 ? base * 0.68 : longest > 14 ? base * 0.82 : base
  return still ? size : `clamp(${Math.round(size * 0.8)}px, ${(size / 3.9).toFixed(1)}vw, ${Math.round(size * 1.16)}px)`
}

// ─── Heritage accents, in SVG so the PNG captures them exactly ───────────────

/** Original kolam-inspired figure behind the names; looped lines around a dot grid. */
export function KolamMark({ size = 280, color = INK.ruby, opacity = 0.09 }: { size?: number; color?: string; opacity?: number }) {
  const loops = Array.from({ length: 8 }, (_, i) => (
    <g key={i} transform={`rotate(${i * 45})`}>
      <path d="M0 0C30-23 60-12 76 0C60 12 30 23 0 0Z" fill="none" stroke={color} strokeWidth="1.1" />
      <circle cx="84" cy="0" r="8" fill="none" stroke={color} strokeWidth="1.1" />
    </g>
  ))
  const dots: ReactNode[] = []
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (Math.abs(i) + Math.abs(j) < 4) dots.push(<circle key={`${i}${j}`} cx={i * 22} cy={j * 22} r="1.4" fill={color} />)
  return (
    <svg aria-hidden="true" viewBox="-100 -100 200 200" width={size} height={size} style={{ opacity, display: "block" }}>
      {loops}
      {dots}
      <circle r="97" fill="none" stroke={color} strokeWidth="1" />
    </svg>
  )
}

/** A jasmine strand with a few mango leaves, hung along the top edge. */
function JasmineStrand() {
  const flowers = Array.from({ length: 27 }, (_, i) => {
    const x = (i / 26) * 390
    const y = 5 + 26 * (1 - ((x - 195) / 195) ** 2)
    const r = i % 3 === 0 ? 5.4 : 3.8
    return (
      <g key={i} transform={`translate(${x} ${y})`}>
        {[0, 72, 144, 216, 288].map(a => (
          <ellipse key={a} cy={-r * 0.66} rx={r * 0.42} ry={r * 0.68} fill="#fffdf5" stroke="#d8d1b8" strokeWidth="0.5" transform={`rotate(${a + i * 17})`} />
        ))}
        <circle r={r * 0.24} fill="#d9c98a" />
      </g>
    )
  })
  return (
    <svg aria-hidden="true" viewBox="0 0 390 56" preserveAspectRatio="xMidYMin slice" className="absolute inset-x-0 top-0 h-14 w-full">
      {[58, 195, 332].map((x, i) => (
        <path key={i} d={`M${x} 26q7 15 0 27q-7-12 0-27Z`} fill="#55703b" transform={`rotate(${i % 2 ? 14 : -16} ${x} 26)`} />
      ))}
      {flowers}
    </svg>
  )
}

/** A sculptural stone edge along the foot of the page, in the film's granite. */
function StoneEdge() {
  const mould = Array.from({ length: 28 }, (_, i) => <rect key={i} x={i * 14 + 2} y="12" width="10" height="9" rx="1" fill="#6a6460" />)
  return (
    <svg aria-hidden="true" viewBox="0 0 390 38" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-0 h-[38px] w-full">
      <rect y="0" width="390" height="5" fill="#8a837c" />
      <rect y="5" width="390" height="5" fill="#57524e" />
      <rect y="10" width="390" height="13" fill="#47423f" />
      {mould}
      <rect y="23" width="390" height="15" fill="#39352f" />
    </svg>
  )
}

/** A small brass lamp beside the date; a detail, not a centrepiece. */
function BrassLamp({ size = 30 }: { size?: number }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 60" width={size * 0.67} height={size} style={{ display: "block" }}>
      <defs>
        <linearGradient id="md-brass" x1="0" x2="1">
          <stop offset="0" stopColor="#7c5a25" />
          <stop offset="0.5" stopColor="#d9b671" />
          <stop offset="1" stopColor="#7c5a25" />
        </linearGradient>
      </defs>
      <path d="M20 2C16 8 17 13 20 15C23 13 24 8 20 2Z" fill="#e88a2c" />
      <path d="M8 19Q20 28 32 19L30 17Q20 21 10 17Z" fill="url(#md-brass)" />
      <rect x="18.4" y="23" width="3.2" height="26" fill="url(#md-brass)" />
      <ellipse cx="20" cy="33" rx="4.4" ry="1.8" fill="url(#md-brass)" />
      <path d="M8 58Q20 42 32 58Z" fill="url(#md-brass)" />
    </svg>
  )
}

function Countdown({ invite, lang }: { invite: Invite; lang: Lang }) {
  const [c, setC] = useState(() => countdown(invite))
  useEffect(() => {
    setC(countdown(invite))
    const id = window.setInterval(() => setC(countdown(invite)), 1000)
    return () => window.clearInterval(id)
  }, [invite])
  if (c.done) return <p className="mt-5 text-[15px]" style={{ color: INK.ruby }}>{copy.married[lang]}</p>
  const cells: [number, string][] = [[c.days, copy.days[lang]], [c.hours, copy.hrs[lang]], [c.minutes, copy.min[lang]], [c.seconds, copy.sec[lang]]]
  return (
    <div className="mt-5 flex justify-center gap-2" role="timer" aria-live="off">
      {cells.map(([n, l]) => (
        <div key={l} className="flex min-w-[58px] flex-col items-center rounded-xl border bg-white/70 px-2 py-1.5" style={{ borderColor: INK.line }}>
          <span className="font-['Cormorant_Garamond'] text-[22px] font-semibold leading-none tabular-nums">{String(n).padStart(2, "0")}</span>
          <span className="mt-1 text-[10px] uppercase tracking-[0.1em]" style={{ color: INK.muted }}>{l}</span>
        </div>
      ))}
    </div>
  )
}

function Body({ invite, lang, art, still }: { invite: Invite; lang: Lang; art?: string; still: boolean }) {
  const names = invite[lang]
  const other: Lang = lang === "ta" ? "en" : "ta"
  const d = dateParts(invite.date, lang)
  const size = nameSize(names, lang, still)
  return (
    <div className="relative z-[1] flex w-full max-w-[460px] flex-col items-center text-center">
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[34px] -translate-x-1/2">
        <KolamMark size={still ? 300 : 330} />
      </div>
      <p className="relative text-[11px] uppercase tracking-[0.24em]" style={{ color: INK.ruby }}>{copy.story[lang]}</p>
      {invite.parents?.[lang] && (
        <p className="relative mt-3 max-w-[340px] text-[13px] leading-snug" style={{ color: INK.muted }}>{invite.parents[lang]}</p>
      )}
      {art && (
        <div className="relative mt-4 border bg-white p-[7px] shadow-[0_14px_34px_-20px_rgba(33,30,32,0.65)]" style={{ borderColor: INK.line }}>
          {/* Contain, not cover: a supplied portrait is never stretched or cropped through a face. */}
          <img src={art} alt={copy.portrait[lang]} draggable={false} crossOrigin={art.startsWith("http") ? "anonymous" : undefined} className="block max-h-[150px] max-w-[220px] object-contain" />
        </div>
      )}
      <h1 className="relative mt-4 w-full">
        <span className="block break-words leading-[1.08]" style={{ ...nameFont(lang), fontSize: size }}>{names[0]}</span>
        <span className="my-1.5 flex items-center justify-center gap-3 text-[11px] uppercase tracking-[0.34em]" style={{ color: INK.ruby }}>
          <span className="h-px w-9" style={{ background: INK.line }} />
          {copy.weds[lang]}
          <span className="h-px w-9" style={{ background: INK.line }} />
        </span>
        <span className="block break-words leading-[1.08]" style={{ ...nameFont(lang), fontSize: size }}>{names[1]}</span>
      </h1>
      <p className="relative mt-2 max-w-full break-words text-[14px]" style={{ color: INK.muted, fontFamily: other === "ta" ? "'Noto Serif Tamil', serif" : "'Cormorant Garamond', serif" }}>
        {invite[other][0]} · {invite[other][1]}
      </p>
      <div className="relative mt-5 flex flex-col items-center">
        <div className="flex items-center gap-3.5">
          <BrassLamp />
          <span className="font-['Cormorant_Garamond'] text-[58px] font-semibold leading-none tabular-nums" style={{ color: INK.ruby }}>{d.day}</span>
          <span className="text-left text-[12.5px] uppercase leading-snug tracking-[0.16em]">
            {d.month} {d.year}
            <span className="block" style={{ color: INK.muted }}>{d.weekday}</span>
          </span>
        </div>
        {invite.time && (
          <p className="mt-2 text-[14px]" style={{ color: INK.muted }}>
            {copy.muhurtham[lang]} · <span style={{ color: INK.charcoal }}>{timeLabel(invite.time, lang)}</span>
          </p>
        )}
      </div>
      <div className="relative mt-4 flex max-w-full flex-col items-center">
        <p className="flex items-start justify-center gap-1.5 font-['Cormorant_Garamond'] text-[23px] font-semibold leading-tight">
          <Icon name="mapPin" size={15} className="mt-1.5 shrink-0" style={{ color: INK.ruby }} />
          <span className="break-words">{invite.venue}</span>
        </p>
        {invite.address && <p className="mt-0.5 max-w-[360px] break-words text-[13px]" style={{ color: INK.muted }}>{invite.address}</p>}
      </div>
      {!still && <div><Countdown invite={invite} lang={lang} /></div>}
    </div>
  )
}

type SheetKey = "map" | "fortune" | "share"

function Sheet({ label, close, onClose, children }: { label: string; close: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", k)
    return () => window.removeEventListener("keydown", k)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center">
      <button type="button" aria-label={close} onClick={onClose} className="absolute inset-0 cursor-default bg-[#211E20]/45" />
      <div role="dialog" aria-modal="true" aria-label={label} data-lenis-prevent className="relative max-h-[88%] w-full max-w-[520px] overflow-y-auto rounded-t-[26px] bg-white px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-4" style={{ color: INK.charcoal }}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-[12px] uppercase tracking-[0.24em]" style={{ color: INK.ruby }}>{label}</p>
          <button type="button" autoFocus onClick={onClose} aria-label={close} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#F3E8E9]">
            <Icon name="x" size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

const fortunes = {
  read(): { seed: number; seen: number[] } {
    try {
      const raw = JSON.parse(localStorage.getItem("ttc-fortunes") ?? "null")
      if (raw && typeof raw.seed === "number" && Array.isArray(raw.seen)) return raw
    } catch { /* storage blocked */ }
    return { seed: Math.floor(Math.random() * 1e9), seen: [] }
  },
  next() {
    const s = this.read()
    const r = nextFortune(s.seen, s.seed)
    try { localStorage.setItem("ttc-fortunes", JSON.stringify({ seed: s.seed, seen: r.seen })) } catch { /* storage blocked */ }
    return r.index
  },
}

function Fortune({ lang }: { lang: Lang }) {
  const [i, setI] = useState(() => fortunes.next())
  const f = FORTUNES[i]
  return (
    <div className="py-3 text-center">
      <p className={lang === "ta" ? "font-['Noto_Serif_Tamil'] text-[18px] leading-relaxed" : "font-['Cormorant_Garamond'] text-[24px] italic leading-snug"}>{f[lang]}</p>
      <p className="mt-2 text-[13px]" style={{ color: INK.muted }}>{f[lang === "ta" ? "en" : "ta"]}</p>
      <button type="button" onClick={() => setI(fortunes.next())} className="mt-5 min-h-11 cursor-pointer rounded-full border px-5 text-[13px] font-medium" style={{ borderColor: INK.line }}>{copy.another[lang]}</button>
    </div>
  )
}

export function MaduraiInvitation({ invite, lang, art, still = false, size, share, topBar, film = false }: {
  invite: Invite
  lang: Lang
  art?: string
  still?: boolean
  size?: { w: number; h: number }
  share?: ReactNode
  topBar?: ReactNode
  /** Follows the film in the page: its top edge melts into the ivory page beneath. */
  film?: boolean
}) {
  const [sheet, setSheet] = useState<SheetKey | null>(null)
  const rsvp = rsvpUrl(invite, lang)
  const fixed = !!size
  const round = "flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border bg-white/80 transition hover:bg-white"
  return (
    <div
      className={`relative isolate flex flex-col items-center overflow-hidden ${fixed ? "" : "min-h-[100svh]"}`}
      style={{
        ...(size ? { width: size.w, height: size.h } : {}),
        background: film ? `linear-gradient(180deg, rgba(252,248,247,0), ${INK.ivory} 90px, ${INK.blush} 100%)` : `radial-gradient(120% 70% at 50% 8%, ${INK.ivory} 40%, ${INK.blush} 100%)`,
        color: INK.charcoal,
      }}
    >
      <div className="pointer-events-none absolute inset-0">
        <JasmineStrand />
        <div aria-hidden="true" className="absolute inset-x-[10px] bottom-[46px] top-[10px] border" style={{ borderColor: INK.line }} />
        <StoneEdge />
      </div>
      {topBar}
      <main className={`relative z-[1] flex w-full flex-1 flex-col items-center px-6 ${still ? "justify-center pb-[150px] pt-[64px]" : "justify-center pb-[72px] pt-[72px]"}`}>
        <Body invite={invite} lang={lang} art={art} still={still} />
        {!still && (
          <div className="relative z-[1] mt-6 flex flex-wrap items-center justify-center gap-2">
            <a href={directionsUrl(invite)} target="_blank" rel="noreferrer" className="flex h-12 items-center gap-2 rounded-full px-5 text-[14px] font-semibold text-white transition hover:brightness-110" style={{ background: INK.ruby }}>
              <Icon name="arrowUpRight" size={15} /> {copy.directions[lang]}
            </a>
            {rsvp && (
              <a href={rsvp} target="_blank" rel="noreferrer" className="flex h-12 items-center gap-2 rounded-full border bg-white/80 px-5 text-[14px] font-semibold transition hover:bg-white" style={{ borderColor: INK.line }}>
                <Icon name="whatsapp" size={15} /> {copy.rsvp[lang]}
              </a>
            )}
            <button type="button" onClick={() => setSheet("map")} aria-label={copy.map[lang]} title={copy.map[lang]} className={round} style={{ borderColor: INK.line }}><Icon name="mapPin" size={17} /></button>
            <button type="button" onClick={() => setSheet("fortune")} aria-label={copy.fortuneBtn[lang]} title={copy.fortuneBtn[lang]} className={round} style={{ borderColor: INK.line }}><Icon name="sparkle" size={17} /></button>
            {share && <button type="button" onClick={() => setSheet("share")} aria-label={copy.share[lang]} title={copy.share[lang]} className={round} style={{ borderColor: INK.line }}><Icon name="share" size={17} /></button>}
          </div>
        )}
        {!still && <p className="relative z-[1] mt-4 text-[11px]" style={{ color: INK.muted }}>The Treasure Captures Events · Madurai</p>}
      </main>
      {still && (
        <div className="absolute inset-x-0 bottom-[58px] z-[2] flex items-center justify-center gap-3">
          <Qr text={directionsUrl(invite)} size={78} color={INK.charcoal} background="#ffffff" label={copy.scan[lang]} className="rounded-lg" />
          <div className="text-left text-[11px]" style={{ color: INK.muted }}>
            <p style={{ color: INK.charcoal }}>{copy.scan[lang]}</p>
            <p className="mt-1">The Treasure Captures Events</p>
          </div>
        </div>
      )}
      {sheet === "map" && (
        <Sheet label={copy.map[lang]} close={copy.close[lang]} onClose={() => setSheet(null)}>
          <p className="font-['Cormorant_Garamond'] text-[22px] font-semibold leading-tight">{invite.venue}</p>
          {invite.address && <p className="mt-1 text-[13px]" style={{ color: INK.muted }}>{invite.address}</p>}
          <iframe title={invite.venue} src={mapEmbedUrl(invite)} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="mt-3 block h-56 w-full rounded-2xl border" style={{ borderColor: INK.line }} />
          <div className="mt-4 flex items-center gap-4">
            <Qr text={directionsUrl(invite)} size={104} color={INK.charcoal} background="#ffffff" label={copy.scan[lang]} className="shrink-0 rounded-xl" />
            <div className="flex flex-1 flex-col gap-2">
              <p className="text-[13px]" style={{ color: INK.muted }}>{copy.scan[lang]}</p>
              <a href={directionsUrl(invite)} target="_blank" rel="noreferrer" className="flex min-h-11 items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-white" style={{ background: INK.ruby }}><Icon name="mapPin" size={15} /> {copy.directions[lang]}</a>
            </div>
          </div>
        </Sheet>
      )}
      {sheet === "fortune" && <Sheet label={copy.fortune[lang]} close={copy.close[lang]} onClose={() => setSheet(null)}><Fortune lang={lang} /></Sheet>}
      {sheet === "share" && <Sheet label={copy.share[lang]} close={copy.close[lang]} onClose={() => setSheet(null)}>{share}</Sheet>}
    </div>
  )
}
