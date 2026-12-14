import { useEffect, useMemo, useState } from 'react'
import { Icon, type IconName } from '../components/Icon'
import { Button, Container, Eyebrow, SectionHeading } from '../components/ui'
import { Reveal, RevealText, Stagger, StaggerItem } from '../components/motion'
import { InkText, ThreadRule } from '../components/lens'
import { useEntry } from '../components/entrances'
import { motion } from 'motion/react'
import { InviteBuilder } from '../components/InviteBuilder'
import { ThemeThumb } from './invite/Invite'
import { formatINR, useLang, useT, type Bi, siteCopy } from '../lib/i18n'
import { BIRTHDAY_THEMES, FREE_THEMES, PREMIUM_INVITE_ITEM, PREMIUM_THEMES, THEME_META, birthdaySample, decodeInvite, inviteToDraft, invitePath, isPremium, type Invite, type InviteDraft, type InviteTheme } from '../lib/invite'
import { CINEMATIC_META, type CinematicTheme } from './invite/cinematic/types'
import { inviteUnlocked, saveInviteUnlock } from '../lib/inviteUnlock'
import { usePrices, useStore } from '../lib/store'
import { toast, useDarkHero, useSeo, useTitle } from '../lib/ui'

/*
 * E-invitations as their own product: anyone can make and share one, with no
 * booking. Free designs are open to all. Paid designs are previewed freely and
 * shared once the customer has paid the studio and entered their unlock code
 * (src/lib/inviteUnlock.ts). The builder is the same one the dashboard uses.
 */

