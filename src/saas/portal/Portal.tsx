import { Component, lazy, Suspense, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { isLan } from '../../api/mode'
import { checkPin, gateOpen } from '../../api/auth'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useParams } from 'react-router'
import { Icon, type IconName } from '../../components/Icon'
import { useScrollLock } from '../../components/ui'
import { useLang, useT, type Bi } from '../../lib/i18n'
import { pinCopy, pinMessage } from '../client/copy'
import { GateFrame, WaButton } from '../client/Gate'
import { waLink } from '../client/logic'
import { AccentButton, Notice, Stage } from '../client/ui'
import { useNeutralHead } from '../brand-head'
import { useOsStore } from '../os/store'
import type { Project } from '../os/types'
import { useStudioStore } from '../store'
import { StudioMark, StudioTheme, useBrandHead } from '../theme'
import type { Studio } from '../types'
import { linkOpen } from '../usage'
import { MADE_WITH_BANNER } from './banner'
import { bannerKey, PIN_RE, pinKey } from './helpers'
import { PortalProvider, usePortal } from './ui'
import Dashboard from './sections/Dashboard'

const ClientGallery = lazy(() => import('../client/ClientGallery'))

/**
 * Client portal at /p/:code/* (outside the TTC layout). White-labelled to the
 * photographer's studio; gated by the project's 4-digit PIN, remembered for
 * the browser session.
 */

const copy = {
  notFound: { en: 'Portal not found', ta: 'பக்கம் கிடைக்கவில்லை' },
  notFoundBody: { en: 'Check the link your studio sent you. It may have been changed.', ta: 'உங்கள் ஸ்டுடியோ அனுப்பிய இணைப்பைச் சரிபார்க்கவும். அது மாற்றப்பட்டிருக்கலாம்.' },
  paused: { en: 'This portal is paused', ta: 'இந்தப் பக்கம் இடைநிறுத்தப்பட்டுள்ளது' },
  pausedBody: { en: 'Please contact the studio to get access again.', ta: 'மீண்டும் அணுக ஸ்டுடியோவைத் தொடர்பு கொள்ளவும்.' },
  contactStudio: { en: 'Contact the studio', ta: 'ஸ்டுடியோவைத் தொடர்பு கொள்ளுங்கள்' },
  yourPortal: { en: 'Your event page', ta: 'உங்கள் நிகழ்வுப் பக்கம்' },
  close: { en: 'Close', ta: 'மூடு' },
  enterPin: { en: 'The PIN from your studio', ta: 'ஸ்டுடியோ அனுப்பிய PIN' },
  pin: { en: 'PIN', ta: 'PIN' },
  open: { en: 'Open portal', ta: 'பக்கத்தைத் திற' },
  wrongPin: { en: 'That PIN is not right. Please try again.', ta: 'PIN தவறு. மீண்டும் முயற்சிக்கவும்.' },
  offTitle: { en: 'This page isn’t switched on', ta: 'இந்தப் பக்கம் இயக்கப்படவில்லை' },
  offBody: { en: 'Your photographer hasn’t turned on the event page for your booking.', ta: 'உங்கள் முன்பதிவுக்குப் புகைப்படக் கலைஞர் நிகழ்வுப் பக்கத்தை இயக்கவில்லை.' },
  dismiss: { en: 'Dismiss', ta: 'மூடு' },
  menu: { en: 'Menu', ta: 'பட்டியல்' },
  more: { en: 'More', ta: 'மேலும்' },
  documents: { en: 'Documents', ta: 'ஆவணங்கள்' },
  whatsappGroup: { en: 'WhatsApp group', ta: 'வாட்ஸ்அப் குழு' },
  lock: { en: 'Lock portal', ta: 'பக்கத்தைப் பூட்டு' },
  crashTitle: { en: 'This page could not load', ta: 'இந்தப் பக்கத்தை ஏற்ற முடியவில்லை' },
  crashBody: { en: 'Please try another page from the menu, or reload. If it keeps happening, let the studio know.', ta: 'பட்டியலிலிருந்து வேறு பக்கத்தைத் திறக்கவும் அல்லது மீண்டும் ஏற்றவும். தொடர்ந்தால் ஸ்டுடியோவிடம் தெரிவிக்கவும்.' },
  reload: { en: 'Reload', ta: 'மீண்டும் ஏற்று' },
}

