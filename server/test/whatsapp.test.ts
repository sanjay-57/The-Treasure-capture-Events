import { createHmac } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { parseWebhook } from '../src/whatsapp'
import { boot } from './helpers'

const DEMO_CUSTOMER = '+91 98765 43210'
const WA = { token: 'tok', phoneId: '111', appSecret: 'shh', verifyToken: 'verify-me', otpTemplate: 'login_code', otpLang: 'en', apiVersion: 'v23.0' }

/** Stands in for graph.facebook.com: records each call, answers with a wamid or an error. */
function fakeMeta() {
  const calls: { url: string; body: any }[] = []
  let refuse = false
  const fn = (async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)) })
    if (refuse) return new Response(JSON.stringify({ error: { message: 'Recipient not in allowed list', code: 131030 } }), { status: 400 })
    return new Response(JSON.stringify({ messages: [{ id: `wamid.${calls.length}` }] }), { status: 200 })
  }) as unknown as typeof fetch
  return { fn, calls, refuse: (v: boolean) => (refuse = v) }
}

const sign = (body: string) => 'sha256=' + createHmac('sha256', WA.appSecret).update(body).digest('hex')

const inbound = (from: string, text: string, wamid = 'wamid.in1') =>
  JSON.stringify({
    object: 'whatsapp_business_account',
    entry: [{ changes: [{ field: 'messages', value: { contacts: [{ wa_id: from, profile: { name: 'Meena' } }], messages: [{ id: wamid, from, timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: text } }] } }] }],
  })

describe('WhatsApp', () => {
  let t: Awaited<ReturnType<typeof boot>>
  const meta = fakeMeta()
  beforeAll(async () => {
    t = await boot({ wa: WA }, { fetch: meta.fn })
  })
  afterAll(() => t.close())

  const hook = (body: string, signature = sign(body), ip = '157.240.1.1') =>
    t.app.inject({ method: 'POST', url: '/api/whatsapp/webhook', payload: body, remoteAddress: ip, headers: { 'content-type': 'application/json', 'x-hub-signature-256': signature } })

  it('sends the login code through the authentication template', async () => {
    const d = t.device()
    const r = await d.post('/api/auth/code/request', { phone: DEMO_CUSTOMER, purpose: 'customer' })
    expect(r.body.via).toBe('whatsapp')
    const call = meta.calls.at(-1)!
    expect(call.url).toBe('https://graph.facebook.com/v23.0/111/messages')
    expect(call.body.to).toBe('919876543210')
    expect(call.body.template.name).toBe('login_code')
    const code = call.body.template.components[0].parameters[0].text
    expect(code).toMatch(/^\d{4}$/)
    expect(call.body.template.components[1].parameters[0].text).toBe(code)
    expect((await d.post('/api/auth/code/verify', { phone: DEMO_CUSTOMER, purpose: 'customer', code })).status).toBe(200)
  })

  it('falls back to staff when Meta refuses', async () => {
    meta.refuse(true)
    const r = await t.device().post('/api/auth/code/request', { phone: '+91 98765 43210', purpose: 'customer' })
    meta.refuse(false)
    expect(r.body.via).toBe('staff')
  })

  it('answers Meta’s verify check only with the right token', async () => {
    const ok = await t.app.inject({ method: 'GET', url: '/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=42', remoteAddress: '157.240.1.1' })
    expect(ok.statusCode).toBe(200)
    expect(ok.body).toBe('42')
    const no = await t.app.inject({ method: 'GET', url: '/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=nope&hub.challenge=42', remoteAddress: '157.240.1.1' })
    expect(no.statusCode).toBe(403)
  })

  it('keeps the rest of the server LAN-only', async () => {
    const r = await t.app.inject({ method: 'GET', url: '/api/me', remoteAddress: '157.240.1.1' })
    expect(r.statusCode).toBe(403)
  })

  it('rejects an unsigned or wrongly signed webhook', async () => {
    const body = inbound('919876543210', 'hi')
    expect((await hook(body, 'sha256=00')).statusCode).toBe(401)
    expect((await hook(body, '')).statusCode).toBe(401)
  })

  it('stores incoming messages and opens the 24-hour reply window', async () => {
    const a = await t.admin()
    expect((await a.post('/api/admin/whatsapp/send', { phone: '9123456780', text: 'hello' })).body.error).toBe('window_closed')
    expect((await hook(inbound('919123456780', 'Is 14 Feb free?'))).statusCode).toBe(200)
    const list = await a.get('/api/admin/whatsapp')
    expect(list.body.enabled).toBe(true)
    expect(list.body.messages.find((m: any) => m.phone === '9123456780')).toMatchObject({ direction: 'in', body: 'Is 14 Feb free?', name: 'Meena' })
    const sent = await a.post('/api/admin/whatsapp/send', { phone: '9123456780', text: 'Yes, it is free.' })
    expect(sent.status).toBe(200)
    expect(meta.calls.at(-1)!.body).toMatchObject({ type: 'text', to: '919123456780', text: { body: 'Yes, it is free.' } })
    const thread = await a.get('/api/admin/whatsapp/9123456780')
    expect(thread.body.windowOpen).toBe(true)
    expect(thread.body.messages).toHaveLength(2)
  })

  it('updates delivery ticks from status webhooks', async () => {
    const a = await t.admin()
    const sent = await a.post('/api/admin/whatsapp/template', { phone: '9123456780', name: 'booking_confirmed', params: ['Meena', '14 Feb'] })
    expect(sent.status).toBe(200)
    const body = JSON.stringify({ entry: [{ changes: [{ value: { statuses: [{ id: sent.body.id, status: 'read', timestamp: '1764000000' }] } }] }] })
    expect((await hook(body)).statusCode).toBe(200)
    const thread = await a.get('/api/admin/whatsapp/9123456780')
    expect(thread.body.messages.find((m: any) => m.id === sent.body.id).status).toBe('read')
  })

  it('admin routes are admin-only', async () => {
    expect((await t.device().get('/api/admin/whatsapp')).status).toBe(403)
    expect((await t.device().post('/api/admin/whatsapp/send', { phone: '9123456780', text: 'x' })).status).toBe(403)
  })
})

describe('WhatsApp off', () => {
  it('codes stay with staff and admin sending says it is off', async () => {
    const t = await boot()
    const r = await t.device().post('/api/auth/code/request', { phone: DEMO_CUSTOMER, purpose: 'customer' })
    expect(r.body.via).toBe('staff')
    const a = await t.admin()
    expect((await a.get('/api/admin/whatsapp')).body.enabled).toBe(false)
    expect((await a.post('/api/admin/whatsapp/template', { phone: '9123456780', name: 'x' })).status).toBe(503)
    const hook = await t.app.inject({ method: 'GET', url: '/api/whatsapp/webhook', remoteAddress: '157.240.1.1' })
    expect(hook.statusCode).toBe(403)
    await t.close()
  })
})

describe('parseWebhook', () => {
  it('reads text, buttons and media, and ignores junk', () => {
    const out = parseWebhook({
      entry: [{ changes: [{ value: { messages: [
        { id: 'a', from: '919000000001', type: 'button', button: { text: 'Yes' } },
        { id: 'b', from: '919000000002', type: 'image', image: { caption: 'venue' } },
        { id: 'c', from: '919000000003', type: 'sticker' },
        { nonsense: true },
      ] } }] }, null],
    })
    expect(out.messages.map(m => m.text)).toEqual(['Yes', '[image] venue', '[sticker]'])
    expect(out.messages[0].phone).toBe('9000000001')
    expect(parseWebhook(undefined)).toEqual({ messages: [], statuses: [] })
  })
})
