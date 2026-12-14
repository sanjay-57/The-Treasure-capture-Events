import { useEffect, useSyncExternalStore } from 'react'
import { useInRouterContext, useLocation } from 'react-router'

/**
 * Light / dark theme, one rule per kind of page (Shotcut, Dec 2026):
 *
 * - Studio pages (/studio, /studio/*, /for-photographers/*): the Shotcut skin with a
 *   light / dark switch. Light by default, whatever the device uses; the pick is
 *   remembered on this device under its own key, so it never changes the admin.
 * - Customer pages (/gallery/:slug, /s/:code, /p/:code, /poses/:code, /shots/:code):
 *   the Shotcut skin, always dark (the stage the photos sit on).
 * - /admin: TTC's own light look; dark only when the visitor puts out the vilakku
 *   (remembered under 'ttc-theme').
 * - The holding page at / ("coming soon"): always light, on white (owner, 15 Dec 2026).
 * - Everything else (other public pages): the Shotcut skin, dark, as before.
 *
 * The colours live in src/index.css (the --c-* variables under :root[data-theme='dark']
 * and the data-skin='studio' blocks). Keep this file in step with the inline script in
 * index.html, which paints the same rule before first paint.
 */
export type ThemePref = 'light' | 'dark'
export type ThemeScope = 'admin' | 'studio' | 'customer' | 'site'

const KEYS = { admin: 'ttc-theme', studio: 'shotcut-theme' } as const
type Switchable = keyof typeof KEYS

/** Keep these four in step with the inline script in index.html. */
const ADMIN = /^\/admin(\/|$)/
const STUDIO = /^\/(studio|for-photographers)(\/|$)/
const CUSTOMER = /^\/(gallery|s|p|poses|shots)\/[^/]+/

export function scopeOf(pathname: string): ThemeScope {
  if (ADMIN.test(pathname)) return 'admin'
  if (STUDIO.test(pathname)) return 'studio'
  if (CUSTOMER.test(pathname)) return 'customer'
  return 'site'
}

/** Pages that wear the Shotcut skin: everything except the TTC admin. */
export const skinned = (pathname: string) => scopeOf(pathname) !== 'admin'

const hasDom = typeof window !== 'undefined'

function readPref(key: string): ThemePref {
  try {
    return hasDom && window.localStorage.getItem(key) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

const prefs: Record<Switchable, ThemePref> = { admin: readPref(KEYS.admin), studio: readPref(KEYS.studio) }
const listeners = new Set<() => void>()
const emit = () => listeners.forEach(l => l())

/** One string so useSyncExternalStore sees a change in either pick. */
const snapshot = () => `${prefs.admin}|${prefs.studio}`

function subscribe(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

/** Whether a page shows dark, given the two remembered picks. */
function darkOn(pathname: string) {
  const scope = scopeOf(pathname)
  if (scope === 'admin') return prefs.admin === 'dark'
  if (scope === 'studio') return prefs.studio === 'dark'
  if (pathname === '/') return false
  return true
}

/** Where the last press landed, so the theme change can ripple out from the button. */
let lastPress: { x: number; y: number } | null = null
if (hasDom) {
  window.addEventListener('pointerdown', e => (lastPress = { x: e.clientX, y: e.clientY }), { capture: true, passive: true })
}

function paint(root: HTMLElement, pathname: string) {
  const dark = darkOn(pathname)
  if (dark) root.setAttribute('data-theme', 'dark')
  else root.removeAttribute('data-theme')
  if (skinned(pathname)) root.setAttribute('data-skin', 'studio')
  else root.removeAttribute('data-skin')
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', dark ? 'dark' : 'light')
  // The browser bar follows the studio page; customer pages set their own (useBrandHead).
  if (scopeOf(pathname) === 'studio' || pathname === '/') document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0a0a0a' : '#ffffff')
}

/** Writes the theme onto <html> now (ThemeSync does the same after React renders). */
function applyNow() {
  paint(document.documentElement, window.location.pathname)
}

/** Sets the pick for the admin or the studio pages (default: whichever the current page is). */
export function setTheme(next: ThemePref, scope: Switchable = currentSwitchable()) {
  if (next === prefs[scope]) return
  const doc = hasDom ? (document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }) : null
  const reduce = hasDom && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!doc?.startViewTransition || reduce) {
    commit(next, scope)
    return applyNow()
  }

  // A small circular reveal from the press point (centre of the screen for keyboard use).
  const { x, y } = lastPress ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 }
  lastPress = null
  const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
  const vt = doc.startViewTransition(() => {
    commit(next, scope)
    applyNow()
  })
  vt.ready
    .then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 450, easing: 'cubic-bezier(0.2, 0, 0, 1)', pseudoElement: '::view-transition-new(root)' },
      )
    })
    .catch(() => {})
}

function commit(next: ThemePref, scope: Switchable) {
  prefs[scope] = next
  try {
    if (next === 'light') window.localStorage.removeItem(KEYS[scope])
    else window.localStorage.setItem(KEYS[scope], next)
  } catch {
    // Private mode: the choice lasts for this visit only.
  }
  emit()
}

function currentSwitchable(): Switchable {
  return hasDom && scopeOf(window.location.pathname) === 'admin' ? 'admin' : 'studio'
}

/**
 * The theme of the page being shown. `dark` is what the page actually wears (customer and
 * public pages are always dark); `toggle` flips the pick for this kind of page (the admin's
 * own, or the studio's). `canSwitch` is false where the page is fixed dark.
 */
export function useTheme() {
  useSyncExternalStore(subscribe, snapshot, () => 'light|light')
  const pathname = usePathname()
  const scope = scopeOf(pathname)
  const dark = darkOn(pathname)
  const target: Switchable = scope === 'admin' ? 'admin' : 'studio'
  return { dark, scope, canSwitch: scope === 'admin' || scope === 'studio', toggle: () => setTheme(dark ? 'light' : 'dark', target) }
}

/** The router's pathname when inside one, else the address bar's. */
function usePathname() {
  const inRouter = useInRouterContext()
  // The branch is fixed for a given mount point (a component is either inside the router or not).
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return inRouter ? useLocation().pathname : hasDom ? window.location.pathname : '/'
}

/** Mount once inside the router: writes the theme onto <html>. */
export function ThemeSync() {
  const key = useSyncExternalStore(subscribe, snapshot, () => 'light|light')
  const { pathname } = useLocation()
  const on = darkOn(pathname)
  useEffect(() => {
    paint(document.documentElement, pathname)
  }, [on, pathname, key])
  // Paper is white: print every page (invoices, shot lists, legal) in the light theme.
  useEffect(() => {
    if (!on) return
    const root = document.documentElement
    const before = () => {
      root.removeAttribute('data-theme')
      root.removeAttribute('data-skin')
    }
    const after = () => paint(root, pathname)
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => {
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('afterprint', after)
    }
  }, [on, pathname, key])
  return null
}
