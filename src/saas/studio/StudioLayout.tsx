import { Component, lazy, Suspense, useEffect, useState, type ErrorInfo, type ReactNode } from 'react'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import { Icon, type IconName } from '../../components/Icon'
import { Button, Modal } from '../../components/ui'
import { formatDate, useLang, useT } from '../../lib/i18n'
import { useTitle } from '../../lib/ui'
import { PRODUCT } from '../brand'
import { useCurrentStudio, useStudioStore } from '../store'
import { StudioMark, StudioTheme } from '../theme'
import { planTotal, type Studio } from '../types'
import { CRIMSON_GRADIENT, ShotcutLogo, ThemeSwitch, ToolTile, type ToolKey } from '../brand/index'
import { daysLeft, deriveStatus, expiredOn, graceLeftDays, planOf } from '../usage'
import { anyUploadActive } from './uploadQueue'
import { isHouse } from '../house'
import { PayToTTC } from './shared'
import { ReopenAsks } from './ReopenAsks'

const copy = {
  title: { en: PRODUCT.name, ta: PRODUCT.name },
  dashboard: { en: 'Home', ta: 'முகப்பு' },
  projects: { en: 'Events', ta: 'நிகழ்வுகள்' },
  post: { en: 'Select', ta: 'தேர்வு' },
  poses: { en: 'Poses', ta: 'போஸ்கள்' },
  data: { en: 'Files & Backup', ta: 'கோப்புகள் & காப்பு' },
  dataShort: { en: 'Files', ta: 'கோப்புகள்' },
  daysLeft: { en: '{n} days left', ta: '{n} நாள் மீதம்' },
  tools: { en: 'Tools', ta: 'கருவிகள்' },
  home: { en: 'Shotcut home', ta: 'Shotcut முகப்பு' },
  account: { en: 'Account', ta: 'கணக்கு' },
  subscription: { en: 'Subscription', ta: 'சந்தா' },
  profile: { en: 'Profile', ta: 'சுயவிவரம்' },
  how: { en: 'How it works', ta: 'எப்படிச் செயல்படுகிறது' },
  more: { en: 'More', ta: 'மேலும்' },
  menu: { en: 'Menu', ta: 'பட்டியல்' },
  main: { en: 'Work', ta: 'பணி' },
  signOut: { en: 'Sign out', ta: 'வெளியேறு' },
  asAdmin: { en: 'Viewing as TTC admin', ta: 'TTC நிர்வாகியாகப் பார்க்கிறீர்கள்' },
  back: { en: 'Back to admin', ta: 'நிர்வாகத்திற்குத் திரும்பு' },
  pendingH: { en: 'Your studio is waiting for payment', ta: 'உங்கள் ஸ்டுடியோ கட்டணத்திற்காகக் காத்திருக்கிறது' },
  pendingB: {
    en: 'Thanks for signing up. Pay for the plan below by UPI or bank transfer and send us the reference on WhatsApp. You can sign in as soon as our team confirms it.',
    ta: 'பதிவு செய்ததற்கு நன்றி. கீழே உள்ள திட்டத்திற்கு UPI அல்லது வங்கிப் பரிமாற்றம் மூலம் செலுத்தி, குறிப்பு எண்ணை வாட்ஸ்அப்பில் அனுப்புங்கள். எங்கள் குழு உறுதிசெய்ததும் உள்நுழையலாம்.',
  },
  pendingPill: { en: 'Pending — waiting for payment confirmation', ta: 'நிலுவை — கட்டண உறுதிக்காகக் காத்திருக்கிறது' },
  revokedH: { en: 'Your studio is on hold', ta: 'உங்கள் ஸ்டுடியோ நிறுத்தி வைக்கப்பட்டுள்ளது' },
  revokedPill: { en: 'Payment revoked', ta: 'கட்டணம் ரத்து' },
  expiredH: { en: 'Your plan has ended', ta: 'உங்கள் திட்டக் காலம் முடிந்தது' },
  expiredPill: { en: 'Expired on', ta: 'காலாவதியான தேதி' },
  renewB: { en: 'Pay for the plan below to switch your studio back on. We will confirm it on WhatsApp.', ta: 'உங்கள் ஸ்டுடியோவை மீண்டும் இயக்க கீழே உள்ள திட்டத்திற்குச் செலுத்துங்கள். வாட்ஸ்அப்பில் உறுதிசெய்வோம்.' },
  plan: { en: 'Plan chosen', ta: 'தேர்ந்த திட்டம்' },
  due: { en: 'Amount due', ta: 'செலுத்த வேண்டிய தொகை' },
  perMonth: { en: '/month', ta: '/மாதம்' },
  changePlan: { en: 'Change plan', ta: 'திட்டத்தை மாற்று' },
  pendingEdit: { en: 'Edit studio details', ta: 'ஸ்டுடியோ விவரங்களைத் திருத்து' },
  graceLeft: { en: 'Your client links keep working for {n} more day(s).', ta: 'வாடிக்கையாளர் இணைப்புகள் இன்னும் {n} நாள் வேலை செய்யும்.' },
  graceOver: { en: 'Client links have stopped working until the payment is confirmed.', ta: 'கட்டணம் உறுதியாகும் வரை வாடிக்கையாளர் இணைப்புகள் இயங்காது.' },
  ending: { en: 'Your plan ends in {n} day(s).', ta: 'உங்கள் திட்டம் {n} நாளில் முடியும்.' },
  renew: { en: 'Renew', ta: 'புதுப்பி' },
  cancelledH: { en: 'This studio account is closed', ta: 'இந்த ஸ்டுடியோ கணக்கு மூடப்பட்டுள்ளது' },
  cancelledB: { en: 'If you think this is a mistake, message us and we will look into it.', ta: 'இது தவறு என்று நினைத்தால், எங்களுக்கு எழுதுங்கள்; சரிபார்க்கிறோம்.' },
  leave: { en: 'An upload is still running. Leave anyway?', ta: 'பதிவேற்றம் இன்னும் நடக்கிறது. வெளியேறவா?' },
  crashH: { en: 'This page could not open', ta: 'இந்தப் பக்கத்தைத் திறக்க முடியவில்லை' },
  crashB: { en: 'Reload to try again. If it keeps happening, send us the line below on WhatsApp.', ta: 'பக்கத்தை மீண்டும் ஏற்றி முயலுங்கள். தொடர்ந்தால் கீழே உள்ள வரியை வாட்ஸ்அப்பில் அனுப்புங்கள்.' },
  reload: { en: 'Reload', ta: 'மீண்டும் ஏற்று' },
}

