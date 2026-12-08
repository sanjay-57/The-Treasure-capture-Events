import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { enqueue, settled, startOutbox, useOutbox } from './outbox'
import { applyChanges } from './sync'

vi.mock('../lib/ui', () => ({ toast: vi.fn() }))

const me = { orderIds: [], gates: { projects: [], events: [] } }
let mode: 'offline' | 'ok' | 'refuse' = 'offline'
const sent: { action: string; args: unknown[] }[] = []
const replayed: unknown[][] = []

beforeAll(() => {
  vi.stubGlobal('fetch', async (url: string, init: { body: string }) => {
    if (mode === 'offline') throw new TypeError('Failed to fetch')
    if (url !== '/api/act') return { ok: false, status: 500, text: async () => '{}' }
    const body = JSON.parse(init.body)
    if (mode === 'refuse') return { ok: false, status: 403, text: async () => JSON.stringify({ error: 'forbidden' }) }
    sent.push(body)
    return { ok: true, status: 200, text: async () => JSON.stringify({ result: null, seq: 1, changes: [], me }) }
  })
  startOutbox(() => (...a: unknown[]) => void replayed.push(a))
})
afterEach(() => {
  mode = 'offline'
})

describe('outbox (L1: hearts tapped offline)', () => {
  it('keeps a heart while offline, shows it as not sent, and sends it once back online', async () => {
    enqueue('studio', 'togglePick', ['ev1', 'pf1', 'Anu', true], 'ev1')
    await vi.waitFor(() => expect(useOutbox.getState().offline).toBe(true))
    expect(useOutbox.getState().calls).toHaveLength(1)
    expect(sent).toHaveLength(0)
    // Submitting while offline must wait.
    expect(await settled('ev1')).toBe(false)

    mode = 'ok'
    expect(await settled('ev1')).toBe(true)
    expect(sent).toEqual([{ store: 'studio', action: 'togglePick', args: ['ev1', 'pf1', 'Anu', true] }])
    expect(useOutbox.getState().calls).toHaveLength(0)
    expect(useOutbox.getState().offline).toBe(false)
  })

  it('puts unsent taps back on top of fresh server data', async () => {
    enqueue('studio', 'setPickNote', ['ev2', 'pf2', 'crop tight'], 'ev2')
    await vi.waitFor(() => expect(useOutbox.getState().offline).toBe(true))
    replayed.length = 0
    applyChanges([{ coll: 'picks', id: 'ev2', doc: [] }])
    expect(replayed).toEqual([['ev2', 'pf2', 'crop tight']])
    mode = 'ok'
    expect(await settled('ev2')).toBe(true)
  })

  it('drops a tap the server refuses instead of retrying it for ever', async () => {
    mode = 'refuse'
    enqueue('studio', 'togglePick', ['ev3', 'pf3', undefined, true], 'ev3')
    await vi.waitFor(() => expect(useOutbox.getState().calls).toHaveLength(0))
    expect(sent.some(s => s.args[0] === 'ev3')).toBe(false)
  })
})