const copy = siteCopy({ scope: 'invitations', page: 'Invitations', section: 'Invitations page', route: '/invitations' }, {
  eyebrow: { en: 'E-invitations · free to make', ta: 'மின் அழைப்பிதழ் · இலவசம்' },
  title: { en: 'An invitation that\nopens like the day itself', ta: 'அந்த நாளைப் போலவே\nதிறக்கும் அழைப்பிதழ்' },
  lead: {
    en: 'Doors swing open, the names write themselves, and your guests get the date, the map and a WhatsApp reply in one link. Make yours in five minutes, in Tamil and English.',
    ta: 'தேதி, வரைபடம், வாட்ஸ்அப் பதில் எல்லாம் ஒரே இணைப்பில். ஐந்து நிமிடத்தில் உருவாக்குங்கள்.',
  },
  make: { en: 'Make your invitation', ta: 'உருவாக்குங்கள்' },
  sample: { en: 'Open a sample', ta: 'மாதிரி பார்க்க' },

  faithEyebrow: { en: 'Temple · Church · Mosque', ta: 'கோயில் · தேவாலயம் · பள்ளிவாசல்' },
  faithTitle: { en: 'An opening for\nevery wedding', ta: 'ஒவ்வொரு திருமணத்திற்கும்\nஒரு திறப்பு' },
  faithLead: { en: 'Three animated invitations: tap, and the doors open into a page your guests scroll through.', ta: 'மூன்று அசையும் அழைப்பிதழ்கள்: தொட்டதும் கதவுகள் திறந்து, விருந்தினர் உருட்டிப் பார்க்கும் பக்கம் வரும்.' },
  open: { en: 'Open the sample', ta: 'மாதிரியைத் திறக்க' },
  open3d: { en: 'Open 3D invitation', ta: '3D அழைப்பிதழைத் திறக்க' },
  cinematicEyebrow: { en: '3D Cinematic Collection', ta: '3D சினிமா அழைப்பிதழ் தொகுப்பு' },
  cinematicTitle: { en: 'Interactive 3D invitations &\nwedding films', ta: 'முப்பரிமாண அசைவு & திருமணத்\nதிரைப்பட அழைப்பிதழ்கள்' },
  cinematicLead: {
    en: 'Real-time 3D WebGL experiences paired with bilingual English & Tamil typography, maps and WhatsApp RSVP.',
    ta: 'தமிழ் மற்றும் ஆங்கில எழுத்துக்கள், வரைபடம் மற்றும் வாட்ஸ்அப் பதிலுடன் கூடிய நேரடி 3D அனுபவங்கள்.',
  },
  getEyebrow: { en: 'What your guests get', ta: 'விருந்தினருக்குக் கிடைப்பவை' },
  getTitle: { en: 'One link does the work\nof ten phone calls', ta: 'பத்து அழைப்புகளின் வேலையை\nஒரே இணைப்பு செய்யும்' },

  bdayEyebrow: { en: 'Birthdays · first to eightieth', ta: 'பிறந்தநாள்' },
  bdayTitle: { en: 'A party invite\nfor every age', ta: 'ஒவ்வொரு வயதுக்கும்\nஓர் அழைப்பிதழ்' },
  bdayLead: {
    en: 'One name, the age and the hosts. Two are free; each opens its own way and plays “Happy Birthday” on a music box (the Manivizha plays a raga).',
    ta: 'பெயர், வயது, அழைப்பவர்கள் போதும். இரண்டு இலவசம்; ஒவ்வொன்றும் இசையுடன் திறக்கும்.',
  },
  bdayUse: { en: 'Use this design', ta: 'இதைத் தேர்ந்தெடு' },
  freeTag: { en: 'Free', ta: 'இலவசம்' },
  premiumTag: { en: 'Premium', ta: 'பிரீமியம்' },

  tiersEyebrow: { en: 'Two ways to make one', ta: 'இரண்டு வழிகள்' },
  tiersTitle: { en: 'Free to share.\nPaid when you want more.', ta: 'பகிர இலவசம்.\nகூடுதலுக்குக் கட்டணம்.' },
  freeName: { en: 'Free', ta: 'இலவசம்' },
  freePrice: { en: '₹0, always', ta: '₹0, எப்போதும்' },
  paidName: { en: 'Premium', ta: 'பிரீமியம்' },
  paidOnce: { en: 'once, for one invitation', ta: 'ஒரு அழைப்பிதழுக்கு' },
  howPay: {
    en: 'Message us on WhatsApp and pay by UPI. We send a code for your phone number, and the premium designs open here.',
    ta: 'வாட்ஸ்அப்பில் கேட்டு UPI-இல் செலுத்துங்கள். குறியீடு அனுப்புவோம்; பிரீமியம் இங்கே திறக்கும்.',
  },
  askPaid: { en: 'Ask for premium on WhatsApp', ta: 'வாட்ஸ்அப்பில் கேளுங்கள்' },
  haveCode: { en: 'Already paid? Enter your code', ta: 'செலுத்திவிட்டீர்களா? குறியீட்டை இடுங்கள்' },
  phone: { en: 'Your phone number', ta: 'உங்கள் கைபேசி எண்' },
  code: { en: 'Unlock code', ta: 'திறப்புக் குறியீடு' },
  unlock: { en: 'Unlock premium designs', ta: 'திறக்க' },
  unlocked: { en: 'Premium designs are open on this device', ta: 'பிரீமியம் திறந்துள்ளது' },
  badCode: { en: 'That code does not match this phone number. Check both and try again.', ta: 'குறியீடு இந்த எண்ணுடன் பொருந்தவில்லை. சரிபார்த்து மீண்டும் முயலுங்கள்.' },

  buildEyebrow: { en: 'Make yours', ta: 'உருவாக்குங்கள்' },
  buildTitle: { en: 'Pick a design, fill in the day,\nshare the link', ta: 'வடிவம், விவரம்,\nபகிர்வு' },
  buildLead: {
    en: 'Nothing to install and no account. Your draft stays on this device until you share it.',
    ta: 'செயலியும் கணக்கும் வேண்டாம். வரைவு உங்கள் கருவியிலேயே இருக்கும்.',
  },

  shootTitle: { en: 'Want the day photographed too?', ta: 'படப்பிடிப்பும் வேண்டுமா?' },
  shootLead: { en: 'Book the shoot and your invitation starts filled in with your names, date and venue.', ta: 'முன்பதிவு செய்தால், பெயர், தேதி, மண்டபம் தானாக நிரம்பும்.' },
  shootCta: { en: 'See packages and book', ta: 'முன்பதிவு' },
})

