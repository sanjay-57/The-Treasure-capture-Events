import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_PRICES, tierCart } from './catalogue'
import { eventByKey } from './data'
import { computeQuote, gstSplit, retotal } from './pricing'
import { EMPTY_DRAFT, balanceDue, creditDue, financialYear, gstForNewQuote, nextOrderSeq, paidTotal, quoteMessage, receiptNo, useStore, type Order } from './store'
import { useStudioStore } from '../saas/store'
import { wingTotals } from '../pages/admin/photographers/helpers'

const FAMILY = { kind: 'family' as const }
const order = (id: string) => useStore.getState().orders.find(o => o.id === id)!

describe('bills never go below zero (P1)', () => {
  it('a package missing its main items loses the package saving', () => {
    const gold = tierCart(FAMILY, 'premium')
    // Tier still says Luxury, but the album and the video are gone (an edit that bypassed setCartQty).
    const gutted = { ...gold, items: { ...gold.items, album_1028_pkg_25: 0, semi_candid_video: 0 } }
    const q = computeQuote({ eventType: 'wedding', cart: gutted, distanceKm: 0 })
    expect(q.package).toBeUndefined()
    expect(q.lines.some(l => l.label.en === 'Package saving')).toBe(false)
    expect(q.total).toBeGreaterThan(0)
  })
  it('an empty package cart is ₹0, never negative', () => {
    const q = computeQuote({ eventType: 'wedding', cart: { ...tierCart(FAMILY, 'premium'), items: {} }, distanceKm: 0 })
    expect(q.total).toBe(0)
  })
  it('a discount bigger than the bill is capped at the bill and says so', () => {
    const q = computeQuote({ eventType: 'wedding', cart: tierCart(FAMILY, 'basic'), distanceKm: 0, adjustments: [{ id: 'a', label: 'Huge', amount: -50000, at: '' }] })
    expect(q.total).toBe(0)
    expect(q.adjustments).toBe(-12500)
    expect(q.lines.find(l => l.section === 'adjustment')?.detail?.en).toContain('Capped')
  })
  it('an extra after a capped discount still counts', () => {
    const q = computeQuote({ eventType: 'wedding', cart: tierCart(FAMILY, 'basic'), distanceKm: 0, adjustments: [{ id: 'a', label: 'Huge', amount: -50000, at: '' }, { id: 'b', label: 'Extra day', amount: 2000, at: '' }] })
    expect(q.total).toBe(2000)
  })
})

describe('billing edits keep the frozen prices (P4)', () => {
  it('retotal adds a discount and GST without re-pricing the items', () => {
    const cart = { ...tierCart(FAMILY, 'basic'), tier: 'custom' as const }
    const q = computeQuote({ eventType: 'wedding', cart, distanceKm: 0 })
    const r = retotal(q, [{ id: 'a', label: 'Festive', amount: -500, at: '' }], 18)
    expect(r.subtotal).toBe(12500)
    expect(r.total).toBe(Math.round(12000 * 1.18))
    expect(retotal(r, [], 0).total).toBe(12500)
    // Re-pricing would have used a new rate; retotal never sees one.
    expect(computeQuote({ eventType: 'wedding', cart, distanceKm: 0 }, { ...DEFAULT_PRICES, trad_photo: 99999 }).subtotal).toBe(99999)
  })
  it('splits GST into CGST and SGST halves', () => {
    expect(gstSplit(2161, 18)).toEqual({ cgst: 1080, sgst: 1081, half: 9 })
  })
  it('in the store, a discount after a catalogue change keeps the old item prices', () => {
    useStore.getState().resetDemo()
    const id = 'TTC-2026-0142' // a custom cart, so item prices show through
    const before = order(id).quote.subtotal
    const total = order(id).quote.total
    useStore.getState().setCataloguePrice('trad_photo', 50000)
    useStore.getState().addAdjustment(id, 'Festive', -1000)
    expect(order(id).quote.subtotal).toBe(before)
    expect(order(id).quote.total).toBe(total - 1000)
    // Save & re-quote is the one action that picks up the new rate.
    useStore.getState().updateOrderCart(id, order(id).cart)
    expect(order(id).quote.subtotal).toBeGreaterThan(before)
    useStore.getState().setCataloguePrice('trad_photo', null)
  })
})

