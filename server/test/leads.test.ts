import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { boot } from './helpers'

let t: Awaited<ReturnType<typeof boot>>
beforeEach(async () => {
  t = await boot()
})
afterEach(async () => {
  await t.close()
})

describe('captureLead (popup and Contact form)', () => {
  it('saves the Contact form details with the lead', async () => {
    const d = t.device('192.168.1.60')
    const r = await d.act('ttc', 'captureLead', 'Kavya', '+91 98765 43210', 'contact', { event: 'birthday', district: 'theni', date: '2027-02-14', message: 'Evening' })
    expect(r.status).toBe(200)
    const lead = t.ctx.docs.all('leads').map(r => r.doc).find(l => l.name === 'Kavya')
    expect(lead).toMatchObject({ contact: '+91 98765 43210', source: 'contact', event: 'birthday', district: 'theni', date: '2027-02-14', message: 'Evening' })
  })
  it('refuses a number that is not a mobile, and fields the form does not have', async () => {
    const d = t.device('192.168.1.61')
    expect((await d.act('ttc', 'captureLead', 'X', '12345', 'popup')).status).toBe(403)
    expect((await d.act('ttc', 'captureLead', 'X', '9876543210', 'contact', { event: 'nope' })).status).toBe(403)
    expect((await d.act('ttc', 'captureLead', 'X', '9876543210', 'contact', { status: 'CONFIRMED' })).status).toBe(403)
    expect((await d.act('ttc', 'captureLead', 'X', '9876543210', 'contact', { message: 'x'.repeat(801) })).status).toBe(403)
    expect((await d.act('ttc', 'captureLead', 'Popup', '+91 98765 43210')).status).toBe(200)
  })
})
