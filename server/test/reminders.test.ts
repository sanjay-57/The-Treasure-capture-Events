import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { runReminders } from '../src/jobs/reminders'
import { boot } from './helpers'

const WA = { token: 'tok', phoneId: '111', appSecret: 'shh', verifyToken: 'v', otpTemplate: 'login_code', otpLang: 'en', apiVersion: 'v23.0', remind: { renewal: 'studio_renewal', due: 'studio_payment_due' } }
const PHONE = '9000011111'

function fakeMeta() {
  const calls: any[] = []
  let refuse = false
  const fn = (async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body))
    calls.push(body)
    if (refuse) return new Response(JSON.stringify({ error: { message: 'Template name does not exist', code: 132001 } }), { status: 400 })
    return new Response(JSON.stringify({ messages: [{ id: `wamid.r${calls.length}` }] }), { status: 200 })
  }) as unknown as typeof fetch
  return { fn, calls, refuse: (v: boolean) => (refuse = v) }
}

const studio = (id: string, phone: string, sub: Record<string, unknown>, over: Record<string, unknown> = {}) => ({
  id, name: `Studio ${id}`, slug: id, ownerName: 'Arun Kumar', phone, whatsapp: phone, city: 'Madurai', logoUrl: 'data:,', accent: '#000', watermark: '©',
  lang: 'en', defaultQuota: 100, defaultWindowDays: 14, createdAt: '2026-09-10T00:00:00Z', onboarded: true, notes: '',
  sub: { plan: 'm1', changedAt: '2026-11-01T04:30:00.000Z', ...sub }, ...over,
})

// 11:30 IST, inside sending hours; the term below ends in 5 days.
const NOON = new Date('2026-11-26T06:00:00Z')

describe('automatic payment reminders', () => {
  let t: Awaited<ReturnType<typeof boot>>
  const meta = fakeMeta()
  const mine = () => meta.calls.filter(c => c.to === '91' + PHONE)
  beforeAll(async () => {
    t = await boot({ wa: WA }, { fetch: meta.fn })
    t.ctx.engine.commit([
      { coll: 'studios', id: 'st_rem', doc: studio('st_rem', PHONE, { payment: 'paid', startedAt: '2026-11-01T04:30:00.000Z', endsAt: '2026-12-01T04:30:00.000Z' }) },
      { coll: 'studios', id: 'st_off', doc: studio('st_off', '9000022222', { payment: 'paid', startedAt: '2026-11-01T04:30:00.000Z', endsAt: '2026-12-01T04:30:00.000Z' }, { autoRemind: false }) },
    ])
  })
  afterAll(() => t.close())

  it('stays quiet at night', async () => {
    await runReminders(t.ctx, undefined, new Date('2026-11-26T18:00:00Z'))
    expect(mine()).toHaveLength(0)
  })

  it('sends the renewal template once, with the params in order', async () => {
    await runReminders(t.ctx, undefined, NOON)
    expect(mine()).toHaveLength(1)
    const tpl = mine()[0].template
    expect(tpl.name).toBe('studio_renewal')
    expect(tpl.language.code).toBe('en')
    expect(tpl.components[0].parameters.map((p: any) => p.text)).toEqual(['Arun', 'Studio st_rem', '1 December 2026', '₹1,299'])
    await runReminders(t.ctx, undefined, new Date(NOON.getTime() + 3600_000))
    expect(mine()).toHaveLength(1)
  })

  it('skips a studio with reminders switched off', () => {
    expect(meta.calls.some(c => c.to === '919000022222')).toBe(false)
  })

  it('logs it in the studio message log and the admin view', async () => {
    const msgs = t.ctx.docs.all('messages').map(d => d.doc).filter((m: any) => m.studioId === 'st_rem')
    expect(msgs).toHaveLength(1)
    expect(msgs[0]).toMatchObject({ template: 'reminder', auto: true })
    const a = await t.admin()
    const r = await a.get('/api/admin/reminders/st_rem')
    expect(r.body).toMatchObject({ on: true, rows: [{ step: 'b7', status: 'sent' }] })
  })

  it('sends the next step when it comes due', async () => {
    await runReminders(t.ctx, undefined, new Date('2026-11-30T06:00:00Z'))
    expect(mine()).toHaveLength(2)
    expect(mine()[1].template.name).toBe('studio_renewal')
    await runReminders(t.ctx, undefined, new Date('2026-12-04T06:00:00Z'))
    expect(mine()).toHaveLength(3)
    expect(mine()[2].template.name).toBe('studio_payment_due')
  })

  it('a refusal is recorded, retried the next day, and given up after three tries', async () => {
    meta.refuse(true)
    const day = (n: number) => new Date(Date.parse('2026-12-08T05:00:00Z') + n * 86_400_000)
    await runReminders(t.ctx, undefined, day(0)) // a7 due
    await runReminders(t.ctx, undefined, new Date(day(0).getTime() + 3600_000)) // same day: no retry
    expect(mine()).toHaveLength(4)
    await runReminders(t.ctx, undefined, day(1))
    await runReminders(t.ctx, undefined, day(2))
    await runReminders(t.ctx, undefined, day(3))
    expect(mine()).toHaveLength(6)
    const row = t.ctx.db.prepare("SELECT status, attempts, error FROM reminders WHERE studio_id = 'st_rem' AND step = 'a7'").get() as any
    expect(row).toMatchObject({ status: 'failed', attempts: 3, error: 'Template name does not exist' })
    const failed = t.ctx.db.prepare("SELECT COUNT(*) n FROM wa_messages WHERE phone = ? AND status = 'failed'").get(PHONE) as any
    expect(failed.n).toBe(3)
    meta.refuse(false)
  })

})
