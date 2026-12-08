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

export function setTheme(next: ThemePref) {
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
  const on = dark && !OWN_DESIGN.test(pathname)
  useEffect(() => {
    const root = document.documentElement
    if (on) root.setAttribute('data-theme', 'dark')
    else root.removeAttribute('data-theme')
    document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', on ? 'dark' : 'light')
  }, [on])
  // Paper is white: print every page (invoices, shot lists, legal) in the light theme.
  useEffect(() => {
    if (!on) return
    const root = document.documentElement
    const before = () => root.removeAttribute('data-theme')
    const after = () => root.setAttribute('data-theme', 'dark')
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => {
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('afterprint', after)
    }
  }, [on])
  return null
}
