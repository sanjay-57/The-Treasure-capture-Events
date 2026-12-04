import { beforeAll, describe, expect, it, vi } from 'vitest'
import { useStore } from '../lib/store'
import { bindRemote } from './remote'
import { saved } from './saved'

/** C6: screens wait for the server before "Saved" or moving on. */

let status = 200
const me = { orderIds: [], gates: { projects: [], events: [] }, customer: '9876543210' }

beforeAll(() => {
  vi.stubGlobal('fetch', async () => ({
    ok: status === 200,
    status,
    text: async () => JSON.stringify(status === 200 ? { result: null, seq: 1, changes: [], me } : { error: 'forbidden', message: 'Not allowed' }),
  }))
  bindRemote()
})

describe('saved()', () => {
  it('is true when the server accepts the action', async () => {
    status = 200
    const o = useStore.getState().orders[0]
    expect(await saved(useStore.getState().submitReview(o.id, 5, 'Lovely'))).toBe(true)
  })
  it('is false when the server refuses it', async () => {
    status = 403
    const o = useStore.getState().orders[0]
    expect(await saved(useStore.getState().submitReview(o.id, 5, 'Lovely'))).toBe(false)
  })
  it('counts a plain (mock mode) return as saved', async () => {
    expect(await saved(undefined)).toBe(true)
  })
})
