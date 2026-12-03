import { useEffect, useState, type ReactNode } from "react"
import { AnimatePresence, motion } from "motion/react"
import { Icon } from "../../../../components/Icon"
import { LangToggle } from "../../../../components/layout/Nav"
import type { Lang } from "../../../../lib/i18n"
import { FORTUNES, nextFortune } from "../../../../lib/fortunes"
import {
  calendarUrl,
  directionsUrl,
  inviteDay,
  mapEmbedUrl,
  rsvpUrl,
  timeLabel,
  type Invite,
  type InviteEvent,
} from "../../../../lib/invite"
import type { V2ThemeConfig } from "../core/types"

const copy = {
  skip: { en: "Skip", ta: "தவிர்க்க" },
  replay: { en: "Replay", ta: "மீண்டும்" },
  sample: { en: "Sample invite", ta: "மாதிரி அழைப்பிதழ்" },
  directions: { en: "Directions", ta: "வழி" },
  rsvp: { en: "RSVP", ta: "வருகை" },
  day: { en: "The day", ta: "நிகழ்ச்சி நிரல்" },
  map: { en: "Map & QR", ta: "வரைபடம்" },
  cookieBtn: { en: "Fortune", ta: "வாழ்த்து" },
  cookie: { en: "A fortune for you", ta: "உங்களுக்கு ஒரு வாழ்த்துச் சீட்டு" },
  another: { en: "Another fortune", ta: "இன்னொரு வாழ்த்து" },
  share: { en: "Share", ta: "பகிர்" },
  close: { en: "Close", ta: "மூடு" },
  ourStory: { en: "Our story", ta: "எங்கள் கதை" },
  muhurtham: { en: "Muhurtham", ta: "முகூர்த்தம்" },
  calendar: { en: "Add to calendar", ta: "நாட்காட்டியில் சேர்" },
  openMaps: { en: "Open in Maps", ta: "வரைபடத்தில் திறக்க" },
} as const

const fortuneStore = {
  read(): { seed: number; seen: number[] } {
    try {
      const raw = JSON.parse(localStorage.getItem("ttc-fortunes") ?? "null")
      if (raw && typeof raw.seed === "number" && Array.isArray(raw.seen)) return raw
    } catch {
      /* storage blocked */
    }
    return { seed: Math.floor(Math.random() * 1e9), seen: [] }
  },
  write(v: { seed: number; seen: number[] }) {
    try {
      localStorage.setItem("ttc-fortunes", JSON.stringify(v))
    } catch {
      /* storage blocked */
    }
  },
}

export type V2SheetKind = "day" | "map" | "cookie" | "share" | null

export function V2TopBar({
  config,
  lang,
  sample,
  settled,
  reducedMotion,
  onSkip,
  onReplay,
}: {
  config: V2ThemeConfig
  lang: Lang
  sample?: boolean
  settled: boolean
  reducedMotion: boolean
  onSkip: () => void
  onReplay: () => void
}) {
  const { palette, typography } = config
  const dark = typography.isDarkSurface
  const pillClass = dark
    ? "flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-black/35 px-3 text-[11.5px] font-medium text-white/90 backdrop-blur-md transition hover:bg-black/55"
    : "flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-black/10 bg-white/75 px-3 text-[11.5px] font-medium backdrop-blur-md transition hover:bg-white"

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-2 px-4 pt-[calc(env(safe-area-inset-top)+14px)]">
      <div className="pointer-events-auto flex items-center gap-2">
        {sample && (
          <span
            className="rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em] backdrop-blur-md"
            style={{
              borderColor: palette.border,
              background: palette.surface,
              color: palette.muted,
            }}
          >
            {copy.sample[lang]}
          </span>
        )}
        {!settled && !reducedMotion && (
          <button
            type="button"
            onClick={onSkip}
            className={pillClass}
            style={{ color: dark ? "#FAF8F5" : palette.ink }}
          >
            <Icon name="arrowRight" size={13} />
            <span>{copy.skip[lang]}</span>
          </button>
        )}
        {settled && !reducedMotion && (
          <button
            type="button"
            onClick={onReplay}
            className={pillClass}
            style={{ color: dark ? "#FAF8F5" : palette.ink }}
          >
            <Icon name="clock" size={13} />
            <span>{copy.replay[lang]}</span>
          </button>
        )}
      </div>

      <div className="pointer-events-auto">
        <LangToggle dark={dark} />
      </div>
    </header>
  )
}