describe('payments, refunds and voids (P2, P3, P9)', () => {
  beforeEach(() => useStore.getState().resetDemo())
  const id = 'TTC-2026-0160'

  it('numbers receipts and records who took the money', () => {
    useStore.setState({ session: { role: 'admin', name: 'Sanjay' } })
    useStore.getState().logPayment(id, { amount: 1000, mode: 'upi' })
    useStore.getState().logPayment(id, { amount: 2000, mode: 'cash' })
    const o = order(id)
    expect(o.payments.map(p => p.receiptNo)).toEqual([`${o.invoiceId}/R1`, `${o.invoiceId}/R2`])
    expect(o.payments[0].by).toBe('Sanjay')
    expect(useStore.getState().outbox[0].body).toContain(`${o.invoiceId}/R2`)
    useStore.setState({ session: null })
  })
  it('older payments get a receipt number from their place in the list', () => {
    const o = order('TTC-2026-0142')
    expect(receiptNo(o, o.payments[1])).toBe(`${o.invoiceId}/R2`)
  })
  it('an overpayment shows as credit, not a hidden zero', () => {
    const total = order(id).quote.total
    useStore.getState().logPayment(id, { amount: total + 1500, mode: 'bank' })
    expect(balanceDue(order(id))).toBe(0)
    expect(creditDue(order(id))).toBe(1500)
    expect(useStore.getState().outbox[0].body).toContain('₹1,500 more than the bill')
  })
  it('a refund brings the credit back to zero and stays on record', () => {
    const total = order(id).quote.total
    useStore.getState().logPayment(id, { amount: total + 1500, mode: 'bank' })
    useStore.getState().refundPayment(id, { amount: 1500, mode: 'upi', reason: 'Paid twice' })
    const o = order(id)
    expect(creditDue(o)).toBe(0)
    expect(paidTotal(o)).toBe(total)
    expect(o.payments.at(-1)).toMatchObject({ kind: 'refund', amount: 1500, note: 'Paid twice' })
  })
  it('a refund needs a reason', () => {
    useStore.getState().refundPayment(id, { amount: 100, mode: 'upi', reason: ' ' })
    expect(order(id).payments).toHaveLength(0)
  })
  it('voiding keeps the entry and drops it from the totals', () => {
    useStore.getState().logPayment(id, { amount: 5000, mode: 'upi' })
    const p = order(id).payments[0]
    useStore.getState().voidPayment(id, p.id, 'Entered twice')
    const o = order(id)
    expect(o.payments).toHaveLength(1)
    expect(o.payments[0].voided?.reason).toBe('Entered twice')
    expect(paidTotal(o)).toBe(0)
  })
  it('seed orders are never paid beyond their bill', () => {
    for (const o of useStore.getState().orders) expect(creditDue(o)).toBe(0)
  })
})

describe('booking numbers (P12)', () => {
  it('counts per financial year from the highest number used', () => {
    const orders = [{ id: 'TTC-2026-0142' }, { id: 'TTC-2026-0162' }, { id: 'TTC-2025-0900' }] as Pick<Order, 'id'>[]
    expect(nextOrderSeq(orders, 2026)).toBe(163)
    expect(nextOrderSeq(orders, 2027)).toBe(1)
  })
  it('the financial year starts in April', () => {
    expect(financialYear(new Date(2027, 1, 10))).toBe(2026)
    expect(financialYear(new Date(2027, 3, 1))).toBe(2027)
  })
  it('a new enquiry takes the next free number, not 170 + order count', () => {
    useStore.getState().resetDemo()
    const cart = tierCart(eventByKey('birthday')!.tiers, 'basic')
    const id = useStore.getState().saveShowroomQuote({ ...EMPTY_DRAFT, name: 'Meena', contact: '90000 11111', district: 'madurai', eventType: 'birthday', cart })!
    const fy = financialYear()
    expect(id).toBe(`TTC-${fy}-${String(nextOrderSeq(useStore.getState().orders.filter(o => o.id !== id), fy)).padStart(4, '0')}`)
    expect(order(id).invoiceId).toBe(id.replace('TTC-', 'TTCS-'))
  })
})

describe('GST switch', () => {
  it('is off by default, and on carries the rate', () => {
    expect(gstForNewQuote({ prices: {}, gstPct: 0 })).toBe(0)
    expect(gstForNewQuote({ prices: {}, gstPct: 18, gstOn: false })).toBe(0)
    expect(gstForNewQuote({ prices: {}, gstPct: 18, gstOn: true })).toBe(18)
    // Saved before the switch existed: a rate meant GST was on.
    expect(gstForNewQuote({ prices: {}, gstPct: 12 })).toBe(12)
  })
})

describe('WhatsApp quote (P13)', () => {
  it('shows the package saving on its own line, never a negative section', () => {
    useStore.getState().resetDemo()
    const cart = tierCart(eventByKey('birthday')!.tiers, 'premium')
    const id = useStore.getState().saveShowroomQuote({ ...EMPTY_DRAFT, name: 'Meena', contact: '90000 11111', district: 'madurai', eventType: 'birthday', cart })!
    const msg = quoteMessage(order(id))
    expect(msg).not.toContain('₹-')
    expect(msg).toMatch(/• Crew: ₹\d/)
    expect(msg).toContain('• Package saving: −₹')
  })
})

describe('studio plan revoke (P6)', () => {
  it('revoke then paid counts the money once', () => {
    const st = useStudioStore.getState()
    st.resetStudioDemo()
    const s0 = useStudioStore.getState()
    const studio = s0.studios.find(x => x.sub.payment !== 'paid') ?? s0.studios[0]
    const sum = () => {
      const s = useStudioStore.getState()
      return wingTotals({ studios: s.studios, events: s.events, proofs: s.proofs, activity: s.activity, terms: s.terms, plans: s.plans }).collected
    }
    const start = sum()
    useStudioStore.getState().markPaid(studio.id, 'upi', '')
    const one = sum() - start
    expect(one).toBeGreaterThan(0)
    useStudioStore.getState().revokePaid(studio.id)
    expect(sum()).toBe(start)
    useStudioStore.getState().markPaid(studio.id, 'upi', '')
    expect(sum() - start).toBe(one)
  })
})
