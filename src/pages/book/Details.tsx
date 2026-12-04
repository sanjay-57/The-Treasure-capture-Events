import { useEffect, useRef, useState, type FormEvent } from "react"
import { Link, useNavigate } from "react-router"
import { AnimatePresence, motion } from "motion/react"
import { useLenis } from "lenis/react"
import { Button, Field } from "../../components/ui"
import { Icon, type IconName } from "../../components/Icon"
import { Reveal, Stagger, StaggerItem, EASE } from "../../components/motion"
import { KolamCorner, Ornament } from "../../components/tamil"
import { WaxSeal } from "../../components/WaxSeal"
import {
  formatDate,
  formatINR,
  useLang,
  siteCopy,
  useT,
  type Bi,
  type Lang,
} from "../../lib/i18n"
import { toast, useTitle } from "../../lib/ui"
import { isLan } from "../../api/mode"
import { useStore, type BookingDraft, type Order } from "../../lib/store"
import { MandatoryEnquiryInvite } from "../invite/cinematic"
import { CROWDS, VENUES, districtName, eventByKey } from "../../lib/data"
import { cartExtras, cartLabel } from "../../lib/catalogue"
import { useRegisterVoicePage } from "./voicePage"
import { spokenINR } from "./voiceScripts"
import {
  AnimatedINR,
  StepGuard,
  StepHeader,
  SubHeading,
  formatTime,
  hoursLabel,
  quoteFor,
  useDockAction,
} from "./shared"

