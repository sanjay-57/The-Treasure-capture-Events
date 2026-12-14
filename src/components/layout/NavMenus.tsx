import { useEffect, useRef, useState, type FocusEvent, type PointerEvent, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Icon, type IconName } from '../Icon'
import { EASE } from '../motion'
import { useLang, useT } from '../../lib/i18n'
import { setTheme, useTheme } from '../../lib/theme'
import { useMyOrder, useStore, type Order } from '../../lib/store'
import { STATUS_META, STATUS_ORDER, eventByKey, statusName } from '../../lib/data'
import { LEAD_DAYS, MUHURTHAM_YEARS, muhurthamDetail, muhurthamsInMonth, TAMIL_MONTHS } from '../../lib/muhurtham'
import { muhurthamMonth, todayIST } from '../MuhurthamMonth'
import { waAskDate, waLink } from '../../lib/phone'

/*
 * The pieces that hang off the nav bar:
 *  - MoreMenu: the ⋯ button. Opens on hover (mouse) or click/tap/keyboard, and holds
 *    the light/dark switch, a muhurtham calendar and the account link.
 *  - QuickAction: a signed-in client's order, in the bar. It says whose move it is
 *    (theirs: ruby, "Customize album"; the studio's: quiet glass, the countdown to
 *    their day) and opens a card with the stage, progress and both links on hover.
 * Both reuse ThemeSwitch and NavCalendar in the phone menu with `tone="dark"`.
 */

// ─── Popover behaviour ──────────────────────────────────────────────────────

/** Hover-intent popover: opens ~90ms after a mouse arrives, closes ~220ms after it leaves. */
function usePopover() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const hoverOpenedAt = useRef(0)
  const { pathname } = useLocation()
  const clear = () => window.clearTimeout(timer.current)
  const later = (v: boolean, ms: number) => {
    clear()
    timer.current = window.setTimeout(() => {
      if (v) hoverOpenedAt.current = Date.now()
      setOpen(v)
    }, ms)
  }

  useEffect(() => clear, [])
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const onDown = (e: globalThis.PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      ref.current?.querySelector<HTMLElement>('[data-trigger]')?.focus()
    }
    // The header slides away on scroll; don't leave a card floating.
    const y0 = window.scrollY
    const onScroll = () => Math.abs(window.scrollY - y0) > 80 && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      document.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll)
    }
  }, [open])

  return {
    open,
    ref,
    wrap: {
      onPointerEnter: (e: PointerEvent) => e.pointerType === 'mouse' && later(true, 90),
      onPointerLeave: (e: PointerEvent) => e.pointerType === 'mouse' && later(false, 220),
      onBlur: (e: FocusEvent) => {
        if (!ref.current?.contains(e.relatedTarget as Node | null)) later(false, 0)
      },
    },
    /** A click right after hover opened it keeps it open instead of closing it. */
    toggle: () => {
      clear()
      setOpen(o => (o && Date.now() - hoverOpenedAt.current < 600 ? true : !o))
    },
    show: () => {
      clear()
      setOpen(true)
    },
  }
}

function Popover({ open, children, className = '', label }: { open: boolean; children: ReactNode; className?: string; label: string }) {
  const reduce = useReducedMotion()
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-label={label}
          data-lenis-prevent
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.32, ease: EASE } }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.14, ease: [0.4, 0, 1, 1] } }}
          style={{ transformOrigin: 'top right' }}
          // ::after bridges the gap under the trigger so the pointer can cross it (::before is the rim).
          className={`glass-pop glass-rim absolute right-0 top-[calc(100%+14px)] z-50 max-w-[calc(100vw-16px)] rounded-[24px] text-ink after:absolute after:inset-x-0 after:-top-4 after:h-4 after:content-[''] ${className}`}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// ─── Light / dark ───────────────────────────────────────────────────────────

const themeCopy = {
  appearance: { en: 'Appearance', ta: 'தோற்றம்' },
  light: { en: 'Light', ta: 'வெளிச்சம்' },
  dark: { en: 'Dark', ta: 'இருள்' },
}

