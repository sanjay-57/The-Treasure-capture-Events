import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { Link } from "react-router"
import { motion, AnimatePresence, useReducedMotion } from "motion/react"
import { Icon } from "../../../components/Icon"
import { Qr } from "../../../components/Qr"
import { useLang, useT } from "../../../lib/i18n"
import { defaultThemeFor, editInvitePath, inviteDay, splitCouple, invitePath, timeLabel, type Invite } from "../../../lib/invite"
import { whatsappShareUrl } from "../../../lib/invite"
import type { Order } from "../../../lib/store"
import { DISTRICTS, districtName, eventByKey } from "../../../lib/data"

const copy = {
  confirmedEyebrow: { en: "Enquiry Registered", ta: "விசாரணை பெறப்பட்டது" },
  title: {
    en: "Your Official 3D E-Invite is Ready!",
    ta: "உங்கள் சிறப்பு 3D மின்-அழைப்பிதழ் தயார்!",
  },
  titleBirthday: {
    en: "Your birthday e-invite is ready!",
    ta: "உங்கள் பிறந்தநாள் மின்-அழைப்பிதழ் தயார்!",
  },
  titlePlain: { en: "Your enquiry is in!", ta: "உங்கள் விசாரணை வந்துவிட்டது!" },
  // An enquiry is not a booking: the date is held in pencil until the studio calls.
  lead: {
    en: "Your date is pencilled in; we’ll call to confirm it. Your invitation is ready to share.",
    ta: "உங்கள் தேதி தற்காலிகமாகக் குறிக்கப்பட்டுள்ளது; அழைத்து உறுதிசெய்வோம். உங்கள் அழைப்பிதழ் பகிரத் தயார்.",
  },
  leadPlain: {
    en: "Your date is pencilled in; we’ll call to confirm it.",
    ta: "உங்கள் தேதி தற்காலிகமாகக் குறிக்கப்பட்டுள்ளது; அழைத்து உறுதிசெய்வோம்.",
  },
  leadNoDate: {
    en: "We’ll call to fix the date with you. Your e-invite opens here once it is confirmed.",
    ta: "தேதியை உங்களுடன் அழைத்து முடிவு செய்வோம். உறுதியானதும் உங்கள் மின்-அழைப்பிதழ் இங்கே திறக்கும்.",
  },
  date: { en: "Date", ta: "தேதி" },
  muhurtham: { en: "Muhurtham", ta: "முகூர்த்தம்" },
  time: { en: "Time", ta: "நேரம்" },
  celebration: { en: "Celebration", ta: "விழா" },
  serving: {
    en: `Madurai & ${DISTRICTS.length - 1} more districts`,
    ta: `மதுரை உட்பட ${DISTRICTS.length} மாவட்டங்கள்`,
  },
  ref: { en: "Booking Reference", ta: "பதிவு எண்" },
  viewFull: { en: "Experience Full 3D Invite", ta: "முழு 3D அழைப்பிதழைப் பார்க்க" },
  viewInvite: { en: "Open your invite", ta: "அழைப்பிதழைத் திறக்க" },
  edit: { en: "Edit & personalise your invite", ta: "அழைப்பிதழைத் திருத்தி அமைக்க" },
  shareWa: { en: "Share on WhatsApp", ta: "WhatsApp-ல் பகிர" },
  continueTracking: { en: "Continue", ta: "தொடர்க" },
  weds: { en: "weds", ta: "திருமணம்" },
  dateTbc: { en: "Date to be confirmed", ta: "தேதி பின்னர் உறுதிசெய்யப்படும்" },
  timeTbc: { en: "Time to be confirmed", ta: "நேரம் பின்னர் உறுதிசெய்யப்படும்" },
  copied: { en: "Booking ID copied", ta: "பதிவு எண் நகலெடுக்கப்பட்டது" },
}

