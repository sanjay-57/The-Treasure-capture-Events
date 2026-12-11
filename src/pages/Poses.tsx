import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { Icon, type IconName } from '../components/Icon'
import { Button, Chip, Container, Eyebrow, Modal, SectionHeading } from '../components/ui'
import { Reveal, Stagger, StaggerItem } from '../components/motion'
import { InkText, ThreadRule } from '../components/lens'
import { useEntry } from '../components/entrances'
import { HowToPose, PoseImage, PosePriceTag } from '../components/poses'
import { EVENTS, type EventKey } from '../lib/data'
import { formatINR, useLang, useT, siteCopy, type Bi } from '../lib/i18n'
import { POSES, POSE_ART, isFeatured, poseById, poseFitsEvent, posePrice, type PoseDef } from '../lib/poses'
import { useDarkHero, useSeo, useTitle } from '../lib/ui'

/*
 * Public pose gallery: the pose photos, so visitors can see the shots we
 * plan before they book. Only poses with a photo are listed. After booking,
 * clients like their favourites in the dashboard pose guide; signature poses
 * are added to their bill there (src/pages/dashboard/Poses.tsx).
 */

const copy = siteCopy({ scope: 'poses', page: 'Poses', section: 'Pose gallery page', route: '/poses' }, {
  eyebrow: { en: 'Pose ideas · for couples', ta: 'போஸ் யோசனைகள் · தம்பதிகளுக்கு' },
  title: { en: 'Know your poses\nbefore the day', ta: 'அந்த நாளுக்கு முன்பே\nபோஸ்களைத் தெரிந்துகொள்ளுங்கள்' },
  lead: {
    en: 'From the engagement ring to the sunset walk, see the shots we plan, with simple steps for each of you. Pick your favourites after booking and our crew arrives with your own shot list.',
    ta: 'நிச்சயதார்த்த மோதிரம் முதல் மாலைச் சூரிய நடை வரை, நாங்கள் திட்டமிடும் படங்களை எளிய வழிமுறைகளுடன் பாருங்கள். முன்பதிவுக்குப் பின் பிடித்தவற்றைத் தேர்ந்தெடுங்கள்; உங்கள் பட்டியலுடன் எங்கள் குழு வரும்.',
  },
  browse: { en: 'Browse the poses', ta: 'போஸ்களைப் பார்க்க' },
  book: { en: 'Book your shoot', ta: 'முன்பதிவு' },

  howEyebrow: { en: 'How it works', ta: 'எப்படி' },
  howTitle: { en: 'No awkward standing around.\nEvery shot, planned.', ta: 'தயக்கம் வேண்டாம்.\nஒவ்வொரு படமும் திட்டமிட்டது.' },

  sigEyebrow: { en: 'Signature poses', ta: 'சிறப்பு போஸ்கள்' },
  sigTitle: { en: 'The moments worth\na little extra', ta: 'கொஞ்சம் கூடுதலுக்குத்\nதகுந்த தருணங்கள்' },
  sigLead: {
    en: 'These take more time, setting up or a second camera, so they carry a small charge. Every other pose is included in your package.',
    ta: 'இவற்றுக்குக் கூடுதல் நேரம், அமைப்பு அல்லது இரண்டாவது கேமரா தேவை; அதனால் சிறு கட்டணம். மற்ற எல்லா போஸ்களும் உங்கள் தொகுப்பில் அடங்கும்.',
  },

  allEyebrow: { en: 'The pose library', ta: 'போஸ் தொகுப்பு' },
  allTitle: { en: 'Pick an occasion', ta: 'நிகழ்வைத் தேர்ந்தெடுங்கள்' },
  allLead: { en: 'Tap a pose to see how each of you stands, sits or moves.', ta: 'ஒவ்வொருவரும் எப்படி நிற்க, அமர, நகர வேண்டும் என்று பார்க்க ஒரு போஸைத் தொடுங்கள்.' },
  all: { en: 'All', ta: 'அனைத்தும்' },
  count: { en: 'poses', ta: 'போஸ்கள்' },
  howTo: { en: 'How to pose', ta: 'எப்படி போஸ்' },
  bookThis: { en: 'Book and add this pose', ta: 'முன்பதிவு செய்து சேர்க்க' },

  ctaTitle: { en: 'Seen a few you love?', ta: 'பிடித்தவை கண்டீர்களா?' },
  ctaLead: {
    en: 'Book your event, then like them in your dashboard. We plan the timing so they fit the day.',
    ta: 'நிகழ்வை முன்பதிவு செய்து, டாஷ்போர்டில் அவற்றைத் தேர்ந்தெடுங்கள். நாளுக்கு ஏற்ப நேரத்தைத் திட்டமிடுவோம்.',
  },
  ctaBtn: { en: 'See packages and book', ta: 'தொகுப்புகள், முன்பதிவு' },
})

