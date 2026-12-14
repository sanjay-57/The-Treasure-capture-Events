import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'motion/react'
import { useLenis } from 'lenis/react'
import { Icon, LogoMark } from '../Icon'
import { Wordmark } from '../Wordmark'
import { Button, useScrollLock } from '../ui'
import { EASE } from '../motion'
import { Thoranam } from '../tamil'
import { COMMON, useLang, useT } from '../../lib/i18n'
import { requestLang, useUi } from '../../lib/ui'
import { CalendarMenu, MoreMenu, NavCalendar, QuickAction, ThemeSwitch } from './NavMenus'
import { ThemeToggle } from '../ThemeToggle'
import { useMyOrder, useStore } from '../../lib/store'

/*
 * Every page, in the phone menu. The desktop bar carries only the five marked `bar`:
 * the logo is the way home, and Pose ideas sits in the ⋯ menu.
 */
const LINKS = [
  { to: '/', label: COMMON.home },
  { to: '/gallery', label: COMMON.gallery, bar: true },
  { to: '/services', label: COMMON.services, bar: true },
  { to: '/invitations', label: COMMON.invitations, bar: true },
  { to: '/poses', label: COMMON.poses },
  { to: '/about', label: COMMON.about, bar: true },
  { to: '/contact', label: COMMON.contact, bar: true },
]
const BAR_LINKS = LINKS.filter(l => 'bar' in l && l.bar)

export function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  const lang = useLang()
  return (
    <Link to="/" className="group flex items-center gap-2.5" aria-label={COMMON.brand[lang]}>
      {!compact && <Wordmark light={light} size={20} />}
    </Link>
  )
}

export function LangToggle({ dark = false, className = '' }: { dark?: boolean; className?: string }) {
  const lang = useLang()
  return (
    <div role="radiogroup" aria-label="Language / மொழி" className={`relative inline-flex items-center rounded-full p-[3px] ${dark ? 'bg-white/12' : 'bg-fg/[0.06]'} ${className}`}>
      {(['en', 'ta'] as const).map(l => {
        const active = lang === l
        return (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => requestLang(l)}
            className={`relative z-10 h-8 rounded-full px-3 text-[13px] font-semibold transition-colors duration-300 cursor-pointer ${active ? 'text-white' : dark ? 'text-white/75 hover:text-white' : 'text-ink/60 hover:text-ink'}`}
            style={{ fontFamily: l === 'ta' ? "'Arima', serif" : "'Inter', sans-serif" }}
          >
            {active && <motion.span layoutId="lang-thumb" className="absolute inset-0 -z-10 rounded-full bg-ruby shadow-ruby" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
            {l === 'en' ? 'EN' : 'தமிழ்'}
          </button>
        )
      })}
    </div>
  )
}

const langCopy = {
  toTa: { en: 'தமிழில் பார்க்க (Switch to Tamil)', ta: 'தமிழில் பார்க்க' },
  toEn: { en: 'Switch to English', ta: 'ஆங்கிலத்தில் பார்க்க (Switch to English)' },
}

/** The bar's language button: one round button that names the other language, so it never reads as state. */
function LangSwitch({ onDark, className = '' }: { onDark: boolean; className?: string }) {
  const lang = useLang()
  const next = lang === 'en' ? 'ta' : 'en'
  const label = (next === 'ta' ? langCopy.toTa : langCopy.toEn)[lang]
  return (
    <button
      type="button"
      onClick={() => requestLang(next)}
      aria-label={label}
      title={label}
      className={`flex h-10 min-w-10 cursor-pointer items-center justify-center rounded-full px-2 text-[13px] font-semibold transition-[background-color,color,transform] duration-200 active:scale-[0.94] ${
        onDark ? 'text-white/85 hover:bg-white/10 hover:text-white' : 'text-ink/70 hover:bg-fg/[0.06] hover:text-ink'
      } ${className}`}
      style={{ fontFamily: next === 'ta' ? "'Arima', serif" : "'Inter', sans-serif" }}
    >
      {next === 'ta' ? 'தமிழ்' : 'EN'}
    </button>
  )
}

