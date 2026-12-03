import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useLenis } from 'lenis/react'
import { AnimatePresence, motion } from 'motion/react'
import { Icon } from '../../components/Icon'
import { AnimatedINR, EASE, Sweep } from '../../components/motion'
import { Button, Field, LangImg, Modal, Select } from '../../components/ui'
import { CartBuilder } from '../../components/CartBuilder'
import { PackageAlbumNote } from '../../components/PackageAlbumNote'
import { InviteBuilder } from '../../components/InviteBuilder'
import { KOLAM_UNIT, KolamCorner, Ornament, Thoranam, VAASAL_KOLAM_UNITS, VaasalKolam } from '../../components/tamil'
import { LangToggle } from '../../components/layout/Nav'
import { formatDate, formatINR, useLang, useT, type Lang } from '../../lib/i18n'
import { useTitle, toast } from '../../lib/ui'
import { DISTRICTS, EVENTS, districtName, eventByKey, type DistrictKey, type EventKey } from '../../lib/data'
import { TIER_META, cartHours, cartTierName, presetName, setCartQty, tierCart, tierPitch, type Cart, type FixedTier } from '../../lib/catalogue'
import { PREMIUM_INVITE_ITEM, premiumUnlocked, splitCouple } from '../../lib/invite'
import { computeQuote } from '../../lib/pricing'
import { EMPTY_DRAFT, normalizePhone, usePrices, useStore, type Order } from '../../lib/store'
import { PageHeader, Panel, daysUntil, inDays, initials, relTime, waHref } from './kit'

const copy = {
  eyebrow: { en: 'Studio', ta: 'ஸ்டுடியோ' },
  title: { en: 'Showroom', ta: 'ஷோரூம்' },
  subtitle: { en: 'Build a quote with the family at the desk, then send it on WhatsApp or print it.', ta: 'குடும்பத்துடன் அமர்ந்து விலைப்பட்டியல் அமைத்து, WhatsApp-ல் அனுப்பலாம் அல்லது அச்சிடலாம்.' },
  quoteFor: { en: 'Quote for', ta: 'விலைப்பட்டியல்' },
  newFamily: { en: 'A new family', ta: 'புதிய குடும்பம்' },
  noDate: { en: 'Date to fix', ta: 'தேதி முடிவாகவில்லை' },
  recent: { en: 'Recent showroom quotes', ta: 'சமீபத்திய ஷோரூம் விலைப்பட்டியல்கள்' },
  recentSub: { en: 'Open one to print, take a payment or send it again', ta: 'அச்சிட, கட்டணம் பதிய அல்லது மீண்டும் அனுப்பத் திறக்கவும்' },
  customer: { en: 'Customer', ta: 'வாடிக்கையாளர்' },
  customerSub: { en: 'Start with the mobile number', ta: 'கைபேசி எண்ணில் தொடங்குங்கள்' },
  eventDetails: { en: 'Event details', ta: 'நிகழ்வு விவரம்' },
  name: { en: 'Name', ta: 'பெயர்' },
  mobile: { en: 'Mobile', ta: 'கைபேசி' },
  email: { en: 'Email (optional)', ta: 'மின்னஞ்சல் (விருப்பம்)' },
  event: { en: 'Event', ta: 'நிகழ்வு' },
  eventNote: { en: 'Changing the event loads its Silver package.', ta: 'நிகழ்வை மாற்றினால் அதன் சில்வர் தொகுப்பு ஏற்றப்படும்.' },
  date: { en: 'Date', ta: 'தேதி' },
  district: { en: 'District', ta: 'மாவட்டம்' },
  venue: { en: 'Venue name', ta: 'இடத்தின் பெயர்' },
  known: { en: 'This number already has', ta: 'இந்த எண்ணுக்கு ஏற்கனவே உள்ளது:' },
  knownLead: { en: 'This number is a lead:', ta: 'இந்த எண் ஒரு வாய்ப்பு:' },
  load: { en: 'Load', ta: 'ஏற்று' },
  packages: { en: 'Package', ta: 'தொகுப்பு' },
  packagesNote: { en: 'Tap a package to start from it, tap it again to build from scratch.', ta: 'ஒரு தொகுப்பைத் தட்டித் தொடங்குங்கள்; மீண்டும் தட்டினால் புதிதாக அமைக்கலாம்.' },
  popular: { en: 'Most chosen', ta: 'அதிகம் தேர்ந்தது' },
  options: { en: 'Options', ta: 'தேர்வுகள்' },
  optionsNote: { en: 'Add, remove or change anything; the total follows.', ta: 'எதையும் சேர்க்கலாம், நீக்கலாம்; மொத்தம் உடனே மாறும்.' },
  present: { en: 'Present', ta: 'காட்சி முறை' },
  exitPresent: { en: 'Exit present mode', ta: 'காட்சி முறையிலிருந்து வெளியேறு' },
  total: { en: 'Estimated total', ta: 'மொத்த விலை (தோராயமாக)' },
  hours: { en: 'hours', ta: 'மணி நேரம்' },
  save: { en: 'Save as quote', ta: 'விலைப்பட்டியலாகச் சேமி' },
  saved: { en: 'Quote saved', ta: 'விலைப்பட்டியல் சேமிக்கப்பட்டது' },
  need: { en: 'Name, a 10-digit mobile, event and district are needed to save.', ta: 'சேமிக்க பெயர், 10 இலக்கக் கைபேசி எண், நிகழ்வு, மாவட்டம் தேவை.' },
  sendWa: { en: 'Send on WhatsApp', ta: 'WhatsApp-ல் அனுப்பு' },
  print: { en: 'Print / PDF', ta: 'அச்சிடு / PDF' },
  newQuote: { en: 'New customer', ta: 'புதிய வாடிக்கையாளர்' },
  invite: { en: 'E-invite builder', ta: 'மின் அழைப்பிதழ்' },
  inviteSub: { en: 'The same builder the couple gets, filled from this card', ta: 'தம்பதிக்குக் கிடைக்கும் அதே வடிவமைப்பு, இந்த விவரங்களுடன்' },
  inviteOpen: { en: 'Open builder', ta: 'திற' },
  invitePremium: { en: 'Premium unlocked (in the cart)', ta: 'பிரீமியம் திறந்துள்ளது (பட்டியலில் உள்ளது)' },
  inviteFree: { en: 'Free designs; add the premium e-invite to unlock the rest', ta: 'இலவச வடிவங்கள்; மற்றவற்றுக்குப் பிரீமியம் மின் அழைப்பிதழைச் சேருங்கள்' },
  addPremium: { en: 'Add premium e-invite to the cart', ta: 'பிரீமியம் மின் அழைப்பிதழைப் பட்டியலில் சேருங்கள்' },
}

