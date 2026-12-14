import { useEffect, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router'

/**
 * Light / dark theme. Light by default, whatever the device uses (the client's call,
 * Dec 2026); dark only when the visitor puts out the vilakku. The pick is remembered
 * on this device. The colours themselves live in src/index.css (the --c-* variables
 * under :root[data-theme='dark']).
 *
 * Pages that carry their own design stay as designed and never go dark:
 * e-invitations and the photographers' white-label customer pages.
 */
export type ThemePref = 'light' | 'dark'

const KEY = 'ttc-theme'
/** Keep in step with the inline script in index.html. */
const OWN_DESIGN = /^\/(i|s|p|poses)\/[^/]+|^\/gallery\/[^/]+/

const hasDom = typeof window !== 'undefined'

function readPref(): ThemePref {
  try {
    return hasDom && window.localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

let pref: ThemePref = readPref()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach(l => l())

const isDark = () => pref === 'dark'

function subscribe(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

/** Where the last press landed, so the theme change can ripple out from the button. */
let lastPress: { x: number; y: number } | null = null
if (hasDom) {
  window.addEventListener('pointerdown', e => (lastPress = { x: e.clientX, y: e.clientY }), { capture: true, passive: true })
}

/**
 * The studio skin (Dec 2026): every page outside the TTC admin wears one dark look,
 * black and ruby with Lora and DM Sans, whatever the visitor's own pick. The admin
 * keeps the light theme and its vilakku switch. Keep in step with index.html.
 */
const ADMIN = /^\/admin(\/|$)/
export const skinned = (pathname: string) => !ADMIN.test(pathname)
const darkOn = (pathname: string, dark: boolean) => skinned(pathname) || (dark && !OWN_DESIGN.test(pathname))

function paint(root: HTMLElement, pathname: string, dark: boolean) {
  if (darkOn(pathname, dark)) root.setAttribute('data-theme', 'dark')
  else root.removeAttribute('data-theme')
  if (skinned(pathname)) root.setAttribute('data-skin', 'studio')
  else root.removeAttribute('data-skin')
}

/** Writes the theme onto <html> now (ThemeSync does the same after React renders). */
function applyNow() {
  paint(document.documentElement, window.location.pathname, pref === 'dark')
}

export function setTheme(next: ThemePref) {
  if (next === pref) return
  const doc = hasDom ? (document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }) : null
  const reduce = hasDom && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!doc?.startViewTransition || reduce) return commit(next)

  // A small circular reveal from the press point (centre of the screen for keyboard use).
  const { x, y } = lastPress ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 }
  lastPress = null
  const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
  const vt = doc.startViewTransition(() => {
    commit(next)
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

function commit(next: ThemePref) {
  pref = next
  try {
    if (pref === 'light') window.localStorage.removeItem(KEY)
    else window.localStorage.setItem(KEY, pref)
  } catch {
    // Private mode: the choice lasts for this visit only.
  }
  emit()
}

/** The visitor's theme, whether or not the current page shows it. */
export function useTheme() {
  const dark = useSyncExternalStore(subscribe, isDark, () => false)
  return { dark, toggle: () => setTheme(dark ? 'light' : 'dark') }
}

/** Mount once inside the router: writes the theme onto <html> for pages that support it. */
export function ThemeSync() {
  const { dark } = useTheme()
  const { pathname } = useLocation()
  const on = darkOn(pathname, dark)
  useEffect(() => {
    paint(document.documentElement, pathname, dark)
    document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', on ? 'dark' : 'light')
  }, [on, pathname, dark])
  // Paper is white: print every page (invoices, shot lists, legal) in the light theme.
  useEffect(() => {
    if (!on) return
    const root = document.documentElement
    const before = () => {
      root.removeAttribute('data-theme')
      root.removeAttribute('data-skin')
    }
    const after = () => paint(root, pathname, dark)
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => {
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('afterprint', after)
    }
  }, [on, pathname, dark])
  return null
}
