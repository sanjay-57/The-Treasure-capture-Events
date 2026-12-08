import { describe, expect, it } from 'vitest'
import {
  BLANK_DRAFT, FREE_THEMES, PREMIUM_THEMES, THEME_META, countdown, decodeInvite, directionsUrl, draftMissing, draftToInvite, encodeInvite, invitePath, parseLatLng, premiumUnlocked,
  rsvpUrl, shareText, splitCouple, themeOpen, whatsappShareUrl, type Invite, type InviteDraft,
  BIRTHDAY_THEMES, editInvitePath, inviteToDraft, birthdayLabel, calendarUrl, defaultThemeFor, inviteTitle, isBirthdayTheme, milestone, ordinal, themesFor,
} from './invite'
import { draftClientName } from './store'

const SAMPLE: Invite = {
  en: ['Priya', 'Karthik'],
  ta: ['பிரியா', 'கார்த்திக்'],
  date: '2027-02-14',
  time: '06:30',
  venue: 'Sri Meenakshi Mahal',
  address: 'Madurai',
  lat: 9.919512345,
  lng: 78.119345678,
  phone: '98765 43210',
  theme: 'lantern',
}

describe('invite links', () => {
  it('round-trips Tamil names through the fragment', () => {
    const back = decodeInvite(encodeInvite(SAMPLE))!
    expect(back.ta).toEqual(SAMPLE.ta)
    expect(back.en).toEqual(SAMPLE.en)
    expect(back.lat).toBe(9.91951)
    expect(back.theme).toBe('lantern')
  })
  it('stays small enough to share', () => {
    expect(invitePath(SAMPLE).length).toBeLessThan(400)
    expect(encodeInvite(SAMPLE)).not.toMatch(/[+/=]/)
  })
  it('rejects damaged links', () => {
    expect(decodeInvite('not-a-payload')).toBeNull()
    expect(decodeInvite(encodeInvite({ ...SAMPLE, theme: 'nope' as never }))).toBeNull()
  })
  it('opens old gopuram links as Lantern Night', () => {
    expect(decodeInvite(encodeInvite({ ...SAMPLE, theme: 'gopuram' as never }))!.theme).toBe('lantern')
  })
  it('builds directions and RSVP links', () => {
    expect(directionsUrl(SAMPLE)).toContain('destination=9.91951,78.11935')
    expect(rsvpUrl(SAMPLE, 'en')).toMatch(/^https:\/\/wa\.me\/919876543210\?text=/)
    expect(rsvpUrl({ ...SAMPLE, phone: undefined }, 'ta')).toBeNull()
  })
  it('counts down to the muhurtham in India time', () => {
    const now = Date.parse('2027-02-13T06:00:00+05:30')
    expect(countdown(SAMPLE, now)).toEqual({ done: false, days: 1, hours: 0, minutes: 30, seconds: 0 })
    expect(countdown(SAMPLE, now + 3 * 864e5).done).toBe(true)
  })
})

