import { Reveal } from '../components/motion'
import { VaasalKolam } from '../components/tamil'
import { Wordmark } from '../components/Wordmark'
import { DISTRICTS, EVENTS } from '../lib/data'
import { COMMON, useLang, useT, type Bi } from '../lib/i18n'
import { useSeo, useTitle } from '../lib/ui'

/**
 * What the plain website address shows while the full customer site is held
 * back (it lives on the full-website branch): a holding page that lists what
 * the site will open with. Same sheet as the studio landing: paper, ink rules,
 * ruby accents. It links nowhere, so the studio is reached only by /studio.
 */

const copy = {
  title: { en: 'Coming soon', ta: 'விரைவில்' },
  /** Browser tab and search result title. */
  pageTitle: { en: 'Wedding & event photography in Tamil Nadu', ta: 'தமிழ்நாட்டில் திருமண & நிகழ்வுப் புகைப்படம்' },
  h1a: { en: 'Our full website is', ta: 'எங்கள் முழு இணையதளம்' },
  h1b: { en: 'coming soon.', ta: 'விரைவில் வருகிறது.' },
  lead: {
    en: 'Wedding, ceremony and portrait photography across Tamil Nadu. We are finishing the site now. Here is everything it will open with.',
    ta: 'தமிழ்நாடு முழுவதும் திருமணம், விழா, உருவப்படப் புகைப்படக் கலை. இணையதளத்தை இப்போது நிறைவு செய்து வருகிறோம். அதில் இடம்பெறும் அனைத்தும் இங்கே.',
  },
  features: { en: 'What the website will have', ta: 'இணையதளத்தில் இடம்பெறுபவை' },
  featuresNote: { en: '{n} features, in Tamil and English', ta: '{n} வசதிகள், தமிழிலும் ஆங்கிலத்திலும்' },
  bandLabel: { en: '{e} kinds of events · {d} districts', ta: '{e} வகை நிகழ்வுகள் · {d} மாவட்டங்கள்' },
  bandA: { en: 'Every ceremony,', ta: 'ஒவ்வொரு சடங்கும்,' },
  bandB: { en: 'every family.', ta: 'ஒவ்வொரு குடும்பமும்.' },
  events: { en: 'Events', ta: 'நிகழ்வுகள்' },
  districts: { en: 'Districts', ta: 'மாவட்டங்கள்' },
  close: { en: 'Opening soon.', ta: 'விரைவில் திறக்கிறோம்.' },
  closeNote: {
    en: 'Thank you for waiting. The site will open at this address as soon as it is ready.',
    ta: 'காத்திருப்பதற்கு நன்றி. இணையதளம் தயாரானதும் இதே முகவரியில் திறக்கப்படும்.',
  },
  place: { en: 'Madurai, Tamil Nadu', ta: 'மதுரை, தமிழ்நாடு' },
}

