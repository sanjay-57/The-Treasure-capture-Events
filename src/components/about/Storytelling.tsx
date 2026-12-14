import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Icon, type IconName } from '../Icon'
import { Container, Eyebrow, Img, Modal, SectionHeading } from '../ui'
import { Reveal, RevealText, Stagger, StaggerItem } from '../motion'
import { KolamCorner, TamilOnly } from '../tamil'
import { useLang, useT, type Bi } from '../../lib/i18n'
import type { ImgKey } from '../../lib/images'

/*
 * The About page, rebuilt around storytelling (client review, Dec 2026): the philosophy
 * up front, the Four Promises in the client's order, How We Work in four steps, and
 * short video testimonials beside the written ones.
 */

// ─── Philosophy ──────────────────────────────────────────────────────────────

const philCopy = {
  eyebrow: { en: 'Our philosophy', ta: 'எங்கள் பார்வை' },
  title: { en: 'We don’t just take photos.\nWe tell your story.', ta: 'நாங்கள் படம் மட்டும் எடுப்பதில்லை.\nஉங்கள் கதையைச் சொல்கிறோம்.' },
  body: {
    en: 'Every family gathers in its own way: the aunt who arrives first, the grandfather who blesses last, the joke only the cousins get. We learn who is who before the day, so the album reads like your family telling its own story, in order, with nobody missing.',
    ta: 'ஒவ்வொரு குடும்பமும் தனக்கே உரிய விதத்தில் கூடுகிறது: முதலில் வரும் அத்தை, கடைசியாக ஆசீர்வதிக்கும் தாத்தா, உறவினருக்கு மட்டும் புரியும் நகைச்சுவை. விழாவுக்கு முன்பே யார் யார் என்று அறிகிறோம்; அதனால் ஆல்பம் உங்கள் குடும்பமே தன் கதையைச் சொல்வது போல் இருக்கும்.',
  },
  quote: { en: '“A photograph is a memory you can hold. An album is the story you pass on.”', ta: '“புகைப்படம் கையில் பிடிக்கும் நினைவு. ஆல்பம் அடுத்த தலைமுறைக்குச் சொல்லும் கதை.”' },
}

export function Philosophy() {
  const t = useT(philCopy)
  return (
    <section className="relative py-24 md:py-36">
      <Container wide className="grid gap-10 md:grid-cols-[1.1fr_0.9fr] md:items-center md:gap-16">
        <div>
          <Reveal><Eyebrow>{t.eyebrow}</Eyebrow></Reveal>
          <RevealText text={t.title} className="t-1 mt-5 text-ink" />
          <Reveal delay={0.15}><p className="t-lead mt-6 max-w-xl text-ink/65">{t.body}</p></Reveal>
        </div>
        <Reveal delay={0.2} className="relative">
          <Img k="m_couple_bw" w={1000} ratio={4 / 5} sizes="(min-width:768px) 40vw, 100vw" className="overflow-hidden rounded-[28px]" />
          <p className="glass-strong absolute -bottom-6 left-4 right-4 rounded-2xl p-4 font-display text-[18px] italic leading-snug text-ink md:-left-10 md:right-10">{t.quote}</p>
        </Reveal>
      </Container>
    </section>
  )
}

// ─── The Four Promises ───────────────────────────────────────────────────────