export function ThemeSwitch({ tone = 'auto', id }: { tone?: 'auto' | 'dark'; id: string }) {
  const t = useT(themeCopy)
  const { dark } = useTheme()
  const onDark = tone === 'dark'
  return (
    <div className="flex items-center justify-between gap-4">
      <span className={`text-[12px] font-semibold uppercase tracking-[0.14em] ${onDark ? 'text-white/50' : 'text-ink/45'}`}>{t.appearance}</span>
      <div role="radiogroup" aria-label={t.appearance} className={`relative inline-flex rounded-full p-[3px] ${onDark ? 'bg-white/10' : 'bg-fg/[0.06]'}`}>
        {(['light', 'dark'] as const).map(k => {
          const active = (k === 'dark') === dark
          return (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setTheme(k)}
              className={`relative z-10 flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[12.5px] font-semibold transition-colors duration-200 ${
                active ? (onDark ? 'text-white' : 'text-ink') : onDark ? 'text-white/65 hover:text-white' : 'text-ink/50 hover:text-ink'
              }`}
            >
              {active && (
                <motion.span
                  layoutId={`theme-thumb-${id}`}
                  className={`absolute inset-0 -z-10 rounded-full ${onDark ? 'bg-ruby' : 'bg-white shadow-[0_1px_2px_rgba(0,0,0,0.08),0_4px_12px_-4px_rgba(159,10,48,0.25)]'}`}
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                />
              )}
              <motion.span key={`${k}-${active}`} initial={active ? { rotate: -60, scale: 0.6 } : false} animate={{ rotate: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 20 }} className="flex">
                <Icon name={k === 'dark' ? 'moon' : 'sun'} size={14} />
              </motion.span>
              {t[k]}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ─── Muhurtham calendar ─────────────────────────────────────────────────────

const calCopy = {
  title: { en: 'Muhurtham dates', ta: 'முகூர்த்த நாட்கள்' },
  prev: { en: 'Previous month', ta: 'முந்தைய மாதம்' },
  next: { en: 'Next month', ta: 'அடுத்த மாதம்' },
  count: { en: '{n} muhurtham days this month', ta: 'இந்த மாதம் {n} முகூர்த்த நாட்கள்' },
  none: { en: 'No muhurtham days this month', ta: 'இந்த மாதம் முகூர்த்தம் இல்லை' },
  book: { en: 'Tap to book', ta: 'முன்பதிவுக்குத் தொடுங்கள்' },
  soon: { en: 'Too close to book online · WhatsApp us', ta: 'இணையத்தில் பதிய நாள் குறைவு · வாட்ஸ்அப் செய்யுங்கள்' },
  gone: { en: 'Passed', ta: 'முடிந்தது' },
  open: { en: 'Open to book', ta: 'முன்பதிவு செய்யலாம்' },
  whatsapp: { en: 'WhatsApp', ta: 'வாட்ஸ்அப்' },
  hint: { en: 'A guide — confirm the time with your family astrologer.', ta: 'வழிகாட்டி மட்டுமே — நேரத்தை உங்கள் ஜோதிடரிடம் உறுதிசெய்யுங்கள்.' },
}

const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`

export function NavCalendar({ tone = 'auto', onPick }: { tone?: 'auto' | 'dark'; onPick?: () => void }) {
  const lang = useLang()
  const t = useT(calCopy)
  const reduce = useReducedMotion()
  const whatsapp = useStore(s => s.cms.studio.whatsapp)
  const [today, setToday] = useState('')
  const [cur, setCur] = useState(0) // months since year 0, 0-based month
  const [dir, setDir] = useState(0)
  const [focus, setFocus] = useState<string | null>(null)
  // "Today" is the guest's, worked out after load (the page is pre-rendered).
  useEffect(() => {
    const now = todayIST()
    const { year, month } = muhurthamMonth(now, addDays(now, LEAD_DAYS))
    setToday(now)
    setCur(year * 12 + month - 1)
  }, [])
  const onDark = tone === 'dark'
  if (!today) return <div className="h-[318px]" />

  const loc = lang === 'ta' ? 'ta-IN' : 'en-IN'
  const earliest = addDays(today, LEAD_DAYS)
  const y = Math.floor(cur / 12)
  const m = (cur % 12) + 1
  const days = muhurthamsInMonth(y, m)
  const byDate = new Map(days.map(d => [d.date, d]))
  const lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay()
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const min = Math.max(MUHURTHAM_YEARS[0] * 12, Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1)
  const max = MUHURTHAM_YEARS[MUHURTHAM_YEARS.length - 1] * 12 + 11
  const go = (d: number) => {
    setDir(d)
    setCur(c => Math.min(max, Math.max(min, c + d)))
    setFocus(null)
  }
  const monthName = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(loc, { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const tamil = [...new Set(days.map(d => d.month))].map(k => TAMIL_MONTHS[k][lang]).join(' – ')
  const weekdays = Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2026, 0, 4 + i)).toLocaleDateString(loc, { weekday: 'narrow', timeZone: 'UTC' }))
  const f = focus ? byDate.get(focus) : undefined
  const fState = f ? (f.date < today ? 'gone' : f.date < earliest ? 'soon' : 'open') : null

  const c = onDark
    ? { muted: 'text-white/45', text: 'text-white/80', strong: 'text-white', nav: 'text-white/70 hover:bg-white/10 hover:text-white', mu: 'bg-ruby text-white', soon: 'text-white/80 border border-dashed border-white/40', today: 'ring-1 ring-white/60', line: 'border-white/10' }
    : { muted: 'text-ink/40', text: 'text-ink/70', strong: 'text-ink', nav: 'text-ink/55 hover:bg-fg/[0.06] hover:text-ink', mu: 'bg-ruby text-white shadow-[0_6px_14px_-6px_rgba(159,10,48,0.7)]', soon: 'text-ruby border border-dashed border-ruby/45', today: 'ring-1 ring-ink/35', line: 'border-fg/[0.08]' }

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-[12px] font-semibold uppercase tracking-[0.14em] ${c.muted}`}>{t.title}</p>
          <p className={`mt-1 font-display text-[22px] leading-tight ${c.strong}`}>{monthName}</p>
          <p className={`mt-0.5 h-4 truncate text-[12px] ${onDark ? 'text-gold-bright' : 'text-gold'}`}>{tamil}</p>
        </div>
        <div className="flex shrink-0 gap-1">
          {([-1, 1] as const).map(d => (
            <button
              key={d}
              type="button"
              onClick={() => go(d)}
              disabled={d < 0 ? cur <= min : cur >= max}
              aria-label={d < 0 ? t.prev : t.next}
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition active:scale-[0.94] disabled:pointer-events-none disabled:opacity-25 ${c.nav}`}
            >
              <Icon name={d < 0 ? 'chevronLeft' : 'chevronRight'} size={16} />
            </button>
          ))}
        </div>
      </div>

      <div className={`mt-3 grid grid-cols-7 text-center text-[11px] font-semibold ${c.muted}`}>
        {weekdays.map((w, i) => <span key={i} className="py-1">{w}</span>)}
      </div>
      <div className="relative overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div
            key={cur}
            custom={dir}
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: dir * 24 }}
            animate={{ opacity: 1, x: 0, transition: { duration: 0.28, ease: EASE } }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: dir * -24, transition: { duration: 0.16 } }}
            className="grid grid-cols-7 gap-y-1"
            onPointerLeave={() => setFocus(null)}
          >
            {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
            {Array.from({ length: count }, (_, i) => {
              const day = i + 1
              const date = iso(y, m, day)
              const mu = byDate.get(date)
              const ring = date === today ? c.today : ''
              const base = 'mx-auto flex h-9 w-9 items-center justify-center rounded-full text-[13px] tabular-nums'
              if (!mu) return <span key={date} className={`${base} ${c.muted} ${ring}`}>{day}</span>
              const gone = date < today
              const soon = !gone && date < earliest
              const hover = { onPointerEnter: () => setFocus(date), onFocus: () => setFocus(date), onBlur: () => setFocus(null) }
              if (gone) return <span key={date} {...hover} className={`${base} ${c.muted} line-through decoration-ruby/60 ${ring}`}>{day}</span>
              const label = `${new Date(`${date}T00:00:00Z`).toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })} · ${muhurthamDetail(mu, lang)}`
              if (soon) return <a key={date} href={waLink(whatsapp, waAskDate(new Date(`${date}T00:00:00Z`).toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }), lang))} target="_blank" rel="noreferrer" aria-label={`${label} · ${t.soon}`} {...hover} className={`${base} ${c.soon} font-semibold transition hover:scale-110 ${ring}`}>{day}</a>
              return (
                <Link key={date} to={`/book?date=${date}`} onClick={onPick} aria-label={`${label} · ${t.book}`} {...hover} className={`${base} ${c.mu} font-semibold transition duration-200 hover:scale-110 active:scale-95 ${ring}`}>
                  {day}
                </Link>
              )
            })}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className={`mt-3 min-h-[40px] border-t pt-3 text-[12.5px] leading-snug ${c.line}`} aria-live="polite">
        {f ? (
          <p>
            <span className={`font-semibold ${c.strong}`}>{new Date(`${f.date}T00:00:00Z`).toLocaleDateString(loc, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}</span>
            <span className={c.text}> · {muhurthamDetail(f, lang)}</span>
            <span className={`block ${fState === 'open' ? (onDark ? 'text-ruby-bright' : 'text-ruby') : c.muted}`}>{fState === 'open' ? t.book : fState === 'soon' ? t.soon : t.gone}</span>
          </p>
        ) : (
          <p className={c.text}>
            {days.length ? t.count.replace('{n}', String(days.length)) : t.none}
            <span className={`block ${c.muted}`}>{t.hint}</span>
          </p>
        )}
      </div>
    </div>
  )
}

// ─── ⋯ menu ─────────────────────────────────────────────────────────────────

const moreCopy = {
  more: { en: 'More: pose ideas, appearance, account', ta: 'மேலும்: போஸ் யோசனைகள், தோற்றம், கணக்கு' },
  poses: { en: 'Pose ideas', ta: 'போஸ் யோசனைகள்' },
  posesSub: { en: 'Shots to plan for your day', ta: 'உங்கள் நாளுக்கான போஸ்கள்' },
  signIn: { en: 'Sign in', ta: 'உள்நுழை' },
  signInSub: { en: 'Already booked? Track your order', ta: 'ஏற்கெனவே முன்பதிவா? ஆர்டர் நிலையைப் பாருங்கள்' },
  dashboard: { en: 'My dashboard', ta: 'என் பக்கம்' },
  dashboardSub: { en: 'Photos, album, invoice and invite', ta: 'படங்கள், ஆல்பம், விலைப்பட்டியல், அழைப்பிதழ்' },
  admin: { en: 'Studio admin', ta: 'ஸ்டுடியோ நிர்வாகம்' },
  adminSub: { en: 'Orders, billing and the CMS', ta: 'ஆர்டர்கள், கட்டணம், உள்ளடக்கம்' },
  signOut: { en: 'Sign out', ta: 'வெளியேறு' },
}

function AccountRow() {
  const t = useT(moreCopy)
  const session = useStore(s => s.session)
  const logout = useStore(s => s.logout)
  const row = session?.role === 'client'
    ? { to: '/dashboard', icon: 'dashboard' as const, title: t.dashboard, sub: t.dashboardSub }
    : session?.role === 'admin'
      ? { to: '/admin', icon: 'settings' as const, title: t.admin, sub: t.adminSub }
      : { to: '/login', icon: 'users' as const, title: t.signIn, sub: t.signInSub }
  return (
    <div className="flex items-center gap-2">
      <Link to={row.to} className="group flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-2 -m-2 transition hover:bg-fg/[0.05]">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ruby/10 text-ruby"><Icon name={row.icon} size={18} /></span>
        <span className="min-w-0">
          <span className="block text-[14px] font-semibold text-ink">{row.title}</span>
          <span className="block truncate text-[12.5px] text-ink/55">{row.sub}</span>
        </span>
        <Icon name="arrowRight" size={15} className="ml-auto shrink-0 text-ink/35 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ruby" />
      </Link>
      {session && (
        <button type="button" onClick={logout} aria-label={t.signOut} title={t.signOut} className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-ink/45 transition hover:bg-fg/[0.06] hover:text-ink">
          <Icon name="logout" size={17} />
        </button>
      )}
    </div>
  )
}

export function MoreMenu({ onDark, className = '' }: { onDark: boolean; className?: string }) {
  const t = useT(moreCopy)
  const p = usePopover()
  return (
    <div ref={p.ref} className={`relative ${className}`} {...p.wrap}>
      <button
        type="button"
        data-trigger
        onClick={p.toggle}
        aria-haspopup="dialog"
        aria-expanded={p.open}
        aria-label={t.more}
        title={t.more}
        className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-[background-color,color,transform] duration-200 active:scale-[0.94] ${
          p.open ? (onDark ? 'bg-white/15 text-white' : 'bg-fg/[0.07] text-ink') : onDark ? 'text-white/80 hover:bg-white/10 hover:text-white' : 'text-ink/65 hover:bg-fg/[0.06] hover:text-ink'
        }`}
      >
        <motion.span animate={{ rotate: p.open ? 90 : 0 }} transition={{ type: 'spring', stiffness: 380, damping: 26 }} className="flex">
          <Icon name="dots" size={20} />
        </motion.span>
      </button>
      <Popover open={p.open} label={t.more} className="w-[336px]">
        <div className="p-5">
          <Link to="/poses" className="group -m-2 mb-2 flex items-center gap-3 rounded-2xl p-2 transition hover:bg-fg/[0.05]">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ruby/10 text-ruby"><Icon name="camera" size={18} /></span>
            <span className="min-w-0">
              <span className="block text-[14px] font-semibold text-ink">{t.poses}</span>
              <span className="block truncate text-[12.5px] text-ink/55">{t.posesSub}</span>
            </span>
            <Icon name="arrowRight" size={15} className="ml-auto shrink-0 text-ink/35 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ruby" />
          </Link>
          <div className="my-4 h-px bg-fg/[0.08]" />
          <ThemeSwitch id="more" />
          <div className="my-4 h-px bg-fg/[0.08]" />
          <AccountRow />
        </div>
      </Popover>
    </div>
  )
}

// ─── Muhurtham calendar, in the bar ─────────────────────────────────────────

const calBtnCopy = {
  label: { en: 'Muhurtham dates', ta: 'முகூர்த்த நாட்கள்' },
  short: { en: 'Dates', ta: 'நாட்கள்' },
}

/** The calendar has its own button in the bar (client review: it was hidden in the ⋯ menu); named by its tooltip, labelled on wide screens. */
export function CalendarMenu({ onDark, className = '' }: { onDark: boolean; className?: string }) {
  const t = useT(calBtnCopy)
  const p = usePopover()
  return (
    <div ref={p.ref} className={`relative ${className}`} {...p.wrap}>
      <button
        type="button"
        data-trigger
        onClick={p.toggle}
        aria-haspopup="dialog"
        aria-expanded={p.open}
        aria-label={t.label}
        title={t.label}
        className={`flex h-10 min-w-10 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[13px] font-semibold transition-[background-color,color,transform] duration-200 active:scale-[0.94] ${
          p.open ? (onDark ? 'bg-white/15 text-white' : 'bg-fg/[0.07] text-ink') : onDark ? 'text-white/85 hover:bg-white/10 hover:text-white' : 'text-ink/70 hover:bg-fg/[0.06] hover:text-ink'
        }`}
      >
        <Icon name="calendar" size={17} className={onDark ? '' : 'text-ruby'} />
        {/* A round icon like its neighbours; the word joins it only where the bar has room to spare. */}
        <span className="max-[1359px]:hidden">{t.short}</span>
      </button>
      <Popover open={p.open} label={t.label} className="w-[336px]">
        <div className="p-5">
          <NavCalendar />
        </div>
      </Popover>
    </div>
  )
}

// ─── The client's order, in the bar ─────────────────────────────────────────

/** One line in the order card's link list: icon, label, chevron. Never wraps. */
function OrderRow({ to, icon, label, quiet }: { to: string; icon: IconName; label: string; quiet?: boolean }) {
  return (
    <Link to={to} className={`group flex h-11 items-center gap-3 text-[13.5px] transition-colors hover:text-ruby ${quiet ? 'text-ink/60' : 'font-medium text-ink'}`}>
      <Icon name={icon} size={15} className="shrink-0 text-ink/45 transition-colors group-hover:text-ruby" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <Icon name="chevronRight" size={14} className="shrink-0 text-ink/30 transition-transform duration-200 group-hover:translate-x-0.5" />
    </Link>
  )
}

const qaCopy = {
  yourTurn: { en: 'Your turn', ta: 'உங்கள் முறை' },
  withUs: { en: 'With the studio', ta: 'ஸ்டுடியோவில்' },
  step: { en: 'Step {n} of {total}', ta: 'படி {n} / {total}' },
  next: { en: 'Next: {stage}', ta: 'அடுத்து: {stage}' },
  done: { en: 'All done', ta: 'நிறைவு' },
  daysTo: { en: '{n} days to go', ta: 'இன்னும் {n} நாட்கள்' },
  dayTo: { en: 'Tomorrow is the day', ta: 'நாளை உங்கள் நாள்' },
  today: { en: 'Today is the day', ta: 'இன்று உங்கள் நாள்' },
  yourDay: { en: 'Your day', ta: 'உங்கள் நாள்' },
  dashboard: { en: 'My dashboard', ta: 'என் பக்கம்' },
  track: { en: 'Track order', ta: 'ஆர்டர் நிலை' },
  another: { en: 'Book another event', ta: 'இன்னொரு நிகழ்வுக்கு முன்பதிவு செய்' },
  submitted: { en: 'Sent to the studio — we’ll take it from here.', ta: 'ஸ்டுடியோவுக்கு அனுப்பப்பட்டது — இனி நாங்கள் பார்த்துக்கொள்கிறோம்.' },
  thanks: { en: 'Thank you for your review.', ta: 'உங்கள் கருத்துக்கு நன்றி.' },
  order: { en: 'Your order', ta: 'உங்கள் ஆர்டர்' },
}

/**
 * Whose move it is. Picking photos and the album are the client's until they submit;
 * the invoice is theirs to read; once delivered, the review is theirs until written.
 * Everything else (enquiry → event day → culling) is the studio's.
 */
function clientsTurn(o: Order): boolean {
  switch (o.status) {
    case 'SELECT_PHOTOS': return !o.selectionSubmittedAt
    case 'ALBUM_CUSTOMIZATION': return !o.album?.submittedAt
    case 'BILLED': return true
    case 'DELIVERED': return !o.review
    default: return false
  }
}

function daysUntil(date: string, today: string): number | null {
  const a = Date.parse(`${date}T00:00:00Z`)
  const b = Date.parse(`${today}T00:00:00Z`)
  if (Number.isNaN(a) || Number.isNaN(b)) return null
  return Math.round((a - b) / 864e5)
}

function ProgressRing({ step, total, size = 34, tone }: { step: number; total: number; size?: number; tone: 'ruby' | 'light' | 'dark' }) {
  const r = (size - 4) / 2
  const track = tone === 'light' ? 'stroke-fg/10' : 'stroke-white/25'
  const bar = tone === 'light' ? 'stroke-ruby' : 'stroke-white'
  return (
    <span className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={2.5} className={track} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={2.5}
          strokeLinecap="round"
          className={bar}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: step / total }}
          transition={{ duration: 1.1, ease: EASE, delay: 0.2 }}
        />
      </svg>
      <span className={`absolute text-[11px] font-bold tabular-nums ${tone === 'light' ? 'text-ink' : 'text-white'}`}>{step}</span>
    </span>
  )
}