/** The full site's features, in the order a family meets them. */
const GROUPS: { label: Bi; items: { name: Bi; body: Bi }[] }[] = [
  {
    label: { en: 'See our work', ta: 'எங்கள் படைப்புகள்' },
    items: [
      {
        name: { en: 'Stories and gallery', ta: 'கதைகளும் காட்சியகமும்' },
        body: {
          en: 'Wedding and ceremony stories from across Tamil Nadu, and a gallery you can browse by event.',
          ta: 'தமிழ்நாடு முழுவதிலுமிருந்து திருமண, விழாக் கதைகள்; நிகழ்வு வாரியாகப் பார்க்கக்கூடிய காட்சியகம்.',
        },
      },
      {
        name: { en: 'Services and packages', ta: 'சேவைகளும் பேக்கேஜ்களும்' },
        body: {
          en: 'Premium, Elite and Luxury packages for every event, with prices shown up front and add-ons you choose yourself.',
          ta: 'ஒவ்வொரு நிகழ்வுக்கும் பிரீமியம், எலைட், லக்சுரி பேக்கேஜ்கள்; விலை முன்கூட்டியே தெரியும், கூடுதல் சேவைகளை நீங்களே தேர்வு செய்யலாம்.',
        },
      },
      {
        name: { en: 'Pose ideas', ta: 'போஸ் யோசனைகள்' },
        body: {
          en: 'A library of poses to look through and plan before the day.',
          ta: 'விழாவுக்கு முன் பார்த்துத் திட்டமிட ஒரு போஸ் தொகுப்பு.',
        },
      },
      {
        name: { en: 'A page for every district', ta: 'ஒவ்வொரு மாவட்டத்திற்கும் ஒரு பக்கம்' },
        body: {
          en: 'Each district we cover has its own page, with photographs taken there.',
          ta: 'நாங்கள் சேவை செய்யும் ஒவ்வொரு மாவட்டத்திற்கும் தனிப் பக்கம், அங்கு எடுத்த படங்களுடன்.',
        },
      },
    ],
  },
  {
    label: { en: 'Book your day', ta: 'சுபதினம் முன்பதிவு' },
    items: [
      {
        name: { en: 'Online booking', ta: 'இணைய முன்பதிவு' },
        body: {
          en: 'Choose your district, event, venue and package, see the full price, and reserve the date in a few minutes.',
          ta: 'மாவட்டம், நிகழ்வு, இடம், பேக்கேஜ் தேர்ந்தெடுத்து, முழு விலையையும் பார்த்து, சில நிமிடங்களில் தேதியை முன்பதிவு செய்யலாம்.',
        },
      },
      {
        name: { en: 'Muhurtham dates', ta: 'முகூர்த்த நாட்கள்' },
        body: {
          en: 'A month-by-month calendar of auspicious days. Tap a date to start a booking.',
          ta: 'மாத வாரியாக முகூர்த்த நாட்காட்டி. ஒரு தேதியைத் தொட்டு முன்பதிவைத் தொடங்கலாம்.',
        },
      },
      {
        name: { en: 'Voice guide', ta: 'குரல் வழிகாட்டி' },
        body: {
          en: 'A spoken guide in Tamil or English that walks you through each step of the booking.',
          ta: 'முன்பதிவின் ஒவ்வொரு படியிலும் தமிழிலோ ஆங்கிலத்திலோ வழிநடத்தும் குரல் வழிகாட்டி.',
        },
      },
      {
        name: { en: 'Quotes and invoices', ta: 'விலைப்புள்ளியும் விலைப்பட்டியலும்' },
        body: {
          en: 'A clear quote when you book, and every invoice kept in your account.',
          ta: 'முன்பதிவின்போதே தெளிவான விலைப்புள்ளி; ஒவ்வொரு விலைப்பட்டியலும் உங்கள் கணக்கில் இருக்கும்.',
        },
      },
    ],
  },
  {
    label: { en: 'After the event', ta: 'விழாவுக்குப் பின்' },
    items: [
      {
        name: { en: 'Your own dashboard', ta: 'உங்கள் சொந்தப் பக்கம்' },
        body: {
          en: 'Sign in to follow your order, from the booking to the album at your door.',
          ta: 'உள்நுழைந்து, முன்பதிவு முதல் ஆல்பம் வீடு வந்து சேரும் வரை உங்கள் ஆர்டர் நிலையைப் பார்க்கலாம்.',
        },
      },
      {
        name: { en: 'Photo selection', ta: 'படத் தேர்வு' },
        body: {
          en: 'Pick your album photos in a private online gallery, on your phone.',
          ta: 'உங்களுக்கு மட்டுமான இணையக் காட்சியகத்தில், கைப்பேசியிலேயே ஆல்பப் படங்களைத் தேர்ந்தெடுக்கலாம்.',
        },
      },
      {
        name: { en: 'Album design and e-album', ta: 'ஆல்ப வடிவமைப்பும் மின் ஆல்பமும்' },
        body: {
          en: 'Choose the cover, paper and type, then turn the pages of the finished album online and share it with family.',
          ta: 'அட்டை, காகிதம், எழுத்துருவைத் தேர்ந்தெடுங்கள்; முடிந்த ஆல்பத்தை இணையத்தில் புரட்டிப் பார்த்து, குடும்பத்துடன் பகிருங்கள்.',
        },
      },
    ],
  },
  {
    label: { en: 'Also on the site', ta: 'மேலும்' },
    items: [
      {
        name: { en: 'E-invitations', ta: 'மின் அழைப்பிதழ்' },
        body: {
          en: 'Make one in five minutes, in Tamil or English: the date, the map and a WhatsApp reply in one link. Free designs, plus temple, palace and 3D openings.',
          ta: 'ஐந்து நிமிடத்தில், தமிழிலோ ஆங்கிலத்திலோ உருவாக்கலாம்: தேதி, வரைபடம், வாட்ஸ்அப் பதில் எல்லாம் ஒரே இணைப்பில். இலவச வடிவங்கள்; கோயில், அரண்மனை, முப்பரிமாணத் திறப்புகளும் உண்டு.',
        },
      },
      {
        name: { en: 'Tamil and English', ta: 'தமிழும் ஆங்கிலமும்' },
        body: {
          en: 'The whole site in both languages, with a light and a dark look.',
          ta: 'முழு இணையதளமும் இரு மொழிகளிலும்; வெளிச்ச, இருள் தோற்றங்களுடன்.',
        },
      },
      {
        name: { en: 'The studio and contact', ta: 'ஸ்டுடியோவும் தொடர்பும்' },
        body: {
          en: 'Meet the studio and the people behind the camera, and reach us on WhatsApp.',
          ta: 'ஸ்டுடியோவையும் கேமராவுக்குப் பின்னால் இருப்பவர்களையும் அறிந்து, வாட்ஸ்அப்பில் தொடர்பு கொள்ளுங்கள்.',
        },
      },
    ],
  },
]

