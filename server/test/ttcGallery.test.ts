import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { HOUSE_STUDIO_ID } from '../../src/saas/house'
import { boot } from './helpers'

/** S4, "TTC as tenant one": TTC's own orders on the studio photo pipeline (docs/workflow-audit-dec-2026.md, Phase 3). */

let t: Awaited<ReturnType<typeof boot>>
beforeEach(async () => {
  t = await boot()
})
afterEach(async () => {
  await t.close()
})

const ORDER = 'TTC-2026-0142' // +91 98765 43210, at SELECT_PHOTOS
const OTHER = 'TTC-2026-0151' // +91 91234 56780
const order = (id = ORDER) => t.ctx.docs.get('orders', id)
const event = (id: string) => t.ctx.docs.get('events', id)
const proof = (eventId: string, n: number) => ({
  id: `pf_${eventId}_${n}`, eventId, chapter: 'all', filename: `DSC_${1000 + n}`, ext: 'NEF', source: 'raw', w: 2048, h: 1365, bytes: 900_000, originalBytes: 40_000_000,
  url: `/media/proofs/${eventId}/pf_${n}.jpg`, thumbUrl: `/media/proofs/${eventId}/pf_${n}.t.jpg`, sort: n,
})

/** Admin makes the order's gallery, uploads three proofs and opens it. */
async function openGallery(id = ORDER) {
  const a = await t.admin()
  const r = await a.act('ttc', 'ensureOrderGallery', id)
  expect(r.status).toBe(200)
  const eventId = r.body.result as string
  expect((await a.act('studio', 'addProofs', eventId, [0, 1, 2].map(n => proof(eventId, n)))).status).toBe(200)
  expect((await a.act('studio', 'openEvent', eventId)).status).toBe(200)
  return { a, eventId }
}

describe('an order gets a gallery under the house studio', () => {
  it('admin makes it once; the order points at it; the house studio is paid and never listed as a photographer', async () => {
    const a = await t.admin()
    const first = (await a.act('ttc', 'ensureOrderGallery', ORDER)).body.result
    expect(first).toMatch(/^ev_/)
    expect((await a.act('ttc', 'ensureOrderGallery', ORDER)).body.result).toBe(first)
    expect(order().galleryEventId).toBe(first)
    const ev = event(first)
    expect(ev).toMatchObject({ studioId: HOUSE_STUDIO_ID, clientPhone: '+91 98765 43210', status: 'draft' })
    expect(ev.pin).toMatch(/^\d{4}$/)
    // The default quota is today's rule: one photo per album sheet.
    expect(ev.quota).toBeGreaterThan(0)
    const house = t.ctx.docs.get('studios', HOUSE_STUDIO_ID)
    expect(house).toMatchObject({ phone: '', sub: { payment: 'paid' } })
  })

  it('only admin may make it, set the quota, the picker or reopen', async () => {
    const c = await t.withCode('+91 98765 43210', 'customer')
    expect((await c.act('ttc', 'ensureOrderGallery', ORDER)).status).toBe(403)
    expect((await c.act('ttc', 'setPhotoQuota', ORDER, 500)).status).toBe(403)
    expect((await c.act('ttc', 'setOrderPicker', ORDER, 'swipe')).status).toBe(403)
    expect((await c.act('ttc', 'reopenSelection', ORDER)).status).toBe(403)
    expect((await c.act('ttc', 'submitGallerySelection', ORDER)).status).toBe(403)
    expect(order().galleryEventId).toBeUndefined()
  })

  it('A3 and C7: picker and quota are saved on the order; the quota follows into the gallery', async () => {
    const { a, eventId } = await openGallery()
    expect((await a.act('ttc', 'setOrderPicker', ORDER, 'swipe')).status).toBe(200)
    expect(order().picker).toBe('swipe')
    const def = event(eventId).quota
    expect((await a.act('ttc', 'setPhotoQuota', ORDER, 60)).status).toBe(200)
    expect(order().photoQuota).toBe(60)
    expect(event(eventId).quota).toBe(60)
    expect((await a.act('ttc', 'setPhotoQuota', ORDER, null)).status).toBe(200)
    expect(order().photoQuota).toBeUndefined()
    expect(event(eventId).quota).toBe(def)
    // Nonsense is ignored.
    await a.act('ttc', 'setPhotoQuota', ORDER, -4)
    expect(order().photoQuota).toBeUndefined()
  })
})