const PROMISES: { icon: IconName; title: Bi; tag?: Bi; body: Bi }[] = [
  {
    icon: 'film',
    title: { en: 'Visual storytelling', ta: 'காட்சிக் கதைசொல்லல்' },
    body: {
      en: 'We frame your day as a story with a beginning, a middle and an end: the preparations, the rituals, the people. Every photo has a place in it.',
      ta: 'உங்கள் நாளை ஒரு கதையாக அமைக்கிறோம்: ஏற்பாடுகள், சடங்குகள், மனிதர்கள். ஒவ்வொரு படத்துக்கும் அதில் ஓர் இடம் உண்டு.',
    },
  },
  {
    icon: 'gem',
    title: { en: 'Preserving lifetime memories', ta: 'வாழ்நாள் நினைவுகளைப் பாதுகாத்தல்' },
    tag: { en: 'Made to outlast', ta: 'காலம் கடந்து நிலைக்கும்' },
    body: {
      en: 'Archival papers, hand-bound albums and every file kept in two places. Your album should reach your grandchildren in better shape than it reached you.',
      ta: 'நீடித்த தாள்கள், கையால் கட்டிய ஆல்பம், இரு இடங்களில் கோப்புப் பாதுகாப்பு. உங்கள் பேரக்குழந்தைகளுக்கும் நல்ல நிலையில் சேரும்.',
    },
  },
  {
    icon: 'receipt',
    title: { en: 'Honest pricing', ta: 'நேர்மையான கட்டணம்' },
    body: {
      en: 'An instant quote online, a clear invoice and no surprise add-ons on the day. Travel is shown before you book, not after.',
      ta: 'இணையத்தில் உடனடி மதிப்பீடு, தெளிவான விலைப்பட்டியல், விழா நாளில் எதிர்பாராத கட்டணம் இல்லை. பயணக் கட்டணம் முன்பதிவுக்கு முன்பே தெரியும்.',
    },
  },
  {
    icon: 'heart',
    title: { en: 'Your happiness is our happiness', ta: 'உங்கள் மகிழ்ச்சியே எங்கள் மகிழ்ச்சி' },
    body: {
      en: 'As happy as they are in front of the lens, we are just as happy behind the lens.',
      ta: 'லென்ஸுக்கு முன்னால் அவர்கள் எவ்வளவு மகிழ்ச்சியாக இருக்கிறார்களோ, லென்ஸுக்குப் பின்னால் நாங்களும் அவ்வளவே மகிழ்ச்சியாக இருக்கிறோம்.',
    },
  },
]

const promCopy = {
  eyebrow: { en: 'What we believe', ta: 'எங்கள் நம்பிக்கைகள்' },
  title: { en: 'The Four Promises', ta: 'நான்கு வாக்குறுதிகள்' },
}

