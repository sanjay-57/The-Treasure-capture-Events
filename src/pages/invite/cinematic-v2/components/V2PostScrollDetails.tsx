import { useEffect, useRef, useState, type ReactNode } from "react"
import { Icon } from "../../../../components/Icon"
import { Qr } from "../../../../components/Qr"
import { FORTUNES, nextFortune } from "../../../../lib/fortunes"
import type { Lang } from "../../../../lib/i18n"
import {
  calendarUrl,
  dateParts,
  directionsUrl,
  inviteDay,
  mapEmbedUrl,
  rsvpUrl,
  timeLabel,
  type Invite,
} from "../../../../lib/invite"
import type { V2ThemeConfig } from "../core/types"

const copy = {
  eyebrow: { en: "Details & RSVP", ta: "விவரங்கள் & வருகை" },
  whenWhere: { en: "When & Where", ta: "நேரம் & இடம்" },
  celebrations: { en: "Schedule of Celebrations", ta: "நிகழ்வுகளின் அட்டவணை" },
  location: { en: "Venue & Directions", ta: "மண்டபம் & வழி" },
  openMaps: { en: "Open in Google Maps", ta: "Google Maps-ல் திறக்க" },
  scanQr: { en: "Scan for venue directions", ta: "வழிக்கு ஸ்கேன் செய்யவும்" },
  calendar: { en: "Add to Calendar", ta: "நாட்காட்டியில் சேர்" },
  rsvp: { en: "Confirm RSVP on WhatsApp", ta: "WhatsApp மூலம் உறுதி செய்க" },
  fortune: { en: "A Blessing for the Couple", ta: "மணமக்களுக்கான வாழ்த்து" },
  anotherFortune: { en: "Draw another blessing", ta: "மற்றொரு வாழ்த்து" },
  replay: { en: "Replay 0–10s Cinematic Story", ta: "0–10 விநாடி காட்சியை மீண்டும் காண்க" },
} as const

/**
 * Post-timeline accessible HTML invitation section sitting naturally below the
 * 5-phase sticky sequence so guests can scroll freely into full RSVP, interactive
 * map location, multi-event itinerary, calendar export, blessings, and sharing.
 */
