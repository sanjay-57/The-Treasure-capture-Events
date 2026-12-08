import { beforeEach, describe, expect, it } from 'vitest'
import { isOpenOrder, useStore, type Order } from './store'

/** A1, C2, C5 of docs/workflow-audit-dec-2026.md, in the browser-only (mock) store. */

const ID = 'TTC-2026-0142'
const get = () => useStore.getState()
const order = (id = ID) => get().orders.find(o => o.id === id)!
const messages = (id = ID) => get().outbox.filter(m => m.orderId === id).length

beforeEach(() => {
  get().resetDemo()
  useStore.setState({ session: { role: 'admin', name: 'Sai' } })
})

describe('edit order details (A1)', () => {
  it('changes client and event fields, formats the phone and keeps the change with its reason', () => {
    get().editOrderDetails(ID, { client: { name: 'Priya & Karthik R', contact: '9000011111' }, date: '2027-01-20', venueName: 'Hotel Tamil Nadu' }, 'Date moved by the family')
    const o = order()
    expect(o.client).toMatchObject({ name: 'Priya & Karthik R', contact: '+91 90000 11111' })
    expect(o).toMatchObject({ date: '2027-01-20', venueName: 'Hotel Tamil Nadu' })
    expect(o.log?.at(-1)).toMatchObject({ kind: 'edited', by: 'Sai' })
    expect(o.log?.at(-1)?.note).toContain('Reason: Date moved by the family')
    expect(o.log?.at(-1)?.note).toContain('venueName: Sri Meenakshi Mahal → Hotel Tamil Nadu')
  })
  it('never re-prices, and needs a reason', () => {
    const total = order().quote.total
    get().editOrderDetails(ID, { venueAddress: 'Somewhere else' }, '  ')
    expect(order().venueAddress).toBe('Anna Nagar, Madurai')
    get().editOrderDetails(ID, { venueAddress: 'Somewhere else' }, 'Typo')
    expect(order().venueAddress).toBe('Somewhere else')
    expect(order().quote.total).toBe(total)
  })
})

describe('cancel, lost and reopen (A1)', () => {
  it('closes with a reason, leaves the stage alone, sends nothing, and reopens', () => {
    const sent = messages()
    get().closeOrder(ID, 'cancelled', 'Family postponed indefinitely')
    expect(order().closed).toMatchObject({ kind: 'cancelled', reason: 'Family postponed indefinitely', by: 'Sai' })
    expect(order().status).toBe('SELECT_PHOTOS')
    expect(isOpenOrder(order())).toBe(false)
    expect(messages()).toBe(sent)
    get().reopenOrder(ID, 'They are back')
    expect(order().closed).toBeUndefined()
    expect(order().log?.map(e => e.kind)).toEqual(['cancelled', 'reopened'])
  })
  it('marks lost, and refuses without a reason', () => {
    get().closeOrder('TTC-2026-0160', 'lost', '')
    expect(order('TTC-2026-0160').closed).toBeUndefined()
    get().closeOrder('TTC-2026-0160', 'lost', 'Booked another studio')
    expect(order('TTC-2026-0160').closed?.kind).toBe('lost')
  })
})

describe('moving a stage back (A1)', () => {
  it('can skip the customer message and keeps a log line', () => {
    const sent = messages()
    get().setStatus(ID, 'EVENT_PICTURES', { quiet: true, reason: 'Uploaded the wrong set' })
    expect(order().status).toBe('EVENT_PICTURES')
    expect(messages()).toBe(sent)
    expect(order().log?.at(-1)).toMatchObject({ kind: 'moved_back' })
    expect(order().log?.at(-1)?.note).toContain('customer not messaged')
  })
  it('still messages by default', () => {
    const sent = messages()
    get().setStatus(ID, 'EVENT_PICTURES')
    expect(messages()).toBe(sent + 1)
  })
})

describe('pendrive delivery (C5)', () => {
  it('goes ready, then handed over with a date and a note, and can be cleared', () => {
    get().setPendrive(ID, { state: 'ready', note: 'Collect from the studio' })
    const ready = order().pendrive!
    expect(ready).toMatchObject({ state: 'ready', note: 'Collect from the studio' })
    get().setPendrive(ID, { state: 'handed', handedAt: '2027-01-05' })
    expect(order().pendrive).toMatchObject({ state: 'handed', handedAt: '2027-01-05', readyAt: ready.readyAt })
    get().setPendrive(ID, null)
    expect(order().pendrive).toBeUndefined()
  })
})

describe('several bookings on one phone (C2)', () => {
  const second = (): Order => ({ ...order(), id: 'TTC-2026-0201', eventType: 'reception', status: 'ENQUIRY' })
  it('login opens a live booking and the switcher moves between them, only on the same phone', () => {
    useStore.setState(s => ({ orders: [...s.orders, second()] }))
    get().closeOrder(ID, 'cancelled', 'Merged into the reception booking')
    useStore.setState({ session: null })
    expect(get().loginClient('98765 43210')).toBe(true)
    expect(get().session).toMatchObject({ role: 'client', orderId: 'TTC-2026-0201' })
    get().switchOrder(ID)
    expect(get().session).toMatchObject({ orderId: ID })
    get().switchOrder('TTC-2026-0151')
    expect(get().session).toMatchObject({ orderId: ID })
  })
})
