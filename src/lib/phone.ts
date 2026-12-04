import type { Bi, Lang } from './i18n'

/** An Indian mobile as 10 digits (6–9 first), from "+91 …", "0…" or plain input; null if it isn't one. */
export function indianMobile(raw: string): string | null {
  let d = raw.replace(/\D/g, '')
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2)
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1)
  return /^[6-9]\d{9}$/.test(d) ? d : null
}

/** "+91 98765 43210" from 10 digits. */
export const prettyMobile = (d: string) => `+91 ${d.slice(0, 5)} ${d.slice(5)}`

/** wa.me link with the message typed in; a 10-digit number gets India's 91. */
export function waLink(phone: string, text = ''): string {
  const d = phone.replace(/\D/g, '')
  return `https://wa.me/${d.length === 10 ? '91' + d : d}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}

/** First line a visitor sends the studio, so the chat never opens blank. */
export const WA_HELLO: Bi = {
  en: 'Hello! I’d like to know about photography for our function.',
  ta: 'வணக்கம்! எங்கள் விழாவுக்கான புகைப்படம் பற்றி அறிய விரும்புகிறேன்.',
}

/** Asking about a specific function in a district (landing pages). */
export const waAskEvent = (event: string, district: string, lang: Lang) =>
  lang === 'ta'
    ? `வணக்கம்! ${district}-இல் ${event} புகைப்படம் பற்றி அறிய விரும்புகிறேன்.`
    : `Hello! I’d like to know about ${event} photography in ${district}.`

/** Asking about a date too close to book online. */
export const waAskDate = (date: string, lang: Lang) =>
  lang === 'ta'
    ? `வணக்கம்! ${date} அன்று நீங்கள் கிடைப்பீர்களா?`
    : `Hello! Are you free on ${date}?`

/** A customer writing about their own booking. */
export const waAskOrder = (ref: string, lang: Lang) =>
  lang === 'ta' ? `வணக்கம்! என் பதிவு எண் ${ref}.` : `Hello! My booking reference is ${ref}.`