interface NavItem {
  to: string
  icon: IconName
  label: Bi
  short?: Bi
  tab?: boolean
}

const NAV: NavItem[] = [{ to: '', icon: 'dashboard', label: { en: 'Home', ta: 'முகப்பு' }, tab: true }]

const ss = () => (typeof window !== 'undefined' ? window.sessionStorage : undefined)
const ssGet = (k: string) => {
  try {
    return ss()?.getItem(k) ?? null
  } catch {
    return null
  }
}
const ssSet = (k: string, v: string | null) => {
  try {
    if (v === null) ss()?.removeItem(k)
    else ss()?.setItem(k, v)
  } catch {
    /* private mode */
  }
}

const NEUTRAL = { accent: '#3f3f46' }

export default function Portal() {
  const { code = '' } = useParams()
  const lang = useLang()
  const t = useT(copy)
  const project = useOsStore(s => s.projects.find(p => p.code === code.toLowerCase()))
  const studio = useStudioStore(s => (project ? s.studios.find(x => x.id === project.studioId) : undefined))
  const [unlocked, setUnlocked] = useState(() => (project ? (isLan() ? gateOpen('project', project.id) : ssGet(pinKey(code)) === project.pin) : false))

  // Another portal code in the same tab: re-check the remembered PIN.
  useEffect(() => {
    setUnlocked(project ? (isLan() ? gateOpen('project', project.id) : ssGet(pinKey(code)) === project.pin) : false)
  }, [code, project?.pin]) // eslint-disable-line react-hooks/exhaustive-deps

  useNeutralHead(!project || !studio ? 'Portal' : undefined)
  useBrandHead(project ? studio : undefined, project && studio ? `${project.name} · ${studio.name}` : '')

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  if (!project || !studio)
    return (
      <StudioTheme studio={NEUTRAL}>
        <GateFrame>
          <Notice title={t.notFound} body={t.notFoundBody} />
        </GateFrame>
      </StudioTheme>
    )

  // Same branded frame as the gallery's notices: studio name and logo, language switch, WhatsApp (the phone
  // number is not sent to customer devices on the LAN server).
  if (!linkOpen(studio, project))
    return (
      <StudioTheme studio={studio}>
        <GateFrame studio={studio}>
          <Notice icon="pause" title={t.paused} body={t.pausedBody}>
            <WaButton href={waLink(studio.whatsapp, project.name)}>{t.contactStudio}</WaButton>
          </Notice>
        </GateFrame>
      </StudioTheme>
    )

  if (project.features?.portal === false)
    return (
      <StudioTheme studio={studio}>
        <GateFrame studio={studio}>
          <Notice icon="lock" title={t.offTitle} body={t.offBody} />
        </GateFrame>
      </StudioTheme>
    )

  const base = `/p/${project.code}`

  return (
    <StudioTheme studio={studio}>
      <Stage>
      {studio.portalBanner && <MadeWithBanner />}
      {unlocked ? (
        <PortalProvider value={{ project, studio, base, lang }}>
          <Shell
            onLock={() => {
              ssSet(pinKey(code), null)
              setUnlocked(false)
            }}
          />
        </PortalProvider>
      ) : (
        <PinGate
          project={project}
          studio={studio}
          onOk={() => {
            ssSet(pinKey(code), project.pin)
            setUnlocked(true)
          }}
        />
      )}
      </Stage>
    </StudioTheme>
  )
}