describe('invite builder', () => {
  const DRAFT: InviteDraft = {
    ...BLANK_DRAFT, brideEn: ' Priya ', groomEn: 'Karthik', brideTa: 'பிரியா', date: '2027-02-14', time: '06:30',
    venue: 'Sri Meenakshi Mahal', pin: '9.919512, 78.119345', phone: '98765 43210', theme: 'lantern', caricatureUrl: 'https://cdn.example.com/c.webp',
  }
  it('unlocks premium themes only with the premium e-invite in the cart', () => {
    expect(premiumUnlocked({ einvite_premium: 1 })).toBe(true)
    expect(premiumUnlocked({ einvite: 1 })).toBe(false)
    expect(premiumUnlocked(undefined)).toBe(false)
    expect(themeOpen('ivory', false)).toBe(true)
    expect(themeOpen('lantern', false)).toBe(false)
    expect(themeOpen('lantern', true)).toBe(true)
    // Every design has picker metadata, and there are at least 25 of them.
    expect(Object.keys(THEME_META).sort()).toEqual([...FREE_THEMES, ...PREMIUM_THEMES].sort())
    expect(FREE_THEMES.length + PREMIUM_THEMES.length).toBeGreaterThanOrEqual(25)
    expect(themeOpen('athangudi', false)).toBe(false)
    expect(themeOpen('turmeric', false)).toBe(true)
    expect(decodeInvite(encodeInvite({ ...SAMPLE, theme: 'polka' as never }))!.theme).toBe('turmeric')
  })
  it('round-trips the builder fields through the link', () => {
    const back = decodeInvite(encodeInvite(draftToInvite(DRAFT)))!
    expect(back.en).toEqual(['Priya', 'Karthik'])
    // A blank Tamil name falls back to the English one.
    expect(back.ta).toEqual(['பிரியா', 'Karthik'])
    expect([back.lat, back.lng]).toEqual([9.91951, 78.11935])
    expect(back.caricature).toBe('https://cdn.example.com/c.webp')
    expect(back.parents).toBeUndefined()
    expect(decodeInvite(encodeInvite(draftToInvite({ ...DRAFT, parentsTa: 'ஆசியுடன்' })))!.parents).toEqual({ en: 'ஆசியுடன்', ta: 'ஆசியுடன்' })
  })
  it('never puts a local image or a free-theme caricature in the link', () => {
    expect(draftToInvite({ ...DRAFT, caricatureUrl: 'data:image/webp;base64,AAAA' }).caricature).toBeUndefined()
    expect(draftToInvite({ ...DRAFT, theme: 'ivory' }).caricature).toBeUndefined()
  })
  it('lists what is missing before a link can be made', () => {
    expect(draftMissing(DRAFT)).toEqual([])
    expect(draftMissing(BLANK_DRAFT)).toEqual(['names', 'date', 'venue'])
  })
  it('reads map pins and couple names', () => {
    expect(parseLatLng('9.9195, 78.1193')).toEqual({ lat: 9.9195, lng: 78.1193 })
    expect(parseLatLng('https://www.google.com/maps/@9.9195,78.1193,17z')).toEqual({ lat: 9.9195, lng: 78.1193 })
    expect(parseLatLng('Madurai')).toBeNull()
    expect(parseLatLng('95, 78')).toBeNull()
    expect(splitCouple('Priya & Karthik')).toEqual(['Priya', 'Karthik'])
    expect(splitCouple('Anand and Meena')).toEqual(['Anand', 'Meena'])
    expect(splitCouple('Lakshmi')).toEqual(['Lakshmi', ''])
  })
  it('files a wedding booking under both names, so the invite reads bride weds groom', () => {
    const name = draftClientName({ name: ' Priya ', partner: ' Karthik ', eventType: 'wedding' })
    expect(name).toBe('Priya & Karthik')
    expect(splitCouple(name)).toEqual(['Priya', 'Karthik'])
    expect(draftClientName({ name: 'Priya', eventType: 'wedding' })).toBe('Priya')
    expect(draftClientName({ name: 'Lakshmi', partner: 'Karthik', eventType: 'birthday' })).toBe('Lakshmi')
  })
  it('writes the share message in the sender’s language', () => {
    expect(shareText(SAMPLE, 'en')).toMatch(/^Priya & Karthik are getting married! .*2027.*muhurtham 06:30, at Sri Meenakshi Mahal/)
    expect(shareText(SAMPLE, 'ta')).toContain('பிரியா – கார்த்திக் திருமணம்')
    const wa = whatsappShareUrl(SAMPLE, 'en', 'https://x.in/i/lantern#abc')
    expect(wa).toMatch(/^https:\/\/wa\.me\/\?text=/)
    expect(decodeURIComponent(wa.split('text=')[1])).toMatch(/\nhttps:\/\/x\.in\/i\/lantern#abc$/)
  })
  it('carries functions, tradition, layout and story through the link, and drops half-filled functions', () => {
    const back = decodeInvite(encodeInvite(draftToInvite({
      ...DRAFT, tradition: 'muslim', layout: 'card', story: ' Met in Madurai ',
      events: [{ name: 'Mehendi', date: '2027-02-12', time: '18:00', venue: 'Home' }, { name: 'Sangeet', date: '', time: '' }],
    })))!
    expect(back.events).toEqual([{ name: 'Mehendi', date: '2027-02-12', time: '18:00', venue: 'Home' }])
    expect([back.tradition, back.layout, back.story]).toEqual(['muslim', 'card', 'Met in Madurai'])
    const plain = decodeInvite(encodeInvite(draftToInvite({ ...DRAFT, tradition: 'none' })))!
    expect([plain.tradition, plain.layout, plain.events]).toEqual([undefined, undefined, undefined])
    const cine = decodeInvite(encodeInvite(draftToInvite({ ...DRAFT, theme: 'lotus', layout: 'cinematic' })))!
    expect(cine.layout).toBe('cinematic')
  })
})

describe('flowers switch', () => {
  it('carries "no flowers" in the link and leaves it out when they show', () => {
    expect(decodeInvite(encodeInvite(draftToInvite({ ...BLANK_DRAFT, brideEn: 'A', groomEn: 'B', date: '2027-02-14', venue: 'Hall', flowers: false })))!.flowers).toBe(false)
    const on = draftToInvite({ ...BLANK_DRAFT, brideEn: 'A', groomEn: 'B', date: '2027-02-14', venue: 'Hall' })
    expect(on.flowers).toBeUndefined()
    expect(decodeInvite(encodeInvite(on))!.flowers).toBeUndefined()
  })
  it('strips blooms, jasmine and falling petals from a story design', async () => {
    const { storyTheme } = await import('../pages/invite/story/theme')
    const bare = storyTheme('kovil', undefined, false)
    expect(bare).toMatchObject({ flowers: false, blooms: [], jasmine: false, finale: 'stars' })
    expect(storyTheme('kovil').blooms.length).toBeGreaterThan(0)
  })
})

describe('fortune cookies', () => {
  it('never repeats until every fortune has been seen', async () => {
    const { FORTUNES, nextFortune } = await import('./fortunes')
    let seen: number[] = []
    const got = new Set<number>()
    for (let n = 0; n < FORTUNES.length; n++) {
      const r = nextFortune(seen, 42)
      expect(got.has(r.index)).toBe(false)
      got.add(r.index)
      seen = r.seen
    }
    expect(got.size).toBe(FORTUNES.length)
    expect(nextFortune(seen, 42).seen).toHaveLength(1)
  })
  it('has 67 fortunes in the planned tone mix, with no repeats', async () => {
    const { FORTUNES } = await import('./fortunes')
    expect(FORTUNES).toHaveLength(67)
    const counts: Record<string, number> = {}
    for (const f of FORTUNES) counts[f.tone] = (counts[f.tone] ?? 0) + 1
    expect(counts).toEqual({ blessing: 15, playful: 15, poetic: 12, home: 8, travel: 7, elders: 10 })
    expect(new Set(FORTUNES.map(f => f.en.trim())).size).toBe(67)
    expect(new Set(FORTUNES.map(f => f.ta.trim())).size).toBe(67)
    for (const f of FORTUNES) expect(f.en.length).toBeLessThanOrEqual(110)
  })
  it('gives different devices different first fortunes', async () => {
    const { nextFortune } = await import('./fortunes')
    const firsts = new Set([1, 2, 3, 4, 5, 6, 7, 8].map(seed => nextFortune([], seed).index))
    expect(firsts.size).toBeGreaterThan(2)
  })
})

describe('invite QR', () => {
  it('encodes the directions link into a valid QR grid', async () => {
    const { qrModules } = await import('../components/Qr')
    const rows = qrModules(directionsUrl(SAMPLE))
    expect(rows.length).toBeGreaterThanOrEqual(21)
    expect((rows.length - 17) % 4).toBe(0)
    // Finder pattern: top-left 7×7 has a dark outer ring and a light inner ring.
    expect(rows[0].slice(0, 7).every(Boolean)).toBe(true)
    expect(rows[1].slice(1, 6).some(Boolean)).toBe(false)
    // The always-dark module sits just above the bottom-left finder (row size−8, column 8); a transposed code would have it top-right.
    expect(rows[rows.length - 8][8]).toBe(true)
  })
  it('weaves a photo QR at the strongest error correction the invite link fits', async () => {
    const { photoQrGrid } = await import('../pages/invite/photoQr')
    const g = photoQrGrid(`https://thetreasurecaptures.com${invitePath(SAMPLE)}`)
    expect(g.level).toBe('H')
    expect(g.dark(8, g.n - 8)).toBe(true)
    // Finders are drawn solid, never as photo dots.
    expect(g.fixed(0, 0) && g.fixed(g.n - 1, 0) && g.fixed(0, g.n - 1)).toBe(true)
    expect(g.fixed(g.n - 1, g.n - 1)).toBe(false)
  })
})

describe('studio JSON-LD', () => {
  it('splits the CMS address and lists the package offers', async () => {
    const { studioJsonLd } = await import('./seo')
    const ld = studioJsonLd({ phone: '+91 98940 12345', email: 'hello@x.in', addressEn: '14, West Masi Street, Madurai 625001' }, ['Madurai'], [{ name: 'Gold', price: 29999 }])
    expect(ld.address).toMatchObject({ streetAddress: '14, West Masi Street', addressLocality: 'Madurai', postalCode: '625001' })
    expect(ld.telephone).toBe('+919894012345')
    expect(ld.makesOffer[0]).toMatchObject({ price: 29999, priceCurrency: 'INR' })
  })

})

describe('designs from the reels', () => {
  it('draws Ivory Gates, Sandal Relief and Landmark for the story page', async () => {
    const { isStoryTheme, keepsOwnColours, storyTheme } = await import('../pages/invite/story/theme')
    for (const t of ['editorial', 'relief', 'landmark'] as const) {
      expect(isStoryTheme(t)).toBe(true)
      expect(storyTheme(t).eventCards).toBe('arches')
    }
    expect(storyTheme('relief').emboss).toBe(true)
    // The photo design ignores colourways: a light palette would not read on the photo.
    expect(keepsOwnColours('landmark')).toBe(true)
    expect(storyTheme('landmark', 'dawn').ink).toBe(storyTheme('landmark').ink)
    expect(storyTheme('editorial', 'dawn').ink).not.toBe(storyTheme('editorial').ink)
  })
  it('draws a church and a mosque design with their own openings and emblems', async () => {
    const { isStoryTheme, storyTheme } = await import('../pages/invite/story/theme')
    const { toTheme, isPremium } = await import('./invite')
    expect(storyTheme('chapel')).toMatchObject({ opener: 'chapel', crown: 'rose' })
    expect(storyTheme('jaali')).toMatchObject({ opener: 'jaali', crown: 'star', dark: true })
    for (const t of ['chapel', 'jaali'] as const) {
      expect(isStoryTheme(t)).toBe(true)
      expect(isPremium(t)).toBe(true)
      expect(toTheme(t)).toBe(t)
    }
  })
  it('routes each function to its own venue, and to the wedding venue when it has none', async () => {
    const { eventDirectionsUrl } = await import('./invite')
    expect(eventDirectionsUrl(SAMPLE, { name: 'Reception', date: SAMPLE.date, time: '18:00', venue: 'Hotel Park, Madurai' })).toContain('destination=Hotel%20Park%2C%20Madurai')
    expect(eventDirectionsUrl(SAMPLE, { name: 'Nalangu', date: SAMPLE.date, time: '' })).toBe(directionsUrl(SAMPLE))
  })
})

describe('colourways and paid unlock', () => {
  it('carries the colourway in the link and drops unknown ones', async () => {
    const { toColourway } = await import('./invite')
    const withColour = { ...draftToInvite({ ...BLANK_DRAFT, brideEn: 'A', groomEn: 'B', date: '2027-02-11', venue: 'Hall', colourway: 'peacock' }) }
    expect(withColour.colourway).toBe('peacock')
    expect(decodeInvite(encodeInvite(withColour))?.colourway).toBe('peacock')
    expect(toColourway('neon')).toBeUndefined()
    expect(draftToInvite({ ...BLANK_DRAFT, brideEn: 'A', groomEn: 'B', date: '2027-02-11', venue: 'Hall' }).colourway).toBeUndefined()
  })

  it('makes one code per phone number, however the number is typed', async () => {
    const { inviteUnlockCode, checkInviteUnlock } = await import('./inviteUnlock')
    const code = inviteUnlockCode('98940 12345')
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/)
    expect(inviteUnlockCode('+91 9894012345')).toBe(code)
    expect(inviteUnlockCode('98940')).toBe('')
    expect(checkInviteUnlock('09894012345', code.toLowerCase())).toBe(true)
    expect(checkInviteUnlock('9894012346', code)).toBe(false)
  })
})