const STEPS: { icon: IconName; title: Bi; body: Bi }[] = [
  { icon: 'sparkle', title: { en: 'Browse the ideas', ta: 'யோசனைகளைப் பாருங்கள்' }, body: { en: 'Every pose has a picture, with short notes for her, for him and for the family.', ta: 'ஒவ்வொரு போஸுக்கும் படம், அவளுக்கு, அவனுக்கு, குடும்பத்துக்குக் குறிப்புகளுடன்.' } },
  { icon: 'heart', title: { en: 'Like your favourites', ta: 'பிடித்தவற்றைத் தேர்வு' }, body: { en: 'After booking, your dashboard shows the guide for your event. Like what you want and see the posing time add up.', ta: 'முன்பதிவுக்குப் பின் டாஷ்போர்டில் உங்கள் நிகழ்வுக்கான வழிகாட்டி. பிடித்ததைத் தேர்ந்து, நேரத்தைப் பாருங்கள்.' } },
  { icon: 'camera', title: { en: 'We arrive with your list', ta: 'உங்கள் பட்டியலுடன் வருவோம்' }, body: { en: 'Your photographer gets the shot list on WhatsApp, in order, so nothing is missed on the day.', ta: 'உங்கள் புகைப்படக் கலைஞருக்கு WhatsApp-ல் வரிசையான பட்டியல்; எதுவும் தவறாது.' } },
]

/** Occasions shown as filters, in this order, when they have poses with a photo. */
const OCCASIONS: EventKey[] = ['wedding', 'engagement', 'reception', 'prewedding', 'outdoor', 'puberty', 'babyshower', 'naming', 'earpiercing', 'birthday']
const HERO_POSES = ['eng-rings', 'rec-twirl', 'pre-sunset']