export function V2PostScrollDetails({
  config,
  invite,
  lang,
  share,
  onReplayTop,
}: {
  config: V2ThemeConfig
  invite: Invite
  lang: Lang
  share?: ReactNode
  onReplayTop: () => void
}) {
  const { palette, typography, shadows, background } = config
  const names = lang === "ta" ? invite.ta : invite.en
  const displayFont = lang === "ta" ? typography.displayTa : typography.displayEn
  const d = dateParts(invite.date, lang)
  const waHref = rsvpUrl(invite, lang)
  const icsHref = calendarUrl(invite)

  const [fortuneSeed] = useState(() => Math.floor(Math.random() * 1e9))
  const [fortuneState, setFortuneState] = useState<{ index: number; seen: number[] }>(() =>
    nextFortune([], fortuneSeed),
  )
  const fortune = FORTUNES[fortuneState.index] ?? FORTUNES[0]
  const mapHostRef = useRef<HTMLDivElement>(null)
  const [showMapFrame, setShowMapFrame] = useState(false)

  useEffect(() => {
    const el = mapHostRef.current
    if (!el || typeof IntersectionObserver === "undefined") return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShowMapFrame(true)
          io.disconnect()
        }
      },
      { rootMargin: "120px" },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const drawNextFortune = () => {
    setFortuneState((prev) => nextFortune(prev.seen, fortuneSeed))
  }

  return (
    <section
      aria-label={copy.eyebrow[lang]}
      className="relative z-20 border-t px-4 pt-14 pb-32 sm:px-6 sm:pt-20 md:pb-28"
      style={{
        background: background.cssGradient,
        borderColor: palette.border,
        color: palette.ink,
      }}
    >
      <div className="mx-auto flex w-full max-w-[820px] flex-col gap-6">
        {/* Section Heading */}
        <div className="text-center">
          <p
            className="text-[10.5px] font-medium uppercase"
            style={{ color: palette.accent, letterSpacing: lang === "ta" ? "0" : "0.24em" }}
          >
            {copy.eyebrow[lang]}
          </p>
          <h3
            className="mt-2 text-[32px] leading-tight sm:text-[40px]"
            style={{
              fontFamily: displayFont,
              fontStyle: lang === "ta" ? "normal" : typography.nameItalic ? "italic" : "normal",
              fontWeight: typography.nameWeight,
            }}
          >
            {names[0]} &amp; {names[1]}
          </h3>
          <p className="mt-1.5 text-[13.5px]" style={{ color: palette.muted }}>
            {d.weekday}, {d.day} {d.month} {d.year}
            {invite.time ? ` · ${timeLabel(invite.time, lang)}` : ""}
          </p>
        </div>

        {/* Interactive Actions Row */}
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-[13px] font-medium transition hover:brightness-105"
              style={{ background: palette.accent, color: palette.onAccent }}
            >
              <Icon name="whatsapp" size={15} />
              <span>{copy.rsvp[lang]}</span>
            </a>
          )}
          <a
            href={icsHref}
            download="wedding-invite.ics"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border px-5 text-[13px] font-medium transition hover:opacity-80"
            style={{ borderColor: palette.border, background: palette.surface, color: palette.ink }}
          >
            <Icon name="calendar" size={15} />
            <span>{copy.calendar[lang]}</span>
          </a>
          <a
            href={directionsUrl(invite)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border px-5 text-[13px] font-medium transition hover:opacity-80"
            style={{ borderColor: palette.border, background: palette.surface, color: palette.ink }}
          >
            <Icon name="mapPin" size={15} />
            <span>{copy.openMaps[lang]}</span>
          </a>
        </div>

        {/* Two-column desktop / single-column mobile grid: Location Map + Itinerary & Blessing */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Venue Map & QR Card */}
          <div
            className="flex flex-col justify-between rounded-[26px] border p-5 sm:p-6"
            style={{ background: palette.surface, borderColor: palette.border, boxShadow: shadows.cardShadow }}
          >
            <div>
              <p
                className="text-[10px] font-semibold uppercase"
                style={{ color: palette.accent, letterSpacing: lang === "ta" ? "0" : "0.2em" }}
              >
                {copy.location[lang]}
              </p>
              <h4
                className="mt-1.5 text-[22px] leading-snug"
                style={{ fontFamily: displayFont, fontWeight: 600 }}
              >
                {invite.venue}
              </h4>
              {invite.address && (
                <p className="mt-1 text-[13px]" style={{ color: palette.muted }}>
                  {invite.address}
                </p>
              )}
              <div ref={mapHostRef} className="mt-4 overflow-hidden rounded-2xl border" style={{ borderColor: palette.border }}>
                {showMapFrame ? (
                  <iframe
                    title={invite.venue}
                    src={mapEmbedUrl(invite)}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-48 w-full border-0"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowMapFrame(true)}
                    className="flex h-48 w-full cursor-pointer flex-col items-center justify-center gap-2 text-[12.5px] font-medium transition hover:opacity-80"
                    style={{ background: palette.wash, color: palette.ink }}
                  >
                    <Icon name="mapPin" size={20} style={{ color: palette.accent }} />
                    <span>{copy.openMaps[lang]}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 flex items-center gap-3 border-t pt-4" style={{ borderColor: palette.border }}>
              <div className="rounded-xl bg-white p-1.5 shadow-xs">
                <Qr
                  text={directionsUrl(invite)}
                  size={60}
                  color="#0A0A0B"
                  background="#FFFFFF"
                  label={copy.location[lang]}
                />
              </div>
              <div className="text-[12px] leading-snug">
                <p className="font-medium">{copy.scanQr[lang]}</p>
                <p style={{ color: palette.muted }}>{invite.venue}</p>
              </div>
            </div>
          </div>

          {/* Itinerary, Story & Blessing Card */}
          <div className="flex flex-col gap-5">
            {invite.events && invite.events.length > 0 && (
              <div
                className="rounded-[26px] border p-5 sm:p-6"
                style={{ background: palette.surface, borderColor: palette.border, boxShadow: shadows.cardShadow }}
              >
                <p
                  className="text-[10px] font-semibold uppercase"
                  style={{ color: palette.accent, letterSpacing: lang === "ta" ? "0" : "0.2em" }}
                >
                  {copy.celebrations[lang]}
                </p>
                <div className="mt-3 divide-y" style={{ borderColor: palette.border }}>
                  {invite.events.map((ev, i) => (
                    <div key={i} className="flex items-start justify-between gap-3 py-2.5 text-[13px]">
                      <div>
                        <p className="font-semibold">{ev.name}</p>
                        {ev.venue && (
                          <p className="text-[12px]" style={{ color: palette.muted }}>
                            {ev.venue}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 text-right text-[12px]" style={{ color: palette.accent }}>
                        {inviteDay(ev.date, lang)}
                        {ev.time ? ` · ${timeLabel(ev.time, lang)}` : ""}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div
              className="flex flex-1 flex-col justify-between rounded-[26px] border p-5 sm:p-6"
              style={{ background: palette.surface, borderColor: palette.border, boxShadow: shadows.cardShadow }}
            >
              <div>
                <p
                  className="text-[10px] font-semibold uppercase"
                  style={{ color: palette.accent, letterSpacing: lang === "ta" ? "0" : "0.2em" }}
                >
                  {copy.fortune[lang]}
                </p>
                <p
                  className="mt-2.5 text-[16px] leading-relaxed"
                  style={{
                    fontFamily: displayFont,
                    fontStyle: lang === "ta" ? "normal" : "italic",
                  }}
                >
                  “{fortune[lang]}”
                </p>
              </div>
              <button
                type="button"
                onClick={drawNextFortune}
                className="mt-4 inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[11.5px] font-medium transition hover:opacity-80"
                style={{ borderColor: palette.border, background: palette.wash, color: palette.ink }}
              >
                <Icon name="sparkle" size={12} />
                <span>{copy.anotherFortune[lang]}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Share Sheet Embed / Replay Footer */}
        {share && (
          <div
            className="rounded-[26px] border p-5 sm:p-6"
            style={{ background: palette.surface, borderColor: palette.border, boxShadow: shadows.cardShadow }}
          >
            {share}
          </div>
        )}

        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={onReplayTop}
            className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border px-5 text-[12.5px] font-medium transition hover:opacity-80"
            style={{ borderColor: palette.border, background: palette.surface, color: palette.ink }}
          >
            <Icon name="clock" size={14} />
            <span>{copy.replay[lang]}</span>
          </button>
        </div>
      </div>
    </section>
  )
}
