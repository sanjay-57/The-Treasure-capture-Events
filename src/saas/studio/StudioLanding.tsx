import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useLenis } from 'lenis/react'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { Icon } from '../../components/Icon'
import { useSeo, useTitle } from '../../lib/ui'
import { PRODUCT } from '../brand'
import { useStudioStore } from '../store'

/**
 * The product's front door: what a signed-out visitor sees on /studio
 * (StudioLayout shows it instead of sending them to sign-in).
 *
 * One screen, built from the studio film (Dec 2026): a bento of the five tools
 * plus the price. A film plays on a loop: each tool card lights up in turn while
 * the headline above it changes and the card acts out what it does, then the
 * price closes the loop with every card lit. Prices follow the plans the TTC
 * admin sets. With reduced motion the page stands still, every card lit.
 */

const title = { en: PRODUCT.name, ta: PRODUCT.name }
const seo = {
  en: 'Photo choosing, RAW-free proofs, pose lists, drive search and event progress for working photographers, under your own logo. From ₹899 a month.',
  ta: 'புகைப்படக் கலைஞர்களுக்கு: படத் தேர்வு, போஸ் பட்டியல், டிரைவ் தேடல், நிகழ்வு முன்னேற்றம், உங்கள் லோகோவின் கீழ்.',
}

const RED = '#c80e2d'
const EASE = [0.16, 1, 0.3, 1] as const

/** How long each beat of the film holds: intro, tools 01–05, then the price. */
const BEATS = [2800, 3600, 3600, 3600, 3600, 3600, 3400]

/** Steps the film forward while it is on screen and the tab is visible. */
function useFilm(run: boolean) {
  const [beat, setBeat] = useState(0)
  useEffect(() => {
    if (!run) return
    const id = window.setTimeout(() => setBeat(b => (b + 1) % BEATS.length), BEATS[beat])
    return () => window.clearTimeout(id)
  }, [beat, run])
  return beat
}

function usePageVisible() {
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden)
  useEffect(() => {
    const on = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])
  return visible
}

/**
 * A card's own little film. While the card is lit it walks through its phases
 * (each `at` is when the next phase starts, in ms); at rest it shows the last one.
 */
function usePhase(active: boolean, at: readonly number[]) {
  const [phase, setPhase] = useState(at.length)
  useEffect(() => {
    if (!active) {
      setPhase(at.length)
      return
    }
    setPhase(0)
    const ids = at.map((ms, i) => window.setTimeout(() => setPhase(i + 1), ms))
    return () => ids.forEach(id => window.clearTimeout(id))
  }, [active, at])
  return phase
}

