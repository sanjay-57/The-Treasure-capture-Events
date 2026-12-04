import { describe, expect, it } from 'vitest'
import { resolvePrices, tierCart } from './catalogue'
import { eventByKey } from './data'
import { computeQuote } from './pricing'
import { EMPTY_DRAFT, useStore } from './store'

describe('showroom quote', () => {
  it('creates a lead, an ENQUIRY order and a WhatsApp quote without touching the visitor draft', () => {
    const before = useStore.getState()
    const cart = tierCart(eventByKey('birthday')!.tiers, 'premium')
    const id = useStore.getState().saveShowroomQuote({ ...EMPTY_DRAFT, name: 'Meena', contact: '90000 11111', district: 'madurai', eventType: 'birthday', cart })
    const s = useStore.getState()
    const order = s.orders.find(o => o.id === id)!
    expect(order.status).toBe('ENQUIRY')
    expect(order.source).toBe('showroom')
    expect(order.quote.total).toBe(29999)
    expect(order.quote.total).toBe(computeQuote({ eventType: 'birthday', cart, distanceKm: 0 }, resolvePrices(s.cms.catalogue.prices)).total)
    expect(s.leads[0]).toMatchObject({ name: 'Meena', source: 'showroom' })
    expect(s.outbox.some(m => m.orderId === id && m.template === 'quote_sent')).toBe(true)
    expect(s.draft).toEqual(before.draft)
    expect(s.session).toEqual(before.session)
  })
  it('refuses without a name, mobile, event and district', () => {
    expect(useStore.getState().saveShowroomQuote({ ...EMPTY_DRAFT, name: 'Meena' })).toBeNull()
  })
})

describe('leads and contact-only events', () => {
  it('keeps what the Contact form sends with the lead, and remembers the visitor', () => {
    useStore.setState({ draft: { ...EMPTY_DRAFT }, lead: null, leadPromptDone: false })
    useStore.getState().captureLead('Kavya', '+91 98765 43210', 'contact', { event: 'birthday', district: 'theni', date: '2027-02-14', message: 'Evening function' })
    const s = useStore.getState()
    expect(s.leads[0]).toMatchObject({ name: 'Kavya', contact: '+91 98765 43210', source: 'contact', event: 'birthday', district: 'theni', date: '2027-02-14', message: 'Evening function' })
    expect(s.lead?.name).toBe('Kavya')
    expect(s.leadPromptDone).toBe(true)
    expect(s.draft).toMatchObject({ name: 'Kavya', contact: '+91 98765 43210' })
  })
  it('leaves out details that were not given', () => {
    useStore.getState().captureLead('Ravi', '+91 91234 56789', 'contact', { event: undefined, message: '  ' })
    const l = useStore.getState().leads[0]
    expect('event' in l || 'message' in l || 'district' in l || 'date' in l).toBe(false)
  })
  it('never puts a baby shoot in the booking draft or books one', () => {
    useStore.setState({ draft: { ...EMPTY_DRAFT, eventType: 'wedding' } })
    useStore.getState().updateDraft({ eventType: 'babyshoot', notes: 'Newborn' })
    expect(useStore.getState().draft).toMatchObject({ eventType: 'wedding', notes: 'Newborn' })
    useStore.setState({ draft: { ...EMPTY_DRAFT, name: 'A', contact: '9876543210', district: 'madurai', eventType: 'babyshoot' } })
    expect(useStore.getState().submitEnquiry()).toBeNull()
  })
})
