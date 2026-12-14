import type { MouseEvent } from 'react'
import { Link } from 'react-router'
import { useLenis } from 'lenis/react'
import { Button } from '../../components/ui'
import { Reveal } from '../../components/motion'
import { formatINR, useLang, useT, type Bi } from '../../lib/i18n'
import { useSeo, useTitle } from '../../lib/ui'
import { PRODUCT } from '../brand'
import { useStudioStore } from '../store'
import { planTotal } from '../types'
import { GRACE_DAYS } from '../usage'
import { STUDIO_SERVICES, type ServiceSlug } from './services'
// import { LangToggle } from './shared' // Tamil switched off on the studio side for now

/**
 * The product's own front door: what a signed-out visitor sees on /studio
 * (StudioLayout shows it instead of sending them to sign-in). Stands alone,
 * without the TTC site's nav or footer. Prices come from the plans the TTC
 * admin sets, so the rate card and every "from ₹…" line follow them.
 */

const copy = {
  title: { en: PRODUCT.name, ta: PRODUCT.name },
  navRates: { en: 'Rates', ta: 'கட்டணம்' },
  navCovers: { en: 'What it covers', ta: 'அடங்குபவை' },
  signIn: { en: 'Sign in', ta: 'உள்நுழை' },
  start: { en: 'Sign in or sign up', ta: 'உள்நுழை அல்லது பதிவு செய்' },
  eyebrow: { en: `For working photographers · ${PRODUCT.by}`, ta: `பணியிலுள்ள புகைப்படக் கலைஞர்களுக்கு · ${PRODUCT.by}` },
  h1a: { en: 'Album choosing, drives and poses,', ta: 'ஆல்பத் தேர்வு, டிரைவ்கள், போஸ்கள்,' },
  h1b: { en: 'all in one plan.', ta: 'அனைத்தும் ஒரே திட்டத்தில்.' },
  lead: {
    en: 'Three services for a working studio. Your customers only ever see your logo and name. One price covers everything, with no limit on clients or galleries.',
    ta: 'இயங்கும் ஸ்டுடியோவுக்கு மூன்று சேவைகள். உங்கள் வாடிக்கையாளர்கள் உங்கள் லோகோவையும் பெயரையும் மட்டுமே பார்ப்பார்கள். ஒரே விலையில் அனைத்தும்; வாடிக்கையாளர் அல்லது காட்சியக வரம்பு இல்லை.',
  },
  rates: { en: 'Rate card', ta: 'கட்டண அட்டவணை' },
  ratesHow: { en: 'Paid up front by UPI or bank transfer', ta: 'UPI அல்லது வங்கிப் பரிமாற்றம் மூலம் முன்கூட்டியே செலுத்தலாம்' },
  perMonth: { en: 'per month', ta: 'மாதத்திற்கு' },
  inTotal: { en: '{amount} in total', ta: 'மொத்தம் {amount}' },
  noCommit: { en: 'No long commitment', ta: 'நீண்ட கால ஒப்பந்தம் இல்லை' },
  saves: { en: 'Saves {amount} against monthly', ta: 'மாதாந்திரக் கட்டணத்தை விட {amount} சேமிப்பு' },
  best: { en: 'best value', ta: 'சிறந்த மதிப்பு' },
  ratesNote: {
    en: 'Every term includes all three services and storage of proofs. Your studio switches on as soon as our team confirms the payment.',
    ta: 'ஒவ்வொரு காலத்திலும் மூன்று சேவைகளும் படச் சேமிப்பும் அடங்கும். எங்கள் குழு கட்டணத்தை உறுதிசெய்ததும் உங்கள் ஸ்டுடியோ இயங்கும்.',
  },
  covers: { en: 'What the plan covers', ta: 'திட்டத்தில் அடங்குபவை' },
  rawA: { en: 'A wedding takes a few hundred MB of space instead of 100 GB,', ta: 'ஒரு திருமணத்திற்கு 100 GB-க்குப் பதிலாக சில நூறு MB மட்டுமே,' },
  rawB: { en: 'and the RAW files stay with you.', ta: 'RAW கோப்புகள் உங்களிடமே இருக்கும்.' },
  rawBody: {
    en: 'Your browser opens each RAW on your own computer, takes the JPEG preview the camera stored inside it, shrinks it to a 2048 px proof with your watermark, and uploads only that, about 1 MB.',
    ta: 'உங்கள் உலாவி ஒவ்வொரு RAW-ஐயும் உங்கள் கணினியிலேயே திறந்து, கேமரா அதனுள் வைத்த JPEG முன்னோட்டத்தை எடுத்து, உங்கள் நீர்க்குறியுடன் 2048 px படமாகச் சுருக்கி, அதை மட்டுமே (சுமார் 1 MB) பதிவேற்றும்.',
  },
  questions: { en: 'Questions photographers ask', ta: 'புகைப்படக் கலைஞர்கள் கேட்கும் கேள்விகள்' },
  qPay: { en: 'How do I pay?', ta: 'எப்படிச் செலுத்துவது?' },
  qPayA: {
    en: 'By UPI or bank transfer. Send us the reference on WhatsApp, and your studio switches on as soon as our team confirms it.',
    ta: 'UPI அல்லது வங்கிப் பரிமாற்றம் மூலம். குறிப்பு எண்ணை வாட்ஸ்அப்பில் அனுப்புங்கள்; எங்கள் குழு உறுதிசெய்ததும் உங்கள் ஸ்டுடியோ இயங்கும்.',
  },
  qSee: { en: 'What do my customers see?', ta: 'என் வாடிக்கையாளர்கள் என்ன பார்ப்பார்கள்?' },
  qSeeA: { en: 'Your logo, your studio name and your accent colour. Nothing about us.', ta: 'உங்கள் லோகோ, ஸ்டுடியோ பெயர், உங்கள் நிறம். எங்களைப் பற்றி எதுவும் இல்லை.' },
  qNeed: { en: 'What do I need?', ta: 'எனக்கு என்ன தேவை?' },
  qNeedA: {
    en: 'A desktop browser to upload proofs, and Chrome or Edge to scan a drive. Customers use their phone.',
    ta: 'படங்களைப் பதிவேற்ற கணினி உலாவி; டிரைவை ஸ்கேன் செய்ய Chrome அல்லது Edge. வாடிக்கையாளர்கள் கைப்பேசியைப் பயன்படுத்துவார்கள்.',
  },
  qEnd: { en: 'What happens when my term ends?', ta: 'என் திட்டக் காலம் முடிந்தால் என்ன ஆகும்?' },
  qEndA: {
    en: 'Customer links keep working for {n} more days. Renew any time to switch the studio back on.',
    ta: 'வாடிக்கையாளர் இணைப்புகள் மேலும் {n} நாட்கள் வேலை செய்யும். எப்போது வேண்டுமானாலும் புதுப்பித்து ஸ்டுடியோவை மீண்டும் இயக்கலாம்.',
  },
  open: { en: 'Open your studio.', ta: 'உங்கள் ஸ்டுடியோவைத் தொடங்குங்கள்.' },
  from: { en: 'From {price} a month on the {n}-month term', ta: '{n} மாதத் திட்டத்தில் மாதம் {price} முதல்' },
}