export default function Poses() {
  useTitle({ en: 'Pose ideas', ta: 'போஸ் யோசனைகள்' })
  useSeo({
    en: 'Couple pose ideas for Tamil engagements, receptions and pre-wedding shoots, with simple steps: the rings, the twirl, the dip, a sunset walk, the temple corridor and more. Pick yours after booking.',
    ta: 'நிச்சயதார்த்தம், வரவேற்பு, திருமணத்துக்கு முந்தைய படப்பிடிப்புக்கான தம்பதி போஸ் யோசனைகள், எளிய வழிமுறைகளுடன்: மோதிரம், சுழற்சி, மாலைச் சூரியன், கோயில் பிராகாரம் மற்றும் பல.',
  })
  useDarkHero()
  const t = useT(copy)
  const lang = useLang()
  const { delay, reduce } = useEntry()
  const [picked, setOccasion] = useState<EventKey | 'all' | null>(null)
  const [open, setOpen] = useState<PoseDef | null>(null)

  // Built-in poses that have a photo, featured ones first.
  const pictured = useMemo(() => {
    const list = POSES.filter(p => POSE_ART[p.id])
    return [...list.filter(isFeatured), ...list.filter(p => !isFeatured(p))]
  }, [])
  // An occasion gets a filter once it has at least two photos (one stray shared pose is not a gallery).
  const occasions = OCCASIONS.filter(e => pictured.filter(p => p.events.includes(e)).length >= 2)
  // Start on the first occasion that has photos.
  const occasion = picked ?? occasions[0] ?? 'all'
  const shown = occasion === 'all' ? pictured : pictured.filter(p => poseFitsEvent(p, occasion))
  const signature = pictured.filter(p => posePrice(p) > 0)
  const eventName = (k: EventKey) => EVENTS.find(e => e.key === k)?.name[lang] ?? k
  const bookHref = (p: PoseDef) => `/book?event=${occasion !== 'all' && p.events.includes(occasion) ? occasion : p.events[0] ?? 'wedding'}`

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
              <Button href="#library" size="lg" icon="arrowRight">{t.browse}</Button>
              <Button to="/book" variant="outline-light" size="md">{t.book}</Button>
            </Reveal>
          </div>
          {/* Three photos fanned like cards in a hand; the middle one sits highest. */}
          <div className="relative mx-auto flex w-full max-w-md items-end justify-center" aria-hidden="true">
            {HERO_POSES.map((id, i) => {
              const pose = poseById(id)
              if (!pose) return null
              return (
                <motion.div
                  key={id}
                  className="relative w-[38%] shrink-0 overflow-hidden rounded-[18px] shadow-[0_30px_60px_-24px_rgba(0,0,0,0.7)] ring-1 ring-white/15"
                  style={{ marginInline: '-3%', zIndex: i === 1 ? 2 : 1 }}
                  initial={reduce ? { opacity: 0, rotate: (i - 1) * 7, y: i === 1 ? -18 : 6 } : { opacity: 0, rotate: 0, x: `${(1 - i) * 94}%`, y: 120, scale: 0.9 }}
                  animate={{ opacity: 1, rotate: (i - 1) * 7, x: '0%', y: i === 1 ? -18 : 6, scale: 1 }}
                  transition={reduce ? { duration: 0.5 } : { delay: delay + 0.35 + [0, 0.32, 0.16][i], type: 'spring', stiffness: 80, damping: 15, opacity: { delay: delay + 0.3 + [0, 0.32, 0.16][i], duration: 0.3 } }}
                >
                  <PoseImage pose={pose} eager />
                </motion.div>
              )
            })}
          </div>
        </Container>
      </section>

      <section className="py-20 md:py-32">
        <Container wide>
          <SectionHeading eyebrow={t.howEyebrow} title={t.howTitle} size="t-2" />
          <Stagger className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-3" gap={0.06}>
            {STEPS.map((s, i) => (
              <StaggerItem key={s.icon}>
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ruby-soft text-ruby"><Icon name={s.icon} size={19} /></span>
                <h3 className="mt-5 text-[17px] font-semibold leading-snug text-ink"><span className="mr-1.5 text-ruby">{i + 1}.</span>{s.title[lang]}</h3>
                <p className="mt-2 text-[14.5px] leading-relaxed text-ink/60">{s.body[lang]}</p>
              </StaggerItem>
            ))}
          </Stagger>
        </Container>
      </section>

      {signature.length > 0 && (
        <section className="bg-mist py-20 md:py-32">
          <Container wide>
            <SectionHeading eyebrow={t.sigEyebrow} title={t.sigTitle} lead={t.sigLead} size="t-2" />
            <Stagger className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-5 lg:gap-5" gap={0.06}>
              {signature.map(p => (
                <StaggerItem key={p.id}>
                  <PoseCard pose={p} onOpen={() => setOpen(p)} price={formatINR(posePrice(p))} />
                </StaggerItem>
              ))}
            </Stagger>
          </Container>
        </section>
      )}

      <section id="library" className="scroll-mt-24 py-20 md:py-32">
        <Container wide>
          <SectionHeading eyebrow={t.allEyebrow} title={t.allTitle} lead={t.allLead} size="t-2" />
          <div className="-mx-5 mt-10 flex gap-2 overflow-x-auto px-5 pb-2 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
            {occasions.map(e => (
              <Chip key={e} active={occasion === e} onClick={() => setOccasion(e)}>{eventName(e)}</Chip>
            ))}
            <Chip active={occasion === 'all'} onClick={() => setOccasion('all')}>{t.all}</Chip>
          </div>
          <p className="mt-4 text-[13.5px] text-ink/50">{shown.length} {t.count}</p>
          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-5">
            {shown.map(p => <PoseCard key={p.id} pose={p} onOpen={() => setOpen(p)} />)}
          </div>
        </Container>
      </section>

      <section className="pb-20 md:pb-32">
        <Container wide>
          <div className="flex flex-col items-start justify-between gap-6 rounded-[28px] bg-ruby-soft p-8 md:flex-row md:items-center md:p-12">
            <div>
              <h2 className="t-3 text-ink">{t.ctaTitle}</h2>
              <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-ink/65">{t.ctaLead}</p>
            </div>
            <Button to="/book" variant="ink" icon="arrowRight" className="shrink-0">{t.ctaBtn}</Button>
          </div>
        </Container>
      </section>

      <Modal open={!!open} onClose={() => setOpen(null)} label={open?.title[lang] ?? ''} className="max-w-3xl">
        {open && (
          <div className="grid gap-0 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <PoseImage pose={open} eager className="md:h-full" />
            <div className="p-6 md:p-8">
              <h3 className="t-3 pr-8">{open.title[lang]}</h3>
              <PosePriceTag pose={open} className="mt-3" />
              <p className="mt-3 text-[13px] text-ink/50">{open.events.filter(e => OCCASIONS.includes(e)).map(eventName).join(' · ')}</p>
              <div className="mt-5">
                <HowToPose pose={open} compact />
              </div>
              <Button to={bookHref(open)} variant="ruby" size="sm" icon="arrowRight" className="mt-6">{t.bookThis}</Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  )
}

function PoseCard({ pose, onOpen, price }: { pose: PoseDef; onOpen: () => void; price?: string }) {
  const lang = useLang()
  return (
    <button type="button" onClick={onOpen} className="group block w-full cursor-pointer text-left">
      <span className="relative block overflow-hidden rounded-[20px] ring-1 ring-ink/10 transition duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1.5 group-hover:shadow-[0_30px_60px_-30px_rgba(0,0,0,0.45)]">
        <PoseImage pose={pose} className="transition duration-700 group-hover:scale-[1.03]" />
        {price && (
          <span className="t-label absolute right-3 top-3 flex items-center gap-1 whitespace-nowrap rounded-full bg-white/90 px-2.5 py-1 text-gold-deep theme-light">
            <Icon name="gem" size={11} />{price}
          </span>
        )}
      </span>
      <span className="mt-3.5 block text-[15.5px] font-semibold leading-snug text-ink">{pose.title[lang]}</span>
      {!price && <PosePriceTag pose={pose} className="mt-2" />}
    </button>
  )
}
