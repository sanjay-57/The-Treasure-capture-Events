import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { Icon } from "../../../../components/Icon"
import { Qr } from "../../../../components/Qr"
import type { Lang } from "../../../../lib/i18n"
import { calendarUrl, countdown, dateParts, directionsUrl, mapEmbedUrl, rsvpUrl, timeLabel, type Invite } from "../../../../lib/invite"
import type { VignetteDef } from "./defs"
import { Ornament, Rule } from "./ornaments"

/*
 * The invitation below each short film, and the still for the builder's preview and PNG.
 * Plain, complete HTML in the theme's palette; the only motion is a gentle rise as each
 * block enters, skipped under reduced motion.
 */

export const copy = {
  request: { en: "Together with their families, request the pleasure of your company at their wedding", ta: "தங்கள் குடும்பத்தினருடன், தங்கள் திருமணத்திற்கு உங்களை அன்புடன் அழைக்கின்றனர்" },
  weds: { en: "weds", ta: "திருமணம்" },
  muhurtham: { en: "The Muhurtham", ta: "முகூர்த்தம்" },
  muhurthamAt: { en: "Muhurtham", ta: "முகூர்த்த நேரம்" },
  venue: { en: "The venue", ta: "மண்டபம்" },
  venueSoon: { en: "Venue to be announced", ta: "இடம் விரைவில் அறிவிக்கப்படும்" },
  also: { en: "Also celebrating", ta: "மேலும் நிகழ்வுகள்" },
  blessing: { en: "With the blessings of", ta: "இவர்களின் நல்லாசியுடன்" },
  join: { en: "We would love you there", ta: "உங்கள் வருகையை எதிர்நோக்குகிறோம்" },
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
  replay: { en: "Watch again", ta: "மீண்டும் காண" },
  portrait: { en: "The couple", ta: "மணமக்கள்" },
}

export const nameStyle = (lang: Lang): CSSProperties =>
  lang === "ta"
    ? { fontFamily: "'Noto Serif Tamil', serif", fontWeight: 600 }
    : { fontFamily: "'Cormorant Garamond', serif", fontWeight: 500, fontStyle: "italic" }
export const serif = (lang: Lang): CSSProperties => ({ fontFamily: lang === "ta" ? "'Noto Serif Tamil', serif" : "'Cormorant Garamond', serif" })

/** Name size that never splits a word: Tamil clusters run about 1.3 em, Latin letters about 0.52 em. */
export function nameFit(names: [string, string], lang: Lang, max: number, vw = 84) {
  const Seg = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: string }) => { segment: (s: string) => Iterable<unknown> } }).Segmenter
  const seg = Seg ? new Seg(lang, { granularity: "grapheme" }) : null
  const len = (s: string) => (seg ? [...seg.segment(s)].length : [...s].length)
  const word = Math.max(1, ...names.flatMap(n => n.split(/\s+/)).map(len))
  const em = lang === "ta" ? 1.3 : 0.52
  const total = Math.max(len(names[0]), len(names[1]))
  const base = total > 22 ? max * 0.66 : total > 14 ? max * 0.8 : max
  return { css: `min(${Math.round(base)}px, ${(vw / (word * em)).toFixed(2)}vw)`, px: (width: number) => Math.min(base, (width * 0.86) / (word * em)) }
}