function Banner() {
  const banner = useStore(s => s.cms.banner)
  const lang = useLang()
  const [closed, setClosed] = useState(() => sessionStorage.getItem('ttc-banner-closed') === '1')
  if (!banner.enabled || closed) return null
  return (
    <div id="site-banner" className="theme-fixed relative overflow-hidden bg-ink text-white">
      {/* A ruby glow under the line and a gold hairline beneath: the announcement reads as part of the header, not a strip stuck on top. */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_140%_at_50%_0%,rgba(211,29,70,0.28),transparent_70%)]" />
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-[linear-gradient(90deg,transparent,rgba(217,178,106,0.55),transparent)]" />
      <Link to={banner.link || '/book'} className="group relative mx-auto flex max-w-6xl items-center justify-center gap-2.5 px-12 py-2 text-center text-[12.5px] text-white/80 transition hover:text-white">
        <Icon name="sparkle" size={13} className="shrink-0 text-gold-bright" />
        <span className="truncate">{lang === 'ta' ? banner.ta : banner.en}</span>
        <Icon name="arrowRight" size={13} className="hidden shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 sm:block" />
      </Link>
      <button
        type="button"
        aria-label={lang === 'ta' ? 'மூடு' : 'Dismiss'}
        onClick={() => {
          sessionStorage.setItem('ttc-banner-closed', '1')
          setClosed(true)
        }}
        className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-white/45 transition hover:text-white sm:right-3 sm:h-7 sm:w-7 sm:hover:bg-white/10"
      >
        <Icon name="x" size={14} />
      </button>
    </div>
  )
}

