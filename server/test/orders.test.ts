import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { boot } from './helpers'

/** Phase 3 of docs/workflow-audit-dec-2026.md: order admin (A1) and pendrive delivery (C5) are admin-only. */

let t: Awaited<ReturnType<typeof boot>>
beforeEach(async () => {
  t = await boot()
})
afterEach(async () => {
  await t.close()
})

const ORDER = 'TTC-2026-0142'
const PHONE = '+91 98765 43210'
const order = () => t.ctx.docs.get('orders', ORDER)

describe('order admin actions', () => {
  it('a customer gets 403 on edit, cancel, lost, reopen, pendrive and stage moves', async () => {
    const c = await t.withCode(PHONE, 'customer')
    expect((await c.act('ttc', 'editOrderDetails', ORDER, { date: '2030-01-01' }, 'mine')).status).toBe(403)
    expect((await c.act('ttc', 'closeOrder', ORDER, 'cancelled', 'changed my mind')).status).toBe(403)
    expect((await c.act('ttc', 'closeOrder', ORDER, 'lost', 'x')).status).toBe(403)
    expect((await c.act('ttc', 'reopenOrder', ORDER, 'x')).status).toBe(403)
    expect((await c.act('ttc', 'setPendrive', ORDER, { state: 'handed' })).status).toBe(403)
    expect((await c.act('ttc', 'setStatus', ORDER, 'EVENT_PICTURES', { quiet: true })).status).toBe(403)
    expect(order().closed).toBeUndefined()
    expect(order().pendrive).toBeUndefined()
  })

  it('admin edits, closes and reopens with reasons signed by name; the customer never sees the reasons', async () => {
    const a = await t.admin()
    expect((await a.act('ttc', 'editOrderDetails', ORDER, { venueName: 'New hall' }, 'Venue changed')).status).toBe(200)
    expect((await a.act('ttc', 'closeOrder', ORDER, 'cancelled', 'Family postponed')).status).toBe(200)
    expect(order().closed).toMatchObject({ kind: 'cancelled', reason: 'Family postponed', by: 'admin' })
    expect(order().log.map((e: { kind: string }) => e.kind)).toEqual(['edited', 'cancelled'])

    const c = await t.withCode(PHONE, 'customer')
    const mine = ((await c.get('/api/sync')).body.snapshot.orders as { id: string; doc: any }[]).find(d => d.id === ORDER)!.doc
    expect(mine.closed).toEqual({ kind: 'cancelled', at: order().closed.at })
    expect(mine.log).toBeUndefined()
    // A cancelled order takes no more customer changes.
    expect((await c.act('ttc', 'submitReview', ORDER, 5, 'Lovely')).status).toBe(403)

    expect((await a.act('ttc', 'reopenOrder', ORDER, 'Back on')).status).toBe(200)
    expect(order().closed).toBeUndefined()
    const audit = (await a.get('/api/admin/audit')).body
    const rows = Array.isArray(audit) ? audit : audit.rows ?? []
    expect(rows.find((r: any) => r.action === 'ttc.closeOrder')?.target).toContain('Family postponed')
  })

  it('moving back quietly sends no WhatsApp; pendrive status reaches the customer', async () => {
    const a = await t.admin()
    const sent = () => t.ctx.docs.by('outbox', 'parent', ORDER).length
    const before = sent()
    expect((await a.act('ttc', 'setStatus', ORDER, 'EVENT_PICTURES', { quiet: true, reason: 'Wrong upload' })).status).toBe(200)
    expect(order().status).toBe('EVENT_PICTURES')
    expect(sent()).toBe(before)
    expect(order().log.at(-1)).toMatchObject({ kind: 'moved_back', by: 'admin' })
    expect((await a.act('ttc', 'setStatus', ORDER, 'SELECT_PHOTOS')).status).toBe(200)
    expect(sent()).toBe(before + 1)

    expect((await a.act('ttc', 'setPendrive', ORDER, { state: 'handed', handedAt: '2027-01-05', note: 'Given to the bride’s brother' })).status).toBe(200)
    const c = await t.withCode(PHONE, 'customer')
    const mine = ((await c.get('/api/sync')).body.snapshot.orders as { id: string; doc: any }[]).find(d => d.id === ORDER)!.doc
    expect(mine.pendrive).toMatchObject({ state: 'handed', handedAt: '2027-01-05', note: 'Given to the bride’s brother' })
  })
})
