import { beforeEach, describe, expect, it } from 'vitest'
import { useStudioStore } from '../saas/store'
import { HOUSE_STUDIO_ID, notHouse } from '../saas/house'
import { albumSheets } from './catalogue'
import { cleanQuota, defaultPhotoQuota, galleryEffects, orderPhotoQuota } from './orderGallery'
import { bindOrderGalleryBridge } from './orderGalleryBridge'
import { useStore } from './store'

const ORDER = 'TTC-2026-0142' // demo order at SELECT_PHOTOS
const order = () => useStore.getState().orders.find(o => o.id === ORDER)!

beforeEach(() => {
  useStore.getState().resetDemo()
  useStudioStore.getState().resetStudioDemo()
})

describe('photo quota (C7: still one per album sheet until the client decides)', () => {
  it('defaults to the album sheets, 24 for soft copies only; an admin number wins', () => {
    const o = order()
    expect(defaultPhotoQuota(o)).toBe(albumSheets(o.cart) || 24)
    expect(orderPhotoQuota(o)).toBe(defaultPhotoQuota(o))
    expect(orderPhotoQuota({ ...o, photoQuota: 80 })).toBe(80)
    expect([cleanQuota(0), cleanQuota(2.5), cleanQuota(6000), cleanQuota('40'), cleanQuota(40)]).toEqual([undefined, undefined, undefined, undefined, 40])
  })
})

describe('galleryEffects', () => {
  const orders = [{ id: 'A', galleryEventId: 'e1' }, { id: 'B', galleryEventId: 'e2', selectionSubmittedAt: 'x' }, { id: 'C' }]
  it('submits the order when its gallery is submitted, reopens it when the gallery reopens', () => {
    expect(galleryEffects([{ id: 'e1', status: 'open' }], [{ id: 'e1', status: 'submitted' }], orders)).toEqual({ submit: ['A'], reopen: [] })
    expect(galleryEffects([{ id: 'e2', status: 'submitted' }], [{ id: 'e2', status: 'open' }], orders)).toEqual({ submit: [], reopen: ['B'] })
  })
  it('ignores galleries of no order, unchanged ones, and an opening that is not a reopen', () => {
    expect(galleryEffects([{ id: 'e9', status: 'open' }], [{ id: 'e9', status: 'submitted' }], orders)).toEqual({ submit: [], reopen: [] })
    expect(galleryEffects([{ id: 'e1', status: 'open' }], [{ id: 'e1', status: 'open' }], orders)).toEqual({ submit: [], reopen: [] })
    expect(galleryEffects([{ id: 'e2', status: 'draft' }], [{ id: 'e2', status: 'open' }], orders)).toEqual({ submit: [], reopen: [] })
  })
})

describe('an order on the photo pipeline (mock mode)', () => {
  it('gets one gallery under the house studio, kept out of the photographer lists', () => {
    const id = useStore.getState().ensureOrderGallery(ORDER)!
    expect(useStore.getState().ensureOrderGallery(ORDER)).toBe(id)
    const st = useStudioStore.getState()
    const ev = st.events.find(e => e.id === id)!
    expect(ev).toMatchObject({ studioId: HOUSE_STUDIO_ID, clientPhone: order().client.contact, quota: orderPhotoQuota(order()), status: 'draft' })
    expect(st.studios.filter(s => s.id === HOUSE_STUDIO_ID)).toHaveLength(1)
    expect(notHouse(st.studios).some(s => s.id === HOUSE_STUDIO_ID)).toBe(false)
    expect(order().galleryEventId).toBe(id)
  })

  it('quota and picker live on the order; the gallery quota follows', () => {
    const id = useStore.getState().ensureOrderGallery(ORDER)!
    useStore.getState().setPhotoQuota(ORDER, 75)
    expect(order().photoQuota).toBe(75)
    expect(useStudioStore.getState().events.find(e => e.id === id)!.quota).toBe(75)
    useStore.getState().setPhotoQuota(ORDER, null)
    expect(order().photoQuota).toBeUndefined()
    expect(useStudioStore.getState().events.find(e => e.id === id)!.quota).toBe(defaultPhotoQuota(order()))
    useStore.getState().setOrderPicker(ORDER, 'swipe')
    expect(order().picker).toBe('swipe')
  })

  it('the gallery submit moves the order on with the picks; reopen brings it back', () => {
    bindOrderGalleryBridge()
    const id = useStore.getState().ensureOrderGallery(ORDER)!
    const studio = useStudioStore.getState()
    const proofs = [0, 1, 2].map(n => ({ id: `p${n}`, eventId: id, chapter: 'all', filename: `DSC_${n}`, ext: 'JPG', source: 'jpeg' as const, w: 2048, h: 1365, bytes: 1, originalBytes: 1, url: `https://example.com/${n}.jpg`, sort: n }))
    studio.addProofs(id, proofs)
    studio.openEvent(id)
    studio.togglePick(id, 'p2', 'Amma', true)
    studio.togglePick(id, 'p0', 'Priya', true)
    useStudioStore.getState().submitSelection(id)
    expect(order()).toMatchObject({ status: 'ALBUM_CUSTOMIZATION', selection: ['p2', 'p0'] })
    expect(order().selectionSubmittedAt).toBeTruthy()

    const messages = useStore.getState().outbox.length
    useStudioStore.getState().reopenEvent(id, 7)
    expect(order().status).toBe('SELECT_PHOTOS')
    expect(order().selectionSubmittedAt).toBeUndefined()
    expect(useStore.getState().outbox.length).toBe(messages)

    // From the order side too: the gallery opens with it.
    useStudioStore.getState().submitSelection(id)
    useStore.getState().reopenSelection(ORDER)
    expect(useStudioStore.getState().events.find(e => e.id === id)!.status).toBe('open')
    expect(order().status).toBe('SELECT_PHOTOS')
  })
})