/** One line per step; the full walk-through of each service is on its own page. */
const STEPS: Record<ServiceSlug, Bi[]> = {
  gallery: [
    { en: 'Drag the RAW card folder or JPG export into the event.', ta: 'RAW கார்டு கோப்புறை அல்லது JPG ஏற்றுமதியை நிகழ்வில் இழுத்து விடுங்கள்.' },
    { en: 'Send one link with the PIN and QR on WhatsApp, in English or Tamil.', ta: 'PIN, QR-உடன் ஒரே இணைப்பை வாட்ஸ்அப்பில் ஆங்கிலம் அல்லது தமிழில் அனுப்புங்கள்.' },
    { en: 'They heart photos within the quota and leave notes like “crop tighter”.', ta: 'அளவுக்குள் படங்களைத் தேர்ந்து, “நெருக்கமாக வெட்டுங்கள்” போன்ற குறிப்புகள் சேர்ப்பார்கள்.' },
    { en: 'Paste the filename list into Lightroom and start editing.', ta: 'கோப்புப் பெயர் பட்டியலை Lightroom-ல் ஒட்டி, திருத்தத் தொடங்குங்கள்.' },
  ],
  storage: [
    { en: 'Plug the drive in and scan it once, in Chrome or Edge.', ta: 'டிரைவை இணைத்து, Chrome அல்லது Edge-ல் ஒருமுறை ஸ்கேன் செய்யுங்கள்.' },
    { en: 'Give it a name and a shelf: “Drive A, black case, shelf 1”.', ta: 'பெயரும் அலமாரியும் கொடுங்கள்: “டிரைவ் A, கருப்புப் பெட்டி, அலமாரி 1”.' },
    { en: 'Search a couple’s name or a filename, any time.', ta: 'தம்பதியர் பெயர் அல்லது கோப்புப் பெயரை எப்போதும் தேடுங்கள்.' },
    { en: 'Trace a submitted gallery straight to the drive that holds its RAWs.', ta: 'சமர்ப்பித்த காட்சியகத்தின் RAW கோப்புகள் உள்ள டிரைவை நேரடியாகக் கண்டறியுங்கள்.' },
  ],
  poses: [
    { en: 'Set the event and the tradition: Hindu, Christian or Muslim.', ta: 'விழாவையும் மரபையும் அமையுங்கள்: இந்து, கிறிஸ்தவம் அல்லது இஸ்லாம்.' },
    { en: 'Keep, drop or add poses to shape the list.', ta: 'போஸ்களை வைத்து, நீக்கி, சேர்த்து பட்டியலை வடிவமையுங்கள்.' },
    { en: 'The customer answers Yes or No to each pose on their phone.', ta: 'வாடிக்கையாளர் கைப்பேசியில் ஒவ்வொரு போஸுக்கும் ஆம் அல்லது வேண்டாம் எனப் பதிலளிப்பார்.' },
    { en: 'Their favourites become your crew’s shot list for the day.', ta: 'அவர்களுக்குப் பிடித்தவை விழா நாளுக்கான உங்கள் குழுவின் படப் பட்டியலாகும்.' },
  ],
}

