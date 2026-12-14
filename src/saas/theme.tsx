import { useEffect, type CSSProperties, type ReactNode } from 'react'
import type { Studio } from './types'

/**
 * White-label wrapper: sets --accent / --accent-ink / --accent-soft from the
 * studio's colour so client galleries never show TTC's ruby. Use Tailwind
 * arbitrary values: bg-[var(--accent)] text-[var(--accent-ink)].
 */

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0').slice(0, 6)
  const n = parseInt(full, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** WCAG relative luminance; picks white or ink text on the accent. */
export function accentInk(hex: string): string {
  const [r, g, b] = hexToRgb(hex).map(v => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return L > 0.4 ? '#0a0a0b' : '#ffffff'
}

/** The customer pages' stage colour: every lifted accent is measured against it. */
export const STAGE_BG = '#0a0a0a'

function luminance([r, g, b]: [number, number, number]): number {
  const [R, G, B] = [r, g, b].map(v => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * R + 0.7152 * G + 0.0722 * B
}

/** WCAG contrast ratio between two hex colours. */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(hexToRgb(a)), luminance(hexToRgb(b))].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

function rgbToHsl([r, g, b]: [number, number, number]): [number, number, number] {
  const [R, G, B] = [r / 255, g / 255, b / 255]
  const max = Math.max(R, G, B)
  const min = Math.min(R, G, B)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return [0, 0, l]
  const s = d / (1 - Math.abs(2 * l - 1))
  const h = max === R ? ((G - B) / d + 6) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4
  return [h * 60, s, l]
}

function hslToHex(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - c / 2
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
  return '#' + [r, g, b].map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('')
}

/** Chroma (max − min channel, 0..1) under this reads as grey: lifting it only makes a flat grey, so white is used. */
const GREY_CHROMA = 0.08

/**
 * The accent made visible on the stage (#0a0a0a): keeps its hue and saturation,
 * raises lightness just until the contrast reaches `min`. Near-grey accents
 * (the sign-up default #1f1f22, black, white) become white.
 */
export function visibleAccent(hex: string, min: number, bg = STAGE_BG): string {
  const rgb = hexToRgb(hex)
  if ((Math.max(...rgb) - Math.min(...rgb)) / 255 < GREY_CHROMA) return '#ffffff'
  const norm = '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('')
  if (contrast(norm, bg) >= min) return norm
  const [h, s, l] = rgbToHsl(rgb)
  // Contrast grows with lightness towards white (≈19.8:1), so a binary search finds the smallest lift.
  let lo = l
  let hi = 1
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (contrast(hslToHex(h, s, mid), bg) >= min) hi = mid
    else lo = mid
  }
  return hslToHex(h, s, hi)
}

export function accentVars(accent: string): CSSProperties {
  const [r, g, b] = hexToRgb(accent)
  const vis = visibleAccent(accent, 3)
  const [vr, vg, vb] = hexToRgb(vis)
  return {
    ['--accent' as string]: accent,
    ['--accent-ink' as string]: accentInk(accent),
    ['--accent-soft' as string]: `rgba(${r}, ${g}, ${b}, 0.1)`,
    ['--accent-ring' as string]: `rgba(${r}, ${g}, ${b}, 0.28)`,
    // Stage-safe versions for the always-dark customer pages: fills/rings (3:1) and text (4.5:1).
    ['--accent-vis' as string]: vis,
    ['--accent-vis-text' as string]: visibleAccent(accent, 4.5),
    ['--accent-vis-soft' as string]: `rgba(${vr}, ${vg}, ${vb}, 0.14)`,
    ['--accent-vis-ring' as string]: `rgba(${vr}, ${vg}, ${vb}, 0.45)`,
    ['--accent-vis-ink' as string]: accentInk(vis),
    ['--accent-glow' as string]: `rgba(${vr}, ${vg}, ${vb}, 0.32)`,
  }
}

export function StudioTheme({ studio, children, className = '' }: { studio: Pick<Studio, 'accent'>; children: ReactNode; className?: string }) {
  return (
    <div style={accentVars(studio.accent)} className={className}>
      {children}
    </div>
  )
}

/** Monogram used when a studio has no logo yet. */
export function StudioMark({ studio, size = 40, className = '' }: { studio: Pick<Studio, 'name' | 'accent'> & { logoUrl?: string }; size?: number; className?: string }) {
  if (studio.logoUrl) return <img src={studio.logoUrl} alt={studio.name} style={{ height: size, width: 'auto' }} className={`object-contain ${className}`} />
  const letters = studio.name.split(/\s+|&/).filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase()).join('')
  return (
    <span aria-hidden="true" style={{ width: size, height: size, background: studio.accent, color: accentInk(studio.accent), fontSize: size * 0.38 }} className={`inline-flex shrink-0 items-center justify-center rounded-full font-display font-semibold ${className}`}>
      {letters}
    </span>
  )
}