export function FourPromises() {
  const t = useT(promCopy)
  const lang = useLang()
  return (
    <section className="relative isolate overflow-hidden py-24 md:py-36">
      <div className="ambient absolute inset-0 -z-10" />
      <Container wide>
        <SectionHeading eyebrow={t.eyebrow} title={t.title} size="t-1" />
        <Stagger className="mt-14 grid gap-4 md:mt-20 md:grid-cols-2" gap={0.1}>
          {PROMISES.map((v, i) => (
            <StaggerItem key={i}>
              <div className="glass-strong relative h-full overflow-hidden rounded-[26px] p-6 md:rounded-[30px] md:p-10">
                <TamilOnly><KolamCorner className="absolute right-3 top-3 rotate-90" /></TamilOnly>
                <div className="flex items-center gap-4">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ruby text-white shadow-ruby"><Icon name={v.icon} size={22} /></span>
                  <span className="t-label text-ink/35">0{i + 1}</span>
                </div>
                <h3 className="t-2 mt-6 text-ink md:mt-8">{v.title[lang]}</h3>
                {v.tag && <p className="t-label mt-2 text-ruby">{v.tag[lang]}</p>}
                <p className={`mt-4 max-w-lg text-[15.5px] leading-relaxed text-ink/60 ${i === 3 ? 'font-display text-[19px] italic text-ink/75' : ''}`}>{v.body[lang]}</p>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </Container>
    </section>
  )
}

// ─── How we work ─────────────────────────────────────────────────────────────

const STEPS: { icon: IconName; title: Bi; body: Bi }[] = [
  {
    icon: 'phone',
    title: { en: 'Inquiry & a call with the founder', ta: 'விசாரணையும் நிறுவனருடன் அழைப்பும்' },
    body: { en: 'You enquire online, on WhatsApp or by phone, and one of our founders calls you within minutes to listen first.', ta: 'இணையம், வாட்ஸ்அப் அல்லது தொலைபேசியில் விசாரியுங்கள்; சில நிமிடங்களில் நிறுவனர் ஒருவர் அழைத்து முதலில் கேட்பார்.' },
  },
  {
    icon: 'users',
    title: { en: 'Consultation & venue', ta: 'ஆலோசனையும் இடமும்' },
    body: { en: 'We meet in person or on a video call, talk through the day and look at the venue, its light and its rules.', ta: 'நேரில் அல்லது வீடியோ அழைப்பில் சந்தித்து, நாளையும் இடத்தையும், அதன் ஒளியையும் விதிகளையும் பேசுவோம்.' },
  },
  {
    icon: 'book',
    title: { en: 'Mapping family, rituals & timeline', ta: 'குடும்பம், சடங்குகள், நேர அட்டவணை' },
    body: { en: 'Who is who, which rituals happen when, and the moments that matter most to you, written into one timeline.', ta: 'யார் யார், எந்தச் சடங்கு எப்போது, உங்களுக்கு முக்கியமான தருணங்கள் — எல்லாம் ஒரே நேர அட்டவணையில்.' },
  },
  {
    icon: 'send',
    title: { en: 'Team briefing & coverage plan shared with you', ta: 'குழு விளக்கமும் படப்பிடிப்புத் திட்டமும் உங்களுக்கு' },
    body: { en: 'The whole team is briefed on your family and the plan, and you get the same coverage plan, so everyone knows the day.', ta: 'முழுக் குழுவுக்கும் உங்கள் குடும்பமும் திட்டமும் விளக்கப்படும்; அதே திட்டம் உங்களுக்கும் வரும்.' },
  },
]

const howCopy = {
  eyebrow: { en: 'How we work', ta: 'நாங்கள் பணிபுரியும் விதம்' },
  title: { en: 'Four steps before\nyour day begins', ta: 'உங்கள் நாளுக்கு முன்\nநான்கு படிகள்' },
}

export function HowWeWork() {
  const t = useT(howCopy)
  const lang = useLang()
  return (
    <section className="relative py-24 md:py-36">
      <Container wide>
        <SectionHeading eyebrow={t.eyebrow} title={t.title} size="t-1" />
        <ol className="relative mt-14 grid gap-4 md:mt-20 md:grid-cols-4 md:gap-5">
          <span aria-hidden="true" className="absolute left-6 right-6 top-6 hidden h-px bg-ruby/25 md:block" />
          {STEPS.map((s, i) => (
            <Reveal key={i} delay={i * 0.1} className="relative">
              <li className="h-full list-none">
                <span className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full bg-ruby text-[15px] font-bold text-white shadow-ruby">{i + 1}</span>
                <div className="mt-5 flex items-center gap-2 text-ruby"><Icon name={s.icon} size={16} /></div>
                <h3 className="mt-2 text-[19px] font-semibold leading-snug text-ink">{s.title[lang]}</h3>
                <p className="mt-2 text-[14.5px] leading-relaxed text-ink/60">{s.body[lang]}</p>
              </li>
            </Reveal>
          ))}
        </ol>
      </Container>
    </section>
  )
}

// ─── Video testimonials ──────────────────────────────────────────────────────

/**
 * Short video testimonials (30–60 s each). `src` is the studio's own clip, uploaded to
 * public/video/ or the CMS; until a clip is there the card shows its poster and quote only.
 */
const VIDEOS: { src: string; poster: ImgKey; name: Bi; meta: Bi; line: Bi }[] = [
  { src: '', poster: 'm_couple_lights', name: { en: 'Priya & Karthik', ta: 'பிரியா & கார்த்திக்' }, meta: { en: 'Wedding · Madurai', ta: 'திருமணம் · மதுரை' }, line: { en: '“They knew our rituals better than our relatives.”', ta: '“எங்கள் சடங்குகள் அவர்களுக்கு நன்றாகத் தெரியும்.”' } },
  { src: '', poster: 'm_couple_garden', name: { en: 'The Fernandes family', ta: 'ஃபெர்னாண்டஸ் குடும்பம்' }, meta: { en: 'Church wedding · Tuticorin', ta: 'ஆலயத் திருமணம் · தூத்துக்குடி' }, line: { en: '“Calm, kind and everywhere at once.”', ta: '“அமைதியாக, அன்பாக, எல்லா இடத்திலும்.”' } },
  { src: '', poster: 'm_couple_field', name: { en: 'Ayesha & Imran', ta: 'ஆயிஷா & இம்ரான்' }, meta: { en: 'Nikah · Trichy', ta: 'நிக்காஹ் · திருச்சி' }, line: { en: '“They respected every custom of ours.”', ta: '“எங்கள் ஒவ்வொரு மரபையும் மதித்தார்கள்.”' } },
  { src: '', poster: 'm_couple_dance', name: { en: 'Meena & family', ta: 'மீனா & குடும்பம்' }, meta: { en: 'Valaikaappu · Dindigul', ta: 'வளைகாப்பு · திண்டுக்கல்' }, line: { en: '“Amma watches the film every week.”', ta: '“அம்மா ஒவ்வொரு வாரமும் அந்த வீடியோவைப் பார்க்கிறார்.”' } },
]

const vidCopy = {
  eyebrow: { en: 'In their own words', ta: 'அவர்களின் வார்த்தைகளில்' },
  title: { en: 'Families, on camera', ta: 'குடும்பங்கள், கேமரா முன்' },
  play: { en: 'Play {name}’s video', ta: '{name} வீடியோவை இயக்கு' },
  close: { en: 'Close video', ta: 'வீடியோவை மூடு' },
}

export function VideoTestimonials() {
  const t = useT(vidCopy)
  const lang = useLang()
  const [open, setOpen] = useState<number | null>(null)
  const v = open === null ? null : VIDEOS[open]
  return (
    <section className="pb-24 md:pb-36">
      <Container wide>
        <SectionHeading eyebrow={t.eyebrow} title={t.title} size="t-2" />
        <Stagger className="mt-10 grid grid-cols-2 gap-3 md:mt-14 md:grid-cols-4 md:gap-5" gap={0.08}>
          {VIDEOS.map((x, i) => (
            <StaggerItem key={i}>
              <button
                type="button"
                disabled={!x.src}
                onClick={() => setOpen(i)}
                aria-label={t.play.replace('{name}', x.name[lang])}
                className="group relative block w-full overflow-hidden rounded-[22px] text-left disabled:cursor-default"
              >
                <Img k={x.poster} w={600} ratio={9 / 14} sizes="(min-width:768px) 22vw, 48vw" className="w-full transition-transform duration-700 group-enabled:group-hover:scale-[1.04]" dark />
                <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                {x.src && (
                  <span className="absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ruby shadow-xl transition-transform duration-300 group-hover:scale-110">
                    <Icon name="play" size={22} />
                  </span>
                )}
                <span className="absolute inset-x-0 bottom-0 p-4 text-white">
                  <span className="block font-display text-[16px] italic leading-snug">{x.line[lang]}</span>
                  <span className="mt-2 block text-[13px] font-semibold">{x.name[lang]}</span>
                  <span className="block text-[12px] text-white/60">{x.meta[lang]}</span>
                </span>
              </button>
            </StaggerItem>
          ))}
        </Stagger>
      </Container>
      <AnimatePresence>
        {v && (
          <Modal open onClose={() => setOpen(null)} label={v.name[lang]} className="!max-w-md !bg-black">
            <motion.video src={v.src} controls autoPlay playsInline className="aspect-[9/16] w-full bg-black" />
          </Modal>
        )}
      </AnimatePresence>
    </section>
  )
}