/** Admin-controlled line (studio.portalBanner): the only place the product's name shows on customer pages. */
function MadeWithBanner() {
  const t = useT(copy)
  const [hidden, setHidden] = useState(() => ssGet(bannerKey) === '1')
  if (hidden) return null
  return (
    <div className="relative z-40 flex min-h-11 items-center justify-center border-b border-[rgba(255,255,255,0.08)] px-12 py-2 text-center text-[12px] tracking-[0.02em] text-[rgba(255,255,255,0.55)] print:hidden">
      <Link to="/studio" className="rounded-full px-2 py-1 transition-colors hover:text-[#fff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgba(255,255,255,0.3)]">
        {MADE_WITH_BANNER}
      </Link>
      <button
        type="button"
        aria-label={t.dismiss}
        onClick={() => {
          ssSet(bannerKey, '1')
          setHidden(true)
        }}
        className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[rgba(255,255,255,0.5)] hover:bg-[rgba(255,255,255,0.08)] hover:text-[#fff]"
      >
        <Icon name="x" size={14} />
      </button>
    </div>
  )
}

function PinGate({ project, studio, onOk }: { project: Project; studio: Studio; onOk: () => void }) {
  const t = useT(copy)
  const pc = useT(pinCopy)
  const [pin, setPin] = useState('')
  const [problem, setProblem] = useState('')
  const error = !!problem

  const check = (value: string) => {
    void checkPin(project.code, value, project.pin).then(r => {
      if (r.ok) return onOk()
      setProblem(r.why === 'wrong' ? t.wrongPin : pinMessage(r, pc))
      // A network problem keeps the PIN so the button can try it again.
      if (r.why === 'wrong') setPin('')
    })
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (PIN_RE.test(pin)) check(pin)
  }

  return (
    <main className="relative mx-auto flex min-h-[90svh] max-w-sm flex-col items-center justify-center px-6 py-12 text-center">
      <StudioMark studio={studio} size={96} className="rounded-full" />
      <p className="mt-5 text-[11px] font-medium uppercase tracking-[0.2em] text-ink/55">{studio.name}</p>
      <h1 className="mt-6 text-balance font-display text-[34px] font-normal leading-[1.08] tracking-[-0.01em] md:text-[40px]">
        <em className="text-[var(--accent-vis-text)]">{project.name}</em>
      </h1>
      <p className="mt-2 text-[15px] text-ink/60">{t.yourPortal}</p>
      <form onSubmit={submit} className="mt-10 w-full">
        <label htmlFor="portal-pin" className="block text-[11px] font-medium uppercase tracking-[0.2em] text-ink/55">
          {t.pin}
        </label>
        <input
          id="portal-pin"
          autoFocus
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{4}"
          maxLength={4}
          value={pin}
          aria-invalid={error}
          aria-describedby="portal-pin-err"
          onChange={e => {
            const v = e.target.value.replace(/\D/g, '').slice(0, 4)
            setPin(v)
            setProblem('')
            if (v.length === 4) check(v)
          }}
          className={`mt-3 h-16 w-full rounded-[12px] border bg-[#111111] text-center font-display text-[28px] tracking-[0.6em] text-ink outline-none transition-colors duration-200 placeholder:text-ink/25 focus:ring-2 focus:ring-[var(--accent-vis-ring)] ${error ? 'border-amber-400/70' : 'border-ink/12 focus:border-[var(--accent-vis)]'}`}
          placeholder="••••"
        />
        <p id="portal-pin-err" role={error ? 'alert' : undefined} className={`mt-3 min-h-5 text-[13px] ${error ? 'text-amber-300' : 'text-ink/50'}`}>
          {problem || t.enterPin}
        </p>
        <AccentButton type="submit" disabled={!PIN_RE.test(pin)} className="mt-4 w-full" icon="arrowRight">
          {t.open}
        </AccentButton>
      </form>
    </main>
  )
}

function useNav(project: Project) {
  const event = useStudioStore(s => (project.galleryEventId ? s.events.find(e => e.id === project.galleryEventId) : undefined))
  return { items: NAV, selection: !!event && project.features?.gallery !== false }
}

function navCls(active: boolean) {
  return `flex min-h-11 items-center gap-3 rounded-full px-4 text-[14.5px] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-vis)] ${active ? 'bg-[var(--accent-vis-soft)] text-[var(--accent-vis-text)]' : 'text-ink/70 hover:bg-[rgba(255,255,255,0.05)] hover:text-ink'}`
}

const selectionLabel: Bi = { en: 'Photo selection', ta: 'புகைப்படத் தேர்வு' }

function NavList({ project, base, onPick }: { project: Project; base: string; onPick?: () => void }) {
  const lang = useLang()
  const t = useT(copy)
  const { items, selection } = useNav(project)
  return (
    <nav className="flex flex-col gap-1">
      {items.map(n => (
        <NavLink key={n.to} to={n.to ? `${base}/${n.to}` : base} end onClick={onPick} className={({ isActive }) => navCls(isActive)}>
          <Icon name={n.icon} size={18} />
          {n.label[lang]}
        </NavLink>
      ))}
      {selection && (
        <NavLink to={`${base}/selection`} onClick={onPick} className={({ isActive }) => navCls(isActive)}>
          <Icon name="heart" size={18} />
          {selectionLabel[lang]}
        </NavLink>
      )}
      {(project.documents.length > 0 || project.whatsappGroup) && <div className="my-3 h-px bg-[rgba(255,255,255,0.08)]" />}
      {project.documents.length > 0 && (
        <>
          <p className="px-4 pb-1 pt-1 text-[11px] font-medium uppercase tracking-[0.2em] text-ink/45">{t.documents}</p>
          {project.documents.map(d => (
            <a key={d.id} href={d.url} target="_blank" rel="noopener noreferrer" className={navCls(false)}>
              <Icon name="external" size={17} />
              <span className="truncate">{d.name}</span>
            </a>
          ))}
        </>
      )}
      {project.whatsappGroup && (
        <a href={project.whatsappGroup} target="_blank" rel="noopener noreferrer" className={navCls(false)}>
          <Icon name="whatsapp" size={18} />
          {t.whatsappGroup}
        </a>
      )}
    </nav>
  )
}

function tabCls(active: boolean) {
  return `flex h-16 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-vis)] ${active ? 'text-[var(--accent-vis-text)]' : 'text-ink/50'}`
}

function Shell({ onLock }: { onLock: () => void }) {
  const { project, studio, base, lang } = usePortal()
  const t = useT(copy)
  const [menu, setMenu] = useState(false)
  useScrollLock(menu)
  const { pathname } = useLocation()
  // The photo picker needs the full width, and its own toolbar sticks to the top on phones.
  const picker = pathname.startsWith(`${base}/selection`)
  const { selection } = useNav(project)

  useEffect(() => {
    if (!menu) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menu])

  const brand = (
    <div className="flex min-w-0 items-center gap-3">
      <StudioMark studio={studio} size={36} className="rounded-full" />
      <div className="min-w-0">
        <p className="truncate font-display text-[16px] leading-tight">{studio.name}</p>
        <p className="truncate text-[12.5px] text-ink/50">{project.name}</p>
      </div>
    </div>
  )

  const lockBtn = (
    <button
      type="button"
      onClick={onLock}
      className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-[13.5px] text-ink/55 transition-colors hover:bg-[rgba(255,255,255,0.05)] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-vis)]"
    >
      <Icon name="lock" size={15} />
      {t.lock}
    </button>
  )

  return (
    <div className="lg:flex">
      {/* Desktop left rail */}
      <aside className="sticky top-0 hidden h-svh w-72 shrink-0 flex-col overflow-y-auto border-r border-[rgba(255,255,255,0.08)] px-4 py-6 lg:flex print:hidden">
        <div className="px-2">{brand}</div>
        <div className="mt-8 flex-1">
          <NavList project={project} base={base} />
        </div>
        {/* Tamil switched off for now: <LangToggle dark /> */}
        <div className="mt-6">{lockBtn}</div>
      </aside>

      {/* Phone header */}
      <header className={`${picker ? '' : 'sticky top-0'} z-30 flex min-h-16 items-center border-b border-[rgba(255,255,255,0.08)] bg-[rgba(10,10,10,0.88)] px-5 py-3 backdrop-blur lg:hidden print:hidden`}>{brand}</header>

      <main className={`min-w-0 flex-1 px-5 pb-28 pt-8 lg:pb-16 lg:pt-12 print:p-0 ${picker ? 'md:px-8' : 'sm:px-8 lg:px-12'}`}>
        <div className={`mx-auto ${picker ? 'max-w-[1400px]' : 'max-w-4xl'}`}>
          <SectionBoundary key={pathname}>
            <Routes>
              <Route index element={<Dashboard />} />
              <Route
                path="selection"
                element={
                  <Suspense fallback={<div className="min-h-[60svh]" />}>
                    <ClientGallery embedded />
                  </Suspense>
                }
              />
              <Route path="*" element={<Navigate to={base} replace />} />
            </Routes>
          </SectionBoundary>
        </div>
      </main>

      {/* Phone bottom tabs */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-[rgba(255,255,255,0.08)] bg-[rgba(10,10,10,0.92)] pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden print:hidden">
        {NAV.filter(n => n.tab).map(n => (
          <NavLink key={n.to} to={n.to ? `${base}/${n.to}` : base} end className={({ isActive }) => tabCls(isActive)}>
            <Icon name={n.icon} size={20} />
            <span className="max-w-full truncate px-1">{(n.short ?? n.label)[lang]}</span>
          </NavLink>
        ))}
        {selection && (
          <NavLink to={`${base}/selection`} className={({ isActive }) => tabCls(isActive)}>
            <Icon name="heart" size={20} />
            <span className="max-w-full truncate px-1">{selectionLabel[lang]}</span>
          </NavLink>
        )}
        <button type="button" onClick={() => setMenu(true)} aria-expanded={menu} className={`${tabCls(menu)} cursor-pointer`}>
          <Icon name="menu" size={20} />
          {t.more}
        </button>
      </nav>

      {/* "More" sheet on phones: drawn on the stage itself so it keeps the studio skin. */}
      {menu && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t.menu}>
          <button type="button" aria-label={t.close} onClick={() => setMenu(false)} className="sc-fade-in absolute inset-0 cursor-default bg-[rgba(0,0,0,0.6)]" />
          <div
            data-lenis-prevent
            className="sc-sheet-up absolute inset-x-0 bottom-0 max-h-[85svh] overflow-y-auto rounded-t-[20px] border-t border-[rgba(255,255,255,0.1)] bg-[#111111] px-4 pb-[calc(20px+env(safe-area-inset-bottom))] pt-5"
          >
            <div className="mb-5 flex items-center justify-between gap-3 px-2">
              {brand}
              <button type="button" onClick={() => setMenu(false)} aria-label={t.close} className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink/60 hover:bg-[rgba(255,255,255,0.06)]">
                <Icon name="x" size={18} />
              </button>
            </div>
            <NavList project={project} base={base} onPick={() => setMenu(false)} />
            <div className="mt-4 border-t border-[rgba(255,255,255,0.08)] pt-3">{lockBtn}</div>
          </div>
        </div>
      )}
    </div>
  )
}

/** Keeps the portal nav on screen when one section fails; keyed by path so moving on clears it. */
class SectionBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    console.error('Portal section crashed', error)
  }
  render() {
    return this.state.failed ? <SectionError /> : this.props.children
  }
}

function SectionError() {
  const t = useT(copy)
  return (
    <Notice icon="info" title={t.crashTitle} body={t.crashBody}>
      <button type="button" onClick={() => window.location.reload()} className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-ink/15 px-5 text-[14px] font-medium hover:bg-[rgba(255,255,255,0.06)]">
        {t.reload}
      </button>
    </Notice>
  )
}
