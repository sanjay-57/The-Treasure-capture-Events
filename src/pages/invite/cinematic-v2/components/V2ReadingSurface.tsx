import { useEffect, useState } from "react"
import { motion } from "motion/react"
import { Icon } from "../../../../components/Icon"
import { Qr } from "../../../../components/Qr"
import type { Lang } from "../../../../lib/i18n"
import {
  countdown,
  dateParts,
  directionsUrl,
  rsvpUrl,
  timeLabel,
  type Invite,
} from "../../../../lib/invite"
import { Invocation } from "../../story/motifs"
import type { V2ThemeConfig } from "../core/types"

const copy = {
  invitation: { en: "Wedding Invitation", ta: "திருமண அழைப்பிதழ்" },
  weds: { en: "weds", ta: "திருமணம்" },
  muhurtham: { en: "Muhurtham", ta: "முகூர்த்தம்" },
  directions: { en: "Directions", ta: "வழி" },
  rsvp: { en: "RSVP", ta: "வருகை" },
  scan: { en: "Scan for directions", ta: "வழிக்கு ஸ்கேன் செய்யவும்" },
  married: { en: "Happily married", ta: "திருமணம் நடந்தேறியது" },
  days: { en: "days", ta: "நாள்" },
  hrs: { en: "hrs", ta: "மணி" },
  min: { en: "min", ta: "நிமி" },
  sec: { en: "sec", ta: "விநா" },
} as const

/**
 * Shared editorial HTML invitation surface for all five Cinematic v2 themes.
 * Uses each theme's palette, typography, shadows, and transition curves while
 * preserving bilingual EN/TA support and dynamic invite payloads.
 */