const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`

export default function StudioLanding() {
  useTitle(title)
  useSeo(seo)
  const lenis = useLenis()
  const plans = useStudioStore(s => s.plans)
  const best = plans.reduce((a, b) => (b.pricePerMonth < a.pricePerMonth ? b : a), plans[0])
  const monthly = plans.find(p => p.months === 1)
  const half = plans.find(p => p.months === 6)

  const stage = useRef<HTMLElement>(null)
  const inView = useInView(stage, { amount: 0.35 })
  const reduce = useReducedMotion()
  const visible = usePageVisible()
  const beat = useFilm(inView && visible && !reduce)

  // Beat 0 is the intro and beat 6 the price: everything lit. Beats 1–5 light one tool.
  const lit = beat >= 1 && beat <= 5 ? beat : 0
  const dim = (n: number) => lit !== 0 && lit !== n

  const toContact = (e: MouseEvent<HTMLAnchorElement>) => {
    const el = document.getElementById('contact')
    if (!el) return
    e.preventDefault()
    if (lenis) lenis.scrollTo(el, { offset: -24 })
    else el.scrollIntoView({ behavior: 'smooth' })
  }

  const headlines: { n?: string; a: string; em: string; b?: string }[] = [
    { a: 'Everything after the shoot. ', em: 'One page.' },
    { n: '01', a: 'Customers ', em: 'heart or swipe', b: ' on their phone — under your logo.' },
    { n: '02', a: 'Only 1 MB proofs upload. ', em: 'RAWs stay on your disks.' },
    { n: '03', a: 'Pose lists by tradition. Their Yes / No ', em: 'becomes your shot list.' },
    { n: '04', a: 'Scan a drive once. ', em: 'Find any shoot', b: ' — even on the shelf.' },
    { n: '05', a: 'Bookings, calendar and ', em: 'progress', b: ' for every event.' },
    { a: 'From ', em: `${rupees(best?.pricePerMonth ?? 899)} / month`, b: ' — and the RAWs stay with you.' },
  ]
  const h = headlines[reduce ? 0 : beat]

  return (
    <div className="min-h-[100svh] bg-[#070707] font-sans text-[#f2f2f2]">
      <header className="border-b border-[#181818]">
        <nav aria-label="Main" className="mx-auto flex h-[68px] max-w-[1760px] items-center gap-6 px-5 sm:px-8 lg:h-[82px] xl:px-[6.25vw]">
          <Link to="/studio" className="font-display text-[22px] leading-none tracking-[-0.01em] text-[#f2f2f2] lg:text-[28px]">
            The Treasure <span className="text-[#ec2a4e]">Captures</span>
          </Link>
          <ul className="ml-auto hidden items-center gap-11 text-[17px] text-[#9a9a9a] md:flex xl:text-[19px]">
            <li><Link to="/" className="transition-colors hover:text-white">Weddings</Link></li>
            <li><Link to="/" className="transition-colors hover:text-white">Portraits</Link></li>
            <li><Link to="/" className="transition-colors hover:text-white">Albums</Link></li>
            <li>
              <Link to="/studio" aria-current="page" className="relative text-white after:absolute after:inset-x-0 after:-bottom-[13px] after:h-[3px] after:rounded-full after:bg-[#c80e2d]">Studio</Link>
            </li>
            <li><a href="#contact" onClick={toContact} className="transition-colors hover:text-white">Contact</a></li>
          </ul>
          <Link to="/studio/login" className="ml-auto rounded-full bg-[#c80e2d] px-4 py-2 text-[14px] font-medium text-white md:hidden">Start now</Link>
        </nav>
      </header>

      <main ref={stage} className="mx-auto max-w-[1760px] px-5 pb-16 sm:px-8 xl:px-[6.25vw]">
        <div className="relative h-[3.9em] overflow-hidden pt-6 font-display text-[24px] leading-[1.25] sm:h-[3.4em] sm:text-[32px] lg:h-[2.6em] lg:pt-7 lg:text-[clamp(34px,2.6vw,50px)]" aria-live="polite">
          <AnimatePresence initial={false}>
            <motion.h1
              key={reduce ? 0 : beat}
              initial={{ y: '110%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '-110%', opacity: 0 }}
              transition={{ duration: 0.7, ease: EASE }}
              className="absolute inset-x-0 font-normal tracking-[-0.01em]"
            >
              {h.n && <span className="mr-[0.45em] align-[0.18em] font-sans text-[0.42em] tracking-[0.18em] text-[#ec2a4e]">{h.n}</span>}
              {h.a}
              <em className="text-[#ec2a4e]">{h.em}</em>
              {h.b}
            </motion.h1>
          </AnimatePresence>
        </div>

        <div className="mt-2 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:h-[clamp(700px,calc(100svh-236px),880px)] lg:grid-cols-4 lg:grid-rows-2 lg:gap-5">
          <Card n="01" title="Photo choosing" active={lit === 1} dim={dim(1)} order={0} className="sm:row-span-2 lg:col-start-1 lg:row-span-2 lg:row-start-1">
            <PhotoChoosing active={lit === 1} />
          </Card>
          <Card n="02" title="RAW stays with you" active={lit === 2} dim={dim(2)} order={1} className="lg:col-start-2 lg:row-start-1">
            <RawStays active={lit === 2} />
          </Card>
          <Card n="04" title="Storage manager" active={lit === 4} dim={dim(4)} order={2} className="lg:col-start-3 lg:row-start-1">
            <StorageManager active={lit === 4} />
          </Card>
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 0.5 }} className="lg:col-start-4 lg:row-start-1">
            <PriceCard
              dim={lit !== 0}
              glow={beat === 6}
              best={best?.pricePerMonth ?? 899}
              bestMonths={best?.months ?? 12}
              monthly={monthly?.pricePerMonth}
              half={half?.pricePerMonth}
            />
          </motion.div>
          <Card n="03" title="Pose manager" active={lit === 3} dim={dim(3)} order={3} className="lg:col-start-2 lg:row-start-2">
            <PoseManager active={lit === 3} />
          </Card>
          <Card n="05" title="Events & progress" active={lit === 5} dim={dim(5)} order={4} className="lg:col-start-3 lg:row-start-2">
            <EventsProgress active={lit === 5} />
          </Card>
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 0.62 }} className="lg:col-start-4 lg:row-start-2">
            <ComingSoon dim={lit !== 0} />
          </motion.div>
        </div>
      </main>

      <footer id="contact" className="border-t border-[#181818]">
        <div className="mx-auto flex max-w-[1760px] flex-col gap-6 px-5 py-12 sm:px-8 md:flex-row md:items-center xl:px-[6.25vw]">
          <div className="min-w-0 flex-1">
            <p className="font-display text-[26px] leading-tight">
              Start your studio <em className="text-[#ec2a4e]">today.</em>
            </p>
            <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-[#8a8a8a]">
              Sign up with your phone number, pay by UPI or bank transfer, and your studio switches on as soon as our team confirms it. {PRODUCT.by}.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/studio/login" className="rounded-xl border border-[#262626] px-5 py-3 text-[15px] text-[#f2f2f2] transition-colors hover:border-[#3a3a3a]">Sign in</Link>
            <Link to="/studio/login" className="inline-flex items-center gap-2 rounded-xl bg-[#c80e2d] px-5 py-3 text-[15px] font-medium text-white transition-colors hover:bg-[#e0193f]">
              Start now <Icon name="arrowRight" size={16} />
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}

/* ── Card shell ─────────────────────────────────────────────────────────── */

function Card({ n, title, active, dim, order, className = '', children }: { n: string; title: string; active: boolean; dim: boolean; order: number; className?: string; children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.9, ease: EASE, delay: 0.1 + order * 0.1 }}
      className={`min-h-[380px] lg:min-h-0 ${className}`}
    >
      <article
        className={`relative flex h-full flex-col overflow-hidden rounded-[24px] border bg-[#111111] p-5 transition-[border-color,opacity,box-shadow] duration-700 xl:p-6 ${
          active ? 'border-[#c80e2d] shadow-[0_0_0_1px_#c80e2d,0_0_70px_-24px_rgba(200,14,45,0.7)]' : 'border-[#1c1c1c]'
        } ${dim ? 'lg:opacity-[0.32]' : ''}`}
      >
        <div aria-hidden="true" className={`pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(200,14,45,0.34),rgba(200,14,45,0)_58%)] transition-opacity duration-700 ${active ? 'opacity-100' : 'opacity-0'}`} />
        <h2 className="relative flex items-baseline gap-2.5 text-[15px] font-normal xl:text-[17px]">
          <span className="text-[#ec2a4e]">{n}</span>
          <span className="text-[#cfcfcf]">{title}</span>
        </h2>
        <div className="relative mt-4 flex min-h-0 flex-1 flex-col xl:mt-5">{children}</div>
      </article>
    </motion.div>
  )
}

const Pop = ({ show, children, className = '', delay = 0 }: { show: boolean; children: ReactNode; className?: string; delay?: number }) => (
  <motion.div initial={false} animate={show ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }} transition={{ duration: 0.45, ease: EASE, delay }} className={className}>
    {children}
  </motion.div>
)

/* ── 01 Photo choosing ──────────────────────────────────────────────────── */

const PHOTO_AT = [900, 1500, 2300, 2900] as const

function PhotoChoosing({ active }: { active: boolean }) {
  const p = usePhase(active, PHOTO_AT)
  const shot = p === 0 ? 'keep' : p === 1 ? 'skip' : 'last'
  const count = p === 0 ? 23 : 24
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2.5">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white font-display text-[13px] text-[#0a0a0a]">R</span>
        <span className="text-[14px] text-[#e8e8e8] xl:text-[15px]">Ravi Studio</span>
        <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-[#c80e2d] px-3 py-1 text-[13px] text-white">
          <Icon name="heart" size={12} fill="currentColor" strokeWidth={0} />
          <span className="font-semibold tabular-nums">{count}</span>
          <span className="text-white/80">/ 60</span>
        </span>
      </div>

      <div className="relative mx-auto mt-6 aspect-[9/10] w-[62%] max-w-[260px]">
        <div aria-hidden="true" className="absolute inset-0 translate-x-[-4px] translate-y-[6px] rotate-[-3deg] rounded-[14px] border border-[#262626] bg-[#1a1a1a]" />
        <AnimatePresence initial={false}>
          {shot === 'keep' && (
            <motion.div key="keep" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1, rotate: 4, x: 10 }} exit={{ x: 220, rotate: 18, opacity: 0 }} transition={{ duration: 0.6, ease: EASE }} className="absolute inset-0 overflow-hidden rounded-[14px] border border-[#2a2a2a]">
              <Bokeh />
              <span className="absolute left-5 top-5 rotate-[-14deg] rounded-md border-2 border-[#ec2a4e] px-2.5 py-0.5 text-[14px] font-bold tracking-[0.16em] text-[#ec2a4e]">♥ KEEP</span>
            </motion.div>
          )}
          {shot === 'skip' && (
            <motion.div key="skip" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1, rotate: -3, x: -6 }} exit={{ x: -220, rotate: -18, opacity: 0 }} transition={{ duration: 0.55, ease: EASE }} className="absolute inset-0 overflow-hidden rounded-[14px] border border-[#2a2a2a]">
              <Bokeh mono />
              <span className="absolute right-5 top-5 rotate-[12deg] rounded-md border-2 border-white/90 px-2.5 py-0.5 text-[14px] font-bold tracking-[0.16em] text-white/90">SKIP</span>
            </motion.div>
          )}
          {shot === 'last' && (
            <motion.div key="last" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.55, ease: EASE }} className="absolute inset-0 overflow-hidden rounded-[14px] border border-[#2a2a2a]">
              <Bokeh />
              <AnimatePresence>
                {p === 2 && (
                  <motion.span key="heart" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 1.3, opacity: 0 }} transition={{ duration: 0.45, ease: EASE }} className="absolute inset-0 flex items-center justify-center text-white">
                    <svg viewBox="0 0 24 24" width="38%" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.1C.8 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.4.7-1.2 2.2-2.4 4.3-2.4 3.7 0 5.9 3.9 4.3 7.4C19.5 16.4 12 21 12 21z" fill="#c80e2d" stroke="#fff" strokeWidth="1.6" /></svg>
                  </motion.span>
                )}
              </AnimatePresence>
              <Pop show={p >= 4} className="absolute bottom-[14%] right-[-6%] rounded-lg bg-white px-3 py-1.5 text-[13px] text-[#111] shadow-[0_8px_24px_-8px_rgba(0,0,0,0.6)]">
                ✎ “crop tighter”
              </Pop>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="mt-5 flex items-center justify-center gap-11">
        <span className={`flex h-14 w-14 items-center justify-center rounded-full border transition-colors ${p === 1 ? 'border-white bg-white/10 text-white' : 'border-[#3a3a3a] text-[#e8e8e8]'}`}>
          <Icon name="x" size={18} />
        </span>
        <motion.span animate={p === 0 || p === 2 ? { scale: [1, 1.14, 1] } : { scale: 1 }} transition={{ duration: 0.5 }} className="flex h-14 w-14 items-center justify-center rounded-full bg-[#c80e2d] text-white">
          <Icon name="heart" size={20} fill="currentColor" strokeWidth={0} />
        </motion.span>
      </div>

      <p className="mt-auto pt-6 text-[15px] leading-[1.6] text-[#8a8a8a] xl:text-[17px]">
        <span className="text-[#f2f2f2]">Your logo, their phone.</span> One WhatsApp link with PIN + QR, in English or Tamil. Picks and notes come back as a filename list for Lightroom.
      </p>
    </div>
  )
}

/** The stand-in wedding photo: a couple against ruby bokeh. */
const DOTS: [number, number, number, number][] = [
  [12, 14, 18, 0.5], [70, 10, 26, 0.35], [82, 30, 14, 0.6], [24, 40, 10, 0.7], [58, 22, 8, 0.8], [88, 58, 20, 0.4],
  [6, 64, 12, 0.5], [40, 12, 14, 0.45], [74, 46, 8, 0.75], [30, 72, 22, 0.3], [64, 70, 10, 0.55], [16, 86, 8, 0.6],
]
function Bokeh({ mono = false }: { mono?: boolean }) {
  return (
    <div aria-hidden="true" className={`absolute inset-0 ${mono ? 'grayscale' : ''}`} style={{ background: 'radial-gradient(120% 90% at 50% 35%, #b0153a 0%, #6a0a20 42%, #1c0309 100%)' }}>
      {DOTS.map(([x, y, r, o], i) => (
        <span key={i} className="absolute rounded-full bg-[#ffd3dc]" style={{ left: `${x}%`, top: `${y}%`, width: r, height: r, opacity: o, filter: `blur(${r > 14 ? 3 : 1}px)` }} />
      ))}
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
        <g fill="#16020a" opacity="0.88">
          <ellipse cx="43" cy="47" rx="6.2" ry="7.2" />
          <ellipse cx="58" cy="47" rx="6" ry="7" />
          <path d="M28 100c0-26 6-41 15-41s11 12 11 41z" />
          <path d="M47 100c0-29 3-41 11-41 9 0 15 15 15 41z" />
        </g>
      </svg>
    </div>
  )
}

/* ── 02 RAW stays with you ──────────────────────────────────────────────── */

const RAW_AT = [500, 1100, 1800, 2500, 3000] as const

function RawStays({ active }: { active: boolean }) {
  const p = usePhase(active, RAW_AT)
  return (
    <div className="flex h-full flex-col px-1 xl:px-4">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#c80e2d] text-[10px] font-bold text-white">NEF</span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[12.5px] text-[#e8e8e8]">DSC_0212.NEF</span>
          <span className="block truncate text-[10.5px] text-[#7a7a7a]">48.2 MB · stays on your computer</span>
        </span>
        <Icon name="lock" size={15} className="text-[#cfcfcf]" />
      </div>
      <div className="relative ml-[19px] h-[38px]">
        <motion.span initial={false} animate={{ scaleY: p >= 1 ? 1 : 0 }} transition={{ duration: 0.5, ease: EASE }} className="absolute left-0 top-0 h-full w-[2px] origin-top bg-[#c80e2d]" />
        <Pop show={p >= 1} className="absolute left-4 top-1/2 -translate-y-1/2 text-[10px] text-[#6a6a6a]">reads the camera’s own preview</Pop>
      </div>
      <Pop show={p >= 1} className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-[10px] font-bold text-[#111]">JPG</span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[12.5px] text-[#e8e8e8]">Proof · 2048 px · watermark</span>
          <span className="block truncate text-[10.5px] text-[#7a7a7a]">uploads only <b className="text-[13px] font-semibold text-[#f2f2f2]">{p >= 2 ? '1.1' : '48.2'}</b> MB</span>
        </span>
        <Pop show={p >= 2} className="rounded-full border border-[#c80e2d] px-2 py-0.5 text-[10px] text-[#ec2a4e]">−98%</Pop>
      </Pop>
      <Pop show={p >= 3} className="mt-4 rounded-[14px] border border-[#1f1f1f] bg-[#0d0d0d] p-3.5">
        <p className="text-[10.5px] text-[#7a7a7a]">Whole wedding · 2,184 photos</p>
        <p className="mt-1.5 font-display text-[24px] leading-none xl:text-[27px]">
          <span className={`transition-colors duration-500 ${p >= 4 ? 'text-[#8a8a8a] line-through decoration-[1.5px]' : 'text-[#f2f2f2]'}`}>100 GB</span>
          {p >= 4 && <motion.span initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="ml-2.5 text-[#ec2a4e]">380 MB</motion.span>}
        </p>
        <div className="mt-3 h-[5px] overflow-hidden rounded-full bg-[#222]">
          <motion.span initial={false} animate={{ width: p >= 4 ? '4%' : '100%' }} transition={{ duration: 0.9, ease: EASE }} className="block h-full rounded-full bg-[#c80e2d]" />
        </div>
        <div className={`mt-3 flex h-8 items-center justify-center gap-1.5 rounded-full text-[11px] transition-colors duration-300 ${p >= 5 ? 'bg-white text-[#111]' : 'border border-[#c80e2d]/70 text-[#e8e8e8]'}`}>
          {p >= 5 ? <><Icon name="check" size={12} /> Copied — paste into Lightroom</> : <><Icon name="copy" size={12} /> Copy 24 filenames for Lightroom</>}
        </div>
      </Pop>
    </div>
  )
}

/* ── 03 Pose manager ────────────────────────────────────────────────────── */

const POSE_AT = [400, 1000, 1600, 2200, 2800] as const
const POSES: { name: string; yes: boolean; v: number }[] = [
  { name: 'Forehead touch', yes: true, v: 0 },
  { name: 'Garland moment', yes: true, v: 1 },
  { name: 'Look back', yes: false, v: 2 },
  { name: 'Family row', yes: true, v: 3 },
]

function PoseManager({ active }: { active: boolean }) {
  const p = usePhase(active, POSE_AT)
  return (
    <div className="flex h-full flex-col px-1 xl:px-4">
      <div className="flex items-baseline justify-between text-[9.5px] tracking-[0.16em] text-[#7a7a7a]">
        <span>POSE LIST · WEDDING</span>
        <span className="tracking-normal">Customer answers</span>
      </div>
      <div className="mt-2.5 flex gap-1.5 text-[10.5px]">
        <span className="rounded-full bg-white px-2.5 py-1 text-[#111]">Hindu</span>
        <span className="rounded-full border border-[#2e2e2e] px-2.5 py-1 text-[#cfcfcf]">Christian</span>
        <span className="rounded-full border border-[#2e2e2e] px-2.5 py-1 text-[#cfcfcf]">Muslim</span>
      </div>
      <div className="mt-3 grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-2">
        {POSES.map((pose, i) => {
          const answered = p >= Math.min(2 + i, 4)
          const on = answered && pose.yes
          return (
            <div key={pose.name} className={`relative flex flex-col overflow-hidden rounded-[10px] border p-2 transition-colors duration-500 ${on ? 'border-[#c80e2d] bg-[#c80e2d]/[0.06]' : 'border-[#232323]'} ${answered && !pose.yes ? 'opacity-45' : ''}`}>
              <Couple v={pose.v} drawn={p >= 1} />
              <span className="mt-auto truncate text-[10.5px] text-[#cfcfcf]">{pose.name}</span>
              <Pop show={answered} className="absolute right-1.5 top-1.5">
                {pose.yes ? (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-[#c80e2d] px-1.5 py-[1px] text-[9px] text-white"><Icon name="check" size={9} />Yes</span>
                ) : (
                  <span className="inline-flex items-center gap-0.5 rounded-full border border-[#3a3a3a] px-1.5 py-[1px] text-[9px] text-[#9a9a9a]"><Icon name="x" size={9} />No</span>
                )}
              </Pop>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Two stick figures; `v` changes how they lean so the four poses differ. */
function Couple({ v, drawn }: { v: number; drawn: boolean }) {
  const lean = [[2, -2], [0, 0], [-3, 3], [1, -1]][v] ?? [0, 0]
  const [l, r] = lean
  const paths = [
    `M${20 + l} 30 L${20 + l} 50 M${20 + l} 50 L${15 + l} 68 M${20 + l} 50 L${25 + l} 68 M${20 + l} 36 L${12 + l} 46 M${20 + l} 36 L${30} 44`,
    `M${40 + r} 30 L${40 + r} 50 M${40 + r} 50 L${35 + r} 68 M${40 + r} 50 L${45 + r} 68 M${40 + r} 36 L${30} 44 M${40 + r} 36 L${48 + r} 46`,
  ]
  return (
    <svg viewBox="0 0 60 72" className="mx-auto h-[62%] max-h-[70px] w-auto text-[#d8d8d8]" aria-hidden="true">
      <circle cx={20 + l} cy={23} r={6} fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx={40 + r} cy={23} r={6} fill="none" stroke="currentColor" strokeWidth="1.6" />
      {v === 3 && <circle cx={30} cy={30} r={4} fill="none" stroke="currentColor" strokeWidth="1.4" />}
      {paths.map((d, i) => (
        <motion.path key={i} d={d} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" initial={false} animate={{ pathLength: drawn ? 1 : 0 }} transition={{ duration: 0.8, ease: EASE, delay: i * 0.12 }} />
      ))}
    </svg>
  )
}

/* ── 04 Storage manager ─────────────────────────────────────────────────── */

const DRIVE_AT = [600, 1100, 1500, 1900, 2400, 3000] as const
const FOLDERS: { name: string; items: string; bar: string }[] = [
  { name: 'Haldi', items: '412', bar: '19%' },
  { name: 'Muhurtham', items: '1,036', bar: '47%' },
  { name: 'Reception', items: '736', bar: '34%' },
]

function StorageManager({ active }: { active: boolean }) {
  const p = usePhase(active, DRIVE_AT)
  const scanned = p >= 3
  return (
    <div className="flex h-full flex-col px-1 xl:px-4">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#2e2e2e] text-[#cfcfcf]">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="3" y="7" width="18" height="10" rx="2" /><path d="M7 12h5" /><circle cx="16.5" cy="12" r="1" fill="currentColor" /></svg>
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[12.5px] text-[#e8e8e8]">Drive A · 4 TB</span>
          <span className="block truncate text-[10.5px] text-[#7a7a7a]">Black case · Shelf 1</span>
        </span>
        <span className="shrink-0 text-[10px] text-[#8a8a8a]">{scanned ? 'Scanned once ✓' : 'Scanning…'}</span>
      </div>
      <div className="mt-3 h-[4px] overflow-hidden rounded-full bg-[#222]">
        <motion.span initial={false} animate={{ width: p >= 3 ? '100%' : `${[30, 55, 80][p] ?? 100}%` }} transition={{ duration: 0.5, ease: EASE }} className={`block h-full rounded-full transition-colors duration-500 ${scanned ? 'bg-[#c80e2d]' : 'bg-white/80'}`} />
      </div>

      <Pop show={p >= 1} className="mt-3 flex items-baseline gap-2 border-b-2 border-[#c80e2d] pb-1.5 text-[11.5px]">
        <span className="h-2 w-2 shrink-0 translate-y-[-1px] rounded-[2px] bg-[#c80e2d]" />
        <span className="min-w-0 flex-1 truncate text-[#e8e8e8]">Priya_Arjun_Wedding</span>
        <span className="tabular-nums text-[#e8e8e8]">2,184</span>
        <span className="text-[10px] text-[#6a6a6a]">items</span>
      </Pop>
      <div className="ml-3">
        {FOLDERS.map((f, i) => (
          <Pop key={f.name} show={p >= 2 + i} className="mt-2">
            <div className="flex items-baseline gap-2 text-[11px]">
              <span className="text-[#5a5a5a]">└</span>
              <span className="min-w-0 flex-1 truncate text-[#cfcfcf]">{f.name}</span>
              <span className="tabular-nums text-[#cfcfcf]">{f.items}</span>
              <span className="text-[10px] text-[#6a6a6a]">items</span>
            </div>
            <div className="mt-1 h-[2px] rounded-full bg-[#222]">
              <motion.span initial={false} animate={{ width: p >= 2 + i ? f.bar : '0%' }} transition={{ duration: 0.7, ease: EASE }} className="block h-full rounded-full bg-white/90" />
            </div>
          </Pop>
        ))}
      </div>

      <div className="mt-auto pt-3">
        <Pop show={p >= 5} className="flex h-9 items-center gap-2 rounded-full bg-white px-3.5 text-[12px] text-[#111]">
          <Icon name="search" size={11} className="text-[#8a8a8a]" />
          Priya <span className="h-3.5 w-px animate-pulse bg-[#c80e2d]" />
        </Pop>
        <Pop show={p >= 6} className="mt-2 flex h-9 items-center justify-between rounded-lg bg-[#c80e2d] px-3 text-[11px] text-white">
          <span>Priya &amp; Arjun · RAWs</span>
          <span className="font-semibold">Drive A · Shelf 1</span>
        </Pop>
      </div>
    </div>
  )
}

/* ── 05 Events & progress ───────────────────────────────────────────────── */

const EVENTS_AT = [500, 1100, 1700, 2300] as const
const EVENTS: { who: string; what: string; status: string; done?: boolean; bar: string }[] = [
  { who: 'Priya & Arjun', what: 'Wedding', status: 'Delivered ✓', done: true, bar: '100%' },
  { who: 'Karthik & Divya', what: 'Engagement', status: 'Selecting photos', bar: '58%' },
  { who: 'Meena', what: 'Baby shower', status: 'Shoot booked', bar: '20%' },
]
/** February 2026 starts on a Sunday, so day 1 sits under S. */
const DAYS = Array.from({ length: 28 }, (_, i) => i + 1)
const MARKED = new Set([3, 8, 21, 26])

function EventsProgress({ active }: { active: boolean }) {
  const p = usePhase(active, EVENTS_AT)
  return (
    <div className="flex h-full flex-col px-1 xl:px-4">
      <div className="flex items-baseline justify-between">
        <span className="font-display text-[15.5px] text-[#e8e8e8] xl:text-[17px]">February 2026</span>
        <span className="text-[10px] tracking-[0.2em] text-[#5a5a5a]">‹ ›</span>
      </div>
      <div className="mt-2 grid grid-cols-7 text-center text-[8.5px] text-[#5a5a5a]">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i}>{d}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-y-[3px] text-center text-[10px] text-[#9a9a9a]">
        {DAYS.map(d => (
          <span key={d} className="relative mx-auto flex h-[19px] w-[26px] items-center justify-center">
            {d === 12 ? (
              <motion.span initial={false} animate={{ scale: p >= 1 ? 1 : 0.6, opacity: p >= 1 ? 1 : 0.4 }} transition={{ duration: 0.4, ease: EASE }} className="absolute inset-0 rounded-md bg-[#c80e2d]" />
            ) : null}
            <span className={`relative ${d === 12 ? 'text-white' : ''}`}>{d}</span>
            {MARKED.has(d) && <span className="absolute -bottom-[2px] left-1/2 h-[3px] w-[3px] -translate-x-1/2 rounded-full bg-[#ec2a4e]" />}
          </span>
        ))}
      </div>
      <div className="mt-auto space-y-1.5 pt-2.5">
        {EVENTS.map((e, i) => (
          <Pop key={e.who} show={p >= 2 + i} className="rounded-[10px] border border-[#1f1f1f] bg-[#0d0d0d] px-2.5 pb-1.5 pt-2">
            <div className="flex items-center gap-2 text-[10.5px]">
              <span className="min-w-0 flex-1 truncate">
                <span className="text-[#e8e8e8]">{e.who}</span>
                <span className="text-[#6a6a6a]"> · {e.what}</span>
              </span>
              <span className={`shrink-0 rounded-full px-2 py-[1px] text-[9px] ${e.done ? 'bg-[#c80e2d] text-white' : 'border border-[#3a3a3a] text-[#cfcfcf]'}`}>{e.status}</span>
            </div>
            <div className="mt-1.5 h-[2px] rounded-full bg-[#222]">
              <motion.span initial={false} animate={{ width: p >= 2 + i ? e.bar : '0%' }} transition={{ duration: 0.8, ease: EASE, delay: 0.15 }} className={`block h-full rounded-full ${e.done ? 'bg-[#c80e2d]' : 'bg-white/90'}`} />
            </div>
          </Pop>
        ))}
      </div>
    </div>
  )
}

/* ── Price and coming soon ──────────────────────────────────────────────── */

function PriceCard({ dim, glow, best, bestMonths, monthly, half }: { dim: boolean; glow: boolean; best: number; bestMonths: number; monthly?: number; half?: number }) {
  return (
    <article
      className={`relative flex h-full min-h-[380px] flex-col rounded-[24px] p-6 text-white transition-[opacity,box-shadow] duration-700 lg:min-h-0 xl:p-8 ${dim ? 'lg:opacity-[0.42]' : ''}`}
      style={{ background: RED, boxShadow: glow ? '0 0 90px -10px rgba(200,14,45,0.75)' : '0 0 0 0 rgba(200,14,45,0)' }}
    >
      <p className="text-[12px] tracking-[0.3em] text-white/80 xl:text-[14px]">PLANS FROM</p>
      <p className="mt-3 font-display text-[64px] leading-[0.95] xl:text-[88px]">{rupees(best)}</p>
      <p className="mt-3 text-[15px] text-white/90 xl:text-[18px]">per month · {bestMonths} months · best value</p>
      <div className="mt-auto pt-5 text-[13.5px] leading-[1.7] text-white/75 xl:text-[16px]">
        {(monthly || half) && (
          <p>
            {monthly ? `1 month ${rupees(monthly)}` : null}
            {monthly && half ? ' · ' : null}
            {half ? `6 months ${rupees(half)}/mo` : null}
          </p>
        )}
        <p>Pay by UPI or bank transfer</p>
      </div>
      <Link to="/studio/login" className="mt-6 flex h-14 items-center justify-center gap-2 rounded-xl bg-white text-[16px] text-[#111] transition-transform hover:-translate-y-px xl:h-[62px] xl:text-[18px]">
        Start now <Icon name="arrowRight" size={18} />
      </Link>
    </article>
  )
}

function ComingSoon({ dim }: { dim: boolean }) {
  return (
    <article className={`relative flex h-full min-h-[380px] flex-col items-center justify-center overflow-hidden rounded-[24px] border border-dashed border-[#2a2a2a] p-6 text-center transition-opacity duration-700 lg:min-h-0 ${dim ? 'lg:opacity-[0.42]' : ''}`}>
      {/* A blurred glimpse of what is coming, behind the lock. */}
      <div aria-hidden="true" className="absolute inset-x-8 top-10 bottom-10 rounded-[18px] border border-[#1c1c1c] bg-[#0e0e0e] opacity-70 blur-[5px]">
        <div className="mx-6 mt-8 h-4 rounded-full bg-[#1c1c1c]" />
        <div className="mx-6 mt-3 h-4 w-1/2 rounded-full bg-[#1c1c1c]" />
        <div className="absolute bottom-8 left-6 h-6 w-2/5 rounded-full bg-[#2a0c13]" />
      </div>
      <span className="relative flex h-[68px] w-[68px] items-center justify-center rounded-full bg-white text-[#111] xl:h-[76px] xl:w-[76px]">
        <Icon name="lock" size={24} />
      </span>
      <p className="relative mt-5 font-display text-[28px] xl:text-[34px]">Coming soon</p>
      <p className="relative mt-2 text-[14px] leading-[1.7] text-[#9a9a9a] xl:text-[16px]">
        Invitations with Google Maps
        <br />
        Album design from the picks
      </p>
    </article>
  )
}