const copy = siteCopy({ scope: 'bookDetails', page: 'Booking', section: 'Step 5 · Your details', route: '/book/details' }, {
  title: { en: "Almost there.", ta: "இன்னும் ஒரு படி." },
  lead: {
    en: "Tell us who to call, review everything once, and send your enquiry. No payment is taken online.",
    ta: "தொடர்பு விவரம் தந்து, சரிபார்த்து அனுப்புங்கள். இணையத்தில் கட்டணம் இல்லை.",
  },
  you: { en: "Your details", ta: "உங்கள் விவரங்கள்" },
  name: { en: "Full name", ta: "முழுப் பெயர்" },
  namePh: { en: "Your full name", ta: "உங்கள் முழுப் பெயர்" },
  mobile: { en: "Mobile number", ta: "கைபேசி எண்" },
  mobilePh: { en: "Mobile number", ta: "கைபேசி எண்" },
  mobileHint: {
    en: "We will WhatsApp your confirmation here.",
    ta: "உறுதிப்படுத்தல் இந்த எண்ணுக்கு WhatsApp-இல் வரும்.",
  },
  email: { en: "Email", ta: "மின்னஞ்சல்" },
  optional: { en: "optional", ta: "விரும்பினால்" },
  emailPh: { en: "Email address", ta: "மின்னஞ்சல் முகவரி" },
  notes: { en: "Anything we should know?", ta: "நாங்கள் தெரிந்துகொள்ள வேண்டியவை?" },
  notesPh: {
    en: "Rituals, family traditions, must-have shots, timings…",
    ta: "சடங்குகள், மரபுகள், முக்கியப் படங்கள்…",
  },
  errName: { en: "Please enter your name.", ta: "உங்கள் பெயரை உள்ளிடுங்கள்." },
  errMobile: {
    en: "Enter a valid 10-digit Indian mobile number.",
    ta: "சரியான 10 இலக்க கைபேசி எண் தேவை.",
  },
  errEmail: {
    en: "That email doesn’t look right.",
    ta: "மின்னஞ்சல் முகவரி சரியாக இல்லை.",
  },
  errTerms: {
    en: "Please accept the terms to continue.",
    ta: "தொடர விதிமுறைகளை ஏற்றுக்கொள்ளுங்கள்.",
  },
  review: { en: "Review your celebration", ta: "உங்கள் விழாவைச் சரிபாருங்கள்" },
  reviewNote: {
    en: "Tap edit on any line to change it — your choices are kept.",
    ta: "“திருத்து” தொட்டு மாற்றலாம்; தேர்வுகள் சேமிக்கப்படும்.",
  },
  district: { en: "District", ta: "மாவட்டம்" },
  event: { en: "Event", ta: "நிகழ்வு" },
  venue: { en: "Venue", ta: "இடம்" },
  when: { en: "Date & time", ta: "தேதி & நேரம்" },
  pkg: { en: "Package", ta: "தொகுப்பு" },
  edit: { en: "Edit", ta: "திருத்து" },
  tentative: { en: "Tentative", ta: "தற்காலிகம்" },
  timeTbc: { en: "time to be confirmed", ta: "நேரம் பின்னர்" },
  tracked: {
    en: "Enquiry received. Your quote is on its way on WhatsApp — track every step here.",
    ta: "விசாரணை கிடைத்தது. மதிப்பீடு WhatsApp-இல் வரும்; நிலையை இங்கே பாருங்கள்.",
  },
  noExtras: { en: "No extras", ta: "கூடுதல் இல்லை" },
  km: { en: "km", ta: "கி.மீ" },
  quote: { en: "Quote", ta: "மதிப்பீடு" },
  total: { en: "Estimated total", ta: "மதிப்பிடப்பட்ட மொத்தம்" },
  free: { en: "Free", ta: "இலவசம்" },
  gst: {
    en: "Indicative, before GST. Confirmed on your call.",
    ta: "தோராயம், GST தவிர. அழைப்பில் உறுதிசெய்வோம்.",
  },
  send: { en: "Send enquiry", ta: "விசாரணையை அனுப்பு" },
  sendShort: { en: "Send", ta: "அனுப்பு" },
  sending: { en: "Sending…", ta: "அனுப்புகிறது…" },
  sealing: { en: "Sealed, sending…", ta: "அனுப்புகிறது…" },
  what: { en: "What happens when you send", ta: "அனுப்பியவுடன் என்ன நடக்கும்" },
  w1: {
    en: "Your customer profile and a draft invoice are created — nothing is charged.",
    ta: "உங்கள் விவரமும் வரைவு ரசீதும் உருவாகும் — கட்டணம் இல்லை.",
  },
  w2: {
    en: "A WhatsApp confirmation with your booking reference arrives instantly.",
    ta: "பதிவு எண்ணுடன் WhatsApp உறுதிப்படுத்தல் உடனே வரும்.",
  },
  w3: {
    en: "We call within 24 hours to confirm the date. Pay offline only after that.",
    ta: "24 மணி நேரத்தில் அழைத்துத் தேதியை உறுதிசெய்வோம்; அதன் பிறகே கட்டணம்.",
  },
  agree1: { en: "I agree to the ", ta: "" },
  terms: { en: "Terms & Conditions", ta: "விதிமுறைகளை" },
  agree2: {
    en: " and understand payment is made offline after confirmation.",
    ta: " ஏற்கிறேன்; உறுதிப்படுத்தலுக்குப் பின் நேரடியாகக் கட்டணம் செலுத்துவேன்.",
  },
  failed: {
    en: "Something is missing — please check the form.",
    ta: "ஏதோ விடுபட்டுள்ளது — படிவத்தைச் சரிபாருங்கள்.",
  },
  notSent: {
    en: "Your enquiry was not sent. Your details are still here — please try again.",
    ta: "விசாரணை அனுப்பப்படவில்லை. உங்கள் விவரங்கள் அப்படியே உள்ளன — மீண்டும் முயலுங்கள்.",
  },
  back: { en: "Back", ta: "பின் செல்" },
  demo: {
    en: "Front-end demo: billing and WhatsApp calls are simulated.",
    ta: "முன்னோட்டம்: கட்டணமும் WhatsApp-உம் மாதிரி மட்டுமே.",
  },
})

