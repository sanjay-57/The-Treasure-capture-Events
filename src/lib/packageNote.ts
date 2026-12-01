import type { Bi } from './i18n'

/*
 * "How packages and albums work": one bilingual source for the card under the
 * package bar, the Services packages section, the client album studio, the voice
 * guide's package clip and the cart assistant's answers. Keep this file free of
 * React imports; the voice clip script loads it under Node.
 */

export const PACKAGE_ALBUM_TITLE: Bi = { en: 'How packages and albums work', ta: 'தொகுப்பும் ஆல்பமும் எப்படி' }

export const PACKAGE_ALBUM_POINTS: Bi[] = [
  {
    en: 'Every package that lists an album includes that size and sheet count.',
    ta: 'ஆல்பம் உள்ள ஒவ்வொரு தொகுப்பிலும், அதில் சொன்ன அளவும் தாள் எண்ணிக்கையும் அடங்கும்.',
  },
  {
    en: 'You can move up to a bigger album or another line and pay only the difference.',
    ta: 'பெரிய ஆல்பத்துக்கோ வேறு வகைக்கோ மாற்றலாம்; வித்தியாசத் தொகையை மட்டும் கட்டினால் போதும்.',
  },
  {
    en: 'The package album holds individual and candid portraits chosen from your online gallery; group photos go in a landscape album.',
    ta: 'தொகுப்பு ஆல்பத்தில், உங்கள் ஆன்லைன் கேலரியிலிருந்து நீங்கள் தேர்ந்தெடுக்கும் தனிப் படங்களும் கேண்டிட் படங்களும் வரும்; குழுப் படங்கள் landscape ஆல்பத்தில் வரும்.',
  },
  {
    en: 'Running over on the day is charged per extra hour.',
    ta: 'அன்று நேரம் கூடினால், கூடுதல் ஒவ்வொரு மணி நேரத்துக்கும் கட்டணம் உண்டு.',
  },
  {
    en: 'Your gallery stays open for six months.',
    ta: 'உங்கள் கேலரி ஆறு மாதம் திறந்திருக்கும்.',
  },
]

/** The whole note as one paragraph, for speech. */
export const PACKAGE_ALBUM_NOTE: Bi = {
  en: PACKAGE_ALBUM_POINTS.map(p => p.en).join(' '),
  ta: PACKAGE_ALBUM_POINTS.map(p => p.ta).join(' '),
}

/*
 * Booking terms for the studio's own customers (not the photographer
 * subscription). Shown on the cart pages; agreed with the client Nov 2026.
 */
export const PAYMENT_TERMS_TITLE: Bi = { en: 'Advance, balance and cancellation', ta: 'முன்பணம், மீதித் தொகை, ரத்து' }

export const PAYMENT_TERMS_POINTS: Bi[] = [
  {
    en: 'Pay a 40 % advance to confirm your date.',
    ta: 'உங்கள் தேதியை உறுதி செய்ய 40 % முன்பணம் செலுத்துங்கள்.',
  },
  {
    en: 'The 60 % balance is due on or before the event date.',
    ta: 'மீதி 60 % தொகையை நிகழ்வு தேதிக்கு முன்போ அன்றோ செலுத்த வேண்டும்.',
  },
  {
    en: 'Cancel before we allocate your team and half of the advance is refunded.',
    ta: 'எங்கள் குழுவை ஒதுக்குவதற்கு முன் ரத்து செய்தால், முன்பணத்தில் பாதி திருப்பித் தரப்படும்.',
  },
  {
    en: 'After the team is allocated, or within one week of the event, the advance is not refundable.',
    ta: 'குழு ஒதுக்கிய பிறகோ, நிகழ்வுக்கு ஒரு வாரத்திற்குள்ளோ ரத்து செய்தால் முன்பணம் திருப்பித் தரப்படாது.',
  },
  {
    en: 'Booked with us before? You get 5 % off. Just tell us when we call.',
    ta: 'முன்பே எங்களிடம் பதிவு செய்தவரா? உங்களுக்கு 5 % தள்ளுபடி. நாங்கள் அழைக்கும்போது சொல்லுங்கள்.',
  },
]
