/** Site URL and the ?lang= parameter, shared by the studio pages' head tags and language sync. */
import type { Lang } from './i18n'

export const SITE_URL = 'https://thetreasurecapturesevents.com'

// ─── Language in the URL ─────────────────────────────────────────────────────

/** English is the plain URL; Tamil is the same path with ?lang=ta. */
export function langFromSearch(search: string): Lang | null {
  const v = new URLSearchParams(search).get('lang')
  return v === 'ta' || v === 'en' ? v : null
}

/** `search` with the lang param set for Tamil or removed for English, other params kept. Returns '' or '?…'. */
export function withLangParam(search: string, lang: Lang): string {
  const p = new URLSearchParams(search)
  if (lang === 'ta') p.set('lang', 'ta')
  else p.delete('lang')
  const out = p.toString()
  return out ? `?${out}` : ''
}

/** Absolute URL of a path in one language. */
export const langUrl = (path: string, lang: Lang) => `${SITE_URL}${path}${lang === 'ta' ? '?lang=ta' : ''}`