describe('home page muhurtham dates', () => {
  it('shows this month, then next month once this month is past', async () => {
    const { muhurthamMonth } = await import('../components/MuhurthamMonth')
    const dec = muhurthamMonth('2026-12-02')
    expect(dec.month === 12 || dec.month === 1).toBe(true)
    expect(dec.days.length).toBeGreaterThan(0)
    // After the last muhurtham of a month, it moves on.
    const last = dec.days[dec.days.length - 1].date
    const after = muhurthamMonth(last.replace(/-\d\d$/, '-31'))
    expect(after.month).not.toBe(Number(last.slice(5, 7)))
  })
})

describe('birthday invites', () => {
  const party: InviteDraft = { ...BLANK_DRAFT, theme: 'balloons', brideEn: 'Kavin', brideTa: 'கவின்', groomEn: 'Left over', age: '6', parentsEn: 'Amma & Appa', date: '2027-03-01', venue: 'Play Planet' }
  it('has four birthday designs, two free and two premium, kept apart from the wedding ones', () => {
    expect(BIRTHDAY_THEMES).toHaveLength(4)
    expect(themesFor('birthday', 'free')).toEqual(['thottil', 'balloons'])
    expect(themesFor('birthday', 'premium')).toEqual(['neon', 'manivizha'])
    expect(themesFor('wedding', 'free').some(isBirthdayTheme)).toBe(false)
    expect(defaultThemeFor('birthday', false)).toBe('balloons')
    expect(defaultThemeFor('wedding', false)).toBe('ivory')
  })
  it('needs one name, keeps no partner and carries the age through the link', () => {
    expect(draftMissing(party)).toEqual([])
    const i = draftToInvite(party)
    expect(i.en).toEqual(['Kavin', ''])
    expect(i.ta).toEqual(['கவின்', ''])
    expect(i.age).toBe(6)
    expect(decodeInvite(encodeInvite(i))?.age).toBe(6)
    expect(draftToInvite({ ...party, age: 'abc' }).age).toBeUndefined()
  })
  it('never says wedding or weds for a birthday', () => {
    const i = draftToInvite(party)
    for (const lang of ['en', 'ta'] as const) {
      expect(shareText(i, lang)).not.toMatch(/married|wedding|திருமண/)
      expect(decodeURIComponent(rsvpUrl({ ...i, phone: '9876543210' }, lang) ?? '')).not.toMatch(/wedding|திருமண/)
    }
    expect(shareText(i, 'en')).toMatch(/^Kavin turns 6!/)
    expect(inviteTitle(i, 'en')).toBe('Kavin’s 6th birthday')
    expect(decodeURIComponent(calendarUrl(i))).not.toMatch(/Wedding/)
  })
  it('words the age the way families print it', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 60].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '60th'])
    expect(birthdayLabel(1, 'ta')).toBe('முதல் பிறந்தநாள்')
    expect(birthdayLabel(60, 'ta')).toBe('60-வது பிறந்தநாள்')
    expect(milestone(80)?.ta).toBe('சதாபிஷேகம்')
    expect(milestone(45)).toBeNull()
  })
  it('files every couple event under both names', () => {
    expect(draftClientName({ name: 'Priya', partner: 'Karthik', eventType: 'engagement' })).toBe('Priya & Karthik')
    expect(draftClientName({ name: 'Priya', partner: 'Karthik', eventType: 'reception' })).toBe('Priya & Karthik')
  })
})

