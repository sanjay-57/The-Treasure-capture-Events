import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate, useOutlet } from 'react-router'
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from 'motion/react'
import { useLenis } from 'lenis/react'
import { Nav } from './Nav'
import { Footer } from './Footer'
import { LeadPopup } from './LeadPopup'
import { EASE } from '../motion'
import { Icon, LogoMark } from '../Icon'
import { toast, useUi } from '../../lib/ui'
import { useStore } from '../../lib/store'
import { COMMON, COPY_REGISTRY, LOCATE_PARAM, isAdminPath, useLang, useT } from '../../lib/i18n'
import { langFromSearch, withLangParam } from '../../lib/seo'
import { WA_HELLO, waLink } from '../../lib/phone'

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
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, filter: 'blur(8px)' }}
        // Clear filter/transform when done: both create a containing block that would trap position:fixed children.
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.7, ease: EASE }, transitionEnd: { filter: 'none', transform: 'none' } }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12, filter: 'blur(8px)', transition: { duration: 0.35, ease: [0.4, 0, 1, 1] } }}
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

export function ScrollProgress() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 })
  return <motion.div className="fixed inset-x-0 top-0 z-[60] h-[2px] origin-left bg-ruby" style={{ scaleX }} />
}

export function Toaster() {
  const toasts = useUi(s => s.toasts)
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(9.5rem+env(safe-area-inset-bottom))] z-[90] md:bottom-6 flex flex-col items-center gap-2 px-4">
      <AnimatePresence>
        {toasts.map(t => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.4, ease: EASE }}
            className={`${t.tone === 'ruby' ? 'glass-ruby' : 'glass-dark'} flex max-w-md items-center gap-2.5 rounded-full px-5 py-3 text-sm font-medium [&>svg]:shrink-0`}
          >
            <Icon name="check" size={16} strokeWidth={2.2} />
            {t.text}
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

/** Public marketing pages get the phone CTA bar; flows with their own bottom bars don't. */
const ctaBarPath = (path: string) => !/^\/(book|dashboard|admin|login|gallery\/?$|i\/)/.test(path)

const ctaCopy = {
  whatsapp: { en: 'WhatsApp', ta: 'வாட்ஸ்அப்' },
}

/**
 * Slim "Book / WhatsApp" bar pinned to the bottom on phones, shown once the
 * hero (with its own CTAs) has scrolled away. Clears the home indicator.
 */
function MobileCtaBar() {
  const t = useT(ctaCopy)
  const c = useT(COMMON)
  const lang = useLang()
  const wa = waLink(useStore(s => s.cms.studio.whatsapp), WA_HELLO[lang])
  const { scrollY } = useScroll()
  const [show, setShow] = useState(false)
  useMotionValueEvent(scrollY, 'change', y => setShow(y > window.innerHeight * 0.6))
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: '110%' }}
          animate={{ y: 0 }}
          exit={{ y: '110%' }}
          transition={{ duration: 0.45, ease: EASE }}
          className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:hidden print:hidden"
        >
          <div className="glass-ruby-dark mx-auto flex max-w-md items-center gap-2 rounded-xl p-1.5 shadow-2xl">
            <a href={wa} target="_blank" rel="noopener" className="flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-3 text-[14px] font-medium text-white/90 transition-colors duration-200 hover:bg-white/10 active:translate-y-px min-[400px]:px-4">
              <Icon name="whatsapp" size={18} className="shrink-0" />
              <span className="max-[399px]:sr-only">{t.whatsapp}</span>
            </a>
            <Link to="/book" className="btn-ruby flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md px-4 text-[14px] font-semibold transition-colors duration-200 active:translate-y-px">
              <span className="truncate">{c.book}</span>
              <Icon name="arrowRight" size={15} className="shrink-0" />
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
 * Between pages, a ruby curtain rises over the old page with the studio's mark and the
 * name of the page ahead, then lifts off the new one from the top. It covers the old
 * page's fade-out and the jump to the top, so the swap itself is never seen. Skipped on
 * first load, inside the booking and dashboard flows, and when motion is reduced.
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
    if (!reduce) setRun(r => ({ key, n: (r?.n ?? 0) + 1 }))
  }, [key, reduce])
  const label = CURTAIN_LABEL[pathname.split('/')[1] ?? '']
  return (
    <AnimatePresence>
      {run && (
        <motion.div
          key={run.n}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center overflow-hidden bg-ruby-deep text-white"
          initial={{ clipPath: 'inset(100% 0 0 0)' }}
          animate={{ clipPath: ['inset(100% 0% 0% 0%)', 'inset(0% 0% 0% 0%)', 'inset(0% 0% 0% 0%)', 'inset(0% 0% 100% 0%)'] }}
          transition={{ duration: 1.05, times: [0, 0.36, 0.56, 1], ease: [0.76, 0, 0.24, 1] }}
          onAnimationComplete={() => setRun(r => (r?.n === run.n ? null : r))}
        >
          <div className="absolute inset-0 bg-[radial-gradient(80%_60%_at_50%_40%,rgba(244,24,79,0.35),transparent_70%)]" />
          <motion.div
            className="relative flex flex-col items-center gap-4"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: [0, 1, 1, 0], y: [24, 0, 0, -30] }}
            transition={{ duration: 1.05, times: [0.18, 0.4, 0.55, 0.8], ease: EASE }}
          >
            <span className="rounded-full bg-white/95 p-3 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.5)]"><LogoMark size={40} /></span>
            {label && <span className="font-display text-[clamp(1.8rem,5vw,3.4rem)] leading-none">{label[lang]}</span>}
            <motion.span className="block h-px w-24 origin-center bg-gold-bright/70" initial={{ scaleX: 0 }} animate={{ scaleX: [0, 1, 1] }} transition={{ duration: 1.05, times: [0.25, 0.5, 1] }} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function SiteLayout() {
  const { pathname } = useLocation()
  const ctaBar = ctaBarPath(pathname)
  return (
    <div className="flex min-h-[100svh] flex-col">
      <ScrollProgress />
      <PageCurtain />
      <Nav />
      <main className="relative flex-1">
        <AnimatedOutlet groupBy={groupTopLevel} />
      </main>
      <Footer ctaBar={ctaBar} />
      {ctaBar && <MobileCtaBar />}
      <LeadPopup />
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