function Sheet({ label, close, onClose, children, ink }: { label: string; close: string; onClose: () => void; children: ReactNode; ink: string }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", k)
    return () => window.removeEventListener("keydown", k)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button type="button" aria-label={close} onClick={onClose} className="absolute inset-0 cursor-default bg-black/45" />
      <div role="dialog" aria-modal="true" aria-label={label} data-lenis-prevent className="relative max-h-[88%] w-full max-w-[520px] overflow-y-auto rounded-t-[26px] bg-white px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-4" style={{ color: ink }}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-[12px] uppercase tracking-[0.22em] opacity-70">{label}</p>
          <button type="button" autoFocus onClick={onClose} aria-label={close} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-black/5">
            <Icon name="x" size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

/** Blocks rise gently into place as they enter. Without it, everything is simply there. */
function useRise(enabled: boolean) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current
    if (!el || !enabled || typeof IntersectionObserver === "undefined") return
    const items = [...el.querySelectorAll<HTMLElement>("[data-rise]")]
    for (const n of items) {
      n.style.opacity = "0"
      n.style.transform = "translate3d(0, 18px, 0)"
      n.style.transition = "opacity 900ms cubic-bezier(.2,.7,.2,1), transform 900ms cubic-bezier(.2,.7,.2,1)"
    }
    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        const n = e.target as HTMLElement
        n.style.opacity = "1"
        n.style.transform = "none"
        io.unobserve(n)
      }
    }, { rootMargin: "0px 0px -8% 0px" })
    items.forEach(n => io.observe(n))
    return () => {
      io.disconnect()
      for (const n of items) {
        n.style.opacity = ""
        n.style.transform = ""
        n.style.transition = ""
      }
    }
  }, [enabled])
  return root
}

function Countdown({ invite, lang, color, line }: { invite: Invite; lang: Lang; color: string; line: string }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])
  const c = countdown(invite, now)
  if (c.done) return <p className="text-[13px] uppercase tracking-[0.2em]" style={{ color }}>{copy.married[lang]}</p>
  const cells: [number, keyof typeof copy][] = [[c.days, "days"], [c.hours, "hrs"], [c.minutes, "min"], [c.seconds, "sec"]]
  return (
    <div className="flex justify-center gap-2" role="timer" aria-live="off">
      {cells.map(([n, k]) => (
        <div key={k} className="flex w-[64px] flex-col items-center rounded-2xl border bg-white/70 py-2" style={{ borderColor: line }}>
          <span className="font-['Cormorant_Garamond'] text-[24px] font-semibold leading-none tabular-nums">{String(n).padStart(2, "0")}</span>
          <span className="mt-1 text-[10px] uppercase tracking-[0.14em]" style={{ color }}>{copy[k][lang]}</span>
        </div>
      ))}
    </div>
  )
}

