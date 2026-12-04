import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { boot } from './helpers'

/** Drive catalogue on the server (docs/workflow-audit-dec-2026.md D1, Phase 4). */

let t: Awaited<ReturnType<typeof boot>>
beforeEach(async () => {
  t = await boot()
})
afterEach(async () => {
  await t.close()
})

async function studioWithDrive(phone: string, name: string) {
  const p = await t.withCode(phone, 'studio')
  const studioId = (await p.act('studio', 'signupStudio', { name, ownerName: 'Owner', phone, city: 'Madurai', logoUrl: 'data:image/png;base64,AA', plan: 'm1' })).body.result as string
  expect((await (await t.admin()).act('studio', 'markPaid', studioId, 'upi', '')).status).toBe(200)
  const r = await p.act('studio', 'addDrive', { studioId, label: `${name} A`, markerId: `m-${studioId}`, kept: 'Shelf', notes: '', usedBytes: 0, fileCount: 0, photoCount: 0, videoCount: 0, rawCount: 0, status: 'ok' })
  expect(r.status).toBe(200)
  const driveId = r.body.changes.find((c: any) => c.coll === 'drives').doc.id as string
  return { p, studioId, driveId }
}

const row = (driveId: string, path: string, extra: Record<string, unknown> = {}) => {
  const name = path.slice(path.lastIndexOf('/') + 1)
  const i = name.lastIndexOf('.')
  const ext = name.slice(i + 1)
  const kind = /nef|cr3/i.test(ext) ? 'raw' : /mp4|mov/i.test(ext) ? 'video' : /jpe?g/i.test(ext) ? 'photo' : 'other'
  const parts = path.split('/')
  const folder = parts.length < 2 ? undefined : /^\d{4}$/.test(parts[0]) && parts.length >= 3 ? `${parts[0]}/${parts[1]}` : parts[0]
  return { id: `${driveId}:${path}`, driveId, path, filename: name.slice(0, i), ext, kind, bytes: 100, modifiedAt: '2026-02-01T10:00:00.000Z', folder, ...extra }
}