describe('the customer chooses on the real proofs', () => {
  it('sees the gallery with its PIN, picks, notes and submits; the order moves on with those picks', async () => {
    const { eventId } = await openGallery()
    const c = await t.withCode('+91 98765 43210', 'customer')
    const snap = (await c.get('/api/sync')).body.snapshot
    expect(snap.events.map((e: any) => e.id)).toContain(eventId)
    expect(snap.events.find((e: any) => e.id === eventId).doc.pin).toBe(event(eventId).pin)
    expect(snap.proofs.filter((p: any) => p.doc.eventId === eventId)).toHaveLength(3)
    expect(snap.studios.map((s: any) => s.id)).toContain(HOUSE_STUDIO_ID)

    expect((await c.act('studio', 'togglePick', eventId, `pf_${eventId}_0`, 'Priya', true)).status).toBe(200)
    expect((await c.act('studio', 'togglePick', eventId, `pf_${eventId}_2`, 'Priya', true)).status).toBe(200)
    expect((await c.act('studio', 'setPickNote', eventId, `pf_${eventId}_2`, 'Brighter please')).status).toBe(200)
    // The stock-proof hearts are closed for an order with a gallery.
    expect((await c.act('ttc', 'toggleSelection', ORDER, 't_bride_silk')).status).toBe(403)
    expect((await c.act('ttc', 'submitSelection', ORDER)).status).toBe(403)

    const r = await c.act('studio', 'submitSelection', eventId)
    expect(r.status).toBe(200)
    expect(event(eventId).status).toBe('submitted')
    expect(order()).toMatchObject({ status: 'ALBUM_CUSTOMIZATION', selection: [`pf_${eventId}_0`, `pf_${eventId}_2`] })
    expect(order().selectionSubmittedAt).toBeTruthy()
    // The customer heard about their own order in the same answer.
    expect(r.body.changes.some((x: any) => x.coll === 'orders' && x.id === ORDER)).toBe(true)
    // Locked once submitted.
    expect((await c.act('studio', 'togglePick', eventId, `pf_${eventId}_1`, 'Priya', true)).status).toBe(403)
  })

  it('a gallery switched off for the order takes no picks', async () => {
    const { a, eventId } = await openGallery()
    expect((await a.act('ttc', 'setOrderFeatures', ORDER, { gallery: false })).status).toBe(200)
    const c = await t.withCode('+91 98765 43210', 'customer')
    expect((await c.act('studio', 'togglePick', eventId, `pf_${eventId}_0`, 'Priya', true)).status).toBe(403)
  })
})

describe("another customer's order and gallery stay closed", () => {
  it('403 on their order and gallery; nothing of it in the sync; no photos', async () => {
    const { eventId } = await openGallery()
    const other = await t.withCode('+91 91234 56780', 'customer')
    expect((await other.act('studio', 'togglePick', eventId, `pf_${eventId}_0`, 'Aish', true)).status).toBe(403)
    expect((await other.act('studio', 'setPickNote', eventId, `pf_${eventId}_0`, 'x')).status).toBe(403)
    expect((await other.act('studio', 'submitSelection', eventId)).status).toBe(403)
    expect((await other.act('ttc', 'submitSelection', ORDER)).status).toBe(403)
    expect((await other.act('ttc', 'toggleSelection', ORDER, 't_bride_silk')).status).toBe(403)
    const snap = (await other.get('/api/sync')).body.snapshot
    expect((snap.events ?? []).map((e: any) => e.id)).not.toContain(eventId)
    expect((snap.proofs ?? []).some((p: any) => p.doc.eventId === eventId)).toBe(false)
    expect((await other.get(`/media/proofs/${eventId}/pf_1.jpg`)).status).toBe(404)

    // Their own order's gallery is theirs, and the first customer cannot touch it either.
    const { eventId: theirs } = await openGallery(OTHER)
    expect((await other.act('studio', 'togglePick', theirs, `pf_${theirs}_0`, 'Aish', true)).status).toBe(200)
    const first = await t.withCode('+91 98765 43210', 'customer')
    expect((await first.act('studio', 'togglePick', theirs, `pf_${theirs}_1`, 'Priya', true)).status).toBe(403)
  })

  it('a customer order cannot be pointed at a gallery by the customer', async () => {
    const { eventId } = await openGallery(OTHER)
    const c = await t.withCode('+91 98765 43210', 'customer')
    expect((await c.act('ttc', 'ensureOrderGallery', OTHER)).status).toBe(403)
    expect((await c.act('studio', 'updateEvent', eventId, { clientPhone: '+91 98765 43210' })).status).toBe(403)
  })
})