/** Couple events ask for both names, labelled for the event; `en`/`ta` are the field labels, `say` how the voice guide names them. */
type PairName = { label: Bi; err: Bi; say: string }
const PAIR: Record<"wedding" | "engagement" | "couple", [PairName, PairName]> = {
  wedding: [
    { label: { en: "Bride’s name", ta: "மணமகள் பெயர்" }, err: { en: "Please enter the bride’s name.", ta: "மணமகள் பெயரை உள்ளிடுங்கள்." }, say: "the bride’s name" },
    { label: { en: "Groom’s name", ta: "மணமகன் பெயர்" }, err: { en: "Please enter the groom’s name.", ta: "மணமகன் பெயரை உள்ளிடுங்கள்." }, say: "the groom’s name" },
  ],
  engagement: [
    { label: { en: "Bride-to-be’s name", ta: "வருங்கால மணமகள் பெயர்" }, err: { en: "Please enter the bride-to-be’s name.", ta: "வருங்கால மணமகள் பெயரை உள்ளிடுங்கள்." }, say: "the bride-to-be’s name" },
    { label: { en: "Groom-to-be’s name", ta: "வருங்கால மணமகன் பெயர்" }, err: { en: "Please enter the groom-to-be’s name.", ta: "வருங்கால மணமகன் பெயரை உள்ளிடுங்கள்." }, say: "the groom-to-be’s name" },
  ],
  couple: [
    { label: { en: "Your name", ta: "உங்கள் பெயர்" }, err: { en: "Please enter your name.", ta: "உங்கள் பெயரை உள்ளிடுங்கள்." }, say: "your name" },
    { label: { en: "Your partner’s name", ta: "உங்கள் துணையின் பெயர்" }, err: { en: "Please enter your partner’s name.", ta: "உங்கள் துணையின் பெயரை உள்ளிடுங்கள்." }, say: "your partner’s name" },
  ],
}
const pairFor = (eventType: string) =>
  PAIR[eventType === "wedding" || eventType === "reception" ? "wedding" : eventType === "engagement" ? "engagement" : "couple"]

const isMobile = (s: string) => {
  let d = s.replace(/\D/g, "")
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2)
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1)
  return /^[6-9]\d{9}$/.test(d)
}
const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim())

/**
 * Autofill and keyboard hints for the phone keyboard. `Field` doesn't take these
 * props yet, so they are set on the rendered input; harmless once it does.
 */
const FIELD_ATTRS: Record<string, Record<string, string>> = {
  name: { autocomplete: "name", enterkeyhint: "next", autocapitalize: "words" },
  partner: { autocomplete: "off", enterkeyhint: "next", autocapitalize: "words" },
  contact: { autocomplete: "tel-national", enterkeyhint: "next" },
  email: {
    autocomplete: "email",
    enterkeyhint: "done",
    autocapitalize: "off",
    spellcheck: "false",
  },
}

export default function Details() {
  const navigate = useNavigate()
  // Sending clears the booking draft, which would make the step guard bounce to step 1;
  // the order lives here, outside the guard, so the invitation offer still shows.
  const [registeredOrder, setRegisteredOrder] = useState<Order | null>(null)
  const [sending, setSending] = useState(false)
  if (registeredOrder) {
    return (
      <MandatoryEnquiryInvite
        order={registeredOrder}
        onProceed={() => navigate(`/book/confirmed/${registeredOrder.id}`, { replace: true })}
      />
    )
  }
  const step = <DetailsStep onRegistered={setRegisteredOrder} onSending={setSending} />
  // While the enquiry is on its way the draft is already cleared: no guard, or it bounces to step 1.
  return sending ? step : <StepGuard step={4}>{step}</StepGuard>
}