interface NavItem { to: string; label: keyof typeof copy; short?: keyof typeof copy; icon: IconName; tool?: ToolKey; end?: boolean; also?: string[] }

/** Home and Events have no tile on the board (plan 2.3); the three live tools are their tiles. */
const MAIN: NavItem[] = [
  { to: '/studio', label: 'dashboard', icon: 'home', end: true },
  { to: '/studio/events', label: 'projects', icon: 'calendar' },
  { to: '/studio/galleries', label: 'post', icon: 'heart', tool: 'select' },
  { to: '/studio/poses', label: 'poses', icon: 'camera', tool: 'poses' },
  { to: '/studio/drives', label: 'data', short: 'dataShort', icon: 'gem', tool: 'files' },
]
const ACCOUNT: NavItem[] = [
  { to: '/studio/account', label: 'subscription', icon: 'receipt' },
  { to: '/studio/profile', label: 'profile', icon: 'building' },
  { to: '/studio/how', label: 'how', icon: 'info' },
]
/** Phone bottom bar; everything else sits behind "More". */
const BOTTOM = [MAIN[0], MAIN[1], MAIN[2], MAIN[3]]
/** Files & Backup sits under More on phones: scanning a drive needs a computer. */
const MORE_MAIN = [MAIN[4]]

/** Panel chrome is Shotcut's crimson; the studio's own accent shows only in customer previews (plan 5.4). */
const SHOTCUT_ACCENT = { accent: '#c80e2d' }