const GETS: { icon: IconName; title: Bi; body: Bi }[] = [
  { icon: 'clock', title: { en: 'A countdown to the muhurtham', ta: 'முகூர்த்த நேரக் கணக்கு' }, body: { en: 'Days, hours and minutes, with a scratch card that reveals the date.', ta: 'நாள், மணி, நிமிடம்; சுரண்டினால் தேதி தெரியும்.' } },
  { icon: 'mapPin', title: { en: 'The venue, pinned', ta: 'மண்டபம், வரைபடத்தில்' }, body: { en: 'A map, directions from where they are, and a QR for the driver.', ta: 'வரைபடம், வழி, ஓட்டுநருக்கு QR.' } },
  { icon: 'whatsapp', title: { en: 'RSVP on WhatsApp', ta: 'வாட்ஸ்அப்பில் வருகை பதில்' }, body: { en: 'One tap opens WhatsApp with their reply, sent straight to you.', ta: 'ஒரு தட்டலில் பதில் நேராக உங்களுக்கு.' } },
  { icon: 'calendar', title: { en: 'Every function, in order', ta: 'எல்லா நிகழ்வுகளும், வரிசையாக' }, body: { en: 'Nichayathartham, nalangu, muhurtham, reception: each with its time.', ta: 'நிச்சயதார்த்தம் முதல் வரவேற்பு வரை, நேரத்துடன்.' } },
]

const FREE_POINTS: Bi[] = [
  { en: `${FREE_THEMES.length} designs, each with its own opening`, ta: `${FREE_THEMES.length} வடிவங்கள், ஒவ்வொன்றுக்கும் தனித் திறப்பு` },
  { en: 'Ten background colourways', ta: 'பத்து பின்னணி நிறங்கள்' },
  { en: 'Share the link, download the card as a picture', ta: 'இணைப்பாகப் பகிரலாம், படமாகவும் சேமிக்கலாம்' },
  { en: 'Tamil and English, guests choose', ta: 'தமிழ், ஆங்கிலம் இரண்டும்' },
]
const PAID_POINTS: Bi[] = [
  { en: `${PREMIUM_THEMES.length} more designs: silk curtains, temple doors, lotus gates`, ta: `மேலும் ${PREMIUM_THEMES.length} வடிவங்கள்: பட்டுத் திரைகள், கோயில் கதவுகள், தாமரை வாயில்கள்` },
  { en: 'Your caricature as the hero of the invite', ta: 'உங்கள் கார்ட்டூன் ஓவியம்' },
  { en: 'Everything in Free', ta: 'இலவசத்தில் உள்ள அனைத்தும்' },
]

const HERO_THEMES: InviteTheme[] = ['kovil', 'bloom', 'palace']

/** Who each birthday design is for, shown on its card. */
const BIRTHDAY_FOR: Record<(typeof BIRTHDAY_THEMES)[number], Bi> = {
  thottil: { en: 'First birthday', ta: 'முதல் பிறந்தநாள்' },
  balloons: { en: 'Kids’ party', ta: 'குழந்தைகள் விழா' },
  neon: { en: 'Teens & grown-ups', ta: 'இளைஞர், பெரியோர்' },
  manivizha: { en: '60th · 70th · 80th', ta: '60 · 70 · 80' },
}

/** The three animated scroll invitations, one for each faith, with the invocation that goes with it. */
const FAITHS: { theme: InviteTheme; tradition: Invite['tradition']; place: Bi; venue: string }[] = [
  { theme: 'lamp', tradition: 'hindu', place: { en: 'Temple', ta: 'கோயில்' }, venue: 'Sri Meenakshi Mahal' },
  { theme: 'chapel', tradition: 'christian', place: { en: 'Church', ta: 'தேவாலயம்' }, venue: "St. Mary's Cathedral" },
  { theme: 'jaali', tradition: 'muslim', place: { en: 'Mosque', ta: 'பள்ளிவாசல்' }, venue: 'Kazimar Big Mosque Hall' },
]