const WRAP = 'mx-auto w-full max-w-[1040px] px-5 sm:px-6'
const LABEL = 't-eyebrow text-ink'
const RULE = 'border-b border-ink pb-3.5'

export default function StudioLanding() {
  const t = useT(copy)
  const lang = useLang()
  useTitle(copy.title)
  useSeo(copy.lead)
  const lenis = useLenis()
  const plans = useStudioStore(s => s.plans)

  const monthly = plans.find(p => p.months === 1)?.pricePerMonth ?? Math.max(...plans.map(p => p.pricePerMonth))
  const cheapest = plans.reduce((a, b) => (b.pricePerMonth < a.pricePerMonth ? b : a), plans[0])
  const termName = (months: number) => (lang === 'ta' ? `${months} ${months === 1 ? 'மாதம்' : 'மாதங்கள்'}` : `${months} ${months === 1 ? 'month' : 'months'}`)

  const jump = (id: string) => (e: MouseEvent) => {
    const el = document.getElementById(id)
    if (!el) return
    e.preventDefault()
    if (lenis) lenis.scrollTo(el, { offset: -16 })
    else el.scrollIntoView({ behavior: 'smooth' })
  }

  const questions = [
    [t.qPay, t.qPayA],
    [t.qSee, t.qSeeA],
    [t.qNeed, t.qNeedA],
    [t.qEnd, t.qEndA.replace('{n}', String(GRACE_DAYS))],
  ]

  return (
    <div className="min-h-[100svh] bg-paper text-ink">
      <div className={WRAP}>
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b border-ink py-4">
          <Link to="/studio" className="font-display text-[22px] font-semibold leading-tight tracking-tight text-ink sm:text-[24px]">{PRODUCT.name}</Link>
          <nav className="flex flex-wrap items-center gap-x-6 gap-y-1 text-[14px]">
            <a href="#rates" onClick={jump('rates')} className="py-3 text-ink/75 transition-colors hover:text-ruby">{t.navRates}</a>
            <a href="#covers" onClick={jump('covers')} className="py-3 text-ink/75 transition-colors hover:text-ruby">{t.navCovers}</a>
            <Link to="/studio/login" className="py-3 font-semibold text-ink underline decoration-ink/30 underline-offset-4 transition-colors hover:text-ruby">{t.signIn}</Link>
            {/* Tamil switched off on the studio side for now: <LangToggle /> */}
          </nav>
        </header>
      </div>

      <section className={`${WRAP} flex flex-col items-center pb-16 pt-16 text-center md:pb-[72px] md:pt-[88px]`}>
        <Reveal><p className="t-eyebrow text-ruby">{t.eyebrow}</p></Reveal>
        <Reveal delay={0.05}>
          <h1 className="t-1 mt-6 max-w-[880px] text-ink">{t.h1a} <span className="italic-accent text-ruby">{t.h1b}</span></h1>
        </Reveal>
        <Reveal delay={0.12}><p className="t-lead mt-6 max-w-[600px] text-ink/70">{t.lead}</p></Reveal>
        <Reveal delay={0.18}>
          <div className="mt-8">
            <Button to="/studio/login" variant="ink" size="lg" icon="arrowRight" className="dark:bg-[#f1f1f3] dark:text-[#0a0a0b] dark:hover:bg-white">{t.start}</Button>
          </div>
        </Reveal>
      </section>

      <section id="rates" className={`${WRAP} scroll-mt-6 pb-20 md:pb-[88px]`}>
        <div className={`${RULE} flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1`}>
          <h2 className={LABEL}>{t.rates}</h2>
          <p className="text-[14px] text-ink/70">{t.ratesHow}</p>
        </div>
        <div className="grid gap-x-12 md:grid-cols-3">
          {plans.map(p => {
            const save = (monthly - p.pricePerMonth) * p.months
            const best = p.key === cheapest.key && save > 0
            return (
              <div key={p.key} className={`flex flex-col pb-8 pt-6 ${best ? 'border-b-[3px] border-ruby' : 'border-b border-ink/[0.12]'}`}>
                <h3 className="text-[15px] font-semibold text-ink">
                  {termName(p.months)}
                  {best && <span className="font-medium text-ruby"> · {t.best}</span>}
                </h3>
                <p className={`mt-3.5 font-display text-[clamp(3.75rem,7vw,5.25rem)] font-medium leading-none tracking-[-0.02em] tabular-nums ${best ? 'text-ruby' : 'text-ink'}`}>{formatINR(p.pricePerMonth)}</p>
                <p className="mt-1.5 text-[14px] text-ink/70">{t.perMonth}</p>
                <p className="mt-5 text-[15px] tabular-nums text-ink">{t.inTotal.replace('{amount}', formatINR(planTotal(p)))}</p>
                {save > 0 ? (
                  <p className="mt-1.5 text-[14px] font-medium tabular-nums text-ruby">{t.saves.replace('{amount}', formatINR(save))}</p>
                ) : (
                  <p className="mt-1.5 text-[14px] text-ink/70">{t.noCommit}</p>
                )}
              </div>
            )
          })}
        </div>
        <p className="mt-5 max-w-[720px] text-[14px] leading-relaxed text-ink/70">{t.ratesNote}</p>
      </section>

      <section id="covers" className={`${WRAP} scroll-mt-6 pb-14`}>
        <div className={RULE}><h2 className={LABEL}>{t.covers}</h2></div>
        {STUDIO_SERVICES.map((s, i) => (
          <div key={s.slug} className={`grid gap-x-12 gap-y-5 py-10 md:grid-cols-[90px_minmax(0,0.9fr)_minmax(0,1.1fr)] md:py-11 ${i < STUDIO_SERVICES.length - 1 ? 'border-b border-ink/[0.12]' : ''}`}>
            <span className="font-display text-[56px] font-medium leading-[0.9] text-ruby md:text-[72px]" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
            <div>
              <h3 className="font-display text-[30px] font-medium leading-[1.08] text-ink md:text-[36px]">{s.name[lang]}</h3>
              <p className="mt-3 text-[16px] leading-relaxed text-ink/70">{s.tagline[lang]}</p>
            </div>
            <ol className="flex list-decimal flex-col gap-2.5 pl-5 text-[15px] leading-relaxed text-ink/70 marker:text-ink/45">
              {STEPS[s.slug].map(step => <li key={step.en}>{step[lang]}</li>)}
            </ol>
          </div>
        ))}
      </section>

      <section className="bg-fg/[0.04]">
        <div className={`${WRAP} py-20 md:py-[88px]`}>
          <p className="t-label text-ink/70">RAW · CR2 · CR3 · NEF · ARW · DNG · RAF · ORF · RW2</p>
          <h2 className="t-2 mt-6 max-w-[860px] text-ink">{t.rawA} <span className="italic-accent text-ruby">{t.rawB}</span></h2>
          <p className="mt-6 max-w-[680px] text-[16px] leading-[1.65] text-ink/70">{t.rawBody}</p>
        </div>
      </section>

      <section className={`${WRAP} pb-16 pt-20 md:pb-[72px] md:pt-[88px]`}>
        <div className={RULE}><h2 className={LABEL}>{t.questions}</h2></div>
        {questions.map(([q, a], i) => (
          <div key={q} className={`grid gap-x-12 gap-y-2 py-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] ${i < questions.length - 1 ? 'border-b border-ink/[0.12]' : ''}`}>
            <h3 className="text-[17px] font-semibold text-ink">{q}</h3>
            <p className="text-[15px] leading-relaxed text-ink/70">{a}</p>
          </div>
        ))}
      </section>

      <section className={`${WRAP} pb-20 md:pb-[88px]`}>
        <div className="flex flex-col items-center border-t border-ink pt-14 text-center">
          <h2 className="t-2 text-ink">{t.open}</h2>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
            <Button to="/studio/login" size="lg" icon="arrowRight">{t.start}</Button>
            <span className="text-[15px] tabular-nums text-ink/70">{t.from.replace('{price}', formatINR(cheapest.pricePerMonth)).replace('{n}', String(cheapest.months))}</span>
          </div>
        </div>
      </section>
    </div>
  )
}