describe('inviteToDraft', () => {
  it('round-trips an invite through the builder form', () => {
    const i: Invite = {
      ...SAMPLE,
      address: 'Anna Nagar, Madurai',
      lat: 9.92,
      lng: 78.12,
      phone: '+91 98765 43210',
      tradition: 'hindu',
      layout: 'cinematic',
      theme: 'athangudi',
      events: [{ name: 'Reception', date: '2027-02-13', time: '18:00' }],
    }
    const back = draftToInvite(inviteToDraft(i))
    expect(back).toMatchObject({ en: i.en, ta: i.ta, date: i.date, time: i.time, venue: i.venue, address: i.address, lat: i.lat, lng: i.lng, phone: i.phone, theme: 'athangudi', layout: 'cinematic', tradition: 'hindu' })
    expect(back.events).toEqual([{ name: 'Reception', date: '2027-02-13', time: '18:00', venue: undefined }])
  })

  it('leaves Tamil names blank when they only copy the English, and keeps "no invocation"', () => {
    const d = inviteToDraft({ en: ['victor', 'rani'], ta: ['victor', 'rani'], date: '2027-01-20', time: '07:30', venue: 'Hall', theme: 'athangudi' })
    expect(d).toMatchObject({ brideEn: 'victor', groomEn: 'rani', brideTa: '', groomTa: '', tradition: 'none', layout: 'story' })
  })

  it('builds an /invitations link that decodes back to the invite', () => {
    const path = editInvitePath(SAMPLE)
    expect(path).toMatch(/^\/invitations\?from=[\w-]+#make$/)
    expect(decodeInvite(new URL(path, 'https://x.test').searchParams.get('from')!)).toEqual(decodeInvite(encodeInvite(SAMPLE)))
  })
})
