import { initialsLogo, STUDIO_DEFAULTS } from './store'
import type { Studio } from './types'

/**
 * TTC's own studio record ("TTC as tenant one", S4). The galleries of TTC's own orders
 * live under it, so they use the same proofs, uploads, watermark, picks and links as a
 * photographer's galleries. Nobody logs in as it (no phone); TTC admin runs it.
 * It never shows in the photographers' admin lists, counts or revenue.
 */
export const HOUSE_STUDIO_ID = 'st_ttc'

export const isHouse = (s: { id: string } | undefined) => s?.id === HOUSE_STUDIO_ID
export const notHouse = <T extends { id: string }>(list: readonly T[]): T[] => list.filter(s => s.id !== HOUSE_STUDIO_ID)

const ACCENT = '#9f0a30'

/** Made the first time an order gets a gallery. Paid until 2099 so its links never lapse. */
export function houseStudio(whatsapp: string, at: string): Studio {
  return {
    id: HOUSE_STUDIO_ID,
    name: 'The Treasure Captures Events',
    slug: 'the-treasure-capture-events',
    ownerName: 'The Treasure Captures Events',
    phone: '',
    whatsapp,
    city: '',
    logoUrl: initialsLogo('Treasure Captures', ACCENT),
    accent: ACCENT,
    watermark: '© The Treasure Captures Events',
    lang: 'en',
    defaultQuota: 24,
    defaultWindowDays: 14,
    sub: { plan: 'm12', payment: 'paid', startedAt: at, endsAt: '2099-12-31T00:00:00.000Z', changedAt: at },
    ...STUDIO_DEFAULTS(),
    createdAt: at,
    onboarded: true,
    notes: 'TTC’s own orders.',
  }
}
