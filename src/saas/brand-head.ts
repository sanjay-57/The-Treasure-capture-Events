import { useEffect } from 'react'
import { PRODUCT } from './brand'
import { useStudioStore } from './store'

/**
 * Shotcut <head> tags (docs/shotcut-design-plan.md 2.4).
 *
 *   /studio, /studio/*, /for-photographers/* : favicon = the `mark` lockup as an SVG data URL;
 *     title "Shotcut · Every shot, a shortcut." on the signed-out landing, "<page> · Shotcut" in the panel.
 *   Customer route, code not found: neutral title ("Gallery" / "Poses" / "Portal"), blank icon (useNeutralHead).
 *
 * theme-color on the studio routes is already set by src/lib/theme.ts (#0a0a0a dark, #ffffff light).
 * Every change is undone when the page unmounts, so TTC's own tags come back on `/`.
 */

const SHOTCUT_PATH = /^\/(studio|for-photographers)(\/|$)/
export const isShotcutPath = (pathname: string) => SHOTCUT_PATH.test(pathname)

/** The `mark` lockup (R print on a crimson rounded square), same geometry as ShotcutLogo's Mark. */
const MARK_SVG =
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'>" +
  "<defs><linearGradient id='b' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#fa3b5a'/><stop offset='0.55' stop-color='#c80e2d'/><stop offset='1' stop-color='#8e0a21'/></linearGradient></defs>" +
  "<rect width='64' height='64' rx='15' fill='url(#b)'/>" +
  "<g transform='translate(32 33) rotate(-14)'>" +
  "<rect x='-17' y='-20' width='34' height='40' rx='2' fill='#ffffff'/>" +
  "<rect x='-13.5' y='-16.5' width='27' height='27' rx='1' fill='#0a0a0a'/>" +
  "<text x='0' y='4.5' text-anchor='middle' font-family='DM Sans, Inter, system-ui, sans-serif' font-weight='700' font-size='21' fill='#ffffff'>R</text>" +
  '</g></svg>'

export const SHOTCUT_ICON = `data:image/svg+xml,${encodeURIComponent(MARK_SVG)}`
export const SHOTCUT_LANDING_TITLE = `${PRODUCT.name} · ${PRODUCT.tagline}`
/** A transparent 1×1 GIF: the browser shows no icon and does not fall back to /favicon.ico. */
const BLANK_ICON = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='

/** Document title for a Shotcut route: the landing (signed out on /studio) gets the tagline, panel pages "<page> · Shotcut". */
export function shotcutTitle(pathname: string, page: string): string {
  const signedIn = !!useStudioStore.getState().session
  if ((pathname === '/studio' || pathname === '/studio/') && !signedIn) return SHOTCUT_LANDING_TITLE
  if (!page || page === PRODUCT.full || page === PRODUCT.name) return PRODUCT.name
  return `${page} · ${PRODUCT.name}`
}

/** Sets href on every icon link (creating `rel=icon` if missing); returns an undo. */
function swapIcons(href: string): () => void {
  const links = Array.from(document.head.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]'))
  let created: HTMLLinkElement | undefined
  if (!links.some(l => l.rel === 'icon')) {
    created = document.createElement('link')
    created.rel = 'icon'
    document.head.appendChild(created)
    links.push(created)
  }
  const prev = links.map(l => l.getAttribute('href'))
  for (const l of links) l.setAttribute('href', href)
  return () => {
    links.forEach((l, i) => {
      if (l === created) l.remove()
      else if (prev[i] === null) l.removeAttribute('href')
      else l.setAttribute('href', prev[i]!)
    })
  }
}

/** Shotcut favicon while a Shotcut route is mounted; restores the previous icons on leaving. Called from useTitle. */
export function useShotcutIcon(pathname: string) {
  const on = isShotcutPath(pathname)
  useEffect(() => {
    if (!on || typeof document === 'undefined') return
    return holdShotcutIcon()
  }, [on])
}

/**
 * useTitle runs on nested pages (layout + child), and React cleans up parent-first, so each
 * caller must not save and restore on its own: the child would put the Shotcut mark back
 * after the parent restored TTC's icon. Count holders; swap on the first, undo on the last.
 */
let iconHolders = 0
let undoShotcutIcon: (() => void) | null = null
function holdShotcutIcon(): () => void {
  if (iconHolders++ === 0) undoShotcutIcon = swapIcons(SHOTCUT_ICON)
  let released = false
  return () => {
    if (released) return
    released = true
    if (--iconHolders === 0) {
      undoShotcutIcon?.()
      undoShotcutIcon = null
    }
  }
}

/**
 * For a customer page whose code was not found: neutral title, no icon, dark theme-color, no TTC name.
 * Call it only in the not-found branch: `useNeutralHead(notFound ? 'Gallery' : undefined)`.
 */
export function useNeutralHead(title: 'Gallery' | 'Poses' | 'Portal' | 'Shot list' | undefined) {
  useEffect(() => {
    if (!title || typeof document === 'undefined') return
    const prevTitle = document.title
    document.title = title
    const undoIcons = swapIcons(BLANK_ICON)
    const meta = document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const prevColor = meta?.content
    if (meta) meta.content = '#0a0a0a'
    return () => {
      document.title = prevTitle
      undoIcons()
      if (meta && prevColor !== undefined) meta.content = prevColor
    }
  }, [title])
}