const CINEMATIC_COLLECTIONS: {
  id: string
  badge: Bi
  title: Bi
  lead: Bi
  themes: readonly CinematicTheme[]
}[] = [
  {
    id: 'films',
    badge: { en: 'Autoplay Film', ta: 'தானியங்கி படம்' },
    title: { en: 'Autoplay Wedding Films', ta: 'தானியங்கி திருமணத் திரைப்படங்கள்' },
    lead: {
      en: 'Self-playing cinema sequences rendered live in WebGL — jasmine dawns, peacock gardens, sacred lamps and full-moon nights.',
      ta: 'மல்லிகை விடியல், மயில் தோட்டம், குத்துவிளக்கு மற்றும் நிலவொளி கொண்ட தானியங்கி 3D படங்கள்.',
    },
    themes: ['malligai', 'mayil', 'vilakku', 'nilavu'],
  },
  {
    id: 'v2',
    badge: { en: '3-second 3D', ta: '3 விநாடி 3D' },
    title: { en: 'Signature 3D Moments', ta: 'சிறப்பு 3D தருணங்கள்' },
    lead: {
      en: 'One luminous moment each, three seconds long: silk lifting off a card, golden-hour light through an arch, a bud in bloom, brass rings locking into the stars, copper plates fanning open.',
      ta: 'ஒவ்வொன்றும் மூன்று விநாடி ஒளிமிகு தருணம்: விலகும் பட்டு, வளைவு வழி மாலை ஒளி, மலரும் மொட்டு, நட்சத்திர வளையங்கள், விரியும் செப்பேடுகள்.',
    },
    themes: ['aura', 'solenne', 'petalia', 'celeste', 'thamira'],
  },
  {
    id: 'journeys',
    badge: { en: 'Story Journey 3D', ta: 'கதைப் பயணம் 3D' },
    title: { en: 'Scroll-Driven Story Journeys', ta: 'கதை வழி நகரும் 3D பயணங்கள்' },
    lead: {
      en: 'Extended atmospheric journeys traveling through temple gateways, chapels, courtyards, lenses and stained-glass ateliers.',
      ta: 'கோயில் வாயில், தேவாலயம், நிக்காஹ் மண்டபம், கேமரா லென்ஸ் வழி விரியும் கதைப் பயணங்கள்.',
    },
    themes: ['madurai', 'covenant', 'nikah', 'lens', 'windowmaker', 'aperture'],
  },
  {
    id: 'vignettes',
    badge: { en: 'Interactive Ritual', ta: 'சடங்கு 3D' },
    title: { en: 'Vignettes & Interactive Ritual Scenes', ta: 'சிறு சடங்கு & தொடுதல் 3D காட்சிகள்' },
    lead: {
      en: 'Short 3D scenes from a Tamil wedding: the three knots, the ring box, the seer plate, the sealed letter, glass bangles, the toran at the door, an instant print, the pallanguzhi board and the rosewater welcome.',
      ta: 'தமிழ்த் திருமணத்தின் சிறு 3D காட்சிகள்: மூன்று முடிச்சு, மோதிரப் பெட்டி, சீர்த் தட்டு, முத்திரை மடல், கண்ணாடி வளையல், வாசல் தோரணம், உடனடிப் புகைப்படம், பல்லாங்குழி, பன்னீர் வரவேற்பு.',
    },
    themes: ['mangalyam', 'mothiram', 'thaambulam', 'madal', 'valayal', 'thoranam', 'padam', 'pallanguzhi', 'panneer'],
  },
]