function DetailsStep({ onRegistered, onSending }: { onRegistered: (o: Order) => void; onSending: (on: boolean) => void }) {
  const lang = useLang()
  const t = useT(copy)
  useTitle({ en: "Book · Your details", ta: "பதிவு · உங்கள் விவரம்" })
  const draft = useStore((s) => s.draft)
  const updateDraft = useStore((s) => s.updateDraft)
  const submitEnquiry = useStore((s) => s.submitEnquiry)
  const navigate = useNavigate()
  // Couple events (wedding, engagement, reception, pre-wedding) ask for both names; every other event keeps the single "Full name".
  // The order is filed as "First & Second" either way (draftClientName), so admin and server see the same shape as a wedding.
  const wedding = !!eventByKey(draft.eventType)?.couple
  const [first, second] = pairFor(draft.eventType)
  const [touched, setTouched] = useState({
    name: false,
    partner: false,
    contact: false,
    email: false,
    terms: false,
  })
  const [agree, setAgree] = useState(false)
  const [sending, setSending] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const lenis = useLenis()
  useEffect(() => {
    for (const [field, attrs] of Object.entries(FIELD_ATTRS)) {
      const input = formRef.current?.querySelector<HTMLInputElement>(
        `[data-field="${field}"] input`,
      )
      if (input)
        for (const [k, v] of Object.entries(attrs))
          if (!input.hasAttribute(k)) input.setAttribute(k, v)
    }
  }, [])
  useDockAction({
    onNext: () => formRef.current?.requestSubmit(),
    label: t.send,
    short: t.sendShort,
    icon: "send",
    busy: sending,
  })

  // What the voice guide can do on this step (see VoiceGuide.tsx). Replies are spoken back.
  useRegisterVoicePage({
    id: "details",
    context: () =>
      `Form fields — ${wedding ? `${first.say}: "${draft.name}", ${second.say}: "${draft.partner ?? ""}"` : `name: "${draft.name}"`}, mobile: "${draft.contact}", email: "${draft.email}", notes: "${draft.notes}", terms accepted: ${agree}. ` +
      spokenSummary(draft, "en"),
    examples: VOICE_EXAMPLES,
    actions: [
      {
        name: "set_name",
        description: wedding
          ? `Fill in ${first.say}.`
          : "Fill in the visitor’s full name.",
        params: { name: wedding ? `${first.say} in English letters` : "full name in English letters" },
        run: (a) => {
          const name = String(a.name ?? "").trim()
          if (!name) return
          updateDraft({ name })
          setTouched((s) => ({ ...s, name: true }))
          return wedding
            ? { en: `${first.label.en} set to ${name}.`, ta: `${first.label.ta}: ${name}.` }
            : { en: `Name set to ${name}.`, ta: `பெயர்: ${name}.` }
        },
      },
      ...(wedding
        ? [
            {
              name: "set_groom_name",
              description: `Fill in ${second.say}.`,
              params: { name: `${second.say} in English letters` },
              run: (a: Record<string, unknown>) => {
                const partner = String(a.name ?? "").trim()
                if (!partner) return
                updateDraft({ partner })
                setTouched((s) => ({ ...s, partner: true }))
                return { en: `${second.label.en} set to ${partner}.`, ta: `${second.label.ta}: ${partner}.` }
              },
            },
          ]
        : []),
      {
        name: "set_mobile",
        description: "Fill in the mobile number.",
        params: { mobile: "10-digit Indian mobile number, digits only" },
        run: (a) => {
          const digits = String(a.mobile ?? "")
            .replace(/\D/g, "")
            .replace(/^(?:91|0)(?=\d{10}$)/, "")
          if (!/^[6-9]\d{9}$/.test(digits))
            return {
              en: "I need a 10-digit mobile number — please say it once more.",
              ta: "10 இலக்க கைபேசி எண் தேவை — மீண்டும் ஒருமுறை சொல்லுங்கள்.",
            }
          updateDraft({ contact: digits })
          setTouched((s) => ({ ...s, contact: true }))
          const spaced = `${digits.slice(0, 5)} ${digits.slice(5)}`
          return {
            en: `Mobile number set to ${spaced}.`,
            ta: `கைபேசி எண்: ${spaced}.`,
          }
        },
      },
      {
        name: "set_email",
        description: "Fill in the email address (optional field).",
        params: { email: "email address" },
        run: (a) => {
          const email = String(a.email ?? "")
            .trim()
            .toLowerCase()
          if (!isEmail(email))
            return {
              en: "That email does not look right — please spell it once more.",
              ta: "மின்னஞ்சல் சரியாக இல்லை — மீண்டும் ஒருமுறை சொல்லுங்கள்.",
            }
          updateDraft({ email })
          return { en: `Email set to ${email}.`, ta: `மின்னஞ்சல்: ${email}.` }
        },
      },
      {
        name: "set_notes",
        description:
          "Add something to the notes for the studio (rituals, must-have shots, timings).",
        params: { notes: "the note, in the visitor’s words" },
        run: (a) => {
          const notes = String(a.notes ?? "").trim()
          if (!notes) return
          updateDraft({
            notes: draft.notes ? `${draft.notes}\n${notes}` : notes,
          })
          return { en: "Added to your notes.", ta: "குறிப்புகளில் சேர்க்கப்பட்டது." }
        },
      },
      {
        name: "read_summary",
        description:
          "Read back everything chosen so far: district, event, venue, date, package, extras and the estimated total.",
        run: () => {
          const d = useStore.getState().draft
          return { en: spokenSummary(d, "en"), ta: spokenSummary(d, "ta") }
        },
      },
      {
        name: "accept_terms",
        description: "Tick the terms and conditions checkbox.",
        run: () => {
          setAgree(true)
          setTouched((s) => ({ ...s, terms: true }))
          return { en: "Terms accepted.", ta: "விதிமுறைகள் ஏற்கப்பட்டன." }
        },
      },
      {
        name: "send_enquiry",
        description:
          "Accept the terms and submit the enquiry. Only when the visitor clearly asks to send, submit or book.",
        run: () => {
          const d = useStore.getState().draft
          const needName = d.name.trim().length < 2
          const needPartner = wedding && (d.partner ?? "").trim().length < 2
          const needMobile = !isMobile(d.contact)
          if (needName || needPartner || needMobile) {
            const en = [
              needName && (wedding ? first.say : "your name"),
              needPartner && second.say,
              needMobile && "a 10-digit mobile number",
            ]
              .filter(Boolean)
              .join(" and ")
            const ta = [
              needName && (wedding ? first.label.ta : "உங்கள் பெயர்"),
              needPartner && second.label.ta,
              needMobile && "10 இலக்க கைபேசி எண்",
            ]
              .filter(Boolean)
              .join(" மற்றும் ")
            return {
              en: `Before I send it, I still need ${en}.`,
              ta: `அனுப்புவதற்கு முன் ${ta} தேவை.`,
            }
          }
          setAgree(true)
          setTouched((s) => ({ ...s, terms: true }))
          window.setTimeout(() => formRef.current?.requestSubmit(), 80)
          return {
            en: "Sending your enquiry now.",
            ta: "உங்கள் விசாரணையை இப்போது அனுப்புகிறேன்.",
          }
        },
      },
    ],
  })

  const errors = {
    name: draft.name.trim().length < 2 ? (wedding ? first.err[lang] : t.errName) : "",
    partner: wedding && (draft.partner ?? "").trim().length < 2 ? second.err[lang] : "",
    contact: !isMobile(draft.contact) ? t.errMobile : "",
    email: draft.email.trim() && !isEmail(draft.email) ? t.errEmail : "",
    terms: !agree ? t.errTerms : "",
  }
  const valid =
    !errors.name && !errors.partner && !errors.contact && !errors.email && !errors.terms

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (sending) return
    setTouched({ name: true, partner: true, contact: true, email: true, terms: true })
    if (!valid) {
      toast(t.failed)
      const first = (["name", "partner", "contact", "email", "terms"] as const).find(
        (k) => errors[k],
      )
      // Bring the first problem to the middle of the screen (clear of the nav and the dock), then focus it.
      const box = document.querySelector<HTMLElement>(`[data-field="${first}"]`)
      if (box) {
        if (lenis) lenis.scrollTo(box, { offset: -window.innerHeight / 3 })
        else box.scrollIntoView({ behavior: "smooth", block: "center" })
      }
      box
        ?.querySelector<HTMLElement>("input, textarea")
        ?.focus({ preventScroll: true })
      return
    }
    setSending(true)
    // POST /enquiries — the store mock creates the order, customer + draft invoice and the WhatsApp ack.
    window.setTimeout(async () => {
      updateDraft({ name: draft.name.trim(), partner: wedding ? (draft.partner ?? "").trim() : undefined, email: draft.email.trim() })
      onSending(true)
      let id: string | null | undefined
      let offline = false
      try {
        id = await submitEnquiry()
      } catch {
        offline = true
      }
      if (id) {
        const order = useStore.getState().orders.find((o) => o.id === id)
        if (order) {
          setSending(false)
          onRegistered(order)
        } else {
          toast(t.tracked)
          navigate("/dashboard/track", { replace: true })
        }
      } else {
        setSending(false)
        onSending(false)
        // On the LAN server a refusal or a lost connection is already explained by the API layer; never blame the form for it.
        toast(offline || isLan() ? t.notSent : t.failed)
      }
    }, 600)
  }

  return (
    <>
      <form ref={formRef} onSubmit={submit} noValidate>
        <StepHeader step={4} title={t.title} lead={t.lead} />

        <SubHeading index="i." title={t.you} />
        <Reveal>
          <div className="relative rounded-[28px] border hairline bg-white/75 p-5 shadow-soft sm:p-7">
            {lang === "ta" && (
              <KolamCorner className="pointer-events-none absolute right-0 top-0 rotate-90 opacity-60" />
            )}
            <div className="grid gap-5 sm:grid-cols-2">
              <div
                data-field="name"
                onBlur={() => setTouched((s) => ({ ...s, name: true }))}
              >
                <Field
                  label={wedding ? first.label[lang] : t.name}
                  name="name"
                  value={draft.name}
                  onChange={(v) => updateDraft({ name: v })}
                  placeholder={wedding ? first.label[lang] : t.namePh}
                  icon="users"
                  required
                  maxLength={wedding ? 40 : 80}
                  error={touched.name ? errors.name : ""}
                />
              </div>
              {wedding && (
                <div
                  data-field="partner"
                  onBlur={() => setTouched((s) => ({ ...s, partner: true }))}
                >
                  <Field
                    label={second.label[lang]}
                    name="partner"
                    value={draft.partner ?? ""}
                    onChange={(v) => updateDraft({ partner: v })}
                    placeholder={second.label[lang]}
                    icon="users"
                    required
                    maxLength={40}
                    error={touched.partner ? errors.partner : ""}
                  />
                </div>
              )}
              <div
                data-field="contact"
                onBlur={() => setTouched((s) => ({ ...s, contact: true }))}
              >
                <Field
                  label={t.mobile}
                  name="tel"
                  type="tel"
                  inputMode="tel"
                  value={draft.contact}
                  onChange={(v) =>
                    updateDraft({ contact: v.replace(/[^\d+\s-]/g, "") })
                  }
                  placeholder={t.mobilePh}
                  icon="phone"
                  required
                  maxLength={16}
                  error={touched.contact ? errors.contact : ""}
                  hint={t.mobileHint}
                />
              </div>
              <div
                data-field="email"
                className={wedding ? "" : "sm:col-span-2"}
                onBlur={() => setTouched((s) => ({ ...s, email: true }))}
              >
                <Field
                  label={`${t.email} · ${t.optional}`}
                  name="email"
                  type="email"
                  inputMode="email"
                  value={draft.email}
                  onChange={(v) => updateDraft({ email: v })}
                  placeholder={t.emailPh}
                  icon="mail"
                  maxLength={120}
                  error={touched.email ? errors.email : ""}
                />
              </div>
              <div className="sm:col-span-2">
                <Field
                  label={`${t.notes} · ${t.optional}`}
                  value={draft.notes}
                  onChange={(v) => updateDraft({ notes: v })}
                  placeholder={t.notesPh}
                  rows={3}
                  maxLength={600}
                />
              </div>
            </div>
          </div>
        </Reveal>

        <Ornament className="my-10 md:my-14" />

        <SubHeading index="ii." title={t.review} note={t.reviewNote} />
        <Review />

        <Ornament className="my-10 md:my-14" />

        <Reveal>
          <div className="glass-ruby-tint rounded-[28px] p-5 sm:p-7">
            <p className="t-label text-ruby-deep">{t.what}</p>
            <Stagger className="mt-5 grid gap-4 md:grid-cols-3" gap={0.08}>
              {([
                ["receipt", t.w1],
                ["whatsapp", t.w2],
                ["phone", t.w3],
              ] as [IconName, string][]).map(([icon, text], i) => (
                <StaggerItem
                  key={icon}
                  className="flex items-start gap-3 md:flex-col"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white text-ruby shadow-soft">
                    <Icon name={icon} size={18} />
                  </span>
                  <p className="text-[13.5px] leading-relaxed text-ink/70">
                    <span className="mr-1.5 font-display font-semibold italic text-ruby">
                      {i + 1}.
                    </span>
                    {text}
                  </p>
                </StaggerItem>
              ))}
            </Stagger>
          </div>
        </Reveal>

        <div data-field="terms" className="mt-8">
          <label className="group flex cursor-pointer items-start gap-3.5">
            <input
              type="checkbox"
              checked={agree}
              onChange={(e) => {
                setAgree(e.target.checked)
                setTouched((s) => ({ ...s, terms: true }))
              }}
              className="peer sr-only"
              aria-invalid={touched.terms && !!errors.terms}
              aria-describedby="terms-error"
            />
            <span
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-all duration-300 peer-focus-visible:ring-4 peer-focus-visible:ring-ruby/25 ${
                agree
                  ? "border-ruby bg-ruby text-white"
                  : touched.terms && errors.terms
                    ? "border-ruby bg-white text-transparent"
                    : "border-ink/20 bg-white text-transparent group-hover:border-ink/40"
              }`}
              aria-hidden="true"
            >
              <Icon name="check" size={15} strokeWidth={2.6} />
            </span>
            <span className="text-[14px] leading-relaxed text-ink/70">
              {t.agree1}
              <Link
                to="/terms"
                target="_blank"
                className="font-medium text-ink underline decoration-ruby/50 underline-offset-4 transition hover:text-ruby"
                onClick={(e) => e.stopPropagation()}
              >
                {t.terms}
              </Link>
              {t.agree2}
            </span>
          </label>
          <AnimatePresence>
            {touched.terms && errors.terms && (
              <motion.p
                id="terms-error"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3, ease: EASE }}
                className="ml-[38px] mt-1.5 text-xs text-ruby"
              >
                {errors.terms}
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        <div className="mt-8 flex flex-col-reverse items-stretch gap-4 border-t hairline pt-6 sm:flex-row sm:items-center sm:justify-between md:mt-10 md:pt-8">
          <Button
            to="/book/package"
            variant="ghost"
            iconLeft="arrowLeft"
            className="self-start"
          >
            {t.back}
          </Button>
          <div className="flex flex-col items-stretch gap-2 sm:items-end">
            <div className="hidden md:contents">
              <Button
                type="submit"
                size="lg"
                icon={sending ? undefined : "send"}
                disabled={sending}
                className="w-full sm:w-auto"
              >
                {sending ? (
                  <span className="flex items-center gap-2.5">
                    <WaxSeal size={24} />
                    {t.sealing}
                  </span>
                ) : (
                  t.send
                )}
              </Button>
            </div>
            <p className="text-center text-[11px] text-ink/40 sm:text-right">
              {t.demo}
            </p>
          </div>
        </div>
      </form>
    </>
  )
}

function Review() {
  const lang = useLang()
  const t = useT(copy)
  const d = useStore((s) => s.draft)
  const quote = quoteFor(d)
  const ev = eventByKey(d.eventType)
  const venue = VENUES.find((v) => v.key === d.venueType)
  const crowd = CROWDS.find((c) => c.key === d.crowd)
  const extras = cartExtras(d.cart)
    .map(({ item, qty }) => `${item.name[lang]}${qty > 1 ? ` × ${qty}` : ""}`)
    .join(", ")

  const rows: {
    icon: IconName
    label: string
    value: string
    sub?: string
    to: string
  }[] = [
    {
      icon: "mapPin",
      label: t.district,
      value: districtName(d.district, lang),
      to: "/book",
    },
    {
      icon: "sparkle",
      label: t.event,
      value: ev?.name[lang] ?? "—",
      sub: `${hoursLabel(d.durationHours, lang)} · ${crowd?.name[lang] ?? ""} (${crowd?.range ?? ""})`,
      to: "/book/event",
    },
    {
      icon: d.venueType === "home" ? "home" : "building",
      label: t.venue,
      value: [venue?.name[lang], d.venueName].filter(Boolean).join(" · "),
      sub: `${d.venueAddress}${
        d.distanceKm ? ` · ~${d.distanceKm} ${t.km}` : ""
      }`,
      to: "/book/venue",
    },
    {
      icon: "calendar",
      label: t.when,
      value: formatDate(d.date, lang, {
        weekday: "short",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
      sub: [
        d.time ? formatTime(d.time, lang) : t.timeTbc,
        d.dateCertainty === "tentative" ? t.tentative : "",
      ]
        .filter(Boolean)
        .join(" · "),
      to: "/book/venue",
    },
    {
      icon: "gem",
      label: t.pkg,
      value: cartLabel(d.cart)[lang],
      sub: extras || t.noExtras,
      to: "/book/package",
    },
  ]

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <Reveal>
        <ul className="divide-y divide-ink/[0.07] overflow-hidden rounded-[28px] border hairline bg-white/75 shadow-soft">
          {rows.map((r) => (
            <li
              key={r.label}
              className="flex items-start gap-3 px-4 py-4 sm:gap-4 sm:px-6"
            >
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-fg/[0.04] text-ruby">
                <Icon name={r.icon} size={17} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="t-label text-ink/45">{r.label}</p>
                <p className="mt-1 font-medium leading-snug text-ink [overflow-wrap:anywhere]">
                  {r.value}
                </p>
                {r.sub && (
                  <p className="mt-0.5 break-words text-[12.5px] leading-snug text-ink/50">
                    {r.sub}
                  </p>
                )}
              </div>
              <Link
                to={r.to}
                aria-label={`${t.edit} · ${r.label}`}
                className="-mr-2 -mt-1 inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1 rounded-full text-[12.5px] font-medium text-ink/55 transition hover:bg-fg/[0.05] hover:text-ruby sm:mr-0 sm:mt-0 sm:w-auto sm:px-3 md:h-8"
              >
                <Icon name="edit" size={13} />
                <span className="hidden sm:inline">{t.edit}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Reveal>

      {quote && (
        <Reveal delay={0.1}>
          <div className="relative h-full overflow-hidden rounded-[28px] bg-ink p-5 text-white sm:p-6">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-ruby/40 blur-3xl"
            />
            {lang === "ta" && (
              <div
                aria-hidden="true"
                className="kolam-bg-white pointer-events-none absolute inset-0 opacity-[0.06]"
              />
            )}
            <div className="relative">
              <p className="t-label text-white/50">{t.quote}</p>
              <ul className="mt-4 space-y-3">
                {quote.lines.map((l) => (
                  <li
                    key={l.label.en}
                    className="flex items-start justify-between gap-4 text-[13.5px]"
                  >
                    <div className="min-w-0">
                      <p className="leading-snug text-white/85">
                        {l.label[lang]}
                      </p>
                      {l.detail && (
                        <p className="mt-0.5 text-[11.5px] leading-snug text-white/40">
                          {l.detail[lang]}
                        </p>
                      )}
                    </div>
                    <span
                      className={`shrink-0 tabular-nums ${
                        l.amount ? "text-white" : "text-white/40"
                      }`}
                    >
                      {l.amount ? formatINR(l.amount) : t.free}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex items-end justify-between gap-4 border-t border-white/10 pt-5">
                <p className="text-[13px] text-white/60">{t.total}</p>
                <AnimatedINR
                  value={quote.total}
                  className="font-display text-[2.2rem] font-semibold leading-none text-white"
                />
              </div>
              <p className="mt-3 text-[11px] leading-snug text-white/40">
                {t.gst}
              </p>
            </div>
          </div>
        </Reveal>
      )}
    </div>
  )
}

const VOICE_EXAMPLES: Bi[] = [
  { en: "My name is Priya Karthik", ta: "என் பெயர் பிரியா கார்த்திக்" },
  { en: "My number is 98765 43210", ta: "என் எண் 98765 43210" },
  { en: "Read my summary", ta: "சுருக்கம் சொல்லு" },
  { en: "Send my enquiry", ta: "விசாரணையை அனுப்பு" },
]

/** Everything chosen so far as one spoken paragraph, for the voice guide. */
function spokenSummary(d: BookingDraft, lang: Lang): string {
  const ev = eventByKey(d.eventType)
  const venue = VENUES.find((v) => v.key === d.venueType)
  const crowd = CROWDS.find((c) => c.key === d.crowd)
  const q = quoteFor(d)
  const date = d.date
    ? formatDate(d.date, lang, {
        weekday: "long",
        day: "numeric",
        month: "long",
      })
    : lang === "ta"
      ? "தேதி பின்னர் உறுதிசெய்யப்படும்"
      : "date to be confirmed"
  const extras = cartExtras(d.cart).map(
    ({ item, qty }) => `${item.name[lang]}${qty > 1 ? ` × ${qty}` : ""}`,
  )
  const place = [venue?.name[lang], d.venueName].filter(Boolean).join(", ")
  const total = q ? spokenINR(q.total, lang) : ""
  if (lang === "ta") {
    return `உங்கள் சுருக்கம்: ${districtName(d.district, "ta")}-இல் ${ev?.name.ta ?? "விழா"}, ${date} அன்று, ${place}. படப்பிடிப்பு ${hoursLabel(d.durationHours, "ta")}, ${crowd?.name.ta ?? ""} கூட்டம். தொகுப்பு: ${cartLabel(d.cart).ta}${
      extras.length ? `; கூடுதலாக ${extras.join(", ")}` : ""
    }.${total ? ` மதிப்பிடப்பட்ட மொத்தம் ${total}, GST தவிர.` : ""}`
  }
  return `Here is your summary. A ${ev?.name.en ?? "celebration"} in ${districtName(d.district, "en")}, on ${date}, at ${place}. Coverage ${hoursLabel(d.durationHours, "en")}, ${crowd?.name.en ?? ""} crowd. Package: ${cartLabel(d.cart).en}${
    extras.length ? `, with ${extras.join(", ")}` : ""
  }.${total ? ` Estimated total ${total}, before GST.` : ""}`
}