const FEATURE_COUNT = GROUPS.reduce((n, g) => n + g.items.length, 0)

const WRAP = 'mx-auto w-full max-w-[1040px] px-5 sm:px-6'
const LABEL = 't-eyebrow text-ink'
const RULE = 'border-b border-ink pb-3.5'

export default function ComingSoon() {
  const t = useT(copy)
  const lang = useLang()
  useTitle(copy.pageTitle)
  useSeo(copy.lead)

  // Features are numbered straight through, across the groups.
  let n = 0

  return (
    <div className="flex min-h-[100svh] flex-col bg-paper text-ink">
      <div className={WRAP}>
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-ink py-4">
          <Wordmark size={21} />
          <p className="flex items-center gap-2.5 t-eyebrow text-ruby">
            <span className="h-1.5 w-1.5 rounded-full bg-ruby" aria-hidden="true" />
            {t.title}
          </p>
        </header>
      </div>

      <section className={`${WRAP} flex flex-col items-center pb-16 pt-16 text-center md:pb-[72px] md:pt-[88px]`}>
        <Reveal><p className="t-eyebrow text-ruby">{COMMON.tagline[lang]}</p></Reveal>
        <Reveal delay={0.05}>
          <h1 className="t-1 mt-6 max-w-[880px] text-ink">{t.h1a} <span className="italic-accent text-ruby">{t.h1b}</span></h1>
        </Reveal>
        <Reveal delay={0.12}><p className="t-lead mt-6 max-w-[600px] text-ink/70">{t.lead}</p></Reveal>
      </section>

      <section className={`${WRAP} pb-14`}>
        <div className={`${RULE} flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1`}>
          <h2 className={LABEL}>{t.features}</h2>
          <p className="text-[14px] text-ink/70">{t.featuresNote.replace('{n}', String(FEATURE_COUNT))}</p>
        </div>
        {GROUPS.map((g, gi) => (
          <div key={g.label.en} className={`grid gap-x-12 gap-y-3 py-9 md:grid-cols-[minmax(0,0.6fr)_minmax(0,1.4fr)] md:py-10 ${gi < GROUPS.length - 1 ? 'border-b border-ink/[0.12]' : ''}`}>
            <h3 className="font-display text-[30px] font-medium leading-[1.08] text-ink md:text-[36px]">{g.label[lang]}</h3>
            <ul className="flex flex-col">
              {g.items.map((item, i) => {
                n += 1
                return (
                  <li key={item.name.en} className={`grid grid-cols-[44px_minmax(0,1fr)] gap-x-3 py-4 first:pt-1 last:pb-0 ${i < g.items.length - 1 ? 'border-b border-ink/[0.08]' : ''}`}>
                    <span className="font-display text-[26px] font-medium leading-none tabular-nums text-ruby" aria-hidden="true">{String(n).padStart(2, '0')}</span>
                    <div>
                      <h4 className="text-[17px] font-semibold leading-snug text-ink">{item.name[lang]}</h4>
                      <p className="mt-1.5 text-[15px] leading-relaxed text-ink/70">{item.body[lang]}</p>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </section>

      <section className="bg-fg/[0.04]">
        <div className={`${WRAP} py-20 md:py-[88px]`}>
          <p className="t-label text-ink/70">{t.bandLabel.replace('{e}', String(EVENTS.length)).replace('{d}', String(DISTRICTS.length))}</p>
          <h2 className="t-2 mt-6 max-w-[860px] text-ink">{t.bandA} <span className="italic-accent text-ruby">{t.bandB}</span></h2>
          <dl className="mt-8 grid gap-x-12 gap-y-7 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <div>
              <dt className="t-label text-ink">{t.events}</dt>
              <dd className="mt-3 text-[16px] leading-[1.75] text-ink/70">{EVENTS.map(e => e.name[lang]).join(' · ')}</dd>
            </div>
            <div>
              <dt className="t-label text-ink">{t.districts}</dt>
              <dd className="mt-3 text-[16px] leading-[1.75] text-ink/70">{DISTRICTS.map(d => d.name[lang]).join(' · ')}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className={`${WRAP} pb-14 pt-20 md:pt-[88px]`}>
        <div className="flex flex-col items-center border-t border-ink pt-14 text-center">
          <h2 className="t-2 text-ink">{t.close}</h2>
          <p className="mt-5 max-w-[520px] text-[15px] leading-relaxed text-ink/70">{t.closeNote}</p>
        </div>
      </section>

      <footer className="mt-auto">
        <VaasalKolam color="var(--c-ruby)" opacity={0.85} />
        <p className={`${WRAP} pb-8 pt-3 text-center text-[13px] text-ink/60`}>
          © {new Date().getFullYear()} {COMMON.brand[lang]} · {t.place}
        </p>
      </footer>
    </div>
  )
}