export function VignetteDetails({ def, invite, lang, art, share, motion, onReplay }: {
  def: VignetteDef
  invite: Invite
  lang: Lang
  art?: string
  share?: ReactNode
  motion: boolean
  onReplay?: () => void
}) {
  const p = def.palette
  const names = invite[lang]
  const other: Lang = lang === "ta" ? "en" : "ta"
  const d = dateParts(invite.date, lang)
  const venue = invite.venue?.trim()
  const rsvp = rsvpUrl(invite, lang)
  const events = (invite.events ?? []).filter(e => e.name?.trim())
  const [sheet, setSheet] = useState<"map" | "share" | null>(null)
  const root = useRise(motion)
  const fit = nameFit(names, lang, lang === "ta" ? 40 : 54)
  const pill = "flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border bg-white/80 px-4 text-[13.5px] font-semibold transition hover:bg-white"
  const parents = invite.parents?.[lang]?.trim()

  return (
    <div ref={root} lang={lang} className="relative" style={{ background: `linear-gradient(180deg, ${p.paper}, ${p.paper} 40%, ${p.paper2})`, color: p.ink }}>
      {/* The invitation */}
      <section data-section="hero" className="px-6 pb-16 pt-20 text-center">
        <div className="mx-auto flex max-w-[540px] flex-col items-center">
          <div data-rise><Ornament id={def.id} color={p.gold} accent={p.accent} className="h-[70px] w-[76px]" /></div>
          <p data-rise className="mt-4 text-[16px] leading-snug" style={{ ...serif(lang), color: p.accent, fontStyle: lang === "ta" ? "normal" : "italic" }}>{def.tagline[lang]}</p>
          <p data-rise className="mt-4 max-w-[400px] text-[11.5px] uppercase leading-relaxed tracking-[0.16em]" style={{ color: p.muted }}>{copy.request[lang]}</p>
          {art && (
            <figure data-rise className="mt-6 rounded-[4px] border bg-white p-2.5 shadow-[0_24px_44px_-26px_rgba(0,0,0,0.5)]" style={{ borderColor: p.line }}>
              <img src={art} alt={copy.portrait[lang]} draggable={false} crossOrigin={art.startsWith("http") ? "anonymous" : undefined} className="block max-h-[200px] max-w-[260px] object-contain" />
            </figure>
          )}
          <h1 data-rise className="mt-6 w-full">
            <span className="block leading-[1.08]" style={{ ...nameStyle(lang), fontSize: fit.css }}>{names[0]}</span>
            <span className="my-2 flex items-center justify-center gap-3 text-[11px] uppercase tracking-[0.3em]" style={{ color: p.gold }}>
              <span className="h-px w-8" style={{ background: p.line }} />{copy.weds[lang]}<span className="h-px w-8" style={{ background: p.line }} />
            </span>
            <span className="block leading-[1.08]" style={{ ...nameStyle(lang), fontSize: fit.css }}>{names[1]}</span>
          </h1>
          <p data-rise className="mt-3 text-[14px]" style={{ ...serif(other), color: p.muted }}>{invite[other][0]} · {invite[other][1]}</p>
          <div data-rise className="mt-8 flex items-stretch justify-center gap-4">
            <span className="flex flex-col justify-center border-r pr-4 text-right text-[12px] uppercase tracking-[0.16em]" style={{ borderColor: p.line, color: p.muted }}>{d.weekday}</span>
            <span className="font-['Cormorant_Garamond'] text-[54px] font-semibold leading-none" style={{ color: p.accent }}>{d.day}</span>
            <span className="flex flex-col justify-center border-l pl-4 text-left text-[12px] uppercase tracking-[0.16em]" style={{ borderColor: p.line, color: p.muted }}>{d.month}<br />{d.year}</span>
          </div>
          {invite.time && <p data-rise className="mt-3 text-[14px]" style={{ color: p.muted }}>{copy.muhurthamAt[lang]} · {timeLabel(invite.time, lang)}</p>}
          <div data-rise className="mt-7"><Countdown invite={invite} lang={lang} color={p.muted} line={p.line} /></div>
        </div>
      </section>

      {/* Where */}
      <section data-section="ceremony" className="px-6 pb-16 text-center">
        <div data-rise className="mx-auto max-w-[460px] rounded-[22px] border bg-white/75 px-6 py-8 shadow-[0_30px_60px_-40px_rgba(0,0,0,0.45)]" style={{ borderColor: p.line }}>
          <Rule color={p.gold} className="mx-auto" />
          <p className="mt-4 text-[12px] uppercase tracking-[0.24em]" style={{ color: p.accent }}>{venue ? copy.venue[lang] : copy.muhurtham[lang]}</p>
          <p className="mt-3 break-words font-['Cormorant_Garamond'] text-[26px] font-semibold leading-tight" style={lang === "ta" && !venue ? serif(lang) : undefined}>{venue || copy.venueSoon[lang]}</p>
          {invite.address && <p className="mt-1 break-words text-[13.5px]" style={{ color: p.muted }}>{invite.address}</p>}
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {venue && <a href={directionsUrl(invite)} target="_blank" rel="noreferrer" className={pill} style={{ borderColor: p.line }}><Icon name="arrowUpRight" size={15} /> {copy.directions[lang]}</a>}
            <a href={calendarUrl(invite)} target="_blank" rel="noreferrer" className={pill} style={{ borderColor: p.line }}><Icon name="calendar" size={15} /> {copy.calendar[lang]}</a>
            {venue && <button type="button" onClick={() => setSheet("map")} className={pill} style={{ borderColor: p.line }}><Icon name="mapPin" size={15} /> {copy.map[lang]}</button>}
          </div>
          {events.length > 0 && (
            <div className="mt-7 border-t pt-6 text-left" style={{ borderColor: p.line }}>
              <p className="text-center text-[11.5px] uppercase tracking-[0.22em]" style={{ color: p.muted }}>{copy.also[lang]}</p>
              <ul className="mt-4 space-y-3">
                {events.map((e, i) => {
                  const ed = dateParts(e.date || invite.date, lang)
                  return (
                    <li key={i} className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block break-words text-[15px] font-medium" style={serif(lang)}>{e.name}</span>
                        {e.venue && <span className="block break-words text-[12.5px]" style={{ color: p.muted }}>{e.venue}</span>}
                      </span>
                      <span className="shrink-0 text-right text-[12.5px]" style={{ color: p.muted }}>{ed.day} {ed.month}{e.time ? ` · ${timeLabel(e.time, lang)}` : ""}</span>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </div>
      </section>

      {parents && (
        <section data-section="blessing" className="px-6 pb-16 text-center">
          <div className="mx-auto max-w-[480px]">
            {!parents.toLowerCase().startsWith(copy.blessing[lang].toLowerCase()) && (
              <p data-rise className="text-[12px] uppercase tracking-[0.24em]" style={{ color: p.accent }}>{copy.blessing[lang]}</p>
            )}
            <p data-rise className="mt-4 text-[22px] leading-snug" style={serif(lang)}>{parents}</p>
            <div data-rise className="mt-5 flex justify-center"><Rule color={p.gold} /></div>
          </div>
        </section>
      )}

      {/* RSVP */}
      <section data-section="rsvp" className="px-6 pb-10 text-center">
        <div className="mx-auto flex max-w-[460px] flex-col items-center">
          <p data-rise className="text-[12px] uppercase tracking-[0.24em]" style={{ color: p.accent }}>{copy.join[lang]}</p>
          <div className="mt-5 flex w-full flex-col items-center gap-2.5">
            {rsvp && (
              <a data-rise href={rsvp} target="_blank" rel="noreferrer" className="flex min-h-12 w-full max-w-[320px] items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold transition hover:brightness-110" style={{ background: p.accent, color: p.onAccent }}>
                <Icon name="whatsapp" size={15} /> {copy.rsvp[lang]}
              </a>
            )}
            <div data-rise className="flex flex-wrap justify-center gap-2">
              {share && <button type="button" onClick={() => setSheet("share")} className={pill} style={{ borderColor: p.line }}><Icon name="share" size={15} /> {copy.share[lang]}</button>}
              {onReplay && <button type="button" onClick={onReplay} className={pill} style={{ borderColor: p.line }}><Icon name="play" size={14} /> {copy.replay[lang]}</button>}
            </div>
          </div>
          <p className="mt-10 text-[11px]" style={{ color: p.muted }}>The Treasure Captures Events · Madurai</p>
        </div>
      </section>

      {sheet === "map" && (
        <Sheet label={copy.map[lang]} close={copy.close[lang]} onClose={() => setSheet(null)} ink={p.ink}>
          <p className="font-['Cormorant_Garamond'] text-[22px] font-semibold leading-tight">{invite.venue}</p>
          {invite.address && <p className="mt-1 text-[13px]" style={{ color: p.muted }}>{invite.address}</p>}
          <iframe title={invite.venue} src={mapEmbedUrl(invite)} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="mt-3 block h-56 w-full rounded-2xl border" style={{ borderColor: p.line }} />
          <div className="mt-4 flex items-center gap-4">
            <Qr text={directionsUrl(invite)} size={104} color={p.ink} background="#ffffff" label={copy.scan[lang]} className="shrink-0 rounded-xl" />
            <div className="flex flex-1 flex-col gap-2">
              <p className="text-[13px]" style={{ color: p.muted }}>{copy.scan[lang]}</p>
              <a href={directionsUrl(invite)} target="_blank" rel="noreferrer" className="flex min-h-11 items-center justify-center gap-2 rounded-full text-[14px] font-semibold" style={{ background: p.accent, color: p.onAccent }}><Icon name="mapPin" size={15} /> {copy.directions[lang]}</a>
            </div>
          </div>
        </Sheet>
      )}
      {sheet === "share" && <Sheet label={copy.share[lang]} close={copy.close[lang]} onClose={() => setSheet(null)} ink={p.ink}>{share}</Sheet>}
    </div>
  )
}

/** The still for the builder's preview and the PNG: the subject drawn in line, names, date, venue and a QR. */
export function VignetteStill({ def, invite, lang, art, size }: { def: VignetteDef; invite: Invite; lang: Lang; art?: string; size?: { w: number; h: number } }) {
  const p = def.palette
  const names = invite[lang]
  const other: Lang = lang === "ta" ? "en" : "ta"
  const d = dateParts(invite.date, lang)
  const venue = invite.venue?.trim()
  const w = size?.w ?? 390
  const h = size?.h ?? 693
  const k = w / 390
  const px = nameFit(names, lang, lang === "ta" ? 34 : 48).px(390)
  return (
    <div lang={lang} className="relative overflow-hidden" style={{ width: w, height: h, background: `radial-gradient(120% 70% at 50% 0%, ${p.stageGlow} 0%, ${p.stage} 62%)`, color: p.overlay }}>
      <div className="absolute left-0 top-0 flex flex-col items-center text-center" style={{ width: 390, height: h / k, transform: `scale(${k})`, transformOrigin: "0 0", padding: "40px 26px 28px" }}>
        <div className="absolute inset-[12px] rounded-[18px] border" style={{ borderColor: p.line }} />
        <p className="text-[11px] uppercase tracking-[0.3em]" style={{ color: p.overlayMuted }}>{def.title[lang]}</p>
        <Ornament id={def.id} color={p.gold} accent={p.overlay} className="mt-4 h-[118px] w-[126px]" />
        {art && <img src={art} alt="" crossOrigin={art.startsWith("http") ? "anonymous" : undefined} className="mt-3 max-h-[120px] max-w-[180px] rounded-[3px] border-[5px] border-white object-contain" />}
        <p className="mt-4 text-[14px] leading-snug" style={{ ...serif(lang), color: p.overlayMuted, fontStyle: lang === "ta" ? "normal" : "italic" }}>{def.kicker[lang]}</p>
        <p className="mt-3 leading-[1.08]" style={{ ...nameStyle(lang), fontSize: px }}>{names[0]}</p>
        <p className="my-1 text-[11px] uppercase tracking-[0.3em]" style={{ color: p.gold }}>{copy.weds[lang]}</p>
        <p className="leading-[1.08]" style={{ ...nameStyle(lang), fontSize: px }}>{names[1]}</p>
        <p className="mt-2 text-[12px]" style={{ ...serif(other), color: p.overlayMuted }}>{invite[other][0]} · {invite[other][1]}</p>
        <div className="mt-5"><Rule color={p.gold} /></div>
        <p className="mt-4 text-[15px]">{d.weekday}, {d.day} {d.month} {d.year}</p>
        {invite.time && <p className="mt-1 text-[13px]" style={{ color: p.overlayMuted }}>{copy.muhurthamAt[lang]} · {timeLabel(invite.time, lang)}</p>}
        <p className="mt-2 break-words font-['Cormorant_Garamond'] text-[20px] font-semibold leading-tight" style={lang === "ta" && !venue ? serif(lang) : undefined}>{venue || copy.venueSoon[lang]}</p>
        {invite.address && <p className="mt-0.5 break-words text-[12px]" style={{ color: p.overlayMuted }}>{invite.address}</p>}
        <div className="mt-auto flex w-full items-center justify-center gap-3 pt-4">
          {venue && <Qr text={directionsUrl(invite)} size={76} color={p.stage} background="#ffffff" label={copy.scan[lang]} className="rounded-lg" />}
          <div className="text-left text-[11px] leading-snug" style={{ color: p.overlayMuted }}>
            {venue && <p>{copy.scan[lang]}</p>}
            <p>The Treasure Captures Events</p>
          </div>
        </div>
      </div>
    </div>
  )
}