describe('drive catalogue', () => {
  it('uploads in batches, reads back, counts, removes and replaces', async () => {
    const { p, driveId } = await studioWithDrive('+91 92222 11111', 'Frame')
    const first = Array.from({ length: 2000 }, (_, i) => row(driveId, `2026/Sharma wedding/RAW/DSC_${i}.NEF`))
    expect((await p.post(`/api/drives/${driveId}/assets`, { upsert: first })).status).toBe(200)
    expect((await p.post(`/api/drives/${driveId}/assets`, { upsert: [row(driveId, '2026/Sharma wedding/Video/C001.MP4', { bytes: 500 })] })).status).toBe(200)
    // More than 2000 in one call is refused: the browser batches.
    expect((await p.post(`/api/drives/${driveId}/assets`, { upsert: [...first, row(driveId, 'x.jpg')] })).status).toBe(400)

    const back = (await p.get(`/api/drives/${driveId}/assets?limit=1500`)).body as any[]
    expect(back).toHaveLength(1500)
    const rest = (await p.get(`/api/drives/${driveId}/assets?limit=1500&offset=1500`)).body as any[]
    expect(rest).toHaveLength(501)
    expect(new Set([...back, ...rest].map(a => a.id)).size).toBe(2001)
    expect(rest.at(-1)).toMatchObject({ path: '2026/Sharma wedding/Video/C001.MP4', bytes: 500 })
    expect((await p.get('/api/drives/catalogue')).body).toEqual({ [driveId]: 2001 })

    expect((await p.post(`/api/drives/${driveId}/assets`, { remove: [`${driveId}:2026/Sharma wedding/RAW/DSC_0.NEF`] })).status).toBe(200)
    expect((await p.get('/api/drives/catalogue')).body).toEqual({ [driveId]: 2000 })
    expect((await p.post(`/api/drives/${driveId}/assets`, { replaceAll: true, upsert: [row(driveId, 'a/1.jpg')] })).status).toBe(200)
    expect((await p.get(`/api/drives/${driveId}/assets`)).body).toHaveLength(1)
  })

  it('searches with filters, sorted before paging, and totals event folders per drive', async () => {
    const { p, driveId } = await studioWithDrive('+91 92222 22222', 'Lens Search')
    const rows = [
      row(driveId, '2026/Sharma wedding/RAW/DSC_10.NEF', { camera: 'Canon EOS R5', takenAt: '2026-01-10T05:00:00.000Z' }),
      row(driveId, '2026/Sharma wedding/RAW/DSC_2.NEF', { takenAt: '2026-01-11T05:00:00.000Z' }),
      row(driveId, '2026/Sharma wedding/RAW/DSC_2.xmp'),
      row(driveId, '2026/Sharma wedding/Video/C001.MP4', { bytes: 500 }),
      row(driveId, 'Anu/IMG_1.jpg'),
    ]
    await p.post(`/api/drives/${driveId}/assets`, { upsert: rows })
    const s = async (qs: string) => (await p.get(`/api/assets/search?${qs}`)).body as { rows: any[]; total: number }
    expect((await s('q=dsc_')).total).toBe(3)
    expect((await s('kind=raw')).total).toBe(2)
    expect((await s('folder=video')).total).toBe(1)
    expect((await s('camera=eos')).rows[0].filename).toBe('DSC_10')
    expect((await s('from=2026-01-11&to=2026-01-31')).total).toBe(1)
    const paged = await s('q=dsc&limit=1&offset=1')
    expect(paged.total).toBe(3)
    expect(paged.rows.map(r => r.path)).toEqual(['2026/Sharma wedding/RAW/DSC_2.NEF'])

    const folders = (await p.get('/api/assets/folders')).body as any[]
    const sharma = folders.find(f => f.folder === '2026/Sharma wedding')
    expect(sharma).toMatchObject({ driveId, files: 4, media: 3, bytes: 800, from: '2026-01-10T05:00:00.000Z' })
    expect(folders.find(f => f.folder === 'Anu')).toMatchObject({ files: 1, media: 1 })
  })

  it("one studio can't read, write, overwrite or search another studio's catalogue", async () => {
    const a = await studioWithDrive('+91 92222 33333', 'Studio One')
    const b = await studioWithDrive('+91 92222 44444', 'Studio Two')
    await a.p.post(`/api/drives/${a.driveId}/assets`, { upsert: [row(a.driveId, 'Secret/IMG_1.jpg')] })

    expect((await b.p.get(`/api/drives/${a.driveId}/assets`)).status).toBe(403)
    expect((await b.p.post(`/api/drives/${a.driveId}/assets`, { upsert: [row(a.driveId, 'x.jpg')] })).status).toBe(403)
    expect((await b.p.post(`/api/drives/${a.driveId}/assets`, { replaceAll: true })).status).toBe(403)
    // Its own drive, but someone else's row id: refused, and A's row is untouched.
    expect((await b.p.post(`/api/drives/${b.driveId}/assets`, { upsert: [{ ...row(b.driveId, 'Secret/IMG_1.jpg'), id: `${a.driveId}:Secret/IMG_1.jpg` }] })).status).toBe(400)
    await b.p.post(`/api/drives/${b.driveId}/assets`, { remove: [`${a.driveId}:Secret/IMG_1.jpg`] })
    expect((await a.p.get(`/api/drives/${a.driveId}/assets`)).body).toHaveLength(1)

    expect((await b.p.get('/api/assets/search?q=secret')).body.total).toBe(0)
    expect((await b.p.get('/api/drives/catalogue')).body).toEqual({})
    expect((await b.p.get('/api/assets/folders')).body).toEqual([])
    // A studio can't ask for another studio by id; admin can.
    expect((await b.p.get(`/api/assets/search?q=secret&studioId=${a.studioId}`)).body.total).toBe(0)
    expect((await (await t.admin()).get(`/api/assets/search?q=secret&studioId=${a.studioId}`)).body.total).toBe(1)
    // Signed out: nothing.
    expect((await t.device('192.168.1.60').get(`/api/drives/${a.driveId}/assets`)).status).toBe(403)
    expect((await t.device('192.168.1.61').get('/api/assets/search?q=secret')).status).toBe(403)
  })

  it('groups duplicates on the server, paged, and keeps them inside the studio', async () => {
    const a = await studioWithDrive('+91 92222 66666', 'Dupes One')
    const second = async (label: string) => {
      const r = await a.p.act('studio', 'addDrive', { studioId: a.studioId, label, markerId: `m-${label}`, kept: '', notes: '', usedBytes: 0, fileCount: 0, photoCount: 0, videoCount: 0, rawCount: 0, status: 'ok' })
      return r.body.changes.find((c: any) => c.coll === 'drives').doc.id as string
    }
    const backup = await second('Backup')
    const old = await second('Old')
    expect((await a.p.act('studio', 'updateDrive', old, { status: 'retired' })).status).toBe(200)
    await a.p.post(`/api/drives/${a.driveId}/assets`, {
      upsert: [
        row(a.driveId, 'W/DSC_1.NEF', { fingerprint: 'f-big', bytes: 900 }),
        row(a.driveId, 'W/DSC_2.NEF', { fingerprint: 'f-small', bytes: 150 }),
        row(a.driveId, 'W/DSC_3.NEF', { fingerprint: 'f-only' }),
        row(a.driveId, 'W/IMG_9.jpg', { bytes: 300 }),
        row(a.driveId, 'W/notes.xmp', { bytes: 5 }),
      ],
    })
    await a.p.post(`/api/drives/${backup}/assets`, {
      upsert: [row(backup, 'Copy/DSC_1.NEF', { fingerprint: 'f-big', bytes: 900 }), row(backup, 'Copy/X.NEF', { fingerprint: 'f-small', bytes: 150 }), row(backup, 'Copy/img_9.JPG', { bytes: 300 }), row(backup, 'Copy/notes.xmp', { bytes: 5 })],
    })
    // Only on a retired drive: not a backup, and its own pairs don't involve this drive.
    await a.p.post(`/api/drives/${old}/assets`, { upsert: [row(old, 'DSC_3.NEF', { fingerprint: 'f-only' }), row(old, 'a.jpg', { fingerprint: 'f-elsewhere' }), row(old, 'b.jpg', { fingerprint: 'f-elsewhere' })] })

    const d = async (driveId: string, qs = '', who = a.p) => (await who.get(`/api/drives/${driveId}/duplicates${qs}`)).body
    const all = await d(a.driveId)
    expect(all.total).toBe(4)
    // Most bytes first; sidecars (kind other) are never grouped; name + size groups ignore case.
    expect(all.rows.map((g: any) => [g.key, g.by, g.count])).toEqual([
      ['f:f-big', 'fingerprint', 2],
      ['n:img_9.jpg:300', 'name', 2],
      ['f:f-small', 'fingerprint', 2],
      ['f:f-only', 'fingerprint', 2],
    ])
    expect(all.rows[0].rows.map((r: any) => r.driveId)).toEqual([a.driveId, backup])
    // f-only has a copy on the retired drive only; IMG_9 has no fingerprint.
    expect(all).toMatchObject({ onlyHere: 1, unprinted: 1 })
    const page = await d(a.driveId, '?limit=2&offset=2')
    expect(page.total).toBe(4)
    expect(page.rows.map((g: any) => g.key)).toEqual(['f:f-small', 'f:f-only'])
    expect((await d(old)).rows.map((g: any) => g.key)).toEqual(['f:f-elsewhere', 'f:f-only'])

    // Another studio with the same fingerprints sees only its own rows, and can't ask for A's drive.
    const b = await studioWithDrive('+91 92222 77777', 'Dupes Two')
    await b.p.post(`/api/drives/${b.driveId}/assets`, { upsert: [row(b.driveId, 'Mine/DSC_1.NEF', { fingerprint: 'f-big', bytes: 900 })] })
    expect(await d(b.driveId, '', b.p)).toEqual({ rows: [], total: 0, onlyHere: 1, unprinted: 0 })
    expect((await b.p.get(`/api/drives/${a.driveId}/duplicates`)).status).toBe(403)
    expect((await d(a.driveId)).rows[0].rows).toHaveLength(2)
    expect((await t.device('192.168.1.62').get(`/api/drives/${a.driveId}/duplicates`)).status).toBe(403)
    expect((await (await t.admin()).get(`/api/drives/${a.driveId}/duplicates`)).body.total).toBe(4)
  })

  it('deleting a drive deletes its rows', async () => {
    const { p, driveId } = await studioWithDrive('+91 92222 55555', 'Gone')
    await p.post(`/api/drives/${driveId}/assets`, { upsert: [row(driveId, 'a/1.jpg')] })
    expect((await p.act('studio', 'removeDrive', driveId)).status).toBe(200)
    expect(t.ctx.db.prepare('SELECT count(*) AS n FROM assets WHERE drive_id = ?').get(driveId)).toEqual({ n: 0 })
  })
})
