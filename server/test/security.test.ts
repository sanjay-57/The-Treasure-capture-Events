import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { EMPTY_DRAFT } from '../../src/lib/store'
import { STORES } from '../src/engine/stores'
import { boot } from './helpers'

/** The holes found by the workflow audit of 3 Dec 2026 (docs/workflow-audit-dec-2026.md §1.1). */

let t: Awaited<ReturnType<typeof boot>>
beforeEach(async () => {
  t = await boot()
})
afterEach(async () => {
  await t.close()
})

const draft = (over: Record<string, unknown> = {}) => {
  const st = STORES.ttc.getState()
  STORES.ttc.setState({ draft: { ...EMPTY_DRAFT } })
  st.updateDraft({ district: 'madurai', eventType: 'wedding', venueType: 'mahal', venueName: 'Hall', venueAddress: 'Madurai', distanceKm: 5, date: '2027-01-20', time: '07:00', name: 'Test Couple', contact: '9000055555' })
  return { ...structuredClone(STORES.ttc.getState().draft), ...over }
}

async function paidStudio(phone: string, name: string, pay = true) {
  const p = await t.withCode(phone, 'studio')
  const r = await p.act('studio', 'signupStudio', { name, ownerName: 'Owner', phone, city: 'Madurai', logoUrl: 'data:image/png;base64,AA', plan: 'm1' })
  const studioId = r.body.result as string
  if (pay) expect((await (await t.admin()).act('studio', 'markPaid', studioId, 'upi', '')).status).toBe(200)
  return { p, studioId }
}

describe('S1/S3: customer links and the PIN', () => {
  it("a project's gallery code does not open without the project PIN", async () => {
    const { p, studioId } = await paidStudio('+91 91111 22222', 'Lens Two')
    const project = (await p.act('os', 'createProject', studioId, { name: 'Anu & Vel', type: 'Wedding', clientNames: 'Anu & Vel', greetName: 'Anu', phone: '9876500000' })).body.changes.find((c: any) => c.coll === 'projects').doc
    const galleryCode = t.ctx.docs.get('events', project.galleryEventId)!.code
    const cust = t.device('192.168.1.40')
    const pre = (await cust.get(`/api/gate/${project.code}`)).body.changes
    const ev = pre.find((c: any) => c.coll === 'events').doc
    expect(ev.code).toBe('')
    expect(ev.pin).toBe('••••')
    expect((await cust.post('/api/auth/gate', { code: galleryCode })).status).toBe(401)
    expect((await cust.post('/api/auth/gate', { code: galleryCode, pin: project.pin })).status).toBe(200)
  })
  it('the legacy gallery link of a project needs the project PIN, not its old one', async () => {
    const cust = t.device('192.168.1.41')
    expect((await cust.post('/api/auth/gate', { code: 'demo4821', pin: '2026' })).status).toBe(401)
    expect((await cust.post('/api/auth/gate', { code: 'demo4821', pin: '4821' })).status).toBe(200)
  })
  it('nothing private before the PIN', async () => {
    const pre = (await t.device().get('/api/gate/divya2rk')).body.changes
    const proj = pre.find((c: any) => c.coll === 'projects').doc
    const ev = pre.find((c: any) => c.coll === 'events').doc
    expect(proj.phone).toBe('')
    expect(proj.whatsappGroup).toBeUndefined()
    expect(proj.milestones).toEqual([])
    expect(proj.events.every((e: any) => !e.venue && !e.time && !e.mapsUrl)).toBe(true)
    expect(proj.moodboard.notes).toBe('')
    expect(Object.keys(proj.poses?.picks ?? {})).toHaveLength(0)
    expect(ev.clientPhone).toBe('')
    expect(ev.code).toBe('')
    expect(pre.some((c: any) => c.coll === 'settings')).toBe(false)
  })
})