export function V2BottomDock({
  config,
  invite,
  lang,
  settled,
  share,
  onOpenSheet,
}: {
  config: V2ThemeConfig
  invite: Invite
  lang: Lang
  settled: boolean
  share?: ReactNode
  onOpenSheet: (sheet: Exclude<V2SheetKind, null>) => void
}) {
  const { palette, typography, easing } = config
  const dark = typography.isDarkSurface
  const waHref = rsvpUrl(invite, lang)

  const iconBtnStyle = {
    borderColor: palette.border,
    background: palette.surface,
    color: palette.ink,
  }

  return (
    <AnimatePresence>
      {settled && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.6, ease: easing.motionEase }}
          className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center gap-1.5 px-4 pb-[calc(env(safe-area-inset-bottom)+14px)]"
        >
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-full border px-2.5 py-1.5 backdrop-blur-md"
            style={{
              borderColor: palette.border,
              background: dark ? "rgba(11, 18, 33, 0.72)" : "rgba(255, 253, 249, 0.82)",
              boxShadow: "0 16px 40px -18px rgba(0,0,0,0.22)",
            }}
          >
            <a
              href={directionsUrl(invite)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-medium transition hover:brightness-105"
              style={{ background: palette.accent, color: palette.onAccent }}
            >
              <Icon name="arrowUpRight" size={14} />
              <span>{copy.directions[lang]}</span>
            </a>

            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[12px] font-medium transition hover:opacity-80"
                style={iconBtnStyle}
              >
                <Icon name="whatsapp" size={14} />
                <span>{copy.rsvp[lang]}</span>
              </a>
            )}

            <button
              type="button"
              onClick={() => onOpenSheet("day")}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition hover:opacity-80"
              style={iconBtnStyle}
              title={copy.day[lang]}
              aria-label={copy.day[lang]}
            >
              <Icon name="calendar" size={15} />
            </button>

            <button
              type="button"
              onClick={() => onOpenSheet("map")}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition hover:opacity-80"
              style={iconBtnStyle}
              title={copy.map[lang]}
              aria-label={copy.map[lang]}
            >
              <Icon name="mapPin" size={15} />
            </button>

            <button
              type="button"
              onClick={() => onOpenSheet("cookie")}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition hover:opacity-80"
              style={{ ...iconBtnStyle, color: palette.accent }}
              title={copy.cookieBtn[lang]}
              aria-label={copy.cookieBtn[lang]}
            >
              <Icon name="sparkle" size={15} />
            </button>

            {share && (
              <button
                type="button"
                onClick={() => onOpenSheet("share")}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition hover:opacity-80"
                style={iconBtnStyle}
                title={copy.share[lang]}
                aria-label={copy.share[lang]}
              >
                <Icon name="share" size={15} />
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function V2Sheets({
  config,
  invite,
  lang,
  sheet,
  share,
  onClose,
}: {
  config: V2ThemeConfig
  invite: Invite
  lang: Lang
  sheet: V2SheetKind
  share?: ReactNode
  onClose: () => void
}) {
  useEffect(() => {
    if (!sheet) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [sheet, onClose])

  const { palette, typography, easing } = config
  const label =
    sheet === "day"
      ? copy.day[lang]
      : sheet === "map"
        ? copy.map[lang]
        : sheet === "cookie"
          ? copy.cookie[lang]
          : copy.share[lang]

  return (
    <AnimatePresence>
      {sheet && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
        >
          <button
            type="button"
            aria-label={copy.close[lang]}
            onClick={onClose}
            className="absolute inset-0 cursor-default bg-black/45 backdrop-blur-xs"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={label}
            initial={{ y: 36, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ duration: 0.42, ease: easing.motionEase }}
            data-lenis-prevent
            className="relative max-h-[86svh] w-full max-w-[480px] overflow-y-auto rounded-t-[28px] border px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-4 shadow-2xl sm:rounded-[28px]"
            style={{
              background: typography.isDarkSurface ? "#101829" : "#FDFBF7",
              borderColor: palette.border,
              color: palette.ink,
            }}
          >
            <div className="mb-3 flex items-center justify-between">
              <p
                className="text-[11px] font-semibold uppercase tracking-[0.22em]"
                style={{ color: palette.accent }}
              >
                {label}
              </p>
              <button
                type="button"
                onClick={onClose}
                aria-label={copy.close[lang]}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border transition hover:opacity-75"
                style={{ borderColor: palette.border, color: palette.ink }}
              >
                <Icon name="x" size={15} />
              </button>
            </div>

            {sheet === "day" && <DaySheet config={config} invite={invite} lang={lang} />}
            {sheet === "map" && <MapSheet config={config} invite={invite} lang={lang} />}
            {sheet === "cookie" && <FortuneSheet config={config} lang={lang} />}
            {sheet === "share" && share}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function DaySheet({ config, invite, lang }: { config: V2ThemeConfig; invite: Invite; lang: Lang }) {
  const { palette, typography } = config
  const main: InviteEvent = {
    name: copy.muhurtham[lang],
    date: invite.date,
    time: invite.time,
    venue: invite.venue,
  }
  const list = [...(invite.events ?? []), main].sort((a, b) =>
    `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`),
  )

  return (
    <div className="flex flex-col gap-4 py-1 text-left">
      {invite.story && (
        <div
          className="rounded-2xl border p-4"
          style={{ borderColor: palette.border, background: palette.wash }}
        >
          <p
            className="mb-1 text-[10.5px] font-semibold uppercase tracking-[0.2em]"
            style={{ color: palette.accent }}
          >
            {copy.ourStory[lang]}
          </p>
          <p
            className="text-[15.5px] leading-relaxed"
            style={{
              fontFamily: lang === "ta" ? typography.displayTa : typography.displayEn,
              fontStyle: lang === "ta" ? "normal" : "italic",
            }}
          >
            {invite.story}
          </p>
        </div>
      )}

      <ol className="relative flex flex-col gap-2.5 border-l pl-4" style={{ borderColor: palette.accentSoft }}>
        {list.map((e, i) => (
          <li key={i} className="relative">
            <span
              className="absolute -left-[21px] top-4 h-2.5 w-2.5 rotate-45"
              style={{ background: e === main ? palette.accent : palette.muted }}
            />
            <div
              className="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3"
              style={{
                borderColor: e === main ? palette.accent : palette.border,
                background: palette.wash,
              }}
            >
              <div className="min-w-0">
                <p
                  className="truncate text-[14.5px] font-semibold"
                  style={{ color: e === main ? palette.accent : palette.ink }}
                >
                  {e.name}
                </p>
                <p className="text-[12px]" style={{ color: palette.muted }}>
                  {inviteDay(e.date, lang)}
                  {e.time ? ` · ${timeLabel(e.time, lang)}` : ""}
                </p>
                {e.venue && (
                  <p className="truncate text-[11.5px]" style={{ color: palette.muted }}>
                    {e.venue}
                  </p>
                )}
              </div>
              <a
                href={calendarUrl(invite, e === main ? undefined : e)}
                target="_blank"
                rel="noreferrer"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition hover:opacity-75"
                style={{ borderColor: palette.border, color: palette.ink }}
                title={copy.calendar[lang]}
                aria-label={`${copy.calendar[lang]}: ${e.name}`}
              >
                <Icon name="calendar" size={14} />
              </a>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}

function MapSheet({ config, invite, lang }: { config: V2ThemeConfig; invite: Invite; lang: Lang }) {
  const { palette } = config
  return (
    <div className="flex flex-col gap-4 py-1">
      <div
        className="h-56 w-full overflow-hidden rounded-2xl border"
        style={{ borderColor: palette.border }}
      >
        <iframe
          title={lang === "ta" ? "மண்டப வரைபடம்" : "Venue map"}
          src={mapEmbedUrl(invite)}
          className="h-full w-full border-0"
          loading="lazy"
        />
      </div>
      <div className="flex items-center justify-between gap-3 text-left">
        <div>
          <h4 className="font-semibold">{invite.venue}</h4>
          {invite.address && (
            <p className="text-[12px]" style={{ color: palette.muted }}>
              {invite.address}
            </p>
          )}
        </div>
        <a
          href={directionsUrl(invite)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-[12px] font-semibold"
          style={{ background: palette.accent, color: palette.onAccent }}
        >
          <Icon name="arrowUpRight" size={14} />
          <span>{copy.openMaps[lang]}</span>
        </a>
      </div>
    </div>
  )
}

function FortuneSheet({ config, lang }: { config: V2ThemeConfig; lang: Lang }) {
  const { palette, typography } = config
  const [index, setIndex] = useState<number>(() => {
    const s = fortuneStore.read()
    const r = nextFortune(s.seen, s.seed)
    fortuneStore.write({ seed: s.seed, seen: r.seen })
    return r.index
  })

  const rollAnother = () => {
    const s = fortuneStore.read()
    const r = nextFortune(s.seen, s.seed)
    fortuneStore.write({ seed: s.seed, seen: r.seen })
    setIndex(r.index)
  }

  const f = FORTUNES[index]
  const otherLang = lang === "ta" ? "en" : "ta"

  return (
    <div className="py-3 text-center">
      <div
        className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full"
        style={{ background: palette.wash, color: palette.accent }}
      >
        <Icon name="sparkle" size={26} />
      </div>
      {f && (
        <div
          className="rounded-2xl border p-5"
          style={{ borderColor: palette.border, background: palette.wash }}
        >
          <p
            className="text-[18px] leading-snug"
            style={{
              fontFamily: lang === "ta" ? typography.displayTa : typography.displayEn,
              fontStyle: lang === "ta" ? "normal" : "italic",
            }}
          >
            “{f[lang]}”
          </p>
          <p className="mt-2 text-[12.5px]" style={{ color: palette.muted }}>
            {f[otherLang]}
          </p>
        </div>
      )}
      <button
        type="button"
        onClick={rollAnother}
        className="mt-4 cursor-pointer rounded-full border px-5 py-2 text-[12px] font-medium transition hover:opacity-80"
        style={{ borderColor: palette.border, color: palette.ink }}
      >
        {copy.another[lang]}
      </button>
    </div>
  )
}
