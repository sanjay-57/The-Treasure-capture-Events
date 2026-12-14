import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { boot } from './helpers'

let t: Awaited<ReturnType<typeof boot>>
beforeEach(async () => {
  t = await boot()
})
afterEach(async () => {
  await t.close()
})

// Demo project Divya & Rahul: project code divya2rk, its gallery's own code demo4821, PIN 4821.
const wrong = (ip: string, code = 'divya2rk') => t.device(ip).post('/api/auth/gate', { code, pin: '0000' })

describe('L2: customer PIN limits', () => {
  it('a few wrong PINs on a shared Wi-Fi do not lock the right one out', async () => {
    for (let i = 0; i < 6; i++) expect((await wrong('192.168.1.50')).status).toBe(401)
    expect((await t.device('192.168.1.50').post('/api/auth/gate', { code: 'divya2rk', pin: '4821' })).status).toBe(200)
  })

  it('one address is stopped after 10 wrong PINs and is told how long; other phones still open', async () => {
    for (let i = 0; i < 10; i++) expect((await wrong('192.168.1.51')).status).toBe(401)
    const r = await t.device('192.168.1.51').post('/api/auth/gate', { code: 'divya2rk', pin: '4821' })
    expect(r.status).toBe(429)
    expect(r.body.error).toBe('locked')
    expect(r.body.retryAfter).toBeGreaterThan(0)
    expect(r.body.retryAfter).toBeLessThanOrEqual(15 * 60)
    expect(r.body.message).toMatch(/Try again in \d+ minutes?/)
    expect((await t.device('192.168.1.52').post('/api/auth/gate', { code: 'divya2rk', pin: '4821' })).status).toBe(200)
  })

  it('wrong PINs from many phones add up per PIN, across the project code and the gallery code', async () => {
    for (const ip of ['192.168.1.60', '192.168.1.61']) for (let i = 0; i < 10; i++) expect((await wrong(ip)).status).toBe(401)
    // The gallery's own code shares the project PIN, so it shares the count too.
    for (let i = 0; i < 10; i++) expect((await wrong('192.168.1.62', 'demo4821')).status).toBe(401)
    const r = await t.device('192.168.1.63').post('/api/auth/gate', { code: 'divya2rk', pin: '4821' })
    expect(r.status).toBe(429)
    expect(r.body.retryAfter).toBeGreaterThan(15 * 60)
  })
})

describe('P8: plan storage cap', () => {
  const PHONE = '+91 91111 33333'
  const jpeg = () => Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 0xff, 0xd9])
  function multipart() {
    const b = '----ttcboundary'
    const parts: Buffer[] = []
    for (const name of ['preview', 'thumb']) parts.push(Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="${name}"; filename="${name}.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`), jpeg(), Buffer.from('\r\n'))
    parts.push(Buffer.from(`--${b}--\r\n`))
    return { type: `multipart/form-data; boundary=${b}`, body: Buffer.concat(parts) }
  }

  it('uploads are refused over a cap admin set, and work again when it is cleared', async () => {
    const p = await t.withCode(PHONE, 'studio')
    const studioId = (await p.act('studio', 'signupStudio', { name: 'Cap Studio', ownerName: 'Ravi', phone: PHONE, city: 'Madurai', plan: 'm1' })).body.result as string
    const a = await t.admin()
    expect((await a.act('studio', 'markPaid', studioId, 'upi', '')).status).toBe(200)
    // Signed up without a logo: initials stand in.
    expect(t.ctx.docs.get('studios', studioId).logoUrl).toMatch(/^data:image\/svg\+xml/)
    const project = (await p.act('os', 'createProject', studioId, { name: 'Cap', type: 'Wedding', clientNames: 'Cap', greetName: 'Cap', phone: '9876500002' })).body.changes.find((c: any) => c.coll === 'projects').doc
    const eventId = project.galleryEventId as string
    const upload = (id: string) => {
      const form = multipart()
      return t.app.inject({ method: 'POST', url: `/api/upload/proof/${eventId}/${id}`, remoteAddress: '192.168.1.20', headers: { cookie: p.cookie, 'content-type': form.type }, payload: form.body })
    }

    // Only admin sets the cap.
    expect((await p.act('studio', 'updatePlan', 'm1', { storageGb: 1 })).status).toBe(403)
    expect((await a.act('studio', 'updatePlan', 'm1', { storageGb: 1 })).status).toBe(200)

    const first = await upload('pf_cap1')
    expect(first.statusCode).toBe(200)
    const { url, thumbUrl } = first.json()
    const proof = { id: 'pf_cap1', eventId, chapter: 'all', filename: 'DSC_1', ext: 'JPG', source: 'jpeg', w: 10, h: 10, bytes: 999_999_990, originalBytes: 1, url, thumbUrl, sort: 0 }
    expect((await p.act('studio', 'addProofs', eventId, [proof])).status).toBe(200)

    const full = await upload('pf_cap2')
    expect(full.statusCode).toBe(413)
    expect(full.json().error).toBe('storage_full')
    expect(full.json().message).toMatch(/^Storage full: .* of 1 GB used on your plan/)

    // Cleared (the browser sends a cleared field as the unset marker): unlimited again.
    expect((await a.act('studio', 'updatePlan', 'm1', { storageGb: { $u: 1 } })).status).toBe(200)
    expect(t.ctx.docs.all('plans').find(d => d.doc.key === 'm1')?.doc.storageGb).toBeUndefined()
    expect((await upload('pf_cap3')).statusCode).toBe(200)

    // A per-studio limit wins over the plan's, and only admin sets it.
    expect((await p.act('studio', 'updateStudio', studioId, { storageGb: 500 })).status).toBe(403)
    expect((await a.act('studio', 'updateStudio', studioId, { storageGb: 1 })).status).toBe(200)
    expect((await upload('pf_cap4')).statusCode).toBe(413)
    // 0 = no limit for this studio, even when the plan has one.
    expect((await a.act('studio', 'updatePlan', 'm1', { storageGb: 1 })).status).toBe(200)
    expect((await a.act('studio', 'updateStudio', studioId, { storageGb: 0 })).status).toBe(200)
    expect((await upload('pf_cap5')).statusCode).toBe(200)
    // Cleared: back to the plan's 1 GB.
    expect((await a.act('studio', 'updateStudio', studioId, { storageGb: { $u: 1 } })).status).toBe(200)
    expect(t.ctx.docs.get('studios', studioId).storageGb).toBeUndefined()
    expect((await upload('pf_cap6')).statusCode).toBe(413)
  })
})