export function V2ReadingSurface({
  config,
  invite,
  lang,
  handoffProgress,
  still = false,
  reducedMotion = false,
}: {
  config: V2ThemeConfig
  invite: Invite
  lang: Lang
  /** 0..1 transition value driven by the 5s clock (or 1 when settled / reduced motion) */
  handoffProgress: number
  still?: boolean
  reducedMotion?: boolean
}) {
  const { palette, typography, shadows, transition, easing } = config
  const [cd, setCd] = useState(() => countdown(invite))

  useEffect(() => {
    setCd(countdown(invite))
    const id = window.setInterval(() => setCd(countdown(invite)), 1000)
    return () => window.clearInterval(id)
  }, [invite])

  const d = dateParts(invite.date, lang)
  const names = invite[lang]
  const otherLang: Lang = lang === "ta" ? "en" : "ta"
  const otherNames = invite[otherLang]
  const waHref = rsvpUrl(invite, lang)

  const opacity = reducedMotion || still ? 1 : handoffProgress
  const translateY = reducedMotion || still ? 0 : (1 - handoffProgress) * transition.cardEnterY
  const blurPx = reducedMotion || still ? 0 : (1 - handoffProgress) * transition.cardBlurPx

  const displayFont = lang === "ta" ? typography.displayTa : typography.displayEn
  const uiFont = lang === "ta" ? typography.uiTa : typography.uiEn

  return (
    <motion.article
      aria-hidden={opacity < 0.05}
      style={{
        opacity,
        transform: `translate3d(0, ${translateY.toFixed(2)}px, 0)`,
        filter: blurPx > 0.15 ? `blur(${blurPx.toFixed(2)}px)` : "none",
        pointerEvents: opacity > 0.75 ? "auto" : "none",
        background: palette.surface,
        borderColor: palette.border,
        color: palette.ink,
        boxShadow: shadows.cardShadow,
        fontFamily: uiFont,
        backdropFilter: "blur(16px)",
        WebkitBackdropFilter: "blur(16px)",
      }}
      transition={{ ease: easing.motionEase }}
      className="relative mx-auto w-full max-w-[400px] rounded-[28px] border px-6 py-7 text-center sm:px-8 sm:py-8"
    >
      {/* Restrained editorial inner hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-3 rounded-[20px] border"
        style={{ borderColor: palette.accentSoft }}
      />

      <p
        className="relative text-[10.5px] font-medium uppercase"
        style={{
          color: palette.accent,
          letterSpacing: lang === "ta" ? "0" : typography.eyebrowTracking,
        }}
      >
        {config.name[lang]} · {config.subtitle[lang]}
      </p>

      {invite.tradition && invite.tradition !== "none" && (
        <div className="relative mt-3 flex justify-center">
          <Invocation
            tradition={invite.tradition}
            lang={lang}
            color={palette.accent}
            muted={palette.muted}
            serif={displayFont}
          />
        </div>
      )}

      {invite.parents?.[lang] && (
        <p
          className="relative mt-3 text-[12px] leading-relaxed"
          style={{ color: palette.muted }}
        >
          {invite.parents[lang]}
        </p>
      )}

      {/* Couple Names */}
      <div className="relative my-5">
        <h1
          className="text-[32px] leading-[1.08] sm:text-[38px]"
          style={{
            fontFamily: displayFont,
            fontStyle: lang === "ta" ? "normal" : typography.nameItalic ? "italic" : "normal",
            fontWeight: lang === "ta" ? 600 : typography.nameWeight,
            textShadow: shadows.textHalo,
          }}
        >
          {names[0]}
        </h1>

        <div className="my-2 flex items-center justify-center gap-3">
          <span className="h-px w-8" style={{ background: palette.accentSoft }} />
          <span
            className="text-[10.5px] font-medium uppercase"
            style={{
              color: palette.accent,
              letterSpacing: lang === "ta" ? "0" : "0.26em",
            }}
          >
            {copy.weds[lang]}
          </span>
          <span className="h-px w-8" style={{ background: palette.accentSoft }} />
        </div>

        <h2
          className="text-[32px] leading-[1.08] sm:text-[38px]"
          style={{
            fontFamily: displayFont,
            fontStyle: lang === "ta" ? "normal" : typography.nameItalic ? "italic" : "normal",
            fontWeight: lang === "ta" ? 600 : typography.nameWeight,
            textShadow: shadows.textHalo,
          }}
        >
          {names[1]}
        </h2>

        <p
          className="mt-2 text-[12px]"
          style={{
            color: palette.muted,
            fontFamily: otherLang === "ta" ? typography.displayTa : typography.displayEn,
          }}
        >
          {otherNames[0]} &amp; {otherNames[1]}
        </p>
      </div>

      <div className="relative mx-auto my-4 h-px w-16" style={{ background: palette.accentSoft }} />

      {/* Date & Muhurtham */}
      <div className="relative">
        <div className="flex items-center justify-center gap-3">
          <span
            className="text-[34px] leading-none"
            style={{
              fontFamily: typography.displayEn,
              color: palette.accent,
              fontWeight: 500,
            }}
          >
            {d.day}
          </span>
          <div className="text-left text-[11.5px] leading-snug">
            <span className="block font-semibold uppercase" style={{ color: palette.ink }}>
              {d.month} {d.year}
            </span>
            <span className="block" style={{ color: palette.muted }}>
              {d.weekday}
            </span>
          </div>
        </div>

        {invite.time && (
          <p className="mt-2 text-[12px]" style={{ color: palette.muted }}>
            {copy.muhurtham[lang]} ·{" "}
            <span className="font-semibold" style={{ color: palette.ink }}>
              {timeLabel(invite.time, lang)}
            </span>
          </p>
        )}
      </div>

      {/* Venue */}
      <div className="relative mt-4">
        <p className="inline-flex items-center justify-center gap-1.5 text-[14px] font-semibold">
          <Icon name="mapPin" size={14} style={{ color: palette.accent }} />
          <span>{invite.venue}</span>
        </p>
        {invite.address && (
          <p className="mt-0.5 text-[11.5px]" style={{ color: palette.muted }}>
            {invite.address}
          </p>
        )}
      </div>

      {/* Countdown OR PNG QR */}
      {still ? (
        <div
          className="relative mt-5 flex items-center justify-center gap-3 border-t pt-4"
          style={{ borderColor: palette.border }}
        >
          <div className="rounded-lg bg-white p-1.5 shadow-xs">
            <Qr
              text={directionsUrl(invite)}
              size={64}
              color="#0A0A0B"
              background="#FFFFFF"
              label="Directions"
            />
          </div>
          <div className="text-left text-[11px] leading-tight">
            <p className="font-semibold" style={{ color: palette.ink }}>
              {copy.scan[lang]}
            </p>
            <p style={{ color: palette.muted }}>The Treasure Captures Events</p>
          </div>
        </div>
      ) : (
        <div
          className="relative mt-5 border-t pt-4"
          style={{ borderColor: palette.border }}
          role="timer"
          aria-live="off"
        >
          {cd.done ? (
            <p className="text-[12.5px] font-medium" style={{ color: palette.accent }}>
              {copy.married[lang]}
            </p>
          ) : (
            <div className="flex justify-center gap-2">
              {[
                [cd.days, copy.days[lang]],
                [cd.hours, copy.hrs[lang]],
                [cd.minutes, copy.min[lang]],
                [cd.seconds, copy.sec[lang]],
              ].map(([n, label]) => (
                <div
                  key={label as string}
                  className="min-w-[48px] rounded-xl border px-2 py-1.5"
                  style={{
                    borderColor: palette.border,
                    background: palette.wash,
                  }}
                >
                  <span
                    className="block text-[15px] font-semibold leading-none tabular-nums"
                    style={{ fontFamily: typography.displayEn, color: palette.accent }}
                  >
                    {String(n).padStart(2, "0")}
                  </span>
                  <span
                    className="mt-1 block text-[9px] uppercase"
                    style={{ color: palette.muted }}
                  >
                    {label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      {!still && (
        <div className="relative mt-5 flex flex-wrap items-center justify-center gap-2">
          <a
            href={directionsUrl(invite)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-medium transition hover:brightness-105"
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
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-[12.5px] font-medium transition hover:opacity-80"
              style={{ borderColor: palette.border, color: palette.ink }}
            >
              <Icon name="whatsapp" size={14} />
              <span>{copy.rsvp[lang]}</span>
            </a>
          )}
        </div>
      )}
    </motion.article>
  )
}
