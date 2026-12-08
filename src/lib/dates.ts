import type { Lang } from './i18n'

const pad2 = (n: number) => String(n).padStart(2, '0')

/** YYYY-MM-DD in the device's own time zone (toISOString would give the UTC day). */
export const localISO = (d: Date = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`

const WEEKDAY: Record<number, { en: string; ta: string }> = {
  6: { en: 'Saturday', ta: 'சனி' },
  0: { en: 'Sunday', ta: 'ஞாயிறு' },
}

/**
 * Shortcut chips under the calendar. Today and Tomorrow show only when they can be
 * picked; Saturday and Sunday move to the first weekend on or after `min`, and then
 * carry the date so nobody mistakes them for this weekend.
 */
export function quickDates(today: Date, min: Date, lang: Lang): { label: string; d: Date }[] {
  const day = (n: number) => { const d = new Date(today); d.setDate(d.getDate() + n); return d }
  const out: { label: string; d: Date }[] = []
  if (today >= min) out.push({ label: lang === 'ta' ? 'இன்று' : 'Today', d: today })
  if (day(1) >= min) out.push({ label: lang === 'ta' ? 'நாளை' : 'Tomorrow', d: day(1) })
  const short = new Intl.DateTimeFormat(lang === 'ta' ? 'ta-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
  for (const dow of [6, 0]) {
    const coming = day((dow - today.getDay() + 7) % 7 || 7)
    let d = coming
    while (d < min) { d = new Date(d); d.setDate(d.getDate() + 7) }
    out.push({ label: d.getTime() === coming.getTime() ? WEEKDAY[dow][lang] : short.format(d), d })
  }
  return out
}