/** Nav glyph: the tool's tile for Select/Poses/Files, a matching plain tile for Home and Events. */
function NavGlyph({ n, on, size = 32 }: { n: NavItem; on: boolean; size?: number }) {
  if (n.tool) return <ToolTile tool={n.tool} size={size} active={on} showLabel={false} />
  return (
    <span aria-hidden style={{ width: size, height: size, borderRadius: size * 0.28, background: on ? CRIMSON_GRADIENT : undefined }} className={`flex shrink-0 items-center justify-center border transition-colors duration-200 ${on ? 'border-transparent text-white' : 'border-[#ececec] bg-white text-ink dark:border-[#2a2a2a] dark:bg-[#1a1a1a]'}`}>
      <Icon name={n.icon} size={Math.round(size * 0.5)} />
    </span>
  )
}

/** Logo (or initials) with a thin crimson ring for the days left in the paid term. */
function StudioChip({ studio, compact = false }: { studio: Studio; compact?: boolean }) {
  const t = useT(copy)
  const left = Math.max(0, daysLeft(studio))
  const s = studio.sub
  const total = s.startedAt && s.endsAt ? Math.max(1, Math.round((new Date(s.endsAt).getTime() - new Date(s.startedAt).getTime()) / 86_400_000)) : Math.max(left, 1)
  const frac = Math.min(1, left / total)
  const size = compact ? 34 : 40
  const r = size / 2 + 2.5
  const c = 2 * Math.PI * r
  const box = size + 8
  return (
    <span className="flex min-w-0 items-center gap-3">
      <span className="relative flex shrink-0 items-center justify-center" style={{ width: box, height: box }}>
        <svg aria-hidden width={box} height={box} viewBox={`0 0 ${box} ${box}`} className="absolute inset-0 -rotate-90">
          <circle cx={box / 2} cy={box / 2} r={r} fill="none" strokeWidth={1.5} className="stroke-fg/10" />
          <circle cx={box / 2} cy={box / 2} r={r} fill="none" strokeWidth={1.5} strokeLinecap="round" strokeDasharray={`${c * frac} ${c}`} className={left <= 7 ? 'stroke-amber-500' : 'stroke-ruby'} />
        </svg>
        <span className="flex items-center justify-center overflow-hidden rounded-full bg-white" style={{ width: size, height: size }}>
          <StudioMark studio={studio} size={size} className="max-w-full" />
        </span>
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-[14px] font-medium text-ink">{studio.name}</span>
        <span className="block truncate text-[11.5px] tabular-nums text-ink/45">{t.daysLeft.replace('{n}', String(left))}</span>
      </span>
    </span>
  )
}

/** Active for the item's own path and anything nested under it (Dashboard only on /studio itself). */
const navActive = (n: Pick<NavItem, 'to' | 'end' | 'also'>, pathname: string) => {
  const p = pathname.replace(/\/+$/, '') || '/'
  if (n.end) return p === n.to
  return [n.to, ...(n.also ?? [])].some(x => p === x || p.startsWith(`${x}/`))
}

const StudioLanding = lazy(() => import('./StudioLanding'))

/** /studio itself is the product's landing page until someone signs in; every other studio path goes to the panel (which sends strangers to sign-in). */
export default function StudioLayout() {
  const { pathname } = useLocation()
  const signedIn = useStudioStore(s => !!s.session)
  const studio = useCurrentStudio()
  if ((!signedIn || !studio) && (pathname.replace(/\/+$/, '') || '/') === '/studio') {
    return <Suspense fallback={<div className="min-h-[100svh] bg-paper" />}><StudioLanding /></Suspense>
  }
  return <StudioPanel />
}

