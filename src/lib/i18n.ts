import { useMemo } from 'react'
import { useLocation } from 'react-router'
import { useStore } from './store'

export type Lang = 'en' | 'ta'

/** A bilingual value. Every user-facing string in the app is one of these. */
export interface Bi<T = string> {
  en: T
  ta: T
}

/** The admin console is staff-only and English-only, whatever the site language. */
export function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/')
}

/** Studio side (/studio, /for-photographers): English-only for now. Tamil is commented out, not deleted. */
export function isStudioPath(pathname: string): boolean {
  return pathname === '/studio' || pathname.startsWith('/studio/') || pathname.startsWith('/for-photographers')
}

export function useLang(): Lang {
  const lang = useStore(s => s.lang)
  const { pathname } = useLocation()
  // Tamil is switched off everywhere on the paid branch (studio + client pages: poses, gallery, portal).
  // To bring it back, restore the line below and un-comment every "Tamil switched off" comment in src/saas.
  // return isAdminPath(pathname) || isStudioPath(pathname) ? 'en' : lang
  void lang
  void pathname
  return 'en'
}

/** Resolve a bilingual value for the given language. */
export function pick<T>(lang: Lang, value: Bi<T>): T {
  return value[lang]
}

/** Returns a resolver for inline bilingual values: tx({ en: 'Hi', ta: 'வணக்கம்' }). */
export function useTx() {
  const lang = useLang()
  return useMemo(() => <T,>(value: Bi<T>): T => value[lang], [lang])
}

type Resolved<D> = { [K in keyof D]: D[K] extends Bi<infer T> ? T : never }

/**
 * Resolve a whole copy dictionary at once. Keep en and ta next to each other
 * per key so the two languages can never drift apart:
 *
 *   const copy = { title: { en: 'Gallery', ta: 'காட்சியகம்' } }
 *   const t = useT(copy)  // t.title
 */
export function useT<D extends Record<string, Bi<unknown>>>(dict: D): Resolved<D> {
  const lang = useLang()
  const meta = COPY_META.get(dict)
  // Only dictionaries registered with siteCopy() can be edited from the CMS.
  const text = useStore(s => (meta ? s.cms.text : undefined))
  return useMemo(() => {
    const out = {} as Record<string, unknown>
    for (const k in dict) {
      const base = dict[k][lang]
      const o = meta && typeof base === 'string' ? text?.[`${meta.scope}.${k}`]?.[lang] : undefined
      out[k] = o?.trim() ? o : base
    }
    return out as Resolved<D>
  }, [dict, lang, meta, text])
}

// ─── Editable site copy ──────────────────────────────────────────────────────

/** Where a block of public-site text lives, so the CMS can list it and link to it. */
export interface CopyMeta {
  /** Unique id; overrides are stored as `${scope}.${key}`. */
  scope: string
  /** Page group shown in the CMS. */
  page: string
  /** Section name shown in the CMS. */
  section: string
  /** Public route where the text appears. */
  route: string
}

const COPY_META = new WeakMap<object, CopyMeta>()
/** Every registered dictionary, by scope. Filled as page modules load (the CMS imports them all). */
export const COPY_REGISTRY = new Map<string, { meta: CopyMeta; dict: Record<string, Bi<unknown>> }>()

/**
 * Marks a copy dictionary as editable from Admin → Website CMS → Page text.
 * Admin edits override the default per language; clearing an edit restores it.
 *
 *   const copy = siteCopy({ scope: 'home', page: 'Home', section: 'Hero & sections', route: '/' }, { ... })
 */
export function siteCopy<D extends Record<string, Bi<unknown>>>(meta: CopyMeta, dict: D): D {
  COPY_META.set(dict, meta)
  COPY_REGISTRY.set(meta.scope, { meta, dict })
  return dict
}

/** Query param that asks a public page to scroll to and highlight a piece of content. */
export const LOCATE_PARAM = 'cms-find'

/** Link from the CMS to the spot on the site where a text key or photo slot appears. */
export function locateHref(route: string, target: string, lang: Lang = 'en'): string {
  const q = new URLSearchParams({ [LOCATE_PARAM]: target })
  if (lang === 'ta') q.set('lang', 'ta')
  const [path, hash] = route.split('#')
  return `${path}?${q}${hash ? `#${hash}` : ''}`
}

// ─── Formatting ──────────────────────────────────────────────────────────────

export function formatINR(amount: number): string {
  const n = Math.round(amount)
  return (n < 0 ? '−₹' : '₹') + Math.abs(n).toLocaleString('en-IN')
}

export function formatDate(iso: string | undefined, lang: Lang, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN', opts)
}

export function formatDateTime(iso: string | undefined, lang: Lang): string {
  return formatDate(iso, lang, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}

/** Shared strings used across many screens. Page-specific copy lives with its page. */
export const COMMON = {
  // The studio name is a proper noun and stays in English in both languages.
  brand: { en: 'The Treasure Captures Events', ta: 'The Treasure Captures Events' },
  brandShort: { en: 'The Treasure Captures Events', ta: 'The Treasure Captures Events' },
  tagline: { en: 'Photography & Album Artistry · Tamil Nadu', ta: 'புகைப்படக் கலை & ஆல்பம் · தமிழ்நாடு' },
  home: { en: 'Home', ta: 'முகப்பு' },
  gallery: { en: 'Gallery', ta: 'காட்சியகம்' },
  services: { en: 'Services', ta: 'சேவைகள்' },
  about: { en: 'Studio', ta: 'ஸ்டுடியோ' },
  invitations: { en: 'Invitations', ta: 'அழைப்பிதழ்' },
  poses: { en: 'Pose ideas', ta: 'போஸ் யோசனைகள்' },
  contact: { en: 'Contact', ta: 'தொடர்பு' },
  book: { en: 'Reserve your day', ta: 'சுபதினம் முன்பதிவு' },
  getQuote: { en: 'Begin your story with us', ta: 'உங்கள் கதையைத் தொடங்குங்கள்' },
  login: { en: 'Client login', ta: 'வாடிக்கையாளர் உள்நுழைவு' },
  logout: { en: 'Sign out', ta: 'வெளியேறு' },
  dashboard: { en: 'My dashboard', ta: 'என் பக்கம்' },
  admin: { en: 'Admin', ta: 'நிர்வாகம்' },
  back: { en: 'Back', ta: 'பின் செல்' },
  next: { en: 'Continue', ta: 'தொடர்க' },
  close: { en: 'Close', ta: 'மூடு' },
  save: { en: 'Save', ta: 'சேமி' },
  cancel: { en: 'Cancel', ta: 'ரத்து' },
  viewAll: { en: 'View all', ta: 'அனைத்தையும் பார்க்க' },
  language: { en: 'Language', ta: 'மொழி' },
  terms: { en: 'Terms & Conditions', ta: 'விதிமுறைகள்' },
  privacy: { en: 'Privacy', ta: 'தனியுரிமை' },
  district: { en: 'District', ta: 'மாவட்டம்' },
  listen: { en: 'Listen', ta: 'கேளுங்கள்' },
  stop: { en: 'Stop', ta: 'நிறுத்து' },
  required: { en: 'Required', ta: 'அவசியம்' },
  copyright: { en: 'All rights reserved.', ta: 'அனைத்து உரிமைகளும் பாதுகாக்கப்பட்டவை.' },
} satisfies Record<string, Bi>