export default function Invitations() {
  useTitle({ en: 'E-invitations', ta: 'மின் அழைப்பிதழ்' })
  useSeo({
    en: 'Make a free Tamil wedding or birthday e-invitation in five minutes: opening animation, countdown, venue map and WhatsApp RSVP in one link. Premium designs with a caricature.',
    ta: 'ஐந்து நிமிடத்தில் இலவசத் தமிழ்த் திருமண, பிறந்தநாள் மின் அழைப்பிதழ்: திறக்கும் அசைவு, நேரக் கணக்கு, மண்டப வரைபடம், வாட்ஸ்அப் வருகை பதில் எல்லாம் ஒரே இணைப்பில்.',
  })
  useDarkHero()
  const t = useT(copy)
  const lang = useLang()
  const prices = usePrices()
  const price = prices[PREMIUM_INVITE_ITEM as keyof typeof prices]
  const wa = useStore(s => s.cms.studio.whatsapp).replace(/\D/g, '')
  const [premium, setPremium] = useState(false)
  const { delay, reduce } = useEntry()
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [bad, setBad] = useState(false)
  // The builder reads the browser (saved draft, page address), so it mounts after the static page.
  const [mounted, setMounted] = useState(false)
  // A design picked from the birthday cards (or `?occasion=birthday`) goes straight into the builder.
  const [pick, setPick] = useState<{ theme: InviteTheme; at: number } | undefined>()
  // `?from=<invite>` (the enquiry screen, or "Edit" on an invite) opens the builder on a copy of that invite.
  const [from, setFrom] = useState<{ draft: InviteDraft; key: string } | null>(null)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const payload = params.get('from')
    const linked = payload ? decodeInvite(payload) : null
    if (linked) setFrom({ draft: inviteToDraft(linked), key: `link-${hashOf(payload!)}` })
    setMounted(true)
    setPremium(inviteUnlocked())
    if (!linked && params.get('occasion') === 'birthday') setPick({ theme: 'balloons', at: Date.now() })
    // The builder mounts on this render; scroll to it once it has laid out.
    if (linked || window.location.hash === '#make') window.setTimeout(() => document.getElementById('make')?.scrollIntoView({ block: 'start' }), 60)
  }, [])
  const chooseDesign = (theme: InviteTheme) => {
    setPick({ theme, at: Date.now() })
    document.getElementById('make')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const ask = `https://wa.me/${wa}?text=${encodeURIComponent('Hi! I would like the premium e-invitation. Please send me the payment details.')}`
  // A filled-in invite two months out, so "Open a sample" shows a live countdown.
  const sample = useMemo(() => {
    const invite: Invite = {
      en: ['Nila', 'Vikram'], ta: ['நிலா', 'விக்ரம்'],
      date: new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10), time: '07:30',
      venue: 'Sri Meenakshi Mahal', address: 'Madurai', lat: 9.9195, lng: 78.1193,
      theme: 'bloom', tradition: 'hindu', layout: 'story',
      events: [
        { name: 'Nichayathartham', date: new Date(Date.now() + 58 * 864e5).toISOString().slice(0, 10), time: '10:00' },
        { name: 'Nalangu', date: new Date(Date.now() + 59 * 864e5).toISOString().slice(0, 10), time: '16:00' },
        { name: 'Reception', date: new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10), time: '19:00' },
      ],
    }
    return invitePath(invite)
  }, [])
  const faithSamples = useMemo(() => FAITHS.map(f => invitePath({
    en: ['Nila', 'Vikram'], ta: ['நிலா', 'விக்ரம்'],
    date: new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10), time: '10:30',
    venue: f.venue, address: 'Madurai', lat: 9.9195, lng: 78.1193,
    theme: f.theme, tradition: f.tradition, layout: 'story',
  })), [])

  const birthdaySamples = useMemo(() => BIRTHDAY_THEMES.map(k => invitePath(birthdaySample(k, new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10)))), [])

  const tryUnlock = () => {
    if (saveInviteUnlock(phone, code)) {
      setPremium(true)
      setBad(false)
      toast(t.unlocked)
    } else setBad(true)
  }

  return (
    <>
      <section className="relative isolate overflow-hidden bg-ink text-white">
        <div className="ambient-dark absolute inset-0 -z-10" />
        <Container wide className="grid items-center gap-12 pb-16 pt-36 md:grid-cols-[1.1fr_0.9fr] md:pb-28 md:pt-48">
          <div>
            <Reveal><Eyebrow dark>{t.eyebrow}</Eyebrow></Reveal>
            <InkText as="h1" immediate delay={delay + 0.1} text={t.title} className="t-1 mt-6 text-white" />
            <ThreadRule immediate delay={delay + 0.8} className="mt-5" />
            <Reveal delay={0.35}><p className="t-lead mt-6 max-w-xl text-white/70">{t.lead}</p></Reveal>
            <Reveal delay={0.5} className="mt-9 flex flex-wrap items-center gap-3">
              <Button href="#make" size="lg" icon="arrowRight">{t.make}</Button>
              <Button href={sample} variant="outline-light" size="md">{t.sample}</Button>
            </Reveal>
          </div>
          {/* Three designs fanned like cards in a hand; the middle one sits highest. */}
          {/* Dealt like a hand: the cards slide off one stack and fan out, the middle one last and highest. */}
          <div className="relative mx-auto flex w-full max-w-md items-end justify-center">
            {HERO_THEMES.map((k, i) => (
              <motion.div
                key={k}
                className="relative w-[36%] shrink-0 overflow-hidden rounded-[18px] shadow-[0_30px_60px_-24px_rgba(0,0,0,0.7)] ring-1 ring-white/15"
                style={{ marginInline: '-3%', zIndex: i === 1 ? 2 : 1 }}
                initial={reduce ? { opacity: 0, rotate: (i - 1) * 7, y: i === 1 ? -18 : 6 } : { opacity: 0, rotate: 0, x: `${(1 - i) * 94}%`, y: 120, scale: 0.9 }}
                animate={{ opacity: 1, rotate: (i - 1) * 7, x: '0%', y: i === 1 ? -18 : 6, scale: 1 }}
                transition={reduce ? { duration: 0.5 } : { delay: delay + 0.35 + [0, 0.32, 0.16][i], type: 'spring', stiffness: 80, damping: 15, opacity: { delay: delay + 0.3 + [0, 0.32, 0.16][i], duration: 0.3 } }}
              >
                <ThemeThumb theme={k} initials="N & V" className="aspect-[9/16] w-full" />
                <span className="sr-only">{THEME_META[k].name[lang]}</span>
              </motion.div>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-20 md:py-32">
        <Container wide>
          <SectionHeading eyebrow={t.getEyebrow} title={t.getTitle} size="t-2" />
          <Stagger className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4" gap={0.06}>
            {GETS.map(g => (
              <StaggerItem key={g.icon}>
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ruby-soft text-ruby"><Icon name={g.icon} size={19} /></span>
                <h3 className="mt-5 text-[17px] font-semibold leading-snug text-ink">{g.title[lang]}</h3>
                <p className="mt-2 text-[14.5px] leading-relaxed text-ink/60">{g.body[lang]}</p>
              </StaggerItem>
            ))}
          </Stagger>
        </Container>
      </section>

      <section className="pb-4 pt-20 md:pt-32">
        <Container wide>
          <SectionHeading eyebrow={t.faithEyebrow} title={t.faithTitle} lead={t.faithLead} size="t-2" />
          <Stagger className="mt-12 grid gap-5 sm:grid-cols-3" gap={0.08}>
            {FAITHS.map((f, i) => (
              <StaggerItem key={f.theme}>
                <a href={faithSamples[i]} className="group block">
                  <div className="relative overflow-hidden rounded-[22px] ring-1 ring-ink/10 transition duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1.5 group-hover:shadow-[0_30px_60px_-30px_rgba(0,0,0,0.55)]">
                    <ThemeThumb theme={f.theme} initials="N & V" className="aspect-[9/14] w-full transition duration-700 group-hover:scale-[1.03]" />
                    <span className="t-label absolute left-3 top-3 whitespace-nowrap rounded-full bg-black/55 px-3 py-1 text-white backdrop-blur-md">{f.place[lang]}</span>
                  </div>
                  <p className="mt-4 text-[17px] font-semibold text-ink">{THEME_META[f.theme].name[lang]}</p>
                  <p className="mt-1 text-[14px] leading-relaxed text-ink/60">{THEME_META[f.theme].blurb[lang]}</p>
                  <span className="mt-3 inline-flex items-center gap-1.5 whitespace-nowrap text-[14px] font-semibold text-ruby">{t.open}<Icon name="arrowRight" size={15} className="transition-transform duration-300 group-hover:translate-x-1" /></span>
                </a>
              </StaggerItem>
            ))}
          </Stagger>
        </Container>
      </section>

      <section id="cinematic-collections" className="scroll-mt-24 py-20 md:py-28">
        <Container wide>
          <SectionHeading
            eyebrow={t.cinematicEyebrow}
            title={t.cinematicTitle}
            lead={t.cinematicLead}
            size="t-2"
          />
          <div className="mt-14 space-y-16">
            {CINEMATIC_COLLECTIONS.map(group => (
              <div key={group.id}>
                <div className="mb-6 flex flex-col justify-between gap-2 border-b border-ink/10 pb-4 sm:flex-row sm:items-end">
                  <div>
                    <h3 className="font-display text-2xl text-ink md:text-3xl">{group.title[lang]}</h3>
                    <p className="mt-1.5 max-w-2xl text-[14.5px] leading-relaxed text-ink/60">{group.lead[lang]}</p>
                  </div>
                  <span className="t-label shrink-0 rounded-full bg-ruby-soft px-3 py-1 text-ruby">
                    {group.themes.length} {group.badge[lang]}
                  </span>
                </div>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {group.themes.map(themeId => (
                    <a key={themeId} href={`/i/${themeId}`} className="group block">
                      <div className="relative overflow-hidden rounded-[22px] ring-1 ring-ink/10 transition duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1.5 group-hover:shadow-[0_30px_60px_-30px_rgba(0,0,0,0.55)]">
                        <ThemeThumb theme={themeId} initials="N & V" className="aspect-[9/13] w-full transition duration-700 group-hover:scale-[1.03]" />
                        <span className="t-label absolute left-3 top-3 rounded-full bg-black/55 px-3 py-1 text-white backdrop-blur-md">
                          {group.badge[lang]}
                        </span>
                      </div>
                      <p className="mt-3.5 text-[16px] font-semibold text-ink">{CINEMATIC_META[themeId].name[lang]}</p>
                      <p className="mt-1 text-[13.5px] leading-relaxed text-ink/60">{CINEMATIC_META[themeId].blurb[lang]}</p>
                      <span className="mt-2.5 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-ruby">
                        {t.open3d}
                        <Icon name="arrowRight" size={14} className="transition-transform duration-300 group-hover:translate-x-1" />
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="pb-4 pt-20 md:pt-32">
        <Container wide>
          <SectionHeading eyebrow={t.bdayEyebrow} title={t.bdayTitle} lead={t.bdayLead} size="t-2" />
          <Stagger className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-5" gap={0.08}>
            {BIRTHDAY_THEMES.map((k, i) => (
              <StaggerItem key={k}>
                <a href={birthdaySamples[i]} className="group block">
                  <div className="relative overflow-hidden rounded-[22px] ring-1 ring-ink/10 transition duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1.5 group-hover:shadow-[0_30px_60px_-30px_rgba(0,0,0,0.55)]">
                    <ThemeThumb theme={k} initials="K" className="aspect-[9/14] w-full transition duration-700 group-hover:scale-[1.03]" />
                    <span className="t-label absolute left-3 top-3 whitespace-nowrap rounded-full bg-black/55 px-3 py-1 text-white backdrop-blur-md">{BIRTHDAY_FOR[k][lang]}</span>
                    <span className="t-label absolute right-3 top-3 flex items-center gap-1 whitespace-nowrap theme-light rounded-full bg-white/90 px-2.5 py-1 text-[#1c1a18]">
                      {isPremium(k) && <Icon name="gem" size={11} />}{isPremium(k) ? t.premiumTag : t.freeTag}
                    </span>
                  </div>
                  <p className="mt-4 text-[17px] font-semibold text-ink">{THEME_META[k].name[lang]}</p>
                  <p className="mt-1 text-[14px] leading-relaxed text-ink/60">{THEME_META[k].blurb[lang]}</p>
                  <span className="mt-3 inline-flex items-center gap-1.5 whitespace-nowrap text-[14px] font-semibold text-ruby">{t.open}<Icon name="arrowRight" size={15} className="transition-transform duration-300 group-hover:translate-x-1" /></span>
                </a>
                <button type="button" onClick={() => chooseDesign(k)} className="mt-2 inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-md border border-ink/20 px-4 text-[13.5px] font-semibold text-ink transition-colors duration-200 hover:border-ink/60 active:translate-y-px cursor-pointer">
                  <Icon name="sparkle" size={14} />{t.bdayUse}
                </button>
              </StaggerItem>
            ))}
          </Stagger>
        </Container>
      </section>

      <section className="bg-mist py-20 md:py-32">
        <Container wide>
          <SectionHeading eyebrow={t.tiersEyebrow} title={t.tiersTitle} size="t-2" />
          <div className="mt-12 grid gap-5 lg:grid-cols-2">
            <Reveal className="rounded-[28px] border border-ink/10 bg-white p-7 md:p-10">
              <p className="t-label text-ink/50">{t.freeName}</p>
              <p className="mt-3 font-display text-4xl text-ink md:text-5xl">{t.freePrice}</p>
              <ul className="mt-7 space-y-3">
                {FREE_POINTS.map(p => (
                  <li key={p.en} className="flex gap-3 text-[15px] leading-relaxed text-ink/75"><Icon name="check" size={17} className="mt-1 shrink-0 text-ruby" />{p[lang]}</li>
                ))}
              </ul>
              <Button href="#make" variant="outline" className="mt-9">{t.make}</Button>
            </Reveal>
            <Reveal delay={0.08} className="rounded-[28px] bg-ink p-7 text-white md:p-10">
              <p className="t-label flex items-center gap-1.5 text-white/60"><Icon name="gem" size={12} />{t.paidName}</p>
              <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-display text-4xl md:text-5xl">{formatINR(price)}</span>
                <span className="text-[14px] text-white/55">{t.paidOnce}</span>
              </p>
              <ul className="mt-7 space-y-3">
                {PAID_POINTS.map(p => (
                  <li key={p.en} className="flex gap-3 text-[15px] leading-relaxed text-white/80"><Icon name="check" size={17} className="mt-1 shrink-0 text-ruby-bright" />{p[lang]}</li>
                ))}
              </ul>
              {premium ? (
                <p className="mt-9 flex items-center gap-2 text-[15px] font-medium text-white"><Icon name="check" size={17} className="text-ruby-bright" />{t.unlocked}</p>
              ) : (
                <>
                  <p className="mt-7 max-w-md text-[14px] leading-relaxed text-white/60">{t.howPay}</p>
                  <Button href={ask} variant="ruby" iconLeft="whatsapp" className="mt-5">{t.askPaid}</Button>
                  <form className="mt-8 border-t border-white/12 pt-6" onSubmit={e => { e.preventDefault(); tryUnlock() }}>
                    <p className="text-[14px] font-semibold text-white">{t.haveCode}</p>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <label className="block">
                        <span className="t-label mb-1.5 block text-white/55">{t.phone}</span>
                        <input value={phone} onChange={e => { setPhone(e.target.value); setBad(false) }} type="tel" inputMode="tel" autoComplete="tel" placeholder="98940 12345"
                          className="h-11 w-full rounded-xl border border-white/20 bg-white/5 px-3.5 text-[16px] text-white outline-none transition placeholder:text-white/30 focus:border-white/60" />
                      </label>
                      <label className="block">
                        <span className="t-label mb-1.5 block text-white/55">{t.code}</span>
                        <input value={code} onChange={e => { setCode(e.target.value.toUpperCase()); setBad(false) }} autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={8} placeholder="K7M2QX"
                          className="h-11 w-full rounded-xl border border-white/20 bg-white/5 px-3.5 font-mono text-[16px] tracking-[0.18em] text-white outline-none transition placeholder:text-white/30 focus:border-white/60" />
                      </label>
                    </div>
                    {bad && <p role="alert" className="mt-3 text-[13.5px] text-ruby-bright">{t.badCode}</p>}
                    <Button type="submit" variant="white" size="sm" className="mt-4">{t.unlock}</Button>
                  </form>
                </>
              )}
            </Reveal>
          </div>
        </Container>
      </section>

      <section id="make" className="scroll-mt-24 py-20 md:py-32">
        <Container wide>
          <SectionHeading eyebrow={t.buildEyebrow} title={t.buildTitle} lead={t.buildLead} size="t-2" />
          <div className="mt-12">
            {mounted ? (
              from
                ? <InviteBuilder key={from.key} initial={from.draft} premium={premium} storageKey={from.key} unlock={{ label: t.askPaid, href: ask }} pick={pick} keep={from.draft.theme} />
                : <InviteBuilder initial={{}} premium={premium} storageKey="public" unlock={{ label: t.askPaid, href: ask }} pick={pick} />
            ) : <div className="min-h-[70svh]" />}
          </div>
        </Container>
      </section>

      <section className="pb-20 md:pb-32">
        <Container wide>
          <div className="flex flex-col items-start justify-between gap-6 rounded-[28px] bg-ruby-soft p-8 md:flex-row md:items-center md:p-12">
            <div>
              <h2 className="t-3 text-ink">{t.shootTitle}</h2>
              <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-ink/65">{t.shootLead}</p>
            </div>
            <Button to="/book" variant="ink" icon="arrowRight" className="shrink-0">{t.shootCta}</Button>
          </div>
        </Container>
      </section>
    </>
  )
}

/** Short, stable id for an invite link, so edits to it are kept on this device under their own key. */
function hashOf(s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0
  return h.toString(36)
}
