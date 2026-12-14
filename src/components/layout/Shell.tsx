import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate, useOutlet } from 'react-router'
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from 'motion/react'
import { useLenis } from 'lenis/react'
import { Nav } from './Nav'
import { Footer } from './Footer'
import { LeadPopup } from './LeadPopup'
import { MinnalAssistant } from '../MinnalAssistant'
import { EASE } from '../motion'
import { Icon, LogoMark } from '../Icon'
import { toast, useUi } from '../../lib/ui'
import { useMyOrder, useStore } from '../../lib/store'
import { COMMON, COPY_REGISTRY, LOCATE_PARAM, isAdminPath, useLang, useT } from '../../lib/i18n'
import { langFromSearch, withLangParam } from '../../lib/seo'
import { WA_HELLO, waLink } from '../../lib/phone'
import { markTransition } from '../../lib/transition'
import { ApertureShutter, SHUTTER_MS } from './ApertureShutter'
import { DoodleTrail } from '../doodle/DoodleTrail'
import { ExposureDial } from './ExposureDial'
import { ShutterPress } from './ShutterPress'

/**
 * Pages that arrive like a print in the developer tray instead of through the aperture:
 * pale, warm and low in contrast, then coming up to full colour. Sign-in and the
 * client dashboard are places guests come back to often, where the shutter would feel heavy.
 */
const DEVELOP = (path: string) => /^\/(login|dashboard)(\/|$)/.test(path)
const UNDEVELOPED = 'sepia(0.75) brightness(1.65) contrast(0.55) saturate(0.35) blur(1.5px)'
const DEVELOPED = 'sepia(0) brightness(1) contrast(1) saturate(1) blur(0px)'

/**
 * Outlet with page transitions. The outgoing page fades up and blurs out,
 * the page scrolls to top while hidden, then the new page rises in.
 * `groupBy` lets nested layouts (booking, dashboard) keep their chrome
 * mounted while only their inner outlet transitions.
 */
export function AnimatedOutlet({ groupBy, scrollTop = true, className = '' }: { groupBy?: (path: string) => string; scrollTop?: boolean; className?: string }) {
  const location = useLocation()
  const outlet = useOutlet()
  const lenis = useLenis()
  const reduce = useReducedMotion()
  const key = groupBy ? groupBy(location.pathname) : location.pathname
  const develop = !reduce && DEVELOP(location.pathname)

  return (
    <AnimatePresence
      mode="wait"
      initial={false}
      onExitComplete={() => {
        if (!scrollTop) return
        if (lenis) lenis.scrollTo(0, { immediate: true, force: true })
        else window.scrollTo(0, 0)
      }}
    >
      <motion.div
        key={key}
        className={className}
        // A focus pull: the new page arrives a touch large and soft, and racks sharp.
        style={{ transformOrigin: '50% 45vh' }}
        initial={reduce ? { opacity: 0 } : develop ? { opacity: 0, filter: UNDEVELOPED } : { opacity: 0, scale: 1.035, filter: 'blur(10px)' }}
        // Clear filter/transform when done: both create a containing block that would trap position:fixed children.
        animate={develop
          ? { opacity: 1, filter: DEVELOPED, transition: { opacity: { duration: 0.5, ease: EASE }, filter: { duration: 1.6, ease: [0.3, 0, 0.2, 1] } }, transitionEnd: { filter: 'none' } }
          : { opacity: 1, scale: 1, filter: 'blur(0px)', transition: { duration: 0.95, ease: EASE }, transitionEnd: { filter: 'none', transform: 'none' } }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.985, filter: 'blur(6px)', transition: { duration: 0.35, ease: [0.4, 0, 1, 1] } }}
      >
        {outlet}
      </motion.div>
    </AnimatePresence>
  )
}

/**
 * Keeps <html lang> in sync so the CSS font and type-scale switch with the
 * language, and ties the language to the URL on public pages: ?lang=ta or
 * ?lang=en on arrival sets it, and a toggle rewrites the URL (Tamil adds
 * ?lang=ta, English drops it). Internal links carry no param; the store remembers.
 */
export function LangSync() {
  const lang = useLang()
  const storeLang = useStore(s => s.lang)
  const location = useLocation()
  const navigate = useNavigate()
  const admin = isAdminPath(location.pathname)
  const prev = useRef(storeLang)

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  // URL → store
  useEffect(() => {
    const want = langFromSearch(location.search)
    if (!admin && want && want !== useStore.getState().lang) useStore.getState().setLang(want)
  }, [location.search, admin])

  // store → URL, only when the language actually changes (a toggle)
  useEffect(() => {
    if (prev.current === storeLang) return
    prev.current = storeLang
    if (admin) return
    const search = withLangParam(location.search, storeLang)
    if (search !== location.search) navigate({ pathname: location.pathname, search, hash: location.hash }, { replace: true, preventScrollReset: true, state: location.state })
  }, [storeLang, admin, location, navigate])
  return null
}

