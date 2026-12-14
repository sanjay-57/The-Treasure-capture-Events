import { describe, expect, it } from 'vitest'
import { dueReminder, nextReminder, reminderMessage, reminderPlan } from './reminders'
import type { Plan, Studio, Subscription } from './types'

const plan: Plan = { key: 'm1', name: '1 month', months: 1, pricePerMonth: 1300 }
const studio = (sub: Partial<Subscription> = {}, over: Partial<Studio> = {}): Studio => ({
  id: 's1', name: 'Lens Studio', slug: 's', ownerName: 'Arun Kumar', phone: '9876543210', whatsapp: '9876543210', city: 'Madurai', logoUrl: 'data:,', accent: '#000', watermark: '© S',
  lang: 'en', defaultQuota: 100, defaultWindowDays: 14, createdAt: '2026-09-10T00:00:00Z', onboarded: true, notes: '',
  sub: { plan: 'm1', payment: 'pending', changedAt: '2026-09-10T00:00:00Z', ...sub }, ...over,
} as Studio)
const term = studio({ payment: 'paid', startedAt: '2026-11-01T04:30:00.000Z', endsAt: '2026-12-01T04:30:00.000Z', changedAt: '2026-11-01T04:30:00.000Z' })
const at = (iso: string) => new Date(iso)

describe('payment reminders', () => {
  it('sends none to pending sign-ups, cancelled studios, or a studio switched off', () => {
    expect(reminderPlan(studio())).toBeNull()
    expect(reminderPlan({ ...term, cancelledAt: '2026-11-20T00:00:00Z' })).toBeNull()
    expect(reminderPlan({ ...term, autoRemind: false })).toBeNull()
  })

  it('nothing is due mid-term', () => {
    expect(dueReminder(term, at('2026-11-10T06:00:00Z'))).toBeNull()
  })

  it('reminds 7 and 1 days before the end, then on the day and after', () => {
    const step = (iso: string) => dueReminder(term, at(iso))?.step
    expect(step('2026-11-24T06:00:00Z')).toBe('b7')
    expect(step('2026-11-28T06:00:00Z')).toBe('b7')
    expect(step('2026-11-30T06:00:00Z')).toBe('b1')
    expect(step('2026-12-01T06:00:00Z')).toBe('a0')
    expect(step('2026-12-04T06:00:00Z')).toBe('a3')
    expect(step('2026-12-31T06:00:00Z')).toBe('a30')
    expect(dueReminder(term, at('2026-11-24T06:00:00Z'))?.kind).toBe('renewal')
    expect(dueReminder(term, at('2026-12-04T06:00:00Z'))?.kind).toBe('due')
  })

  it('stops a week after the last reminder', () => {
    expect(dueReminder(term, at('2027-01-08T06:00:00Z'))).toBeNull()
  })

  it('a renewal starts a new cycle', () => {
    const renewed = { ...term, sub: { ...term.sub, endsAt: '2027-01-01T04:30:00.000Z' } }
    expect(dueReminder(renewed, at('2026-12-04T06:00:00Z'))).toBeNull()
    expect(dueReminder(renewed, at('2026-12-26T06:00:00Z'))?.cycle).toBe('term:2027-01-01T04:30:00.000Z')
  })

  it('revoked: from 3 days after, not on the day (staff send that one)', () => {
    const r = studio({ payment: 'revoked', changedAt: '2026-12-01T04:30:00.000Z' })
    expect(dueReminder(r, at('2026-12-02T06:00:00Z'))).toBeNull()
    expect(dueReminder(r, at('2026-12-04T06:00:00Z'))).toMatchObject({ step: 'r3', kind: 'due', cycle: 'revoked:2026-12-01T04:30:00.000Z' })
  })

  it('a very short term gets no reminder the day it was paid', () => {
    const short = studio({ payment: 'paid', startedAt: '2026-11-28T04:30:00.000Z', endsAt: '2026-12-01T04:30:00.000Z', changedAt: '2026-11-28T04:30:00.000Z' })
    expect(reminderPlan(short)!.points.map(p => p.step)).not.toContain('b7')
  })

  it('shows the next one coming', () => {
    expect(nextReminder(term, at('2026-11-10T06:00:00Z'))?.step).toBe('b7')
    expect(nextReminder(term, at('2027-01-02T06:00:00Z'))).toBeNull()
  })

  it('fills the template params in order', () => {
    const r = reminderMessage(term, plan, 'renewal', term.sub.endsAt)
    expect(r.params).toEqual(['Arun', 'Lens Studio', '1 December 2026', '₹1,300'])
    expect(r.text).toContain('₹1,300')
    const d = reminderMessage(term, plan, 'due', undefined, 'ta')
    expect(d.params).toEqual(['Arun', 'Lens Studio', '₹1,300'])
    expect(d.text).toContain('வணக்கம் Arun')
  })
})