/** Head tags useBrandHead rewrites on customer pages: [selector, attribute, create-as]. */
const HEAD_TAGS = {
  icon: ['link[rel="icon"]', 'href', { rel: 'icon' }],
  appleIcon: ['link[rel="apple-touch-icon"]', 'href', { rel: 'apple-touch-icon' }],
  description: ['meta[name="description"]', 'content', { name: 'description' }],
  ogTitle: ['meta[property="og:title"]', 'content', { property: 'og:title' }],
  ogDescription: ['meta[property="og:description"]', 'content', { property: 'og:description' }],
  ogImage: ['meta[property="og:image"]', 'content', { property: 'og:image' }],
  ogSiteName: ['meta[property="og:site_name"]', 'content', { property: 'og:site_name' }],
  themeColor: ['meta[name="theme-color"]', 'content', { name: 'theme-color' }],
  appTitle: ['meta[name="apple-mobile-web-app-title"]', 'content', { name: 'apple-mobile-web-app-title' }],
} as const satisfies Record<string, readonly [string, string, Record<string, string>]>

/**
 * White-label <head> for customer pages (gallery, poses, portal): title,
 * favicon (the studio logo), description, og:* and theme-color all name the
 * studio, never TTC. Restores whatever was there on unmount, and removes tags
 * it had to create. Frontend-only limit: the static index.html still carries
 * TTC's title until JS runs, and link-preview bots that do not run JS see it.
 */
export function useBrandHead(studio: Pick<Studio, 'name' | 'accent'> & { logoUrl?: string } | undefined, title: string, description?: string) {
  const name = studio?.name
  const logo = studio?.logoUrl
  const accent = studio?.accent
  useEffect(() => {
    if (typeof document === 'undefined' || !name) return
    const values: Partial<Record<keyof typeof HEAD_TAGS, string>> = {
      description: description ?? name,
      ogTitle: title,
      ogDescription: description ?? name,
      ogSiteName: name,
      appTitle: name,
      themeColor: accent,
      icon: logo,
      appleIcon: logo,
      ogImage: logo,
    }
    const undo: (() => void)[] = []
    const prevTitle = document.title
    document.title = title
    undo.push(() => {
      document.title = prevTitle
    })
    for (const key of Object.keys(HEAD_TAGS) as (keyof typeof HEAD_TAGS)[]) {
      const value = values[key]
      if (!value) continue
      const [selector, attr, create] = HEAD_TAGS[key]
      let el = document.head.querySelector<HTMLElement>(selector)
      if (el) {
        const prev = el.getAttribute(attr)
        const node = el
        undo.push(() => (prev === null ? node.removeAttribute(attr) : node.setAttribute(attr, prev)))
      } else {
        el = document.createElement(selector.startsWith('link') ? 'link' : 'meta')
        for (const [k, v] of Object.entries(create)) el.setAttribute(k, v)
        document.head.appendChild(el)
        const node = el
        undo.push(() => node.remove())
      }
      el.setAttribute(attr, value)
    }
    return () => undo.reverse().forEach(f => f())
  }, [name, logo, accent, title, description])
}
