import { useEffect, useId, useRef, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { motion } from 'motion/react'
import { DatePicker, Field, LangImg, Segmented, TimePicker } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { AreaPicker } from '../../components/AreaPicker'
import { Reveal, EASE } from '../../components/motion'
import { KolamCorner, Ornament, TempleBorder } from '../../components/tamil'
import { formatDate, formatINR, useLang, useT, siteCopy } from '../../lib/i18n'
import { useTitle } from '../../lib/ui'
import { useStore } from '../../lib/store'
import { VENUES, districtName, travelFee, type VenueType } from '../../lib/data'
import { StepGuard, StepHeader, StepNav, SubHeading, LEAD_DAYS, earliestEventISO, todayISO } from './shared'
import { MUHURTHAM_LABEL, muhurthamDetail, muhurthamOn, nextMuhurthams } from '../../lib/muhurtham'

const copy = siteCopy({ scope: 'bookVenue', page: 'Booking', section: 'Step 3 · Date & venue', route: '/book/venue' }, {
  title: { en: 'Where, and when?', ta: 'எங்கே, எப்போது?' },
  lead: {
    en: 'Tell us about the venue and the date. Travel is a fixed charge for your district.',
    ta: 'இடமும் தேதியும் சொல்லுங்கள். பயணக் கட்டணம் மாவட்டத்தைப் பொறுத்தது.',
  },
  venueType: { en: 'Venue type', ta: 'இட வகை' },
  venueTypeLabel: { en: 'Choose venue type', ta: 'இட வகையைத் தேர்ந்தெடுக்கவும்' },
  homeCrowd: { en: 'Usually under 50 guests', ta: 'பொதுவாக 50-க்குள் விருந்தினர்' },
  mahalCrowd: { en: 'Usually 100+ guests', ta: 'பொதுவாக 100+ விருந்தினர்' },
  noSurcharge: { en: 'No venue surcharge', ta: 'இடக் கூடுதல் கட்டணம் இல்லை' },
  lightingKit: { en: 'stage lighting kit', ta: 'மேடை விளக்கு அமைப்பு' },
  address: { en: 'Venue address', ta: 'இட முகவரி' },
  addressNote: { en: 'Our team uses it to find the venue and bring the right kit.', ta: 'இடத்தைக் கண்டுபிடிக்கவும் சரியான உபகரணங்களைக் கொண்டுவரவும் இது உதவும்.' },
  homeName: { en: 'House / family name', ta: 'வீடு / குடும்பப் பெயர்' },
  mahalName: { en: 'Mahal / hall name', ta: 'மண்டபம் / அரங்கின் பெயர்' },
  homeNamePh: { en: 'House name', ta: 'இல்லத்தின் பெயர்' },
  mahalNamePh: { en: 'Mahal or hall name', ta: 'மண்டபத்தின் பெயர்' },
  optional: { en: 'Optional', ta: 'விரும்பினால்' },
  fullAddress: { en: 'Full address', ta: 'முழு முகவரி' },
  addressPh: { en: 'Full address', ta: 'முழு முகவரி' },
  travelTitle: { en: 'Travel charge', ta: 'பயணக் கட்டணம்' },
  pickDistrict: { en: 'Choose your district on the first step to see the travel charge.', ta: 'பயணக் கட்டணத்தைக் காண முதல் படியில் மாவட்டத்தைத் தேர்ந்தெடுங்கள்.' },
  free: { en: 'Free', ta: 'இலவசம்' },
  noTravel: { en: 'No travel charge for this district.', ta: 'இந்த மாவட்டத்திற்குப் பயணக் கட்டணம் இல்லை.' },
  addedToQuote: { en: 'Added to your quote.', ta: 'உங்கள் மதிப்பீட்டில் சேர்க்கப்படும்.' },
  when: { en: 'Date & time', ta: 'தேதி & நேரம்' },
  whenNote: { en: 'Not fixed yet? Mark it tentative and we will pencil it in.', ta: 'உறுதியாகவில்லையா? “தற்காலிகம்” எனக் குறியுங்கள்.' },
  leadNote: {
    en: `We plan every shoot with the family, so bookings open ${LEAD_DAYS} days ahead. The earliest date is {d}. Sooner than that? Call or WhatsApp us.`,
    ta: `${LEAD_DAYS} நாள் முன்பே முன்பதிவு தேவை; முதல் தேதி {d}. அதற்கு முன் வேண்டுமா? அழையுங்கள் அல்லது வாட்ஸ்அப் செய்யுங்கள்.`,
  },
  exact: { en: 'Exact date', ta: 'உறுதியான தேதி' },
  tentative: { en: 'Tentative', ta: 'தற்காலிகம்' },
  date: { en: 'Event date', ta: 'நிகழ்வுத் தேதி' },
  approxDate: { en: 'Approximate date', ta: 'தோராயமான தேதி' },
  time: { en: 'Start time', ta: 'தொடக்க நேரம்' },
  timeHint: { en: 'Muhurtham or first ritual', ta: 'முகூர்த்தம் அல்லது முதல் சடங்கு' },
  tentativeHint: {
    en: 'We will hold the month and confirm the exact date with you on our call.',
    ta: 'மாதத்தை ஒதுக்கி, அழைப்பில் தேதியை உறுதிசெய்வோம்.',
  },
  daysAway: { en: 'days away', ta: 'நாட்கள் உள்ளன' },
  muhurthamLegend: { en: 'Subha Muhurtham day', ta: 'சுப முகூர்த்த நாள்' },
  nextMuhurtham: { en: 'Next muhurtham', ta: 'அடுத்த முகூர்த்தம்' },
  muhurthamNote: {
    en: 'Gold days are Subha Muhurtham dates from the Tamil calendar for 2026–27. Please confirm the exact window with your family astrologer.',
    ta: 'தங்க நாட்கள் = சுப முகூர்த்தம் (2026–27). நேரத்தை ஜோதிடரிடம் உறுதிசெய்யுங்கள்.',
  },
  today: { en: 'Today', ta: 'இன்று' },
  next: { en: 'Continue to package', ta: 'தொகுப்புக்குத் தொடர்க' },
  needAddress: { en: 'Add the area', ta: 'பகுதியைச் சேர்க்கவும்' },
  needDate: { en: 'pick a date', ta: 'தேதியைத் தேர்ந்தெடுக்கவும்' },
  and: { en: ' and ', ta: ', ' },
  toContinue: { en: ' to continue', ta: ' — பின் தொடரலாம்' },
})

export default function Venue() {
  return (
    <StepGuard step={2}>
      <VenueStep />
    </StepGuard>
  )
}

function VenueStep() {
  const lang = useLang()
  const t = useT(copy)
  useTitle({ en: 'Book · Venue & date', ta: 'முன்பதிவு · இடம் & தேதி' })
  const draft = useStore(s => s.draft)
  const updateDraft = useStore(s => s.updateDraft)
  const navigate = useNavigate()

  const missing: string[] = []
  if (!draft.venueArea) missing.push(t.needAddress)
  if (!draft.date) missing.push(t.needDate)
  // "Choose the district and add the area… to continue": only the first part starts with a capital.
  const hint = missing.length ? missing.map((m, i) => (i ? m.charAt(0).toLowerCase() : m.charAt(0).toUpperCase()) + m.slice(1)).join(t.and) + t.toContinue : undefined

  return (
    <div>
      <StepHeader step={2} title={t.title} lead={t.lead} />

      <SubHeading index="i." title={t.venueType} />
      <VenueStage value={draft.venueType} onChange={v => updateDraft({ venueType: v })} />
      {lang === 'ta' && <TempleBorder className="mt-4 opacity-70" />}

      <Ornament className="my-10 md:my-14" />

      <SubHeading index="ii." title={t.address} note={lang === 'ta' ? undefined : t.addressNote} />
      {/* Its own layer, so the area suggestions open over the fields below. */}
      <Reveal className="relative z-20 space-y-4">
        <AreaPicker />
      </Reveal>
      <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Reveal className="space-y-5">
          <Field
            label={`${draft.venueType === 'home' ? t.homeName : t.mahalName} · ${t.optional}`}
            value={draft.venueName}
            onChange={v => updateDraft({ venueName: v })}
            placeholder={draft.venueType === 'home' ? t.homeNamePh : t.mahalNamePh}
            icon={draft.venueType === 'home' ? 'home' : 'building'}
            maxLength={80}
          />
          <Field label={`${t.fullAddress} · ${t.optional}`} value={draft.venueAddress} onChange={v => updateDraft({ venueAddress: v })} placeholder={t.addressPh} icon="mapPin" rows={3} maxLength={240} />
        </Reveal>
        <Reveal delay={0.1}>
          <TravelCard />
        </Reveal>
      </div>

      <Ornament className="my-10 md:my-14" />

      <SubHeading index="iii." title={t.when} note={t.whenNote} />
      <DateTime />

      <StepNav back="/book/event" onNext={() => navigate('/book/package')} nextLabel={t.next} disabled={!!hint} hint={hint} />
    </div>
  )
}

// ─── Venue stage: glass toggle over a crossfading photo ──────────────────────

function VenueStage({ value, onChange }: { value: VenueType; onChange: (v: VenueType) => void }) {
  const lang = useLang()
  const t = useT(copy)
  const id = useId()
  const venue = VENUES.find(v => v.key === value) ?? VENUES[0]
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  const onKey = (e: KeyboardEvent) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
    e.preventDefault()
    const next = value === 'home' ? 'mahal' : 'home'
    onChange(next)
    refs.current[VENUES.findIndex(v => v.key === next)]?.focus()
  }

  return (
    <Reveal>
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[26px] bg-ink shadow-soft sm:aspect-[16/10] md:rounded-[32px]">
        {VENUES.map(v => (
          <motion.div
            key={v.key}
            className="absolute inset-0"
            initial={false}
            animate={{ opacity: v.key === value ? 1 : 0, scale: v.key === value ? 1 : 1.08 }}
            transition={{ duration: 1.1, ease: EASE }}
            aria-hidden={v.key !== value}
          >
            <LangImg pair={v.img} w={1200} sizes="(min-width: 1024px) 720px, 100vw" className="h-full w-full" />
          </motion.div>
        ))}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/5 to-ink/25" />

        {/* Info card */}
        <motion.div
          key={value + lang}
          initial={{ opacity: 0, y: 10, filter: 'blur(6px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.7, ease: EASE }}
          className="glass absolute left-3 top-3 max-w-[calc(100%-24px)] rounded-[22px] p-4 sm:left-5 sm:top-5 sm:max-w-[320px] sm:p-5"
        >
          {lang === 'ta' && <KolamCorner className="pointer-events-none absolute -right-1 -top-1 rotate-90 opacity-60" />}
          <p className="flex items-center gap-2 text-[11px] font-medium text-ink/55">
            <Icon name="users" size={13} className="text-ruby" />
            {value === 'home' ? t.homeCrowd : t.mahalCrowd}
          </p>
          <p className="t-3 mt-1.5 text-ink [overflow-wrap:anywhere]">{venue.name[lang]}</p>
          <p className="mt-1 text-[13px] leading-snug text-ink/60">{venue.note[lang]}</p>
          <p className="mt-3 text-[12.5px] font-semibold tabular-nums text-ruby">{venue.add ? `+${formatINR(venue.add)} · ${t.lightingKit}` : t.noSurcharge}</p>
        </motion.div>

        {/* Glass toggle */}
        <div className="absolute inset-x-0 bottom-4 flex justify-center px-3 sm:bottom-6">
          <div role="radiogroup" aria-label={t.venueTypeLabel} onKeyDown={onKey} className="glass-dark relative flex w-full max-w-[360px] rounded-full p-1.5">
            {VENUES.map((v, i) => {
              const active = v.key === value
              return (
                <button
                  key={v.key}
                  ref={el => {
                    refs.current[i] = el
                  }}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  tabIndex={active ? 0 : -1}
                  onClick={() => onChange(v.key)}
                  className={`relative z-10 flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-full px-3 text-[14px] font-medium transition-colors duration-300 cursor-pointer ${active ? 'theme-light text-ink' : 'text-white/75 hover:text-white'}`}
                >
                  {active && (
                    <motion.span
                      layoutId={`venue-thumb-${id}`}
                      className="absolute inset-0 -z-10 rounded-full bg-white/90 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_6px_20px_-6px_rgba(0,0,0,0.5)] backdrop-blur-xl"
                      transition={{ type: 'spring', stiffness: 400, damping: 36 }}
                    />
                  )}
                  <Icon name={v.key === 'home' ? 'home' : 'building'} size={17} className={`shrink-0 ${active ? 'text-ruby' : ''}`} />
                  <span className="truncate">{v.name[lang]}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </Reveal>
  )
}

// ─── Travel charge: flat, by the venue's district ────────────────────────────

function TravelCard() {
  const t = useT(copy)
  const lang = useLang()
  const district = useStore(s => s.draft.district)
  const fee = travelFee(district)

  return (
    <div className="glass-ruby-tint relative h-full overflow-hidden rounded-[26px] p-5 sm:p-6">
      <p className="min-w-0 text-[13px] font-medium leading-snug text-ink/70">
        {t.travelTitle}
        {district && <span className="block text-ink/45">{districtName(district, lang)}</span>}
      </p>
      <p className="mt-4 font-display text-[3rem] font-semibold leading-none tabular-nums text-ink">{!district ? '—' : fee ? formatINR(fee) : t.free}</p>
      <p className="mt-5 text-[13px] leading-snug text-ink/60">{!district ? t.pickDistrict : fee ? t.addedToQuote : t.noTravel}</p>
    </div>
  )
}

// ─── Date & time ─────────────────────────────────────────────────────────────


function DateTime() {
  const lang = useLang()
  const t = useT(copy)
  const draft = useStore(s => s.draft)
  const updateDraft = useStore(s => s.updateDraft)
  const min = earliestEventISO()
  const today = todayISO()
  const tentative = draft.dateCertainty === 'tentative'
  const days = draft.date ? Math.round((new Date(draft.date + 'T00:00:00').getTime() - new Date(today + 'T00:00:00').getTime()) / 864e5) : null
  const chosenMuhurtham = draft.date ? muhurthamOn(draft.date) : undefined
  const nextMuhurtham = nextMuhurthams(min, 1)[0]

  // A date saved before the lead time came in (or an old draft) is too soon now: ask again.
  useEffect(() => {
    if (draft.date && draft.date < min) updateDraft({ date: '' })
  }, [draft.date, min, updateDraft])

  return (
    <Reveal>
      <div className="rounded-[28px] border hairline bg-white/70 p-5 shadow-soft sm:p-7">
        <Segmented
          value={draft.dateCertainty}
          onChange={v => updateDraft({ dateCertainty: v })}
          options={[
            { value: 'exact', label: t.exact },
            { value: 'tentative', label: t.tentative },
          ]}
        />

        <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          <div className="flex flex-col">
            <p className="t-label mb-2 flex items-center gap-1 text-ink/55">
              <Icon name="calendar" size={14} className="text-ruby" />
              {tentative ? t.approxDate : t.date}
              <span className="text-ruby">*</span>
            </p>
            <DatePicker
              value={draft.date}
              onChange={d => updateDraft({ date: d && d < min ? min : d })}
              min={min}
              lang={lang}
              className="flex-1"
              mark={iso => (muhurthamOn(iso) ? { label: MUHURTHAM_LABEL[lang] } : undefined)}
              legend={t.muhurthamLegend}
              extraQuick={nextMuhurtham ? [{ label: t.nextMuhurtham, iso: nextMuhurtham.date }] : []}
            />
            <p className="mt-2 flex items-start gap-1.5 text-[12px] leading-snug text-ink/50">
              <Icon name="info" size={13} className="mt-px shrink-0 text-ruby" />
              {t.leadNote.replace('{d}', formatDate(min, lang, { day: 'numeric', month: 'long' }))}
            </p>
            <p className="mt-1.5 flex items-start gap-1.5 text-[12px] leading-snug text-ink/50">
              <span aria-hidden className="mt-[5px] inline-block h-[5px] w-[5px] shrink-0 rounded-full bg-gold" />
              {t.muhurthamNote}
            </p>
          </div>
          <div className="flex min-w-0 flex-col">
            <p className="t-label mb-2 flex flex-wrap items-center gap-1 text-ink/55">
              <Icon name="clock" size={14} className="text-ruby" />
              {t.time}
              <span className="ml-auto text-[11px] font-medium normal-case tracking-normal text-ink/40">{t.timeHint}</span>
            </p>
            <TimePicker value={draft.time} onChange={time => updateDraft({ time })} lang={lang} />
            <motion.div
              key={draft.date + draft.time + draft.dateCertainty + lang}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE }}
              className={`mt-4 flex flex-1 flex-col justify-center rounded-[22px] px-5 py-5 ${draft.date ? 'bg-gradient-to-br from-ruby-deep via-[#5c0c1a] to-ink text-white shadow-ruby' : 'border border-dashed border-ruby/25 text-ink/40'}`}
            >
              {draft.date ? (
                <>
                  <p className="t-label text-white/55">{tentative ? t.approxDate : t.date}</p>
                  <p className="mt-1.5 font-display text-[1.45rem] font-semibold leading-tight md:text-[1.6rem]">
                    {formatDate(draft.date, lang, { weekday: 'long', day: 'numeric', month: 'long' })}
                  </p>
                  <p className="mt-1 text-[14px] text-white/70">
                    {formatDate(draft.date, lang, { year: 'numeric' })}
                    {draft.time && <> · {new Date(`2000-01-01T${draft.time}:00`).toLocaleTimeString(lang === 'ta' ? 'ta-IN' : 'en-IN', { hour: 'numeric', minute: '2-digit' })}</>}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {days !== null && days >= 0 && <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-[12.5px] font-medium">{days === 0 ? t.today : `${days} ${t.daysAway}`}</p>}
                    {chosenMuhurtham && (
                      <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-gold-bright/20 px-3 py-1 text-[12.5px] font-medium text-gold-bright">
                        <span aria-hidden className="inline-block h-[5px] w-[5px] rounded-full bg-gold-bright" />
                        {MUHURTHAM_LABEL[lang]} · {muhurthamDetail(chosenMuhurtham, lang)}
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-center text-[13.5px]">{lang === 'ta' ? 'தேதியைத் தேர்ந்தெடுங்கள்' : 'Pick a date to see your booking day here'}</p>
              )}
            </motion.div>
          </div>
        </div>

        {tentative && <p className="mt-4 flex items-start gap-2 text-[13px] leading-relaxed text-ink/55"><Icon name="info" size={15} className="mt-0.5 text-ruby" />{t.tentativeHint}</p>}
      </div>
    </Reveal>
  )
}