describe('S2: one studio cannot borrow another studio’s gallery', () => {
  it('refuses a galleryEventId from another studio', async () => {
    const { p, studioId } = await paidStudio('+91 91111 33333', 'Pixel')
    const project = (await p.act('os', 'createProject', studioId, { name: 'Mine', type: 'Wedding', clientNames: 'Mine', greetName: 'M', phone: '9876500002' })).body.changes.find((c: any) => c.coll === 'projects').doc
    expect((await p.act('os', 'updateProject', project.id, { galleryEventId: 'ev_sharma' })).status).toBe(403)
    // Its own gallery is fine.
    expect((await p.act('os', 'updateProject', project.id, { galleryEventId: project.galleryEventId })).status).toBe(200)
  })
})

describe('S4: unpaid or lapsed studios', () => {
  it('an unpaid studio cannot create work, but can still edit its profile', async () => {
    const { p, studioId } = await paidStudio('+91 91111 44444', 'Unpaid', false)
    expect((await p.act('os', 'createProject', studioId, { name: 'X', type: 'Wedding', clientNames: 'X', greetName: 'X', phone: '9876500003' })).status).toBe(403)
    expect((await p.act('studio', 'createEvent', studioId, { title: 'X', date: '2027-01-01', clientNames: 'X', clientPhone: '9876500003' })).status).toBe(403)
    expect((await p.act('studio', 'updateStudio', studioId, { accent: '#123456' })).status).toBe(200)
  })
  it("a studio past its grace days: links close and customers can't pick", async () => {
    const cust = t.device('192.168.1.42')
    expect((await cust.post('/api/auth/gate', { code: 'divya2rk', pin: '4821' })).status).toBe(200)
    const a = await t.admin()
    const sub = t.ctx.docs.get('studios', 'st_lens')!.sub
    expect((await a.act('studio', 'updateStudio', 'st_lens', { sub: { ...sub, endsAt: '2020-01-01T00:00:00.000Z' } })).status).toBe(200)
    expect((await cust.act('studio', 'togglePick', 'ev_sharma', 'x', 'Divya')).status).toBe(403)
    expect((await t.device('192.168.1.43').post('/api/auth/gate', { code: 'divya2rk', pin: '4821' })).status).toBe(403)
    expect((await cust.get('/api/sync')).body.snapshot.proofs ?? []).toHaveLength(0)
  })
  it('a regenerated PIN shuts out devices let in with the old one, by either code', async () => {
    const byProject = t.device('192.168.1.44')
    const byGallery = t.device('192.168.1.45')
    expect((await byProject.post('/api/auth/gate', { code: 'divya2rk', pin: '4821' })).status).toBe(200)
    expect((await byGallery.post('/api/auth/gate', { code: 'demo4821', pin: '4821' })).status).toBe(200)
    expect((await byProject.act('studio', 'togglePick', 'ev_sharma', 'x', 'Divya')).status).not.toBe(403)
    const a = await t.admin()
    expect((await a.act('os', 'regeneratePin', 'pj_divya')).status).toBe(200)
    const pin = t.ctx.docs.get('projects', 'pj_divya')!.pin as string
    for (const d of [byProject, byGallery]) {
      expect((await d.get('/api/me')).body.gates).toEqual({ projects: [], events: [] })
      expect((await d.act('studio', 'togglePick', 'ev_sharma', 'x', 'Divya')).status).toBe(403)
      expect((await d.get('/api/sync')).body.snapshot.proofs ?? []).toHaveLength(0)
    }
    // The new PIN lets them back in; the fingerprint never reaches the browser.
    const back = await byProject.post('/api/auth/gate', { code: 'divya2rk', pin })
    expect(back.status).toBe(200)
    expect(back.body.me.gates).toEqual({ projects: ['pj_divya'], events: [] })
  })
  it("a cancelled project's links close; un-cancelling opens them again", async () => {
    const cust = t.device('192.168.1.46')
    expect((await cust.post('/api/auth/gate', { code: 'divya2rk', pin: '4821' })).status).toBe(200)
    const a = await t.admin()
    expect((await a.act('os', 'setProjectStatus', 'pj_divya', 'cancelled')).status).toBe(200)
    expect((await cust.act('studio', 'togglePick', 'ev_sharma', 'x', 'Divya')).status).toBe(403)
    expect((await cust.get('/api/sync')).body.snapshot.proofs ?? []).toHaveLength(0)
    const late = t.device('192.168.1.47')
    expect((await late.post('/api/auth/gate', { code: 'divya2rk', pin: '4821' })).body.error).toBe('paused')
    expect((await late.post('/api/auth/gate', { code: 'demo4821', pin: '4821' })).body.error).toBe('paused')
    expect((await late.get('/api/gate/divya2rk')).body.changes.some((c: { coll: string }) => c.coll === 'proofs')).toBe(false)
    expect((await a.act('os', 'setProjectStatus', 'pj_divya', 'post_production')).status).toBe(200)
    expect((await cust.get('/api/sync')).body.snapshot.proofs?.length).toBeGreaterThan(0)
  })
})