describe('family members choose on the link with the PIN', () => {
  it('opens with the PIN, picks with their names, and their submit moves the order too', async () => {
    const { eventId } = await openGallery()
    const { code, pin } = event(eventId)
    const fam = t.device('192.168.1.60')
    expect((await fam.post('/api/auth/gate', { code, pin: pin === '0000' ? '1111' : '0000' })).status).toBe(401)
    expect((await fam.act('studio', 'togglePick', eventId, `pf_${eventId}_1`, 'Amma', true)).status).toBe(403)
    expect((await fam.post('/api/auth/gate', { code, pin })).status).toBe(200)
    expect((await fam.act('studio', 'togglePick', eventId, `pf_${eventId}_1`, 'Amma', true)).status).toBe(200)
    expect(t.ctx.docs.get('picks', eventId)).toEqual([expect.objectContaining({ proofId: `pf_${eventId}_1`, by: 'Amma' })])
    // The family link never shows the order itself.
    expect((await fam.get('/api/sync')).body.snapshot.orders ?? []).toHaveLength(0)
    expect((await fam.act('studio', 'submitSelection', eventId)).status).toBe(200)
    expect(order()).toMatchObject({ status: 'ALBUM_CUSTOMIZATION', selection: [`pf_${eventId}_1`] })
  })
})

describe('C4: admin reopens a submitted selection', () => {
  it('from the gallery: the order goes back to choosing, without a message to the customer', async () => {
    const { a, eventId } = await openGallery()
    const c = await t.withCode('+91 98765 43210', 'customer')
    await c.act('studio', 'togglePick', eventId, `pf_${eventId}_0`, 'Priya', true)
    await c.act('studio', 'submitSelection', eventId)
    const outbox = t.ctx.docs.all('outbox').length
    expect((await a.act('studio', 'reopenEvent', eventId, 7)).status).toBe(200)
    expect(event(eventId).status).toBe('open')
    expect(order().status).toBe('SELECT_PHOTOS')
    expect(order().selectionSubmittedAt).toBeUndefined()
    expect(t.ctx.docs.all('outbox').length).toBe(outbox)
    expect((await c.act('studio', 'togglePick', eventId, `pf_${eventId}_1`, 'Priya', true)).status).toBe(200)
  })

  it('from the order: the gallery reopens too; an order without a gallery reopens on its own', async () => {
    const { a, eventId } = await openGallery()
    const c = await t.withCode('+91 98765 43210', 'customer')
    await c.act('studio', 'submitSelection', eventId)
    expect((await a.act('ttc', 'reopenSelection', ORDER, 5)).status).toBe(200)
    expect(event(eventId).status).toBe('open')
    expect(order()).toMatchObject({ status: 'SELECT_PHOTOS' })

    // Stock proofs (no gallery): the customer's own submit, then admin reopens.
    const other = await t.withCode('+91 91234 56780', 'customer')
    expect((await a.act('ttc', 'setStatus', OTHER, 'SELECT_PHOTOS')).status).toBe(200)
    expect((await other.act('ttc', 'submitSelection', OTHER)).status).toBe(200)
    expect(order(OTHER).status).toBe('ALBUM_CUSTOMIZATION')
    expect((await a.act('ttc', 'reopenSelection', OTHER)).status).toBe(200)
    expect(order(OTHER)).toMatchObject({ status: 'SELECT_PHOTOS' })
    expect(order(OTHER).selectionSubmittedAt).toBeUndefined()
  })
})