export function QuickAction({ onDark }: { onDark: boolean }) {
  const order = useMyOrder()
  const lang = useLang()
  const t = useT(qaCopy)
  const p = usePopover()
  const { pathname } = useLocation()
  const [today, setToday] = useState('')
  useEffect(() => setToday(todayIST()), [])
  if (!order) return null

  const meta = STATUS_META[order.status]
  const idx = STATUS_ORDER.indexOf(order.status)
  const step = idx + 1
  const total = STATUS_ORDER.length
  const mine = clientsTurn(order)
  const nextStage = STATUS_ORDER[idx + 1]
  const left = today ? daysUntil(order.date, today) : null
  const countdown = left === null || left < 0 ? null : left === 0 ? t.today : left === 1 ? t.dayTo : t.daysTo.replace('{n}', String(left))
  const stage = statusName(order.status, order.eventType, lang)
  // Their move: the stage's own action. The studio's: the tracker (or the dashboard once all is done).
  const to = mine && meta.cta ? meta.cta.to : order.status === 'DELIVERED' ? '/dashboard' : '/dashboard/track'
  const here = pathname === to
  const label = mine && meta.cta && !here ? meta.cta.label[lang] : countdown ?? (order.status === 'DELIVERED' ? t.done : stage)
  const kicker = mine ? t.yourTurn : t.step.replace('{n}', String(step)).replace('{total}', String(total))
  const tone = mine ? 'ruby' : onDark ? 'dark' : 'light'
  const shell =
    tone === 'ruby'
      ? 'btn-ruby'
      : tone === 'dark'
        ? 'btn-dark'
        : 'btn-light text-ink'
  const eventName = eventByKey(order.eventType)?.name[lang]
  const dateText = (() => {
    const d = Date.parse(`${order.date}T00:00:00Z`)
    return Number.isNaN(d) ? '' : new Date(d).toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  })()
  const note = order.status === 'SELECT_PHOTOS' && order.selectionSubmittedAt ? t.submitted
    : order.status === 'ALBUM_CUSTOMIZATION' && order.album?.submittedAt ? t.submitted
    : order.status === 'DELIVERED' && order.review ? t.thanks
    : meta.desc[lang]

  return (
    <div ref={p.ref} className="relative" {...p.wrap} onFocus={p.show}>
      <Link
        to={to}
        data-trigger
        aria-describedby={p.open ? 'nav-order-card' : undefined}
        className={`group relative flex h-11 items-center gap-2.5 rounded-full pl-1 pr-1 transition-colors duration-200 active:translate-y-px sm:max-lg:pr-4 xl:pr-4 ${shell}`}
      >
        <ProgressRing step={step} total={total} tone={tone} />
        <span className="hidden min-w-0 flex-col leading-none sm:max-lg:flex xl:flex">
          <span className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${tone === 'light' ? 'text-ink/45' : 'text-white/70'}`}>{kicker}</span>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="mt-1 max-w-[11rem] truncate whitespace-nowrap text-[13.5px] font-semibold"
            >
              {label}
            </motion.span>
          </AnimatePresence>
        </span>
        <Icon name="arrowRight" size={14} className="hidden shrink-0 opacity-70 transition-transform duration-200 group-hover:translate-x-0.5 sm:max-lg:block xl:block" />
      </Link>

      <Popover open={p.open} label={t.order} className="w-[340px]">
        <div id="nav-order-card" className="p-5">
          <div className="flex items-center justify-between gap-3 text-[12px]">
            <span className="min-w-0 truncate font-semibold uppercase tracking-[0.14em] text-ink/45">{order.id}{eventName ? ` · ${eventName}` : ''}</span>
            <span className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 font-semibold ${mine ? 'bg-ruby/10 text-ruby' : 'bg-fg/[0.06] text-ink/60'}`}>{mine ? t.yourTurn : t.withUs}</span>
          </div>
          <p className="mt-3 font-display text-[24px] leading-tight text-ink">{stage}</p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink/60">{note}</p>

          <div className="mt-4 flex gap-1" aria-hidden="true">
            {STATUS_ORDER.map((s, i) => (
              <motion.span
                key={s}
                className={`h-1.5 flex-1 origin-left rounded-full ${i < idx ? 'bg-ruby' : i === idx ? 'bg-ruby animate-pulse' : 'bg-fg/10'}`}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.4, ease: EASE, delay: 0.05 + i * 0.04 }}
              />
            ))}
          </div>
          <p className="mt-2 flex justify-between gap-3 text-[12px] text-ink/50">
            <span className="shrink-0">{t.step.replace('{n}', String(step)).replace('{total}', String(total))}</span>
            <span className="truncate">{nextStage ? t.next.replace('{stage}', statusName(nextStage, order.eventType, lang)) : t.done}</span>
          </p>

          {dateText && (
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-fg/[0.04] p-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ruby/10 text-ruby"><Icon name="calendar" size={18} /></span>
              <span className="min-w-0 text-[13px]">
                <span className="block text-ink/50">{t.yourDay}</span>
                <span className="block font-semibold text-ink">{dateText}{countdown ? <span className="font-normal text-ink/55"> · {countdown}</span> : null}</span>
              </span>
            </div>
          )}

          {mine && meta.cta ? (
            <Link to={meta.cta.to} className="btn-ruby mt-4 flex h-11 w-full items-center justify-between gap-3 rounded-md px-4 text-[14px] font-semibold transition-colors duration-200 active:translate-y-px">
              <span className="min-w-0 truncate">{meta.cta.label[lang]}</span>
              <Icon name="arrowRight" size={15} className="shrink-0" />
            </Link>
          ) : null}

          <nav aria-label={t.order} className={`${mine && meta.cta ? 'mt-3' : 'mt-4'} divide-y divide-fg/[0.07] border-y border-fg/[0.07]`}>
            {!(mine && meta.cta) && order.status !== 'DELIVERED' && <OrderRow to="/dashboard/track" icon="clock" label={t.track} />}
            <OrderRow to="/dashboard" icon="dashboard" label={t.dashboard} />
            <OrderRow to="/book" icon="plus" label={t.another} quiet />
          </nav>
        </div>
      </Popover>
    </div>
  )
}