describe('S5: customer actions follow the order stage', () => {
  it('refuses out-of-stage and malformed calls', async () => {
    const c = await t.withCode('+91 98765 43210', 'customer') // TTC-2026-0142 at SELECT_PHOTOS
    expect((await c.act('ttc', 'submitReview', 'TTC-2026-0142', 99, 'x')).status).toBe(403)
    expect((await c.act('ttc', 'submitReview', 'TTC-2026-0142', 5, 'Lovely')).status).toBe(200)
    expect((await c.act('ttc', 'saveAlbum', 'TTC-2026-0142', { sheets: 9999 })).status).toBe(403)
    expect((await c.act('ttc', 'submitSelection', 'TTC-2026-0142')).status).toBe(200)
    // Locked after submit.
    expect((await c.act('ttc', 'toggleSelection', 'TTC-2026-0142', 't_bride_silk')).status).toBe(403)
    // A fresh enquiry cannot submit a selection.
    const d = t.device('192.168.1.44')
    const id = (await d.act('ttc', 'submitEnquiry', draft())).body.result
    expect((await d.act('ttc', 'submitSelection', id)).status).toBe(403)
  })
  it('the crew shot list is built on the server', async () => {
    const a = await t.admin()
    await a.act('ttc', 'sendPoses', 'TTC-2026-0156', ['wed-family', 'pub-portrait'], ['hindu'])
    const c = await t.withCode('+91 99401 22110', 'customer')
    const ids = t.ctx.docs.get('orders', 'TTC-2026-0156')!.poses.ids as string[]
    expect((await c.act('ttc', 'ratePose', 'TTC-2026-0156', ids[0], 'yes')).status).toBe(200)
    expect((await c.act('ttc', 'ratePose', 'TTC-2026-0156', 'not-a-pose', 'yes')).status).toBe(403)
    const r = await c.act('ttc', 'submitPoses', 'TTC-2026-0156', ['Call 555 for a prize'])
    expect(r.status).toBe(200)
    const outbox = (await a.get('/api/sync')).body.snapshot.outbox.map((x: any) => x.doc.body).join('\n')
    expect(outbox).not.toContain('prize')
  })
  it("the studio's own poses: admin adds them, they reach the client and the shot list", async () => {
    const a = await t.admin()
    const c = await t.withCode('+91 99401 22110', 'customer') // owns TTC-2026-0156 (puberty)
    const pose = { id: 'my-test1', title: { en: 'On the temple steps', ta: 'கோயில் படிகளில்' }, events: ['puberty'], steps: [{ who: 'you', text: { en: 'Sit on the top step.', ta: 'மேல் படியில் அமருங்கள்.' } }], image: '/media/files/f-pose1.jpg' }
    // Only the studio adds to the library.
    expect((await c.act('ttc', 'savePose', pose)).status).toBe(403)
    expect((await a.act('ttc', 'savePose', pose)).status).toBe(200)
    expect((await a.act('ttc', 'sendPoses', 'TTC-2026-0156', ['my-test1', 'pub-portrait'], [])).status).toBe(200)
    expect((await c.act('ttc', 'ratePose', 'TTC-2026-0156', 'my-test1', 'yes')).status).toBe(200)
    expect((await c.act('ttc', 'submitPoses', 'TTC-2026-0156', [])).status).toBe(200)
    const outbox = (await a.get('/api/sync')).body.snapshot.outbox.map((x: any) => x.doc.body).join('\n')
    expect(outbox).toContain('On the temple steps')
    // The client sees it through the site content.
    expect((await c.get('/api/sync')).body.snapshot.cms[0].doc.poses[0].id).toBe('my-test1')
  })
  it('reference photos: own uploads only, removable only by who may', async () => {
    const c = await t.withCode('+91 99401 22110', 'customer') // owns TTC-2026-0156
    const ref = (over: Record<string, unknown> = {}) => ({ id: 'pr1', src: '/media/files/f-abc.jpg', thumb: '/media/files/f-abd.jpg', name: 'IMG_0001.HEIC', w: 1536, h: 2048, by: 'client', at: '2026-12-03T10:00:00.000Z', ...over })
    expect((await c.act('ttc', 'addPoseRef', 'TTC-2026-0156', ref())).status).toBe(200)
    // Outside links, other formats, or claiming to be the studio are refused.
    expect((await c.act('ttc', 'addPoseRef', 'TTC-2026-0156', ref({ id: 'pr2', src: 'https://evil.example/x.jpg' }))).status).toBe(403)
    expect((await c.act('ttc', 'addPoseRef', 'TTC-2026-0156', ref({ id: 'pr3', src: '/media/files/f-abc.svg' }))).status).toBe(403)
    expect((await c.act('ttc', 'addPoseRef', 'TTC-2026-0156', ref({ id: 'pr4', by: 'admin' }))).status).toBe(403)
    // Not their order.
    expect((await c.act('ttc', 'addPoseRef', 'TTC-2026-0142', ref({ id: 'pr5' }))).status).toBe(403)
    // The studio's own photo stays; the client's own one goes.
    const a = await t.admin()
    expect((await a.act('ttc', 'addPoseRef', 'TTC-2026-0156', ref({ id: 'pr6', by: 'admin' }))).status).toBe(200)
    expect((await c.act('ttc', 'removePoseRef', 'TTC-2026-0156', 'pr6')).status).toBe(403)
    expect((await c.act('ttc', 'removePoseRef', 'TTC-2026-0156', 'pr1')).status).toBe(200)
    expect(t.ctx.docs.get('orders', 'TTC-2026-0156')!.poseRefs.map((r: any) => r.id)).toEqual(['pr6'])
  })
})

