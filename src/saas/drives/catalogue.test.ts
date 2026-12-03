import { beforeEach, describe, expect, it, vi } from 'vitest'

const calls: { path: string; body?: any }[] = []
let fail = false
let server: any[] = []
vi.mock('../../api/mode', () => ({ isLan: () => true }))
vi.mock('../../api/client', () => ({
  api: async (path: string, init: { body?: any } = {}) => {
    calls.push({ path, body: init.body })
    if (fail) throw new Error('offline')
    if (!init.body) return path.includes('offset=0') ? server : []
    return {}
  },
}))
const idb: any[] = []
vi.mock('../blobs', () => ({
  idbDeleteWhere: async () => void idb.splice(0),
  idbPutMany: async (_: string, rows: any[]) => void idb.push(...rows),
}))

const { readStamp, serverSink, syncDrive, writeStamp } = await import('./catalogue')

const row = (i: number) => ({ id: `d1:a/${i}.jpg`, driveId: 'd1', path: `a/${i}.jpg`, filename: String(i), ext: 'jpg', kind: 'photo' as const, bytes: 1, modifiedAt: 't' })
const store = new Map<string, string>()
beforeEach(() => {
  calls.length = 0
  fail = false
  server = []
  idb.length = 0
  store.clear()
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) })
})

describe('catalogue on the server (D1)', () => {
  it('pushes scan rows in batches of 2000, removals before the rest', async () => {
    const sink = serverSink('d1')
    await sink.put(Array.from({ length: 2500 }, (_, i) => row(i)))
    expect(calls).toHaveLength(1)
    expect(calls[0].body.upsert).toHaveLength(2000)
    await sink.remove(['d1:old.jpg'])
    await sink.flush()
    expect(calls.map(c => [c.body.upsert.length, c.body.remove.length])).toEqual([[2000, 0], [0, 1], [500, 0]])
    expect(sink.failed).toBe(false)
  })
  it('a failed push marks the drive for a full resend instead of failing the scan', async () => {
    fail = true
    const sink = serverSink('d1')
    await sink.put([row(1)])
    await sink.flush()
    expect(sink.failed).toBe(true)
  })
  it('reads the rows back when this browser has none', async () => {
    server = [row(1), row(2)]
    const got = await syncDrive('d1', [], '2026-12-01')
    expect(got).toHaveLength(2)
    expect(idb).toHaveLength(2)
    expect(readStamp('d1')).toEqual({ at: '2026-12-01' })
    // Same scan as the server's: no second read.
    calls.length = 0
    await syncDrive('d1', got, '2026-12-01')
    expect(calls).toHaveLength(0)
  })
  it('sends a catalogue the server has never seen, and resends after a failed push', async () => {
    const local = [row(1)]
    expect(await syncDrive('d1', local, 'x')).toBe(local)
    expect(calls.at(-1)?.body).toMatchObject({ replaceAll: true, upsert: [row(1)] })
    calls.length = 0
    writeStamp('d1', { at: 'x', dirty: true })
    await syncDrive('d1', local, 'x')
    expect(calls).toHaveLength(1)
    expect(calls[0].body.replaceAll).toBe(true)
    expect(readStamp('d1').dirty).toBeUndefined()
  })
  it('keeps the local copy when the server cannot be reached', async () => {
    fail = true
    const local = [row(1)]
    expect(await syncDrive('d1', local, 'new')).toBe(local)
  })
})
