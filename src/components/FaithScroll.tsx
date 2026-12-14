import { useRef } from 'react'
import { Link } from 'react-router'
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react'
import { Container, Eyebrow, Img } from './ui'
import { Icon } from './Icon'
import { useT, type Bi } from '../lib/i18n'
import type { ImgKey } from '../lib/images'

/*
 * Hindu → Christian → Muslim: one pinned frame that changes faith as you scroll, so every
 * family sees their own wedding here. The photos are image slots the studio replaces from
 * the admin CMS; until then the church and nikah frames borrow the closest placeholders.
 */

interface Faith { key: string; img: ImgKey; eyebrow: Bi; title: Bi; body: Bi; to: string }

const FAITHS: Faith[] = [
  {
    key: 'hindu', img: 't_temple_mandapam', to: '/book?event=wedding',
    eyebrow: { en: 'Hindu weddings', ta: 'இந்துத் திருமணம்' },
    title: { en: 'Muhurtham, mangalyam and every ritual between', ta: 'முகூர்த்தம், மாங்கல்யம், இடையிலுள்ள ஒவ்வொரு சடங்கும்' },
    body: { en: 'Nalangu to kanyadaanam, mapped with your family so no ritual is missed.', ta: 'நலங்கு முதல் கன்னிகாதானம் வரை, குடும்பத்துடன் திட்டமிட்டு, ஒரு சடங்கும் தவறாமல்.' },
  },
  {
    key: 'christian', img: 'v_wedding_lawn', to: '/book?event=wedding',
    eyebrow: { en: 'Christian weddings', ta: 'கிறிஸ்தவத் திருமணம்' },
    title: { en: 'The aisle, the vows, the church bells', ta: 'பீடம் நோக்கிய நடை, வாக்குறுதிகள், ஆலய மணி' },
    body: { en: 'Quiet coverage inside the church, then a bright reception outside.', ta: 'ஆலயத்தினுள் அமைதியான படப்பிடிப்பு, பின்னர் வெளியே கலகலப்பான வரவேற்பு.' },
  },
  {
    key: 'muslim', img: 'm_ring_hold', to: '/book?event=wedding',
    eyebrow: { en: 'Muslim weddings', ta: 'இஸ்லாமியத் திருமணம்' },
    title: { en: 'Nikah, mehndi and the walima', ta: 'நிக்காஹ், மெஹந்தி, வலீமா' },
    body: { en: 'Respectful coverage that follows your family’s customs and wishes.', ta: 'உங்கள் குடும்ப மரபுகளையும் விருப்பங்களையும் மதிக்கும் படப்பிடிப்பு.' },
  },
]

const copy = {
  eyebrow: { en: 'Every faith, every family', ta: 'ஒவ்வொரு மதமும், ஒவ்வொரு குடும்பமும்' },
  plan: { en: 'Plan this wedding', ta: 'இந்தத் திருமணத்தைத் திட்டமிட' },
}

function Panel({ f, i, progress, reduce }: { f: Faith; i: number; progress: MotionValue<number>; reduce: boolean | null }) {
  const t = useT({ eyebrow: f.eyebrow, title: f.title, body: f.body })
  const c = useT(copy)
  const n = FAITHS.length
  const a = i / n
  const b = (i + 1) / n
  // Each panel fades in over the previous one; the first starts visible, the last stays.
  // Offsets must stay inside 0–1 and rise, or the browser rejects the scroll-linked animation.
  const first = i === 0
  const last = i === n - 1
  const input = first ? [0, b - 0.04, b + 0.08] : last ? [a - 0.08, a + 0.04, 1] : [a - 0.08, a + 0.04, b - 0.04, b + 0.08]
  const output = first ? [1, 1, 0] : last ? [0, 1, 1] : [0, 1, 1, 0]
  const opacity = useTransform(progress, input, output)
  const scale = useTransform(progress, [a, b], [1.08, 1])
  return (
    <motion.div className="absolute inset-0" style={{ opacity: reduce ? (i === 0 ? 1 : 0) : opacity }}>
      <motion.div className="absolute inset-0" style={reduce ? undefined : { scale }}>
        <Img k={f.img} w={1800} sizes="100vw" className="h-full w-full" dark />
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/10" />
      <Container wide className="absolute inset-x-0 bottom-0 pb-12 md:pb-20">
        <p className="t-label text-gold-bright">{t.eyebrow}</p>
        <h3 className="t-2 mt-3 max-w-2xl text-white">{t.title}</h3>
        <p className="t-lead mt-3 max-w-xl text-white/70">{t.body}</p>
        <Link to={f.to} className="mt-6 inline-flex items-center gap-2 text-[15px] font-semibold text-white hover:text-gold-bright">
          {c.plan}<Icon name="arrowRight" size={15} />
        </Link>
      </Container>
    </motion.div>
  )
}

export function FaithScroll() {
  const ref = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const c = useT(copy)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const dot = useTransform(scrollYProgress, v => Math.min(FAITHS.length - 1, Math.floor(v * FAITHS.length)))
  return (
    <section ref={ref} className="theme-fixed relative bg-black" style={{ height: reduce ? 'auto' : `${FAITHS.length * 100}svh` }}>
      <div className={`${reduce ? 'relative' : 'sticky top-0'} h-[100svh] overflow-hidden`}>
        {FAITHS.map((f, i) => <Panel key={f.key} f={f} i={i} progress={scrollYProgress} reduce={reduce} />)}
        <Container wide className="pointer-events-none absolute inset-x-0 top-24 md:top-28">
          <Eyebrow dark>{c.eyebrow}</Eyebrow>
          <div className="mt-4 flex gap-2" aria-hidden="true">
            {FAITHS.map((f, i) => <Dot key={f.key} i={i} active={dot} />)}
          </div>
        </Container>
      </div>
    </section>
  )
}

function Dot({ i, active }: { i: number; active: MotionValue<number> }) {
  const w = useTransform(active, v => (v === i ? 28 : 8))
  const o = useTransform(active, v => (v === i ? 1 : 0.45))
  return <motion.span className="h-2 rounded-full bg-white" style={{ width: w, opacity: o }} />
}