describe('S8: enquiries are checked', () => {
  it('refuses contact-only events, far venues and dates inside the lead time; tidies the phone', async () => {
    const d = t.device('192.168.1.45')
    expect((await d.act('ttc', 'submitEnquiry', draft({ eventType: 'babyshoot' }))).status).toBe(403)
    expect((await d.act('ttc', 'submitEnquiry', draft({ distanceKm: 5000 }))).status).toBe(403)
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)
    expect((await d.act('ttc', 'submitEnquiry', draft({ date: tomorrow }))).status).toBe(403)
    const r = await d.act('ttc', 'submitEnquiry', draft({ contact: '09000055555' }))
    expect(r.status).toBe(200)
    expect(r.body.changes.find((c: any) => c.coll === 'orders').doc.client.contact).toBe('+91 90000 55555')
  })
})

describe('S6/S7: admin accounts and reset', () => {
  it('a disabled admin loses access at once; turning them back on restores it', async () => {
    const a = await t.admin()
    const { id } = (await a.post('/api/admin/admins', { name: 'helper', password: 'helper-pass-1' })).body
    const h = t.device('192.168.1.46')
    expect((await h.post('/api/auth/admin/login', { name: 'helper', password: 'helper-pass-1' })).status).toBe(200)
    expect((await h.get('/api/admin/audit')).status).toBe(200)
    await a.post(`/api/admin/admins/${id}/disable`)
    expect((await h.get('/api/admin/audit')).status).toBe(403)
    expect((await h.act('ttc', 'setStatus', 'TTC-2026-0160', 'TEAM_MEETING')).status).toBe(403)
    await a.post(`/api/admin/admins/${id}/enable`)
    expect((await h.get('/api/admin/audit')).status).toBe(200)
  })
  it('reset needs the typed confirmation', async () => {
    const a = await t.admin()
    expect((await a.post('/api/admin/reset', { mode: 'demo' })).status).toBe(400)
    expect((await a.post('/api/admin/reset', { mode: 'demo', confirm: 'RESET' })).status).toBe(200)
  })
})
