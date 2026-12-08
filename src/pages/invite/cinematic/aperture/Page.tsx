import { useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react"
import { useLenis } from "lenis/react"
import { Icon } from "../../../../components/Icon"
import { Qr } from "../../../../components/Qr"
import type { Lang } from "../../../../lib/i18n"
import { dateParts, directionsUrl, mapEmbedUrl, rsvpUrl, timeLabel, type Invite } from "../../../../lib/invite"
import { Countdown, Sheet, nameSize, useScrub } from "../windowmaker/Letter"
import { COLOR, PRINT_ASPECT, PRINT_RADIUS, TRACK_SCREENS } from "./story"

/*
 * The invitation: real, selectable HTML in the site's own colours (ink, white, ruby, gold).
 * The hero is a photographic print whose shape the 3D print shares, so the scroll sequence
 * lands on it exactly. Every section is complete without script; scroll progress only adds
 * reversible motion through one CSS variable (--p). Invite links keep their data in the URL
 * fragment, so the section links scroll with buttons rather than #anchors.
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
  couple: { en: "Two frames, one story", ta: "இரு சட்டகங்கள், ஒரே கதை" },
  join: { en: "Please join us", ta: "வருகை தாருங்கள்" },
  time: { en: "Time", ta: "நேரம்" },
  map: { en: "Map & QR", ta: "வரைபடம்" },
  scan: { en: "Scan for directions", ta: "வழிக்கு ஸ்கேன் செய்யுங்கள்" },
  share: { en: "Share or download", ta: "பகிர் / சேமி" },
  close: { en: "Close", ta: "மூடு" },
  portrait: { en: "The couple", ta: "மணமக்கள்" },
}

const serif = (lang: Lang): CSSProperties => ({ fontFamily: lang === "ta" ? "'Noto Serif Tamil', serif" : "'Cormorant Garamond', serif" })
const nameStyle = (lang: Lang): CSSProperties =>
  lang === "ta"
    ? { fontFamily: "'Noto Serif Tamil', serif", fontWeight: 600 }
    : { fontFamily: "'Cormorant Garamond', serif", fontWeight: 500, fontStyle: "italic" }
const TAMIL_TRACKING = `[data-ap-ta] [class*="tracking-"]{letter-spacing:normal!important}`
const SPROCKET = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="26" height="12"><rect x="6" y="2" width="12" height="8" rx="2.4" fill="#f4f4f5"/></svg>')}")`
/** The print's corner, shared with the 3D print: as a fraction of its width, so the two always match. */
const PRINT_BORDER_RADIUS = `${PRINT_RADIUS * 100}% / ${PRINT_RADIUS * PRINT_ASPECT * 100}%`

/** An iris, drawn as a mark. Its blades turn with the scroll through --p. */
export function ApertureMark({ size = 40, color = COLOR.ruby, turn = false, style }: { size?: number; color?: string; turn?: boolean; style?: CSSProperties }) {
  const blades = Array.from({ length: 6 }, (_, i) => {
    const a = (i * Math.PI) / 3
    const v = [Math.cos(a) * 17, Math.sin(a) * 17]
    const b = a + 1.75
    return <line key={i} x1={v[0]} y1={v[1]} x2={Math.cos(b) * 45} y2={Math.sin(b) * 45} />
  })
  return (
    <svg aria-hidden="true" viewBox="-50 -50 100 100" width={size} height={size} style={{ display: "block", ...style }} fill="none" stroke={color} strokeWidth="3.2" strokeLinecap="round">
      <circle r="46" />
      <g style={turn ? { transform: "rotate(calc(var(--p, 0.5) * 70deg))" } : undefined}>
        {blades}
        <polygon points={Array.from({ length: 6 }, (_, i) => `${Math.cos((i * Math.PI) / 3) * 17},${Math.sin((i * Math.PI) / 3) * 17}`).join(" ")} />
      </g>
    </svg>
  )
}

/** The words printed on the print, and everything the film's 3D print carries. */
function LetterFace({ invite, lang }: { invite: Invite; lang: Lang }) {
  const names = invite[lang]
  const other: Lang = lang === "ta" ? "en" : "ta"
  const d = dateParts(invite.date, lang)
  const size = nameSize(names, lang)
  return (
    <div data-letter-face className="relative flex flex-col items-center px-[11%] py-[7%] text-center" style={{ color: COLOR.ink, textRendering: "geometricPrecision" }}>
      <ApertureMark size={26} />
      <p className="mt-3 text-[13px] leading-snug" style={{ color: COLOR.muted }}>{copy.invite[lang]}</p>
      <h1 data-hero-names className="mt-4 w-full">
        <span className="block break-words leading-[1.06]" style={{ ...nameStyle(lang), fontSize: size }}>{names[0]}</span>
        <span className="my-1 block text-[11px] uppercase tracking-[0.3em]" style={{ color: COLOR.ruby }}>{copy.weds[lang]}</span>
        <span className="block break-words leading-[1.06]" style={{ ...nameStyle(lang), fontSize: size }}>{names[1]}</span>
      </h1>
      <p className="mt-2 max-w-full break-words text-[13px]" style={{ ...serif(other), color: COLOR.muted }}>{invite[other][0]} · {invite[other][1]}</p>
      <p className="mt-5 font-semibold leading-tight" style={{ ...serif(lang), color: COLOR.ruby, fontSize: lang === "ta" ? 19 : 25 }}>{d.day} {d.month} {d.year}</p>
      <p className="mt-0.5 text-[13px]" style={{ color: COLOR.muted }}>{d.weekday}{invite.time ? ` · ${timeLabel(invite.time, lang)}` : ""}</p>
      <p className="mt-3 max-w-full break-words font-['Cormorant_Garamond'] text-[20px] font-semibold leading-tight">{invite.venue}</p>
      {invite.address && <p className="mt-0.5 max-w-full break-words text-[13px]" style={{ color: COLOR.muted }}>{invite.address}</p>}
    </div>
  )
}

/** Ruby crop marks and a keyline, as on a proof. They are part of the print, so the 3D print carries them too. */
function ProofMarks() {
  const mark = (pos: string, edges: string) => <span aria-hidden="true" className={`absolute h-[18px] w-[18px] ${pos} ${edges}`} style={{ borderColor: COLOR.ruby }} />
  return (
    <>
      <span aria-hidden="true" className="absolute inset-[3.4%] border" style={{ borderColor: COLOR.line }} />
      {mark("left-[2.2%] top-[1.7%]", "border-l-[1.5px] border-t-[1.5px]")}
      {mark("right-[2.2%] top-[1.7%]", "border-r-[1.5px] border-t-[1.5px]")}
      {mark("bottom-[1.7%] left-[2.2%]", "border-b-[1.5px] border-l-[1.5px]")}
      {mark("bottom-[1.7%] right-[2.2%]", "border-b-[1.5px] border-r-[1.5px]")}
    </>
  )
}

export interface PageStage {
  backdrop: ReactNode
  overlay: ReactNode
  trackRef: RefObject<HTMLDivElement | null>
  heroRef: RefObject<HTMLElement | null>
}

export function AperturePage({ invite, lang, art, share, topBar, motion = true, letterRef, stage }: {
  invite: Invite
  lang: Lang
  art?: string
  share?: ReactNode
  topBar?: ReactNode
  motion?: boolean
  letterRef?: RefObject<HTMLDivElement | null>
  /** When present, the letter section is pinned over the 3D scene and revealed by the scroll. */
  stage?: PageStage
}) {
  const root = useRef<HTMLDivElement>(null)
  const lenis = useLenis()
  const [sheet, setSheet] = useState<"map" | "share" | null>(null)
  useScrub(root, motion)
  const names = invite[lang]
  const d = dateParts(invite.date, lang)
  const rsvp = rsvpUrl(invite, lang)
  const size = nameSize(names, lang)
  const go = (id: string) => {
    const el = root.current?.querySelector<HTMLElement>(`[data-section="${id}"]`)
    if (!el) return
    if (lenis && motion) lenis.scrollTo(el, { duration: 1 })
    else el.scrollIntoView()
  }
  const section = "relative px-6 py-[11svh]"
  const label = "text-[12px] uppercase tracking-[0.24em]"
  const blessing = invite.parents?.[lang]
  const dateLine = `${d.day} ${d.month} ${d.year}`

  const heroSection = (
    <section ref={stage?.heroRef} data-section="letter" className="relative z-10 flex min-h-[100svh] flex-col items-center justify-center gap-5 px-4 pb-8 pt-[calc(env(safe-area-inset-top)+72px)]" style={stage ? { opacity: 0, background: stage ? "transparent" : undefined } : { background: COLOR.mist }}>
      {topBar}
      <div className="w-full" style={{ maxWidth: `min(520px, calc((100svh - 248px) * ${PRINT_ASPECT}))`, minWidth: "min(330px, 100%)", filter: "drop-shadow(0 20px 28px rgba(10,10,11,0.22))" }}>
        <div ref={letterRef} data-letter className="relative flex w-full items-center justify-center" style={{ background: COLOR.paper, borderRadius: PRINT_BORDER_RADIUS, aspectRatio: String(PRINT_ASPECT) }}>
          <ProofMarks />
          <div className="relative w-full"><LetterFace invite={invite} lang={lang} /></div>
        </div>
      </div>
      <div style={{ color: COLOR.ink }}><Countdown invite={invite} lang={lang} /></div>
      <nav aria-label="Sections" className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => go("ceremony")} className="min-h-11 cursor-pointer rounded-full px-5 text-[14px] font-semibold text-white transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2" style={{ background: COLOR.ruby, outlineColor: COLOR.ruby }}>{copy.ceremony[lang]}</button>
        <button type="button" onClick={() => go("rsvp")} className="min-h-11 cursor-pointer rounded-full border bg-white/80 px-5 text-[14px] font-medium transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2" style={{ borderColor: COLOR.ink, color: COLOR.ink, outlineColor: COLOR.ruby }}>{copy.rsvp[lang]}</button>
      </nav>
    </section>
  )

  return (
    <div ref={root} lang={lang} data-ap-ta={lang === "ta" ? "" : undefined} className="relative isolate overflow-x-clip" style={{ color: COLOR.ink, background: COLOR.mist }}>
      <style>{TAMIL_TRACKING}</style>

      {stage ? (
        <div className="relative">
          {/* Pinned while the track passes beneath it. When the track ends it scrolls away with the page. */}
          <div className="sticky top-0 min-h-[100svh] overflow-hidden" style={{ background: COLOR.ink }}>
            {stage.backdrop}
            {heroSection}
            {stage.overlay}
          </div>
          <div ref={stage.trackRef} aria-hidden="true" style={{ height: `${TRACK_SCREENS * 100}svh` }} />
        </div>
      ) : heroSection}

      {/* The couple: two frames on a strip of film. The strip winds sideways with the scroll. */}
      <section data-section="couple" data-scrub className={`${section} overflow-hidden`} style={{ background: COLOR.ink, color: "#fff" }}>
        <div className="mx-auto max-w-[760px] text-center">
          <h2 className={label} style={{ color: COLOR.goldBright }}>{copy.couple[lang]}</h2>
          <div className="relative mt-8 py-[26px]" style={{ background: "#17120f", transform: "translateX(calc((0.5 - var(--p, 0.5)) * 70px))" }}>
            <span aria-hidden="true" className="absolute inset-x-0 top-1.5 h-3" style={{ backgroundImage: SPROCKET, backgroundRepeat: "repeat-x" }} />
            <span aria-hidden="true" className="absolute inset-x-0 bottom-1.5 h-3" style={{ backgroundImage: SPROCKET, backgroundRepeat: "repeat-x" }} />
            <div className="flex items-stretch justify-center gap-2.5 px-3">
              {art ? (
                <figure className="relative flex min-h-[240px] w-full max-w-[460px] items-center justify-center" style={{ background: COLOR.ink2 }}>
                  {/* Contain, not cover: a chosen portrait keeps its proportions and is never cropped through a face. */}
                  <img src={art} alt={copy.portrait[lang]} draggable={false} crossOrigin={art.startsWith("http") ? "anonymous" : undefined} className="block max-h-[56svh] max-w-full object-contain" />
                  <figcaption className="absolute bottom-1.5 left-2 font-mono text-[10px]" style={{ color: COLOR.goldBright }}>1 ▶</figcaption>
                </figure>
              ) : (
                names.map((n, i) => (
                  <div key={i} className="relative flex min-h-[210px] flex-1 flex-col items-center justify-center px-3" style={{ background: COLOR.ink2 }}>
                    <p className="break-words leading-[1.1]" style={{ ...nameStyle(lang), fontSize: size * 0.92 }}>{n}</p>
                    <span className="absolute bottom-1.5 left-2 font-mono text-[10px]" style={{ color: COLOR.goldBright }}>{i + 1} ▶</span>
                  </div>
                ))
              )}
            </div>
          </div>
          <p className="mt-6 text-[12.5px]" style={{ color: "rgba(255,255,255,0.6)" }}>{names[0]} {copy.and[lang]} {names[1]}</p>
        </div>
      </section>

      {/* The ceremony: the date as a dial, set beside the details. The iris turns with the scroll; the words stay still. */}
      <section data-section="ceremony" data-scrub className={section} style={{ background: COLOR.paper }}>
        <div className="mx-auto grid max-w-[720px] items-center gap-8 sm:grid-cols-[150px_1fr]">
          <div className="mx-auto flex flex-col items-center gap-3">
            <ApertureMark size={116} turn />
            <span className="font-mono text-[11px] tracking-[0.1em]" style={{ color: COLOR.muted }}>f/1.8 · 1/250</span>
          </div>
          <div className="text-center sm:text-left">
            <h2 className={label} style={{ color: COLOR.muted }}>{copy.ceremony[lang]}</h2>
            <p className="mt-4 font-semibold leading-tight" style={{ ...serif(lang), color: COLOR.ruby, fontSize: lang === "ta" ? 25 : 36 }}>{dateLine}</p>
            <p className="mt-1 text-[15px]" style={{ color: COLOR.muted }}>{d.weekday}{invite.time ? ` · ${copy.time[lang]} ${timeLabel(invite.time, lang)}` : ""}</p>
            <p className="mt-5 break-words font-['Cormorant_Garamond'] text-[27px] font-semibold leading-tight">{invite.venue}</p>
            {invite.address && <p className="mt-1 break-words text-[14px]" style={{ color: COLOR.muted }}>{invite.address}</p>}
            <a href={directionsUrl(invite)} target="_blank" rel="noreferrer" className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-full border bg-white px-6 text-[14px] font-semibold transition hover:bg-[#f4f4f5] focus-visible:outline-2 focus-visible:outline-offset-2" style={{ borderColor: COLOR.ink, outlineColor: COLOR.ruby }}>
              <Icon name="arrowUpRight" size={15} /> {copy.directions[lang]}
            </a>
          </div>
        </div>
      </section>

      {/* The blessing: only if supplied, set exactly as written, like the caption under a print. */}
      {blessing && (
        <section data-section="blessing" data-scrub className={`${section} text-center`} style={{ background: COLOR.mist }}>
          <div className="relative mx-auto max-w-[560px] border bg-white px-8 py-10" style={{ borderColor: COLOR.line, transform: "translateY(calc((0.5 - var(--p, 0.5)) * 18px))" }}>
            <span aria-hidden="true" className="absolute -left-px -top-px h-[18px] w-[18px] border-l-[1.5px] border-t-[1.5px]" style={{ borderColor: COLOR.ruby }} />
            <span aria-hidden="true" className="absolute -right-px -bottom-px h-[18px] w-[18px] border-b-[1.5px] border-r-[1.5px]" style={{ borderColor: COLOR.ruby }} />
            <h2 className={label} style={{ color: COLOR.ruby }}>{copy.blessing[lang]}</h2>
            <p className="mt-4 break-words text-[23px] leading-snug" style={serif(lang)}>{blessing}</p>
          </div>
        </section>
      )}

      {/* The reception has no field in the invitation data, so nothing is shown and no gap is left. */}

      {/* RSVP: names, date and actions lead; the iris is a modest maker's mark. */}
      <section data-section="rsvp" data-scrub className="relative px-6 pb-10 pt-[11svh]" style={{ background: `linear-gradient(180deg, ${COLOR.ink}, ${COLOR.ink2})`, color: "#fff" }}>
        <div className="mx-auto flex max-w-[620px] flex-col items-center gap-6 text-center sm:flex-row sm:items-center sm:gap-10 sm:text-left">
          <div className="min-w-0 flex-1">
            <h2 className={label} style={{ color: COLOR.goldBright }}>{copy.join[lang]}</h2>
            <p className="mt-3 break-words leading-[1.1]" style={{ ...nameStyle(lang), fontSize: size * 0.86 }}>{names[0]} &amp; {names[1]}</p>
            <p className="mt-2 text-[16px] font-semibold" style={{ color: COLOR.goldBright }}>{dateLine}</p>
            <div className="mt-5 flex flex-col items-center gap-2.5 sm:items-start">
              {rsvp && (
                <a href={rsvp} target="_blank" rel="noreferrer" className="flex min-h-12 w-full max-w-[300px] items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold text-white transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2" style={{ background: COLOR.ruby, outlineColor: "#fff" }}>
                  <Icon name="whatsapp" size={15} /> {copy.rsvpLong[lang]}
                </a>
              )}
              <a href={directionsUrl(invite)} target="_blank" rel="noreferrer" className="flex min-h-12 w-full max-w-[300px] items-center justify-center gap-2 rounded-full border px-5 text-[14px] font-semibold transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2" style={{ borderColor: "rgba(255,255,255,0.7)", outlineColor: "#fff" }}>
                <Icon name="arrowUpRight" size={15} /> {copy.directions[lang]}
              </a>
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" onClick={() => setSheet("map")} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-[13px] font-medium transition hover:bg-white/10" style={{ borderColor: "rgba(255,255,255,0.35)" }}><Icon name="mapPin" size={15} /> {copy.map[lang]}</button>
                {share && <button type="button" onClick={() => setSheet("share")} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-[13px] font-medium transition hover:bg-white/10" style={{ borderColor: "rgba(255,255,255,0.35)" }}><Icon name="share" size={15} /> {copy.share[lang]}</button>}
              </div>
            </div>
          </div>
          <ApertureMark size={84} color={COLOR.goldBright} turn />
        </div>
        <p className="mt-9 text-center text-[11px]" style={{ color: "rgba(255,255,255,0.55)" }}>The Treasure Captures Events · Madurai</p>
      </section>

      {sheet === "map" && (
        <Sheet label={copy.map[lang]} close={copy.close[lang]} onClose={() => setSheet(null)}>
          <p className="font-['Cormorant_Garamond'] text-[22px] font-semibold leading-tight">{invite.venue}</p>
          {invite.address && <p className="mt-1 text-[13px]" style={{ color: COLOR.muted }}>{invite.address}</p>}
          <iframe title={invite.venue} src={mapEmbedUrl(invite)} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="mt-3 block h-56 w-full rounded-2xl border" style={{ borderColor: COLOR.line }} />
          <div className="mt-4 flex items-center gap-4">
            <Qr text={directionsUrl(invite)} size={104} color={COLOR.ink} background="#ffffff" label={copy.scan[lang]} className="shrink-0 rounded-xl" />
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

/** The dedicated still: builder's preview and the 1080px PNG. A viewfinder frame, the print's words and the QR. */
export function ApertureStill({ invite, lang, art, size }: { invite: Invite; lang: Lang; art?: string; size?: { w: number; h: number } }) {
  const names = invite[lang]
  const other: Lang = lang === "ta" ? "en" : "ta"
  const d = dateParts(invite.date, lang)
  const px = nameSize(names, lang) * 0.86
  const mark = (pos: string, edges: string) => <span aria-hidden="true" className={`absolute h-[26px] w-[26px] ${pos} ${edges}`} style={{ borderColor: COLOR.ruby }} />
  return (
    <div lang={lang} data-ap-ta={lang === "ta" ? "" : undefined} className="relative isolate flex flex-col items-center overflow-hidden px-7 text-center" style={{ ...(size ? { width: size.w, height: size.h } : { minHeight: "100svh" }), color: COLOR.ink, background: `linear-gradient(180deg, ${COLOR.paper}, ${COLOR.mist})` }}>
      <style>{TAMIL_TRACKING}</style>
      <div aria-hidden="true" className="absolute inset-[14px]">
        {mark("left-0 top-0", "border-l-2 border-t-2")}
        {mark("right-0 top-0", "border-r-2 border-t-2")}
        {mark("bottom-0 left-0", "border-b-2 border-l-2")}
        {mark("bottom-0 right-0", "border-b-2 border-r-2")}
      </div>
      <div className="relative mt-9 shrink-0"><ApertureMark size={art ? 40 : 56} /></div>
      <div className="relative flex min-h-0 w-full flex-1 flex-col items-center justify-center py-2">
        {art && <img src={art} alt="" crossOrigin={art.startsWith("http") ? "anonymous" : undefined} className="mb-2.5 block max-h-[118px] max-w-[190px] border bg-white object-contain p-1" style={{ borderColor: COLOR.line }} />}
        {invite.parents?.[lang] && <p className="mb-2 max-w-full break-words text-[12.5px] leading-snug" style={{ color: COLOR.muted }}>{invite.parents[lang]}</p>}
        <h1 className="w-full">
          <span className="block break-words leading-[1.08]" style={{ ...nameStyle(lang), fontSize: px }}>{names[0]}</span>
          <span className="my-0.5 block text-[10px] uppercase tracking-[0.3em]" style={{ color: COLOR.ruby }}>{copy.weds[lang]}</span>
          <span className="block break-words leading-[1.08]" style={{ ...nameStyle(lang), fontSize: px }}>{names[1]}</span>
        </h1>
        <p className="mt-1.5 max-w-full break-words text-[12.5px]" style={{ ...serif(other), color: COLOR.muted }}>{invite[other][0]} · {invite[other][1]}</p>
        <p className="mt-3 font-semibold" style={{ ...serif(lang), color: COLOR.ruby, fontSize: lang === "ta" ? 17 : 23 }}>{d.day} {d.month} {d.year}</p>
        <p className="text-[12.5px]" style={{ color: COLOR.muted }}>{d.weekday}{invite.time ? ` · ${timeLabel(invite.time, lang)}` : ""}</p>
        <p className="mt-2 max-w-full break-words font-['Cormorant_Garamond'] text-[20px] font-semibold leading-tight">{invite.venue}</p>
        {invite.address && <p className="mt-0.5 max-w-full break-words text-[12px] leading-snug" style={{ color: COLOR.muted }}>{invite.address}</p>}
      </div>
      <div className="relative mb-9 flex shrink-0 items-center justify-center gap-3">
        <Qr text={directionsUrl(invite)} size={80} color={COLOR.ink} background="#ffffff" label={copy.scan[lang]} className="rounded-lg" />
        <div className="max-w-[140px] text-left text-[10.5px] leading-snug" style={{ color: COLOR.muted }}>
          <p style={{ color: COLOR.ink }}>{copy.scan[lang]}</p>
          <p className="mt-1">The Treasure Captures Events</p>
        </div>
      </div>
    </div>
  )
}