export function MandatoryEnquiryInvite({
  order,
  onProceed,
}: {
  order: Order
  onProceed: () => void
}) {
  const lang = useLang()
  const t = useT(copy)
  const reduce = useReducedMotion()

  // 3D Reveal State: 'burst' -> 'unfold' -> 'ready'
  const [stage, setStage] = useState<"burst" | "unfold" | "ready">(
    reduce ? "ready" : "burst",
  )

  useEffect(() => {
    if (reduce) return
    const t1 = window.setTimeout(() => setStage("unfold"), 400)
    const t2 = window.setTimeout(() => setStage("ready"), 1400)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [reduce])

  const eventInfo = eventByKey(order.eventType)
  const couple = !!eventInfo?.couple
  const birthday = order.eventType === "birthday"
  // Couple events are filed as "First & Second"; any other event keeps its one name whole.
  const [first, second] = couple ? splitCouple(order.client.name) : [order.client.name.trim(), ""]
  const name = first || order.client.name
  // Only a wedding is "X weds Y"; an engagement, reception or couple shoot reads "X & Y".
  const joiner = order.eventType === "wedding" ? t.weds : "&"
  // Muhurtham is a wedding and engagement word; everything else just has a time.
  const timeWord = order.eventType === "wedding" || order.eventType === "engagement" ? t.muhurtham : t.time
  const venue = order.venueName || order.venueAddress || districtName(order.district, lang)

  // An invite only where a design fits the event (couple events and birthdays), and only once there is a date to print.
  const hasDesign = couple || birthday
  const editable: Invite | null =
    hasDesign
      ? {
          en: [name, second],
          ta: [name, second],
          date: order.date,
          time: order.time || "",
          venue: order.venueName || order.venueAddress || districtName(order.district, "en"),
          address: order.venueName ? order.venueAddress || undefined : undefined,
          lat: order.venueCoords?.lat,
          lng: order.venueCoords?.lng,
          phone: order.client.contact,
          ...(birthday
            ? { theme: defaultThemeFor("birthday", false), layout: "story" as const }
            : // The button says "3D": open the Chettinad courtyard scene, not the scrolling page.
              { theme: "athangudi" as const, layout: "cinematic" as const }),
        }
      : null
  // The finished invite needs a date; the builder can open without one and ask for it.
  const invite = editable && order.date ? editable : null

  const fullInviteUrl = invite
    ? `${typeof window !== "undefined" ? window.location.origin : ""}${invitePath(invite)}`
    : ""
  const title = !invite ? t.titlePlain : birthday ? t.titleBirthday : t.title
  const lead = invite ? t.lead : hasDesign ? t.leadNoDate : t.leadPlain

  // A portal: the page sits in an animated (transformed) wrapper that would trap a fixed overlay under the nav.
  if (typeof document === "undefined") return null
  return createPortal(
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center overflow-y-auto bg-black/90 p-4 backdrop-blur-xl select-none"
      style={{
        perspective: "1200px",
        WebkitPerspective: "1200px",
      }}
      data-lenis-prevent
    >
      {/* Ambient celebratory light wash */}
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background:
            "radial-gradient(circle at 50% 30%, #991B1B 0%, #450A18 45%, #050102 100%)",
        }}
      />

      {/* Floating Sparkle Particles (Celebration) */}
      {!reduce && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {[...Array(14)].map((_, i) => (
            <motion.div
              key={i}
              className="absolute rounded-full"
              style={{
                width: 4 + (i % 3) * 3,
                height: 4 + (i % 3) * 3,
                background: i % 2 === 0 ? "#FBBF24" : "#F43F5E",
                boxShadow: "0 0 12px currentColor",
                left: `${(i * 7.5) % 96}%`,
                top: `${(i * 8.2) % 90}%`,
              }}
              animate={{
                y: [-15, 15, -15],
                opacity: [0.2, 0.9, 0.2],
                scale: [0.8, 1.3, 0.8],
              }}
              transition={{
                duration: 2 + (i % 3),
                repeat: Infinity,
                delay: i * 0.15,
                ease: "easeInOut",
              }}
            />
          ))}
        </div>
      )}

      {/* 3D Container Stage */}
      <motion.div
        className="relative w-full max-w-[440px] my-auto flex flex-col items-center text-center"
        style={{
          transformStyle: "preserve-3d",
          WebkitTransformStyle: "preserve-3d",
        }}
        initial={
          reduce ? false : { opacity: 0, scale: 0.85, rotateX: 20, z: -100 }
        }
        animate={{ opacity: 1, scale: 1, rotateX: 0, z: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* Header Badge */}
        <div className="mb-4 flex flex-col items-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/10 px-3.5 py-1 text-[11.5px] font-semibold uppercase tracking-wider text-amber-300 backdrop-blur-md shadow-lg">
            <Icon
              name="sparkle"
              size={13}
              className="text-amber-300 animate-pulse"
            />
            {t.confirmedEyebrow} · #{order.id}
          </span>
          <h2 className="mt-2 text-[22px] sm:text-[25px] font-bold text-white tracking-tight leading-snug">
            {title}
          </h2>
          <p className="mt-1 text-[12.5px] text-white/70 max-w-sm">{lead}</p>
        </div>

        {/* 3D Articulated Invitation Card Structure */}
        <div
          className="relative w-full rounded-[28px] p-6 shadow-[0_30px_70px_rgba(0,0,0,0.8),0_0_50px_rgba(245,158,11,0.2)] border-2 border-amber-500/50"
          style={{
            transformStyle: "preserve-3d",
            background: "linear-gradient(180deg, #3A0713 0%, #1A0207 100%)",
          }}
        >
          {/* Inner Decorative Arch */}
          <div className="pointer-events-none absolute inset-2.5 rounded-[20px] border border-amber-400/30" />

          {/* Top Temple Garland Silhouette */}
          <div className="mx-auto mb-3 flex items-center justify-center gap-2 text-amber-400/80">
            <span className="h-px w-10 bg-gradient-to-r from-transparent to-amber-400" />
            <span className="text-[10.5px] uppercase tracking-[0.25em] font-serif font-bold text-amber-300">
              {eventInfo ? eventInfo.name[lang] : t.celebration}
            </span>
            <span className="h-px w-10 bg-gradient-to-l from-transparent to-amber-400" />
          </div>

          {/* Couple Names */}
          <div className="my-2">
            <motion.h3
              className="text-[28px] sm:text-[32px] font-serif font-bold text-amber-100 leading-tight"
              style={{ textShadow: "0 2px 12px rgba(245,158,11,0.3)" }}
              animate={
                stage === "unfold" ? { scale: [0.95, 1.03, 1] } : undefined
              }
              transition={{ duration: 0.5 }}
            >
              {name}
            </motion.h3>

            {second && (
            <div className="my-1 flex items-center justify-center gap-2">
              <span className="h-px w-6 bg-amber-400/40" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.25em] text-amber-400">
                {joiner}
              </span>
              <span className="h-px w-6 bg-amber-400/40" />
            </div>
            )}

            {second && (
            <motion.h3
              className="text-[28px] sm:text-[32px] font-serif font-bold text-amber-100 leading-tight"
              style={{ textShadow: "0 2px 12px rgba(245,158,11,0.3)" }}
              animate={
                stage === "unfold" ? { scale: [0.95, 1.03, 1] } : undefined
              }
              transition={{ duration: 0.5, delay: 0.1 }}
            >
              {second}
            </motion.h3>
            )}
          </div>

          {/* Date, and the time only when one was given */}
          <div className="my-4 rounded-xl border border-white/10 bg-black/40 p-3 flex items-center justify-around">
            <div className="text-center">
              <span className="text-[10px] uppercase tracking-wider text-white/50 block">
                {t.date}
              </span>
              <span className="text-[14px] font-semibold text-white">
                {order.date ? inviteDay(order.date, lang) : t.dateTbc}
              </span>
            </div>
            {order.time && (
              <>
                <div className="h-7 w-px bg-white/15" />
                <div className="text-center">
                  <span className="text-[10px] uppercase tracking-wider text-white/50 block">
                    {timeWord}
                  </span>
                  <span className="text-[14px] font-semibold text-amber-300">
                    {timeLabel(order.time, lang)}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Venue */}
          <div className="text-center text-[12.5px] text-white/80">
            <p className="flex items-center justify-center gap-1.5 font-semibold text-white/95">
              <Icon name="mapPin" size={14} className="text-amber-400" />
              <span>{venue}</span>
            </p>
            {order.venueName && order.venueAddress && (
              <p className="text-[11px] text-white/55 truncate mt-0.5">
                {order.venueAddress}
              </p>
            )}
          </div>

          {/* Quick QR Mini Badge */}
          <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between px-2">
            <div className="text-left text-[11px]">
              <p className="font-semibold text-amber-200">
                The Treasure Captures Events
              </p>
              <p className="text-white/50">{t.serving}</p>
            </div>
            {invite && (
            <div className="rounded-md bg-white p-1">
              <Qr
                text={fullInviteUrl}
                size={42}
                color="#000000"
                background="#FFFFFF"
                label="Invite Link"
              />
            </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-5 w-full flex flex-col gap-2.5">
          {/* Main Action: Open 3D Scene (the birthday design's story page) */}
          {invite && (
          <>
          <a
            href={fullInviteUrl}
            target="_blank"
            rel="noreferrer"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 text-[14px] font-bold text-black shadow-lg shadow-amber-500/25 transition hover:brightness-110 active:scale-[0.98]"
          >
            <Icon name="sparkle" size={16} />
            <span>{birthday ? t.viewInvite : t.viewFull}</span>
          </a>

          {/* Edit: the invitations builder, opened on this invite with every detail filled in */}
          <Link
            to={editInvitePath(invite)}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-amber-400/45 bg-amber-500/10 text-[13px] font-semibold text-amber-200 backdrop-blur-md transition hover:bg-amber-500/20 active:scale-[0.98]"
          >
            <Icon name="edit" size={15} />
            <span>{t.edit}</span>
          </Link>

          {/* WhatsApp Share Action */}
          <a
            href={whatsappShareUrl(invite, lang, fullInviteUrl)}
            target="_blank"
            rel="noreferrer"
            className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-emerald-500/40 bg-[#25D366]/20 text-[13px] font-semibold text-emerald-300 backdrop-blur-md transition hover:bg-[#25D366]/30 active:scale-[0.98]"
          >
            <Icon name="whatsapp" size={16} />
            <span>{t.shareWa}</span>
          </a>
          </>
          )}

          {/* No date yet: the builder still opens with the names and venue, and asks for the day */}
          {!invite && editable && (
          <Link
            to={editInvitePath(editable)}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-amber-400/45 bg-amber-500/10 text-[13px] font-semibold text-amber-200 backdrop-blur-md transition hover:bg-amber-500/20 active:scale-[0.98]"
          >
            <Icon name="edit" size={15} />
            <span>{t.edit}</span>
          </Link>
          )}

          {/* Proceed to Dashboard / Tracking */}
          <button
            type="button"
            onClick={onProceed}
            className="mt-1 flex h-10 w-full items-center justify-center gap-1.5 text-[12.5px] font-medium text-white/60 hover:text-white transition cursor-pointer"
          >
            <span>{t.continueTracking}</span>
            <Icon name="arrowRight" size={13} />
          </button>
        </div>
      </motion.div>
    </div>,
    document.body,
  )
}
