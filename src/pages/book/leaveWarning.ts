import { useEffect } from 'react'
import { useStore } from '../../lib/store'

/**
 * Warns before a family leaves the booking flow halfway: the draft is kept in
 * memory only (never saved on the device), so leaving loses it.
 *
 * The app runs on BrowserRouter, which has no useBlocker, so this covers the
 * three ways out by hand:
 * - closing, reloading or typing a new address: `beforeunload`
 * - clicking a link that leaves /book: a capture-phase click listener
 * - the browser back / forward button: `popstate`, stepping forward again on cancel
 *
 * Moving between booking steps, reaching /book/confirmed and the app's own
 * navigate() calls (submit, "start over") are never blocked.
 */

const MESSAGE = 'Your booking details will be lost if you leave this page. Leave anyway?\nஇந்தப் பக்கத்திலிருந்து வெளியேறினால் உங்கள் முன்பதிவு விவரங்கள் இழக்கப்படும். வெளியேறவா?'

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')

/** Router path of a same-origin URL (basename stripped). */
function routerPath(pathname: string): string {
  return BASE && pathname.startsWith(BASE) ? pathname.slice(BASE.length) || '/' : pathname
}

const inBooking = (pathname: string) => {
  const p = routerPath(pathname)
  return p === '/book' || p.startsWith('/book/')
}

/** Something worth warning about: the family has started choosing. */
function hasProgress(): boolean {
  const d = useStore.getState().draft
  return !!(d.district || d.eventType)
}

export function useLeaveWarning(active: boolean) {
  useEffect(() => {
    if (!active) return

    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!hasProgress()) return
      e.preventDefault()
      e.returnValue = MESSAGE
    }

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || a.hasAttribute('download') || (a.target && a.target !== '_self')) return
      const url = new URL(a.href, location.href)
      // Other sites and tel:/mailto: are left to the browser (beforeunload covers full page loads).
      if (url.origin !== location.origin) return
      if (inBooking(url.pathname) || !hasProgress()) return
      if (!window.confirm(MESSAGE)) {
        e.preventDefault()
        e.stopPropagation()
      }
    }

    // Back/forward out of /book: the router has already moved, so step forward again if they stay.
    const onPopState = () => {
      if (inBooking(location.pathname) || !hasProgress()) return
      if (!window.confirm(MESSAGE)) history.go(1)
    }

    window.addEventListener('beforeunload', onBeforeUnload)
    document.addEventListener('click', onClick, true)
    window.addEventListener('popstate', onPopState)
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      document.removeEventListener('click', onClick, true)
      window.removeEventListener('popstate', onPopState)
    }
  }, [active])
}
