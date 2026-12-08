import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { boot } from './helpers'

/** Phase 2 of docs/workflow-audit-dec-2026.md: payments are never deleted, money actions are admin-only and audited. */

let t: Awaited<ReturnType<typeof boot>>
beforeEach(async () => {
  t = await boot()
})
afterEach(async () => {
  await t.close()
})

const ORDER = 'TTC-2026-0142'
const order = () => t.ctx.docs.get('orders', ORDER)

describe('payments, refunds and voids over the API', () => {
  it('admin records, refunds and voids; nothing is deleted', async () => {
    const a = await t.admin()
    const before = order().payments.length
    expect((await a.act('ttc', 'logPayment', ORDER, { amount: 2500, mode: 'upi', note: 'UTR 123' })).status).toBe(200)
    expect((await a.act('ttc', 'refundPayment', ORDER, { amount: 500, mode: 'upi', reason: 'Paid twice' })).status).toBe(200)
    const paid = order().payments.at(-2)
    expect(paid).toMatchObject({ amount: 2500, receiptNo: `${order().invoiceId}/R${before + 1}`, by: 'admin' })
    expect(order().payments.at(-1)).toMatchObject({ kind: 'refund', amount: 500, note: 'Paid twice' })

    expect((await a.act('ttc', 'voidPayment', ORDER, paid.id, 'Wrong order')).status).toBe(200)
    expect(order().payments).toHaveLength(before + 2)
    expect(order().payments.at(-2).voided).toMatchObject({ reason: 'Wrong order', by: 'admin' })

    const audit = (await a.get('/api/admin/audit')).body as { action: string; target?: string }[]
    const rows = Array.isArray(audit) ? audit : (audit as any).rows ?? []
    expect(rows.find((r: any) => r.action === 'ttc.logPayment')?.target).toContain('2500')
    expect(rows.find((r: any) => r.action === 'ttc.voidPayment')?.target).toContain('₹2500 upi · Wrong order')
  })

  it('the old delete action is gone, and customers cannot touch money', async () => {
    const a = await t.admin()
    expect((await a.act('ttc', 'removePayment', ORDER, order().payments[0].id)).status).toBe(404)
    const c = await t.withCode('+91 98765 43210', 'customer')
    expect((await c.act('ttc', 'logPayment', ORDER, { amount: 999999, mode: 'cash' })).status).toBe(403)
    expect((await c.act('ttc', 'voidPayment', ORDER, order().payments[0].id, 'mine')).status).toBe(403)
    expect((await c.act('ttc', 'refundPayment', ORDER, { amount: 1, mode: 'upi', reason: 'x' })).status).toBe(403)
  })
})