const TIERS: FixedTier[] = ['basic', 'standard', 'premium']
const BOOKABLE = EVENTS.filter(e => e.bookable !== false)

interface Customer {
  name: string
  contact: string
  email: string
  eventType: EventKey
  date: string
  district: DistrictKey
  venueName: string
}

const BLANK: Customer = { name: '', contact: '', email: '', eventType: 'wedding', date: '', district: 'madurai', venueName: '' }

const packageCart = (eventType: EventKey, tier: FixedTier = 'standard', hours?: number) => tierCart(eventByKey(eventType)!.tiers, tier, 1, hours)

/** The itemised quote in the customer's language, for the wa.me link. */
function quoteText(o: Order, lang: Lang): string {
  const ev = eventByKey(o.eventType)
  const first = o.client.name.split(/[ &]/)[0]
  const lines = o.quote.sections.filter(s => s.amount !== 0).map(s => `• ${s.name[lang]}: ${formatINR(s.amount)}`).join('\n')
  const label = o.quote.package?.label[lang] ?? cartTierName(o.cart)[lang]
  return lang === 'ta'
    ? `வணக்கம் ${first}! உங்கள் ${ev?.name.ta ?? ''}${o.date ? ` (${o.date})` : ''} விலைப்பட்டியல்:\n${label}\n${lines}\nமொத்தம்: ${formatINR(o.quote.total)}\nவிலைப்பட்டியல் ${o.invoiceId} · ${o.id}\n— The Treasure Capture Events`
    : `Vanakkam ${first}! Your quote for the ${ev?.name.en ?? ''}${o.date ? ` on ${o.date}` : ''}:\n${label}\n${lines}\nTotal: ${formatINR(o.quote.total)}\nQuote ${o.invoiceId} · Ref ${o.id}\n— The Treasure Capture Events`
}