export function Nav() {
  const lang = useLang()
  const t = useT(COMMON)
  const session = useStore(s => s.session)
  const order = useMyOrder()
  const navOnDark = useUi(s => s.navOnDark)
  const { pathname } = useLocation()
  const lenis = useLenis()
  const { scrollY } = useScroll()
  const [scrolled, setScrolled] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [open, setOpen] = useState(false)
  const headerRef = useRef<HTMLElement>(null)

  useMotionValueEvent(scrollY, 'change', y => {
    const prev = scrollY.getPrevious() ?? 0
    setScrolled(y > 40)
    setHidden(y > 240 && y > prev && !open)
  })

  useEffect(() => setOpen(false), [pathname])
  useEffect(() => useUi.setState({ navHidden: hidden }), [hidden])
  // Publish the real header height so sticky bars clear it.
  useEffect(() => {
    const el = headerRef.current
    if (!el) return
    const root = document.documentElement
    const ro = new ResizeObserver(() => root.style.setProperty('--nav-h', `${el.offsetHeight}px`))
    ro.observe(el)
    return () => {
      ro.disconnect()
      root.style.removeProperty('--nav-h')
    }
  }, [])
  useEffect(() => {
    if (open) lenis?.stop()
    else lenis?.start()
  }, [open, lenis])
  useScrollLock(open)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // Clear glass over a dark hero, dark glass on fully dark pages, light glass otherwise.
  const onDark = navOnDark === 'page' || (navOnDark === 'hero' && !scrolled)
  const solidDark = navOnDark === 'page' && scrolled
  // Tamil labels run longer, so the inline links need the wider breakpoint before they fit.
  const ta = lang === 'ta'

  /*
   * The bar is three columns: logo, five links held dead centre, and a row of matching
   * round icons (language, muhurtham dates, the vilakku, ⋯). "Reserve your day" is not in
   * the bar: it lives in the dock at the bottom of the screen (BookDock in Shell) and in
   * the phone menu. A client with an order gets their order (QuickAction) in the bar instead.
   * Below the desktop breakpoint the bar is just logo, lamp, order and the menu button.
   */
  const hasOrder = !!order
  const showBook = !hasOrder && !pathname.startsWith('/book')
  const accountTo = session?.role === 'client' ? '/dashboard' : session?.role === 'admin' ? '/admin' : '/login'
  const accountLabel = session?.role === 'client' ? t.dashboard : t.login

  return (
    <>
      <motion.header
        ref={headerRef}
        className="fixed inset-x-0 top-0 z-50 pt-[env(safe-area-inset-top)]"
        animate={{ y: hidden ? '-110%' : '0%' }}
        transition={{ duration: 0.5, ease: EASE }}
      >
        <AnimatePresence initial={false}>{!scrolled && <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden"><Banner /></motion.div>}</AnimatePresence>

        <div className="pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] pt-2 md:pl-[max(0.75rem,env(safe-area-inset-left))] md:pr-[max(0.75rem,env(safe-area-inset-right))] md:pt-3">
          {/* The glass lives on its own layer behind the bar, not on <nav>: a dark-island class on <nav> would recolour
              the ⋯ and order popovers inside it, and a backdrop-filter there stops theirs from blurring the page. */}
          <nav className="glass-rim relative mx-auto grid h-[60px] max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-full pl-2 pr-1.5 md:h-16 md:pr-2.5" aria-label={lang === 'ta' ? 'முதன்மைப் பட்டியல்' : 'Main'}>
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 -z-10 rounded-full transition-[background,border-color,box-shadow] duration-500 ${
                solidDark ? 'glass-ruby-dark' : onDark ? 'theme-fixed border border-white/15 bg-[linear-gradient(180deg,rgba(255,255,255,0.12),rgba(255,255,255,0.03))] shadow-[0_20px_50px_-24px_rgba(0,0,0,0.6)] backdrop-blur-2xl backdrop-saturate-150' : 'glass-strong'
              }`}
            />
            <Link to="/" aria-label={COMMON.brand[lang]} className="group flex shrink-0 items-center gap-2.5 justify-self-start rounded-full py-1 pl-1 pr-2">
              <span className={`flex h-10 w-10 items-center justify-center rounded-full transition-transform duration-500 group-hover:rotate-[18deg] ${onDark ? 'bg-white/12' : 'bg-white shadow-[0_1px_2px_rgba(0,0,0,0.06),0_6px_16px_-8px_rgba(159,10,48,0.45)]'}`}>
                <LogoMark size={24} />
              </span>
              {/* The studio name shows in both languages; on laptops the Tamil links tighten instead to make room. */}
              <span className="hidden min-[360px]:block">
                <Wordmark light={onDark} size={18} />
              </span>
            </Link>

            {/* Plain words, no track behind them: the current page is marked by a small ruby bead that slides between them. */}
            <ul className={`hidden items-center ${ta ? 'xl:flex' : 'lg:flex'}`}>
              {BAR_LINKS.map(l => (
                <li key={l.to}>
                  <NavLink
                    to={l.to}
                    className={({ isActive }) =>
                      `relative block whitespace-nowrap rounded-full py-2.5 font-medium transition-colors duration-200 ${ta ? 'px-3 text-[13.5px] max-[1439px]:px-2.5' : 'px-4 text-[14.5px]'} ${
                        isActive ? (onDark ? 'text-white' : 'text-ink') : onDark ? 'text-white/65 hover:text-white' : 'text-ink/55 hover:text-ink'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {l.label[lang]}
                        {isActive && (
                          <motion.span
                            layoutId="nav-active"
                            aria-hidden="true"
                            className={`absolute bottom-0.5 left-1/2 h-[5px] w-[5px] -translate-x-1/2 rounded-full ${onDark ? 'bg-gold-bright' : 'bg-ruby'}`}
                            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          />
                        )}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>

            <div className="flex shrink-0 items-center gap-0.5 justify-self-end">
              <LangSwitch onDark={onDark || solidDark} className="max-sm:hidden" />
              <CalendarMenu onDark={onDark || solidDark} className={ta ? 'max-xl:hidden' : 'max-lg:hidden'} />
              <ThemeToggle onDark={onDark || solidDark} />
              <MoreMenu onDark={onDark || solidDark} className={ta ? 'max-xl:hidden' : 'max-lg:hidden'} />
              {hasOrder && <div className="ml-1.5"><QuickAction onDark={onDark || solidDark} /></div>}
              <button
                type="button"
                onClick={() => setOpen(o => !o)}
                aria-label={open ? (lang === 'ta' ? 'மூடு' : 'Close menu') : lang === 'ta' ? 'பட்டியல்' : 'Menu'}
                aria-expanded={open}
                className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition ${ta ? 'xl:hidden' : 'lg:hidden'} ${onDark ? 'text-white hover:bg-white/10' : 'text-ink hover:bg-fg/5'}`}
              >
                <Icon name={open ? 'x' : 'menu'} size={20} />
              </button>
            </div>
          </nav>

          <AnimatePresence>
            {lang === 'ta' && !scrolled && !open && (
              <motion.div
                initial={{ opacity: 0, y: -16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                transition={{ duration: 0.7, ease: EASE }}
                className="pointer-events-none mx-auto -mt-1 max-w-[calc(72rem-48px)] px-8 md:px-12"
              >
                <Thoranam dark={!onDark} className="h-[34px] md:h-[38px]" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.header>

      <MobileMenu open={open} onClose={() => setOpen(false)} accountTo={accountTo} accountLabel={accountLabel} showBook={showBook} />
    </>
  )
}

function MobileMenu({ open, onClose, accountTo, accountLabel, showBook }: { open: boolean; onClose: () => void; accountTo: string; accountLabel: string; showBook: boolean }) {
  const lang = useLang()
  const t = useT(COMMON)
  const [cal, setCal] = useState(false)
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={`fixed inset-0 z-40 ${lang === 'ta' ? 'xl:hidden' : 'lg:hidden'}`}
          initial={{ clipPath: 'circle(0% at calc(100% - 44px) 44px)' }}
          animate={{ clipPath: 'circle(150% at calc(100% - 44px) 44px)' }}
          exit={{ clipPath: 'circle(0% at calc(100% - 44px) 44px)' }}
          transition={{ duration: 0.7, ease: EASE }}
        >
          <div className="ambient-dark grain absolute inset-0" />
          <div className="relative flex h-full flex-col overflow-y-auto overscroll-contain px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-28 sm:px-7 sm:pt-32" data-lenis-prevent>
            <nav className="flex flex-1 flex-col" aria-label={lang === 'ta' ? 'கைபேசிப் பட்டியல்' : 'Mobile'}>
              {LINKS.map((l, i) => (
                <motion.div key={l.to} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.06, duration: 0.7, ease: EASE }}>
                  <NavLink
                    to={l.to}
                    end={l.to === '/'}
                    onClick={onClose}
                    className={({ isActive }) => `t-2 flex min-h-14 items-center justify-between gap-4 border-b border-white/10 py-3.5 sm:py-4 ${isActive ? 'text-white' : 'text-white/55'}`}
                  >
                    {l.label[lang]}
                    <Icon name="arrowUpRight" size={22} className="shrink-0 text-ruby-bright" />
                  </NavLink>
                </motion.div>
              ))}
            </nav>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-8 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="t-label text-white/50">{t.language}</span>
                <LangToggle dark />
              </div>
              <ThemeSwitch tone="dark" id="mobile" />
              <div className="rounded-2xl border border-white/10 bg-white/[0.04]">
                <button type="button" onClick={() => setCal(c => !c)} aria-expanded={cal} className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 px-4 text-left">
                  <span className="flex items-center gap-2.5 text-[15px] font-medium text-white/85">
                    <Icon name="calendar" size={17} className="shrink-0 text-ruby-bright" />
                    {lang === 'ta' ? 'முகூர்த்த நாட்கள்' : 'Muhurtham dates'}
                  </span>
                  <Icon name="chevronDown" size={18} className={`text-white/50 transition-transform duration-300 ${cal ? 'rotate-180' : ''}`} />
                </button>
                <AnimatePresence initial={false}>
                  {cal && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: EASE }} className="overflow-hidden">
                      <div className="px-4 pb-4"><NavCalendar tone="dark" onPick={onClose} /></div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              <Button to={accountTo} variant="glass-dark" size="lg" full onClick={onClose} iconLeft="users">
                {accountLabel}
              </Button>
              {showBook && (
                <Button to="/book" size="lg" full onClick={onClose} icon="arrowRight">
                  {t.book}
                </Button>
              )}
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
