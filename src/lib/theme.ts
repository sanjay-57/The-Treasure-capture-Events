import { useEffect, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router'

/**
 * Light / dark theme. Follows the device setting until the visitor picks one;
 * the pick is remembered on this device. The colours themselves live in
 * src/index.css (the --c-* variables under :root[data-theme='dark']).
 *
 * Pages that carry their own design stay as designed and never go dark:
 * e-invitations and the photographers' white-label customer pages.
 */
export type ThemePref = 'system' | 'light' | 'dark'

const KEY = 'ttc-theme'
/** Keep in step with the inline script in index.html. */
const OWN_DESIGN = /^\/(i|s|p|poses)\/[^/]+|^\/gallery\/[^/]+/

const hasDom = typeof window !== 'undefined'
const media = hasDom && typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null

function readPref(): ThemePref {
  try {
    const v = hasDom ? window.localStorage.getItem(KEY) : null
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

let pref: ThemePref = readPref()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach(l => l())

const systemDark = () => !!media?.matches
const isDark = () => (pref === 'system' ? systemDark() : pref === 'dark')

function subscribe(l: () => void) {
  listeners.add(l)
  media?.addEventListener('change', l)
  return () => {
    listeners.delete(l)
    media?.removeEventListener('change', l)
  }
}

/** Picking the same theme the device already uses goes back to following the device. */
export function setTheme(next: 'light' | 'dark') {
  pref = next === (systemDark() ? 'dark' : 'light') ? 'system' : next
  try {
    if (pref === 'system') window.localStorage.removeItem(KEY)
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