/** The thin bar along the top. Wide screens with the exposure dial don't need it. */
export function ScrollProgress({ dial = false }: { dial?: boolean }) {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 })
  return <motion.div className={`fixed inset-x-0 top-0 z-[60] h-[2px] origin-left bg-ruby ${dial ? 'md:hidden' : ''}`} style={{ scaleX }} />
}

/**
 * Notices arrive as Polaroids: the print slides up out of the camera at a slight tilt and
 * its picture (the message) develops from pale and warm to full contrast, with the
 * studio's mark written in the margin underneath.
 */
export function Toaster() {
  const toasts = useUi(s => s.toasts)
  const lang = useLang()
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(9.5rem+env(safe-area-inset-bottom))] z-[90] md:bottom-24 flex flex-col items-center gap-3 px-4">
      <AnimatePresence>
        {toasts.map((t, i) => (
          <motion.div
            key={t.id}
            layout
            role="status"
            initial={{ opacity: 0, y: 70, rotate: -7, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, rotate: i % 2 ? 1.4 : -1.6, scale: 1 }}
            exit={{ opacity: 0, y: 24, rotate: 4, scale: 0.96, transition: { duration: 0.3 } }}
            transition={{ type: 'spring', stiffness: 240, damping: 20 }}
            className="max-w-sm rounded-[3px] bg-[#fbf8f2] p-1.5 pb-0 shadow-[0_22px_40px_-18px_rgba(0,0,0,0.65)]"
          >
            <div className={`polaroid-develop flex items-center gap-2.5 rounded-[2px] px-4 py-3 text-sm font-medium text-white [&>svg]:shrink-0 ${t.tone === 'ruby' ? 'bg-ruby-deep' : 'bg-[#16141a]'}`}>
              <Icon name="check" size={16} strokeWidth={2.2} />
              {t.text}
            </div>
            <p className="px-1.5 py-1.5 text-right font-display text-[12px] italic leading-none text-[#4a3f37]/70">
              {lang === 'ta' ? 'Treasure Captures · இப்போது' : 'Treasure Captures · just now'}
            </p>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

/** Top-level group key: nested flows keep their layout mounted across steps. */
const groupTopLevel = (path: string) => {
  const seg = path.split('/')[1]
  return seg === 'book' || seg === 'dashboard' ? seg : path
}

/** Public marketing pages get the booking dock; flows with their own bottom bars (and the gallery's filter bar) don't. */
const ctaBarPath = (path: string) => !/^\/(book|dashboard|admin|login|gallery\/?$|i\/)/.test(path)

const ctaCopy = {
  whatsapp: { en: 'WhatsApp', ta: 'வாட்ஸ்அப்' },
  call: { en: 'Call us', ta: 'அழைக்க' },
}

/**
 * "Reserve your day", at the bottom of the screen instead of in the nav bar: a dock with
 * WhatsApp, Call and the booking button. Full width on phones, a small floating pill
 * centred between Minnal and the exposure dial on desktop. It rises once the hero (with
 * its own buttons) has scrolled away and sinks again when the footer, which has its own
 * call to book, comes into view. A client with an order doesn't get it: their order sits
 * in the nav bar.
 */
function BookDock() {
  const t = useT(ctaCopy)
  const c = useT(COMMON)
  const lang = useLang()
  const studio = useStore(s => s.cms.studio)
  const order = useMyOrder()
  const wa = waLink(studio.whatsapp, WA_HELLO[lang])
  const { scrollY } = useScroll()
  const [past, setPast] = useState(false)
  const [atFooter, setAtFooter] = useState(false)
  useMotionValueEvent(scrollY, 'change', y => setPast(y > window.innerHeight * 0.6))
  useEffect(() => {
    const el = document.getElementById('site-footer')
    if (!el) return
    const io = new IntersectionObserver(([e]) => setAtFooter(e.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const show = past && !atFooter && !order
  const ghost = 'flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3 text-[14px] font-medium text-white/90 transition-colors duration-200 hover:bg-white/10 active:translate-y-px min-[400px]:px-4'
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: '130%' }}
          animate={{ y: 0 }}
          exit={{ y: '130%' }}
          transition={{ duration: 0.45, ease: EASE }}
          className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:pb-6 print:hidden"
        >
          <div className="glass-ruby-dark pointer-events-auto flex w-full max-w-md items-center gap-1.5 rounded-full p-1.5 shadow-[0_24px_50px_-18px_rgba(0,0,0,0.6)] md:w-auto">
            <a href={wa} target="_blank" rel="noopener" aria-label={t.whatsapp} className={ghost}>
              <Icon name="whatsapp" size={18} className="shrink-0" />
              <span className="max-[399px]:sr-only md:sr-only">{t.whatsapp}</span>
            </a>
            <a href={`tel:${studio.phone.replace(/\s/g, '')}`} aria-label={t.call} className={ghost}>
              <Icon name="phone" size={17} className="shrink-0" />
              <span className="max-[399px]:sr-only md:sr-only">{t.call}</span>
            </a>
            <Link to="/book" className="btn-ruby group flex h-11 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full pl-5 pr-2 text-[14px] font-semibold transition-colors duration-200 active:translate-y-px md:flex-none">
              <span className="truncate">{c.book}</span>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-rotate-45">
                <Icon name="arrowRight" size={14} />
              </span>
            </Link>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Where the curtain says the guest is going, by first path segment. */
const CURTAIN_LABEL: Record<string, { en: string; ta: string }> = {
  '': { en: 'Home', ta: 'முகப்பு' },
  gallery: { en: 'Gallery', ta: 'காட்சியகம்' },
  services: { en: 'Services', ta: 'சேவைகள்' },
  about: { en: 'About us', ta: 'எங்களைப் பற்றி' },
  contact: { en: 'Contact', ta: 'தொடர்பு' },
  invitations: { en: 'E-invitations', ta: 'மின் அழைப்பிதழ்' },
  photography: { en: 'Photography', ta: 'புகைப்படம்' },
  book: { en: 'Book a shoot', ta: 'முன்பதிவு' },
  'for-photographers': { en: 'For photographers', ta: 'புகைப்படக் கலைஞர்களுக்கு' },
}

/**
 * Between pages, a lens aperture stops down over the old page, holds shut on the studio's
 * mark and the name of the page ahead, then opens onto the new one (see ApertureShutter).
 * It covers the old page's fade-out and the jump to the top, so the swap itself is never
 * seen. Skipped on first load, inside the booking and dashboard flows, and when motion is
 * reduced.
 */
function PageCurtain() {
  const { pathname } = useLocation()
  const lang = useLang()
  const reduce = useReducedMotion()
  const key = groupTopLevel(pathname)
  const first = useRef(key)
  const [run, setRun] = useState<{ key: string; n: number } | null>(null)
  useEffect(() => {
    if (key === first.current) return
    first.current = key
    // Sign-in and the dashboard develop in place instead (see AnimatedOutlet).
    if (reduce || DEVELOP(key)) return
    // Heroes wait for the iris to start opening before their entry plays.
    markTransition(SHUTTER_MS * 0.6)
    setRun(r => ({ key, n: (r?.n ?? 0) + 1 }))
  }, [key, reduce])
  const label = CURTAIN_LABEL[pathname.split('/')[1] ?? '']
  if (!run) return null
  return <ApertureShutter key={run.n} label={label?.[lang]} onDone={() => setRun(r => (r?.n === run.n ? null : r))} />
}

export function SiteLayout() {
  const { pathname } = useLocation()
  const ctaBar = ctaBarPath(pathname)
  // The booking and dashboard flows have their own bars in that corner.
  const dial = !/^\/(book|dashboard)(\/|$)/.test(pathname)
  return (
    <div className="flex min-h-[100svh] flex-col">
      <ScrollProgress dial={dial} />
      {dial && <ExposureDial />}
      <ShutterPress />
      <PageCurtain />
      <Nav />
      <main className="relative flex-1">
        <AnimatedOutlet groupBy={groupTopLevel} />
        <DoodleTrail key={pathname} path={pathname} />
      </main>
      <Footer ctaBar={ctaBar} />
      {ctaBar && <BookDock />}
      <LeadPopup />
      <MinnalAssistant />
      <CmsLocate />
    </div>
  )
}

// ─── "Show on site" from the CMS ─────────────────────────────────────────────

/** Spaces vary once words are split into animated spans, so compare without them. */
const squash = (s: string) => s.replace(/\s+/g, '').toLowerCase()

/** The smallest visible element whose text contains the needle, or a field whose placeholder/label does. */
function findTextElement(value: string): HTMLElement | null {
  // Text with runtime placeholders ({n}, %s) only matches up to the first one; long text by its opening.
  const needle = squash(value.split(/[{%]/)[0].split('\n')[0]).slice(0, 48)
  if (needle.length < 2) return null
  const root = document.body
  let best: HTMLElement | null = null
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
    acceptNode: n => {
      const el = n as HTMLElement
      if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.dataset.cmsLocate) return NodeFilter.FILTER_REJECT
      if (!squash(el.textContent ?? '').includes(needle)) return NodeFilter.FILTER_REJECT
      return el.getClientRects().length ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
    },
  })
  // Walk down the first matching branch to its deepest element; stop at the next separate match.
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (best && !best.contains(n)) break
    best = n as HTMLElement
  }
  if (best) return best
  for (const el of root.querySelectorAll<HTMLElement>('[placeholder],[aria-label],[title]')) {
    const attr = el.getAttribute('placeholder') ?? el.getAttribute('aria-label') ?? el.getAttribute('title') ?? ''
    if (squash(attr).includes(needle) && el.getClientRects().length) return el
  }
  return null
}

/**
 * Opened from Admin → Website CMS with ?cms-find=<target>: scrolls to the content
 * and rings it for a few seconds. Targets: `scope.key` (page text), `img:<key>` (photo slot), `#id` (section), `text:<literal>`.
 */
function CmsLocate() {
  const { search, pathname } = useLocation()
  const lang = useLang()
  const lenis = useLenis()
  const [box, setBox] = useState<DOMRect | null>(null)
  const target = new URLSearchParams(search).get(LOCATE_PARAM)

  useEffect(() => {
    if (!target) return
    const find = (): HTMLElement | null => {
      if (target.startsWith('img:')) return document.querySelector<HTMLElement>(`[data-img="${CSS.escape(target.slice(4))}"]`)
      if (target.startsWith('#')) return document.getElementById(target.slice(1))
      if (target.startsWith('text:')) return findTextElement(target.slice(5))
      const dot = target.indexOf('.')
      const entry = COPY_REGISTRY.get(target.slice(0, dot))
      const key = target.slice(dot + 1)
      const value = useStore.getState().cms.text?.[target]?.[lang]?.trim() || (entry?.dict[key]?.[lang] as unknown)
      return typeof value === 'string' ? findTextElement(value) : null
    }
    let tries = 0
    let raf = 0
    let timer = 0
    let until = 0
    const follow = (el: HTMLElement) => {
      setBox(el.getBoundingClientRect())
      if (performance.now() < until) raf = requestAnimationFrame(() => follow(el))
      else setBox(null)
    }
    const tick = () => {
      const el = find()
      if (!el) {
        // Pages fade in and lazy sections mount late; keep looking for a few seconds.
        if (++tries < 30) timer = window.setTimeout(tick, 200)
        else toast(lang === 'ta' ? 'இந்தப் பகுதி இப்போது இந்தப் பக்கத்தில் தெரியவில்லை' : 'That item isn\'t showing on this page right now', 'ruby')
        return
      }
      const offset = -Math.round(window.innerHeight / 3)
      if (lenis) lenis.scrollTo(el, { offset, duration: 1.1 })
      else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + offset, behavior: 'smooth' })
      until = performance.now() + 5000
      follow(el)
    }
    timer = window.setTimeout(tick, 700)
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(raf)
      setBox(null)
    }
  }, [target, pathname, lang, lenis])

  if (!box) return null
  const pad = 8
  return (
    <div
      data-cms-locate="1"
      aria-hidden
      className="pointer-events-none fixed z-[200] rounded-2xl ring-[3px] ring-ruby shadow-[0_0_0_9999px_rgba(0,0,0,0.25)] transition-opacity"
      style={{ top: box.top - pad, left: box.left - pad, width: box.width + pad * 2, height: box.height + pad * 2 }}
    >
      <span className="absolute -top-7 left-0 rounded-full bg-ruby px-2.5 py-1 text-[11px] font-semibold text-white shadow">
        {lang === 'ta' ? 'இங்கே' : 'Here'}
      </span>
    </div>
  )
}

export function RequireClient({ children }: { children: ReactNode }) {
  const session = useStore(s => s.session)
  const location = useLocation()
  if (session?.role !== 'client') {
    // The page transition keeps this tree mounted while it exits; by then the address is /login,
    // and redirecting again would overwrite `next` with /login. Already on the way: do nothing.
    if (location.pathname.startsWith('/login')) return null
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  }
  return <>{children}</>
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const session = useStore(s => s.session)
  if (session?.role !== 'admin') return <Navigate to="/admin/login" replace />
  return <>{children}</>
}