/** Roman numeral section heading, the same rhythm as the public booking steps. */
function Step({ index, title, note, present }: { index: string; title: string; note?: string; present?: boolean }) {
  return (
    <div className="mb-5 flex flex-col gap-1.5">
      <div className="flex items-baseline gap-3">
        <span className="font-display text-sm italic text-ruby">{index}</span>
        <h2 className={present ? 't-2 text-ink' : 't-3 text-ink'}>{title}</h2>
      </div>
      {note && <p className="max-w-xl text-sm leading-relaxed text-ink/55">{note}</p>}
    </div>
  )
}

export default function Showroom() {
  const lang = useLang()
  const t = useT(copy)
  useTitle({ en: 'Admin · Showroom', ta: 'நிர்வாகம் · ஷோரூம்' })
  const prices = usePrices()
  const orders = useStore(s => s.orders)
  const leads = useStore(s => s.leads)
  const saveShowroomQuote = useStore(s => s.saveShowroomQuote)
  const [c, setC] = useState<Customer>(BLANK)
  const [cart, setCart] = useState<Cart>(() => packageCart(BLANK.eventType))
  const [present, setPresent] = useState(false)
  const [savedId, setSavedId] = useState<string | null>(null)
  const [inviteOpen, setInviteOpen] = useState(false)
  const lenis = useLenis()
  // Present mode is a full-screen layer on the tablet: lock the page behind it, Esc exits.
  useEffect(() => {
    if (!present) return
    lenis?.stop()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPresent(false)
    window.addEventListener('keydown', onKey)
    return () => {
      lenis?.start()
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [present, lenis])
  const set = <K extends keyof Customer>(k: K, v: Customer[K]) => {
    setC(x => ({ ...x, [k]: v }))
    setSavedId(null)
  }

  const ev = eventByKey(c.eventType)!
  const quote = computeQuote({ eventType: c.eventType, cart, distanceKm: 0 }, prices)
  const label = quote.package?.label ?? cartTierName(cart)
  const hours = cartHours(cart)
  const phone = normalizePhone(c.contact)
  const ready = !!c.name.trim() && phone.length === 10
  const saved = savedId ? orders.find(o => o.id === savedId) : undefined
  const recent = useMemo(() => orders.filter(o => o.source === 'showroom').slice(0, 8), [orders])
  const days = daysUntil(c.date)

  // Mobile is the key: an existing order or lead with this number can be loaded.
  const match = useMemo(() => {
    if (phone.length !== 10) return undefined
    const order = orders.find(o => normalizePhone(o.client.contact) === phone)
    if (order) return { order }
    const lead = leads.find(l => normalizePhone(l.contact) === phone)
    return lead ? { lead } : undefined
  }, [phone, orders, leads])
  const alreadyLoaded = match?.order ? match.order.client.name === c.name && match.order.eventType === c.eventType : match?.lead ? match.lead.name === c.name : true

  const loadMatch = () => {
    if (match?.order) {
      const o = match.order
      setC({ name: o.client.name, contact: o.client.contact, email: o.client.email ?? '', eventType: o.eventType, date: o.date, district: o.district, venueName: o.venueName })
      setCart(o.cart)
    } else if (match?.lead) {
      setC(x => ({ ...x, name: match.lead!.name }))
    }
  }

  const changeEvent = (key: EventKey) => {
    if (key === c.eventType) return
    set('eventType', key)
    setCart(packageCart(key, 'standard', cartHours(cart)))
  }

  const changeCart = (next: Cart) => {
    setCart(next)
    setSavedId(null)
  }

  const pick = (tier: FixedTier) =>
    changeCart(cart.tier === tier ? { ...cart, tier: 'custom', variant: undefined, album: undefined, items: {} } : packageCart(c.eventType, tier, cartHours(cart)))

  const save = async () => {
    if (!ready) return toast(t.need, 'ruby')
    const id = await saveShowroomQuote({
      ...EMPTY_DRAFT,
      name: c.name.trim(),
      contact: c.contact,
      email: c.email,
      eventType: c.eventType,
      district: c.district,
      date: c.date,
      venueName: c.venueName,
      cart,
      durationHours: cartHours(cart),
    })
    if (!id) return toast(t.need, 'ruby')
    setSavedId(id)
    toast(`${t.saved} · ${id}`, 'ruby')
  }

  const reset = () => {
    setC(BLANK)
    setCart(packageCart(BLANK.eventType))
    setSavedId(null)
  }

  // ─── Stage: the customer's quote as a dark hero, the way the public site opens a page ───

  const meta = [
    ev.name[lang],
    c.date ? formatDate(c.date, lang, { day: 'numeric', month: 'long', year: 'numeric' }) : t.noDate,
    districtName(c.district, lang),
    c.venueName.trim(),
  ].filter(Boolean)

  const stage = (corner?: ReactNode) => (
    <section className={`ambient-dark grain relative isolate overflow-hidden text-white ${present ? 'rounded-[30px]' : 'rounded-[28px]'}`}>
      {/* Event photo, fading into the dark from the left */}
      <div className="absolute inset-0 -z-10 md:left-[38%]">
        <LangImg pair={ev.img} w={1400} sizes="(min-width: 768px) 60vw, 100vw" className="absolute inset-0" dark priority />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/75 to-ink/30 md:bg-gradient-to-r md:from-ink md:via-ink/55 md:to-ink/5" />
      </div>
      {lang === 'ta' && present && <Thoranam className="absolute inset-x-0 top-0 h-[34px]" />}
      <div
        className={`relative flex flex-col gap-8 md:flex-row md:items-end md:justify-between ${present ? `px-6 sm:px-10 ${lang === 'ta' ? 'pt-28' : 'pt-20'}` : 'px-5 pt-6 sm:px-8 sm:pt-8'}`}
        style={{ paddingBottom: `calc(${KOLAM_UNIT} * ${VAASAL_KOLAM_UNITS + 0.8})` }}
      >
        <div className="min-w-0 max-w-xl">
          <p className="t-eyebrow flex items-center gap-2.5 text-white/60">
            <span className="h-px w-5 bg-ruby-bright" aria-hidden="true" />
            {t.quoteFor}
          </p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.h2
              key={c.name.trim() || '—'}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.35, ease: EASE }}
              className={`mt-3 break-words font-display font-medium ${c.name.trim() ? 'text-white' : 'italic text-white/45'} ${
                lang === 'ta' ? (present ? 'text-[34px] leading-[1.25] sm:text-[44px]' : 'text-[28px] leading-[1.3] sm:text-[34px]') : present ? 'text-[44px] leading-[1] tracking-[-0.015em] sm:text-[64px]' : 'text-[36px] leading-[1.02] tracking-[-0.015em] sm:text-[48px]'
              }`}
            >
              {c.name.trim() || t.newFamily}
            </motion.h2>
          </AnimatePresence>
          <p className={`mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-white/70 ${present ? 'text-[16px]' : 'text-[14px]'}`}>
            {meta.map((m, i) => (
              <span key={i} className="inline-flex items-center gap-2.5">
                {i > 0 && <span className="h-1 w-1 rotate-45 bg-ruby-bright" aria-hidden="true" />}
                {m}
              </span>
            ))}
          </p>
          {days !== null && days >= 0 && (
            <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[12px] font-medium text-white/80">
              <Icon name="calendar" size={13} />
              {inDays(days, lang)}
            </span>
          )}
        </div>
        <div className="shrink-0 md:text-right">
          <p className="t-label text-gold-bright">{label[lang]}</p>
          <p className={`mt-1 font-display leading-none ${present ? 'text-[52px] sm:text-[68px]' : 'text-[42px] sm:text-[52px]'}`}>
            <AnimatedINR value={quote.total} flash={false} />
          </p>
          <p className="mt-2 text-[12.5px] text-white/55">
            {t.total}
            {hours ? ` · ${hours} ${t.hours}` : ''}
          </p>
          {saved && (
            <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[12px] font-semibold text-white">
              <Icon name="check" size={13} strokeWidth={2.4} />
              {t.saved} · {saved.id}
            </span>
          )}
        </div>
      </div>
      <VaasalKolam className="pointer-events-none absolute inset-x-0 bottom-0" color="var(--color-ruby-bright)" opacity={0.32} draw />
      {corner}
    </section>
  )

  // ─── Event strip ───

  const eventStrip = (
    <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]">
      {BOOKABLE.map(e => {
        const active = e.key === c.eventType
        return (
          <button
            key={e.key}
            type="button"
            aria-pressed={active}
            onClick={() => changeEvent(e.key)}
            className={`group relative w-[148px] shrink-0 snap-start overflow-hidden rounded-[20px] border bg-white text-left transition-[border-color,box-shadow,transform] duration-500 cursor-pointer active:scale-[0.985] ${
              active ? 'border-ruby shadow-ruby' : 'border-ink/[0.08] shadow-soft hover:-translate-y-0.5 hover:border-ink/20'
            }`}
          >
            <div className="relative aspect-[4/3] w-full overflow-hidden">
              <LangImg pair={e.img} w={360} ratio={4 / 3} sizes="148px" className="absolute inset-0" imgClassName="transition-transform duration-[1.2s] ease-out group-hover:scale-[1.06]" />
              <div className={`absolute inset-0 transition-colors duration-500 ${active ? 'bg-ruby/10' : 'bg-transparent'}`} />
              {active && <Sweep trigger={e.key} />}
              <span
                className={`absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full transition-all duration-500 ${active ? 'scale-100 bg-ruby text-white' : 'glass scale-90 text-transparent'}`}
                aria-hidden="true"
              >
                <Icon name="check" size={13} strokeWidth={2.4} />
              </span>
            </div>
            <p className="px-3 py-2.5 font-display text-[1.02rem] font-semibold leading-tight text-ink [overflow-wrap:anywhere]">{e.name[lang]}</p>
          </button>
        )
      })}
    </div>
  )

  // ─── Packages: gold marks the chosen one, as on the public package step ───

  const packagesRow = (
    <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
      {TIERS.map(tier => {
        const active = cart.tier === tier
        const total = computeQuote({ eventType: c.eventType, cart: packageCart(c.eventType, tier), distanceKm: 0 }, prices).total
        return (
          <button
            key={tier}
            type="button"
            aria-pressed={active}
            onClick={() => pick(tier)}
            className={`group relative isolate flex h-full w-full flex-col overflow-hidden rounded-[22px] border text-left transition-[border-color,transform,box-shadow] duration-500 cursor-pointer active:scale-[0.99] ${present ? 'p-6' : 'p-4 sm:p-5'} ${
              active ? 'border-gold shadow-[0_14px_34px_-18px_rgba(161,118,30,0.7)]' : 'border-ink/[0.08] bg-white shadow-soft hover:-translate-y-0.5 hover:border-ink/20'
            }`}
          >
            {active && <motion.span layoutId={present ? 'sr-tier-present' : 'sr-tier'} className="absolute inset-0 -z-10 bg-gradient-to-b from-gold-soft to-card" transition={{ type: 'spring', stiffness: 360, damping: 34 }} />}
            {active && <Sweep trigger={`${c.eventType}-${tier}`} tone="rgba(201,162,39,0.35)" />}
            {lang === 'ta' && active && <KolamCorner className="pointer-events-none absolute bottom-0 right-0 rotate-180 opacity-70" />}
            <div className="flex min-h-6 items-start justify-between gap-2">
              {TIER_META[tier].popular ? (
                <span className="inline-flex min-w-0 items-center gap-1 rounded-full bg-ruby px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white">
                  <Icon name="star" size={10} strokeWidth={2.2} />
                  <span className="truncate">{t.popular}</span>
                </span>
              ) : (
                <span />
              )}
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-all duration-300 ${active ? 'border-gold bg-gold text-white' : 'border-ink/15 bg-white text-transparent'}`} aria-hidden="true">
                <Icon name="check" size={14} strokeWidth={2.4} />
              </span>
            </div>
            <p className="t-3 mt-2 truncate text-ink">{presetName(ev.tiers, tier)[lang]}</p>
            <p className={`mt-1 font-semibold tabular-nums ${present ? 'text-[20px]' : 'text-[17px]'} ${active ? 'text-gold-deep' : 'text-ruby'}`}>{formatINR(total)}</p>
            <p className={`mt-3 border-t pt-3 leading-snug text-ink/55 ${present ? 'text-[14.5px]' : 'text-[12.5px]'} ${active ? 'border-gold/25' : 'border-ink/[0.07]'}`}>{tierPitch(ev.tiers, tier)[lang]}</p>
          </button>
        )
      })}
    </div>
  )

  const builder = (
    <>
      <Step index="ii." title={t.packages} note={present ? undefined : t.packagesNote} present={present} />
      {packagesRow}
      <PackageAlbumNote className="mt-4" />
      <Ornament className="my-9 md:my-11" />
      <Step index="iii." title={t.options} note={t.optionsNote} present={present} />
      <CartBuilder cart={cart} spec={ev.tiers} onChange={changeCart} />
    </>
  )

  // ─── Total bar: stays in view while the options scroll ───

  const totalBar = (
    <div
      className={`ambient-dark grain sticky z-20 mt-8 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 overflow-hidden rounded-[22px] border border-white/10 px-5 py-4 text-white shadow-[0_20px_40px_-20px_rgba(104,2,28,0.7)] ${
        present ? 'bottom-[calc(12px+env(safe-area-inset-bottom))]' : 'bottom-[calc(76px+env(safe-area-inset-bottom))] md:bottom-4'
      }`}
    >
      <div className="relative min-w-0">
        <p className="truncate text-[12px] font-semibold text-gold-bright">{label[lang]}</p>
        <p className={`font-display leading-tight ${present ? 'text-[34px]' : 'text-[28px]'}`}>
          <AnimatedINR value={quote.total} flash={false} live={false} />
        </p>
      </div>
      {!present && (
        <div className="relative flex flex-wrap gap-2">
          {saved ? (
            <Button href={waHref(saved.client.contact, quoteText(saved, lang))} iconLeft="whatsapp">{t.sendWa}</Button>
          ) : (
            <Button onClick={save} iconLeft="receipt">{t.save}</Button>
          )}
        </div>
      )}
    </div>
  )

  return (
    <div>
      <PageHeader
        eyebrow={t.eyebrow}
        title={t.title}
        subtitle={t.subtitle}
        actions={
          <>
            <Button variant="outline" size="sm" iconLeft="plus" onClick={reset} className="flex-1 md:flex-none">{t.newQuote}</Button>
            <Button size="sm" iconLeft="maximize" onClick={() => setPresent(true)} className="flex-1 md:flex-none">{t.present}</Button>
          </>
        }
      />

      {stage()}

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start">
        <div className="space-y-5 lg:[@media(min-height:56rem)]:sticky lg:[@media(min-height:56rem)]:top-24">
          <Panel title={t.customer} subtitle={t.customerSub} icon="users" kolam>
            <div className="space-y-4">
              <Field label={t.mobile} value={c.contact} onChange={v => set('contact', v)} type="tel" inputMode="tel" icon="phone" required />
              <AnimatePresence initial={false}>
                {match && !alreadyLoaded && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.3, ease: EASE }} className="overflow-hidden">
                    <div className="flex items-center justify-between gap-3 rounded-2xl bg-ruby-soft px-4 py-3 text-[13px] text-ruby-deep">
                      <span className="min-w-0">
                        {match.order ? `${t.known} ${match.order.id} (${match.order.client.name})` : `${t.knownLead} ${match.lead!.name}`}
                      </span>
                      <Button size="sm" variant="ruby" onClick={loadMatch}>{t.load}</Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              <Field label={t.name} value={c.name} onChange={v => set('name', v)} required />
              <Field label={t.email} value={c.email} onChange={v => set('email', v)} type="email" inputMode="email" />
            </div>

            <p className="t-label mb-4 mt-7 flex items-center gap-3 text-ink/45">
              {t.eventDetails}
              <span className="h-px flex-1 bg-fg/10" aria-hidden="true" />
            </p>
            <div className="space-y-4">
              <Field label={t.date} value={c.date} onChange={v => set('date', v)} type="date" />
              <Select label={t.district} value={c.district} onChange={v => set('district', v as DistrictKey)} options={DISTRICTS.map(d => ({ value: d.key, label: d.name[lang] }))} required />
              <Field label={t.venue} value={c.venueName} onChange={v => set('venueName', v)} />
            </div>

            <AnimatePresence initial={false}>
              {saved && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.35, ease: EASE }} className="overflow-hidden">
                  <div className="mt-6 rounded-[20px] border border-gold/30 bg-gold-soft p-4">
                    <p className="flex items-center gap-2 text-[13.5px] font-semibold text-gold-deep">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gold text-white">
                        <Icon name="check" size={13} strokeWidth={2.4} />
                      </span>
                      {t.saved} · {saved.id}
                    </p>
                    <div className="mt-3 space-y-2">
                      <Button href={waHref(saved.client.contact, quoteText(saved, lang))} variant="ruby" full iconLeft="whatsapp">{t.sendWa}</Button>
                      <Button to={`/admin/billing/${saved.id}`} variant="outline" full iconLeft="receipt">{t.print}</Button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </Panel>

          {/* E-invite (roadmap 6.4): the same builder the couple gets, prefilled from this card */}
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="glass-ruby-tint group flex w-full items-center gap-4 rounded-[22px] p-4 text-left transition-transform duration-300 cursor-pointer hover:-translate-y-0.5 active:scale-[0.99]"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-ruby text-white shadow-ruby">
              <Icon name="mail" size={19} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-[1.15rem] font-semibold leading-tight text-ink">{t.invite}</span>
              <span className="mt-0.5 block text-[12.5px] leading-snug text-ink/55">{premiumUnlocked(cart.items) ? t.invitePremium : t.inviteFree}</span>
            </span>
            <Icon name="arrowRight" size={18} className="shrink-0 text-ruby transition-transform duration-300 group-hover:translate-x-0.5" />
          </button>
        </div>

        <div className="min-w-0">
          <Step index="i." title={t.event} note={t.eventNote} />
          {eventStrip}
          <Ornament className="my-9 md:my-11" />
          {builder}
          {totalBar}
        </div>
      </div>

      {recent.length > 0 && (
        <section className="mt-14">
          <Ornament className="mb-10" />
          <div className="mb-5 flex flex-col gap-1.5">
            <h2 className="t-3 text-ink">{t.recent}</h2>
            <p className="text-sm text-ink/55">{t.recentSub}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {recent.map(o => (
              <Link
                key={o.id}
                to={`/admin/billing/${o.id}`}
                className="group flex items-center gap-3 rounded-[20px] border hairline bg-white p-4 shadow-soft transition-[transform,border-color] duration-300 hover:-translate-y-0.5 hover:border-ink/20"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink font-display text-[16px] font-semibold text-white">{initials(o.client.name)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-ink">{o.client.name}</span>
                  <span className="block truncate text-[12px] text-ink/50">
                    {eventByKey(o.eventType)?.name[lang]} · {relTime(o.createdAt, lang)}
                  </span>
                  <span className="mt-0.5 block text-[13px] font-semibold tabular-nums text-ruby">{formatINR(o.quote.total)}</span>
                </span>
                <Icon name="arrowUpRight" size={16} className="shrink-0 text-ink/30 transition-colors group-hover:text-ruby" />
              </Link>
            ))}
          </div>
        </section>
      )}

      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} label={t.invite} className="p-5 sm:max-w-6xl sm:p-8">
        <h2 className="pr-12 font-display text-[26px] leading-tight text-ink">{t.invite}{c.name ? ` · ${c.name}` : ''}</h2>
        <p className="mb-6 mt-1 text-[13px] text-ink/55">{t.inviteSub}</p>
        <InviteBuilder
          key={phone}
          initial={{ brideEn: splitCouple(c.name)[0], groomEn: splitCouple(c.name)[1], date: c.date, venue: c.venueName, phone: c.contact, theme: premiumUnlocked(cart.items) ? 'lantern' : 'ivory' }}
          premium={premiumUnlocked(cart.items)}
          storageKey={phone.length === 10 ? `showroom:${phone}` : undefined}
          unlock={{ label: t.addPremium, onClick: () => changeCart(setCartQty(cart, PREMIUM_INVITE_ITEM, 1)) }}
        />
      </Modal>

      {/* Present mode: no admin chrome, the family's quote as a stage, bigger type and targets */}
      <AnimatePresence>
        {present && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: EASE }}
            data-lenis-prevent
            className="fixed inset-0 z-[80] h-[100dvh] overflow-y-auto overscroll-contain bg-mist text-[17px]"
            role="dialog"
            aria-modal="true"
            aria-label={t.present}
          >
            <div className="mx-auto max-w-5xl pb-[calc(env(safe-area-inset-bottom)+24px)] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[calc(env(safe-area-inset-top)+16px)] sm:px-8">
              {stage(
                <div className={`absolute right-4 flex items-center gap-2 sm:right-6 ${lang === 'ta' ? 'top-12' : 'top-4 sm:top-6'}`}>
                  <LangToggle dark />
                  <button type="button" onClick={() => setPresent(false)} aria-label={t.exitPresent} className="btn-dark flex h-12 w-12 items-center justify-center rounded-full cursor-pointer">
                    <Icon name="x" size={20} />
                  </button>
                </div>,
              )}
              <div className="mt-10">
                {builder}
                {totalBar}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