function StudioPanel() {
  const t = useT(copy)
  const lang = useLang()
  useTitle(copy.title)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const session = useStudioStore(s => s.session)
  const logoutStudio = useStudioStore(s => s.logoutStudio)
  const studio = useCurrentStudio()
  const plans = useStudioStore(s => s.plans)
  const [more, setMore] = useState(false)
  useEffect(() => setMore(false), [pathname])

  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if (!anyUploadActive()) return
      e.preventDefault()
      e.returnValue = t.leave
    }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [t.leave])

  if (!session || !studio) return <Navigate to="/studio/login" replace />
  const onWelcome = pathname.startsWith('/studio/welcome')
  if (!studio.onboarded && !onWelcome) return <Navigate to="/studio/welcome" replace />
  if (onWelcome) return <Outlet />

  const signOut = () => {
    logoutStudio()
    navigate('/studio/login')
  }
  const backToAdmin = () => {
    const id = studio.id
    logoutStudio()
    // TTC's own house studio (S4) is not in the photographers' list.
    navigate(isHouse(studio) ? '/admin/orders' : `/admin/photographers/${id}`)
  }

  const adminBanner = session.viewAsAdmin && (
    <div className="sticky top-0 z-40 flex h-9 items-center justify-between gap-3 bg-amber-300 px-4 text-[12.5px] text-[#0a0a0b] md:px-8">
      <span className="flex min-w-0 items-center gap-2 font-medium"><Icon name="eye" size={14} /><span className="truncate">{t.asAdmin} · {studio.name}</span></span>
      <button type="button" onClick={backToAdmin} className="shrink-0 cursor-pointer rounded-full px-2 py-0.5 text-[12.5px] font-medium underline underline-offset-2">{t.back}</button>
    </div>
  )

  const status = deriveStatus(studio)
  if (status !== 'active') {
    const plan = planOf(plans, studio.sub.plan)
    const amount = planTotal(plan).toLocaleString('en-IN')
    const exp = expiredOn(studio)
    const grace = graceLeftDays(studio)
    const head = status === 'pending' ? t.pendingH : status === 'cancelled' ? t.cancelledH : exp ? t.expiredH : t.revokedH
    const body = status === 'pending' ? t.pendingB : status === 'cancelled' ? t.cancelledB : t.renewB
    const pill = status === 'pending' ? t.pendingPill : status === 'paused' ? (exp ? `${t.expiredPill} ${formatDate(exp, lang)}` : t.revokedPill) : null
    return (
      <StudioTheme studio={SHOTCUT_ACCENT} className="min-h-[100svh] bg-paper">
        {adminBanner}
        <header className="flex items-center justify-between px-5 py-4 md:px-8">
          <Link to="/studio" aria-label={t.home}><ShotcutLogo variant="header" /></Link>
          <ThemeSwitch />
        </header>
        <div className="mx-auto flex max-w-lg flex-col items-center px-5 pb-20 pt-8 text-center md:pt-14">
          <StudioMark studio={studio} size={56} />
          {pill && <span className="mt-6 inline-flex items-center gap-1.5 rounded-full border border-ink/25 px-3 py-1.5 text-[12.5px] font-medium text-ink"><Icon name="clock" size={13} />{pill}</span>}
          {status === 'cancelled' && <span className="mt-6 inline-flex items-center rounded-full px-3 py-1.5 text-[12.5px] font-medium text-ink/45">{studio.name}</span>}
          <h1 className="mt-4 font-display text-[28px] font-normal leading-[1.15] tracking-[-0.01em] text-ink md:text-[34px]">{head}</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-ink/60">{body}</p>
          {status === 'paused' && <p className={`mt-2 text-[13px] ${grace > 0 ? 'text-ink/50' : 'text-amber-700 dark:text-amber-400'}`}>{grace > 0 ? t.graceLeft.replace('{n}', String(grace)) : t.graceOver}</p>}
          {status !== 'cancelled' && (
            <div className="mt-8 w-full rounded-[24px] border border-ink/[0.08] bg-white p-5 text-left">
              <div className="flex items-baseline justify-between gap-3">
                <span className="t-label text-ink/45">{t.plan}</span>
                <span className="text-[14px] font-medium text-ink">{plan.name} · ₹{plan.pricePerMonth.toLocaleString('en-IN')}{t.perMonth}</span>
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-3">
                <span className="t-label text-ink/45">{t.due}</span>
                <span className="font-display text-[32px] leading-none tabular-nums text-ink">₹{amount}</span>
              </div>
              <p className="t-label mb-2 mt-6 text-ink/45">{t.changePlan}</p>
              <div className="grid grid-cols-3 gap-2">
                {plans.map(p => {
                  const on = p.key === plan.key
                  return (
                    <button key={p.key} type="button" aria-pressed={on} onClick={() => useStudioStore.getState().changePlan(studio.id, p.key)} className={`flex min-h-[76px] cursor-pointer flex-col items-start justify-between rounded-2xl border px-3 py-2.5 text-left transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ruby ${on ? 'border-ruby bg-ruby/[0.06]' : 'border-ink/10 hover:border-ink/30'}`}>
                      <span className={`text-[11px] font-medium uppercase tracking-[0.16em] ${on ? 'text-ruby' : 'text-ink/55'}`}>{p.name}</span>
                      <span className="mt-1 font-display text-[18px] leading-none tabular-nums text-ink">₹{planTotal(p).toLocaleString('en-IN')}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
          {status !== 'cancelled' && <PayToTTC className="mt-3 w-full rounded-[24px] p-5" />}
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {status === 'pending' && <Button to="/studio/welcome" variant="outline">{t.pendingEdit}</Button>}
            <Button onClick={signOut} variant="ghost" iconLeft="logout">{t.signOut}</Button>
          </div>
        </div>
      </StudioTheme>
    )
  }

  const navList = (items: NavItem[], dense = false) => (
    <ul className={dense ? 'space-y-0.5' : 'space-y-1'}>
      {items.map(n => {
        const on = navActive(n, pathname)
        return (
          <li key={n.to}>
            <Link to={n.to} aria-current={on ? 'page' : undefined} className={`group flex items-center gap-3 rounded-2xl px-2 py-1.5 text-[14px] font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ruby ${on ? 'bg-fg/[0.05] text-ink' : 'text-ink/65 hover:bg-fg/[0.03] hover:text-ink'}`}>
              <NavGlyph n={n} on={on} />
              <span className="min-w-0 flex-1 truncate">{t[n.label]}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
  const accountList = (
    <ul className="space-y-0.5">
      {ACCOUNT.map(n => {
        const on = navActive(n, pathname)
        return (
          <li key={n.to}>
            <Link to={n.to} aria-current={on ? 'page' : undefined} className={`flex h-10 items-center gap-3 rounded-full px-3 text-[13.5px] font-medium transition-colors duration-200 ${on ? 'bg-ink text-white' : 'text-ink/60 hover:bg-fg/[0.05] hover:text-ink'}`}>
              <Icon name={n.icon} size={16} />
              <span className="min-w-0 flex-1 truncate">{t[n.label]}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
  const footer = (
    <div className="mt-4 flex items-center justify-between gap-2 border-t border-ink/[0.06] px-1 pt-4">
      <ThemeSwitch />
      <button type="button" onClick={signOut} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-3 text-[13.5px] font-medium text-ink/60 hover:bg-fg/[0.05] hover:text-ink">
        <Icon name="logout" size={16} />{t.signOut}
      </button>
    </div>
  )

  const left = daysLeft(studio)
  const top = session.viewAsAdmin ? 36 : 0
  return (
    <StudioTheme studio={SHOTCUT_ACCENT} className="min-h-[100svh] bg-paper pb-24 md:pb-0">
      {adminBanner}

      {/* Phone top bar: the studio chip and the Shotcut mark. */}
      <header className="sticky z-30 border-b border-ink/[0.06] bg-paper/90 backdrop-blur md:hidden" style={{ top }}>
        <div className="flex items-center gap-3 px-4 py-2.5">
          <Link to="/studio" className="min-w-0 flex-1"><StudioChip studio={studio} compact /></Link>
          <Link to="/studio" aria-label={t.home} className="shrink-0"><ShotcutLogo variant="mark" className="h-8 w-8" /></Link>
        </div>
      </header>

      {left <= 7 && (
        <div className="bg-amber-300 text-[#0a0a0b]">
          <div className="flex h-9 items-center gap-2.5 px-4 text-[12.5px] md:pl-[272px] md:pr-8">
            <Icon name="clock" size={14} />
            <span className="truncate font-medium">{t.ending.replace('{n}', String(Math.max(0, left)))}</span>
            <Link to="/studio/account" className="ml-auto shrink-0 font-medium underline underline-offset-2">{t.renew}</Link>
          </div>
        </div>
      )}

      <div className="flex">
        <aside className="sticky hidden w-[240px] shrink-0 flex-col self-start overflow-y-auto border-r border-ink/[0.06] px-4 pb-5 pt-6 md:flex" style={{ top, height: `calc(100svh - ${top}px)` }} data-lenis-prevent>
          <Link to="/studio" aria-label={t.home} className="block overflow-hidden px-1"><ShotcutLogo variant="header" className="max-w-full" /></Link>
          <Link to="/studio/profile" className="mt-6 block rounded-2xl border border-ink/[0.08] bg-white p-2.5 transition-colors duration-200 hover:border-ink/20"><StudioChip studio={studio} /></Link>
          <nav aria-label={t.tools} className="mt-6">{navList(MAIN)}</nav>
          <div className="mt-6 border-t border-ink/[0.06] pt-4">{accountList}</div>
          <div className="flex-1" />
          {footer}
        </aside>
        <main className="min-w-0 flex-1 px-5 py-6 sm:px-8 md:py-10 xl:px-[6.25vw]">
          <div className="mx-auto max-w-6xl">
            <PageBoundary key={pathname}>
              <Outlet />
            </PageBoundary>
          </div>
        </main>
        <ReopenAsks studioId={studio.id} />
      </div>

      <Modal open={more} onClose={() => setMore(false)} label={t.menu}>
        <div className="p-5 pt-8">
          <StudioChip studio={studio} />
          <div className="mt-5">{navList(MORE_MAIN, true)}</div>
          <div className="mt-4 border-t border-ink/[0.06] pt-4">{accountList}</div>
          {footer}
        </div>
      </Modal>

      <nav aria-label={t.tools} className="fixed inset-x-0 bottom-0 z-30 flex border-t border-ink/[0.08] bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {BOTTOM.map(n => {
          const on = navActive(n, pathname)
          return (
            <Link key={n.to} to={n.to} aria-current={on ? 'page' : undefined} className={`relative flex min-h-14 flex-1 flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium ${on ? 'text-ink' : 'text-ink/50'}`}>
              <NavGlyph n={n} on={on} size={26} />{t[n.short ?? n.label]}
            </Link>
          )
        })}
        <button type="button" onClick={() => setMore(true)} className={`flex min-h-14 flex-1 cursor-pointer flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium ${BOTTOM.some(n => navActive(n, pathname)) ? 'text-ink/50' : 'text-ink'}`}>
          <span className="flex h-[26px] w-[26px] items-center justify-center"><Icon name="menu" size={19} /></span>{t.more}
        </button>
      </nav>
    </StudioTheme>
  )
}

/**
 * Keeps the studio chrome on screen when one page throws (no more blank screen); keyed by
 * path so moving to another page clears it. A stale lazy chunk after a dev rebuild reloads once.
 */
class PageBoundary extends Component<{ children: ReactNode }, { error: Error | null; where?: string }> {
  state = { error: null as Error | null, where: undefined as string | undefined }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Studio page crashed', error, info.componentStack)
    // The innermost components, so a screenshot of the error says where it broke.
    const names = [...(info.componentStack ?? '').matchAll(/^\s*(?:at\s+)?([A-Z]\w*)/gm)].map(m => m[1]).slice(0, 4)
    if (names.length) this.setState({ where: names.join(' ‹ ') })
    const chunk = /dynamically imported module|Importing a module script failed|error loading dynamically/i.test(error.message)
    if (chunk && !sessionStorage.getItem('studio-chunk-reload')) {
      sessionStorage.setItem('studio-chunk-reload', '1')
      window.location.reload()
    }
  }
  render() {
    return this.state.error ? <PageError error={this.state.error} where={this.state.where} /> : this.props.children
  }
}

function PageError({ error, where }: { error: Error; where?: string }) {
  const t = useT(copy)
  return (
    <div className="mx-auto max-w-lg rounded-[20px] border border-ink/[0.08] bg-white p-6 text-center">
      <Icon name="info" size={22} className="mx-auto text-ruby" />
      <h1 className="mt-3 font-display text-[22px] font-normal text-ink">{t.crashH}</h1>
      <p className="mt-1.5 text-[13.5px] text-ink/55">{t.crashB}</p>
      <p className="mt-4 break-words rounded-xl bg-fg/[0.04] px-3 py-2 text-left font-mono text-[12px] text-ink/70">
        {error.message}
        {where && <span className="mt-1 block text-ink/45">in {where}</span>}
      </p>
      <Button className="mt-5" variant="ink" iconLeft="refresh" onClick={() => window.location.reload()}>{t.reload}</Button>
    </div>
  )
}
