import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { boot } from './helpers'

/** Stands in for the Firebase Admin SDK: token "ok:<phone>[:<age seconds>]" is valid, anything else is refused. */
const fakeCheck = async (idToken: string) => {
  const [tag, phone, age] = idToken.split(':')
  if (tag !== 'ok') throw new Error('bad signature')
  return { phone, authTime: Math.floor(Date.now() / 1000) - Number(age ?? 0) }
}
const tok = (phone: string, age = 0) => `ok:${phone}:${age}:padding-to-length`

describe('Firebase SMS sign-in', () => {
  let t: Awaited<ReturnType<typeof boot>>
  beforeAll(async () => {
    t = await boot({}, { phoneCheck: fakeCheck })
  })
  afterAll(() => t.close())

  it('signs a known studio in by its verified phone', async () => {
    const d = t.device()
    const r = await d.post('/api/auth/firebase', { idToken: tok('+919000011111'), purpose: 'studio' })
    expect(r.status).toBe(200)
    expect(r.body.studioId).toBeTruthy()
  })
  it('sends a new number on to sign-up', async () => {
    const r = await t.device().post('/api/auth/firebase', { idToken: tok('+919876500000'), purpose: 'studio' })
    expect(r.status).toBe(200)
    expect(r.body.studioId).toBeFalsy()
  })
  it('refuses bad, stale and foreign tokens', async () => {
    const d = t.device()
    expect((await d.post('/api/auth/firebase', { idToken: 'forged-token-forged-token', purpose: 'studio' })).status).toBe(401)
    expect((await d.post('/api/auth/firebase', { idToken: tok('+919000011111', 3600), purpose: 'studio' })).status).toBe(401)
    expect((await d.post('/api/auth/firebase', { idToken: tok('+15555550100'), purpose: 'studio' })).body.error).toBe('bad_phone')
    expect((await d.post('/api/auth/firebase', { idToken: tok('+919000011111'), purpose: 'customer' })).status).toBe(400)
  })
  it('says so when the server has no Firebase set up', async () => {
    const off = await boot()
    expect((await off.device().post('/api/auth/firebase', { idToken: tok('+919000011111'), purpose: 'studio' })).body.error).toBe('firebase_off')
    await off.close()
  })
})
