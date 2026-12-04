import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { scopeOf, type Ctx } from '../context'
import { bad, forbid } from '../util'

const Asset = z
  .object({ id: z.string().min(1).max(2000), driveId: z.string(), path: z.string().min(1).max(1900), filename: z.string().max(400), kind: z.string().max(10), fingerprint: z.string().max(80).optional() })
  .passthrough()

/** LIKE pattern for "contains", with % and _ taken literally. */
const contains = (s: string) => `%${s.replace(/[\\%_]/g, m => '\\' + m)}%`

const PATH = "json_extract(data, '$.path')"
const DATE = "coalesce(json_extract(data, '$.takenAt'), json_extract(data, '$.modifiedAt'))"
/** Duplicate group key, as scan.ts dupKey: the fingerprint, or name + size when there is none yet. */
const DUP_KEY = `CASE WHEN coalesce(fingerprint, '') != '' THEN 'f:' || fingerprint
  ELSE 'n:' || lower(filename || '.' || coalesce(json_extract(data, '$.ext'), '')) || ':' || json_extract(data, '$.bytes') END`
/** Files sent per group; the group's count says how many there are. */
const DUP_ROWS = 20

/**
 * Drive catalogue rows (src/saas/drives/catalogue.ts is the browser side).
 * Hundreds of thousands per studio, so they never ride in /api/sync. Every
 * route is scoped to the caller's studio: a drive must be the studio's own,
 * and a row id must be `${driveId}:${path}` so one studio can't overwrite
 * another's rows by guessing ids.
 */
export default async function driveRoutes(app: FastifyInstance, ctx: Ctx) {
  const { db } = ctx
  const q = {
    put: db.prepare('INSERT OR REPLACE INTO assets (id, drive_id, studio_id, filename, kind, fingerprint, data) VALUES (?, ?, ?, ?, ?, ?, ?)'),
    del: db.prepare('DELETE FROM assets WHERE id = ? AND drive_id = ?'),
    wipe: db.prepare('DELETE FROM assets WHERE drive_id = ?'),
    list: db.prepare('SELECT data FROM assets WHERE drive_id = ? ORDER BY rowid LIMIT ? OFFSET ?'),
    counts: db.prepare('SELECT drive_id AS driveId, count(*) AS n FROM assets WHERE studio_id = ? GROUP BY drive_id'),
    folders: db.prepare(
      `SELECT drive_id AS driveId, json_extract(data, '$.folder') AS folder, count(*) AS files, sum(kind != 'other') AS media,
        coalesce(sum(json_extract(data, '$.bytes')), 0) AS bytes,
        coalesce(min(CASE WHEN kind != 'other' THEN ${DATE} END), '') AS "from",
        coalesce(max(CASE WHEN kind != 'other' THEN ${DATE} END), '') AS "to"
      FROM assets WHERE studio_id = ? AND json_extract(data, '$.folder') IS NOT NULL GROUP BY drive_id, folder`,
    ),
  }

  function ownDrive(req: any, driveId: string) {
    const scope = scopeOf(ctx, req)
    const drive = ctx.docs.get('drives', driveId)
    if (!drive || !(scope.admin || scope.ownsDrive(driveId, drive))) throw forbid()
    return drive
  }

  /** The caller's studio; admin may name one. */
  function studioOf(req: any, asked?: string) {
    const scope = scopeOf(ctx, req)
    const studioId = scope.admin && asked ? asked : req.auth.grants.studioId
    if (!studioId) throw forbid()
    return studioId as string
  }

  app.post('/api/drives/:driveId/assets', { config: { rateLimit: false }, bodyLimit: 50 * 1024 * 1024 }, async req => {
    const { driveId } = req.params as { driveId: string }
    const drive = ownDrive(req, driveId)
    const body = z.object({ upsert: z.array(Asset).max(2000).default([]), remove: z.array(z.string()).max(20000).default([]), replaceAll: z.boolean().optional() }).parse(req.body)
    if (body.upsert.some(a => a.driveId !== driveId || a.id !== `${driveId}:${a.path}`)) throw bad('asset_not_on_drive')
    db.transaction(() => {
      if (body.replaceAll) q.wipe.run(driveId)
      for (const id of body.remove) q.del.run(id, driveId)
      for (const a of body.upsert) q.put.run(a.id, driveId, drive.studioId, a.filename, a.kind, a.fingerprint ?? null, JSON.stringify(a))
    })()
    return { upserted: body.upsert.length, removed: body.remove.length }
  })

  /**
   * Duplicate groups that include a file on this drive, across every drive of
   * the drive's studio, most bytes first, paged. Same grouping as scan.ts
   * duplicateGroups, so the browser never loads every row. Also: files with
   * no copy on another drive in use, and media not fingerprinted yet.
   */
  app.get('/api/drives/:driveId/duplicates', async req => {
    const { driveId } = req.params as { driveId: string }
    const drive = ownDrive(req, driveId)
    const p = z.object({ limit: z.coerce.number().int().min(1).max(200).default(50), offset: z.coerce.number().int().min(0).default(0) }).parse(req.query)
    const studioId = drive.studioId as string
    const keyed = `k AS (SELECT drive_id, data, json_extract(data, '$.path') AS path, json_extract(data, '$.bytes') AS bytes, ${DUP_KEY} AS g FROM assets WHERE studio_id = ? AND kind != 'other')`
    const groups = `grp AS (SELECT g, count(*) AS n, max(bytes) AS bytes FROM k GROUP BY g HAVING n > 1 AND max(drive_id = ?) = 1)`
    const total = (db.prepare(`WITH ${keyed}, ${groups} SELECT count(*) AS n FROM grp`).get(studioId, driveId) as { n: number }).n
    const rows = db
      .prepare(
        `WITH ${keyed}, ${groups},
          page AS (SELECT g, n, bytes FROM grp ORDER BY bytes * n DESC, g LIMIT ? OFFSET ?),
          ranked AS (SELECT k.g, k.data, row_number() OVER (PARTITION BY k.g ORDER BY k.drive_id != ?, k.path) AS r FROM k JOIN page USING (g))
        SELECT page.g, page.n, page.bytes, ranked.data FROM page JOIN ranked USING (g) WHERE ranked.r <= ${DUP_ROWS}
        ORDER BY page.bytes * page.n DESC, page.g, ranked.r`,
      )
      .all(studioId, driveId, p.limit, p.offset, driveId) as { g: string; n: number; bytes: number; data: string }[]
    const out: { key: string; by: 'fingerprint' | 'name'; bytes: number; count: number; rows: unknown[] }[] = []
    for (const r of rows) {
      let last = out.at(-1)
      if (!last || last.key !== r.g) out.push((last = { key: r.g, by: r.g.startsWith('f:') ? 'fingerprint' : 'name', bytes: r.bytes, count: r.n, rows: [] }))
      last.rows.push(JSON.parse(r.data))
    }
    // Retired and missing drives are not backups (copies.ts onlyHere).
    const usable = ctx.docs.by('drives', 'owner', studioId).filter(d => d.doc.status === 'ok' && d.id !== driveId).map(d => d.id)
    const onlyHere = (
      db
        .prepare(
          `SELECT count(*) AS n FROM assets a WHERE a.drive_id = ? AND coalesce(a.fingerprint, '') != ''
            AND NOT EXISTS (SELECT 1 FROM assets b WHERE b.studio_id = ? AND b.fingerprint = a.fingerprint AND b.drive_id IN (SELECT value FROM json_each(?)))`,
        )
        .get(driveId, studioId, JSON.stringify(usable)) as { n: number }
    ).n
    const unprinted = (db.prepare(`SELECT count(*) AS n FROM assets WHERE drive_id = ? AND kind != 'other' AND coalesce(fingerprint, '') = ''`).get(driveId) as { n: number }).n
    return { rows: out, total, onlyHere, unprinted }
  })

  app.get('/api/drives/:driveId/assets', async req => {
    const { driveId } = req.params as { driveId: string }
    ownDrive(req, driveId)
    const { limit, offset } = z.object({ limit: z.coerce.number().int().min(1).max(50000).default(50000), offset: z.coerce.number().int().min(0).default(0) }).parse(req.query)
    return (q.list.all(driveId, limit, offset) as { data: string }[]).map(r => JSON.parse(r.data))
  })

  /** Rows held per drive of the studio: { [driveId]: count }. */
  app.get('/api/drives/catalogue', async req => {
    const p = z.object({ studioId: z.string().optional() }).parse(req.query)
    const rows = q.counts.all(studioOf(req, p.studioId)) as { driveId: string; n: number }[]
    return Object.fromEntries(rows.map(r => [r.driveId, r.n]))
  })

  /** Per drive and event folder totals, for the Events view (scan.ts folderStats does the same in the browser). */
  app.get('/api/assets/folders', async req => {
    const p = z.object({ studioId: z.string().optional() }).parse(req.query)
    return q.folders.all(studioOf(req, p.studioId))
  })

  /**
   * Search every drive of the studio, same filters as scan.ts matchesQuery:
   * text in name or path, folder in the directory, camera, kind, and a date
   * range on takenAt || modifiedAt. Sorted by path before paging.
   */
  app.get('/api/assets/search', async req => {
    const p = z
      .object({
        q: z.string().max(200).default(''),
        folder: z.string().max(200).default(''),
        camera: z.string().max(100).default(''),
        from: z.string().max(10).default(''),
        to: z.string().max(10).default(''),
        kind: z.string().max(10).optional(),
        studioId: z.string().optional(),
        limit: z.coerce.number().int().min(1).max(2000).default(500),
        offset: z.coerce.number().int().min(0).default(0),
      })
      .parse(req.query)
    const where = ['studio_id = ?']
    const args: unknown[] = [studioOf(req, p.studioId)]
    const text = p.q.trim()
    if (text) {
      where.push(`(filename || '.' || json_extract(data, '$.ext') LIKE ? ESCAPE '\\' OR ${PATH} LIKE ? ESCAPE '\\')`)
      args.push(contains(text), contains(text))
    }
    if (p.kind && p.kind !== 'all') {
      where.push('kind = ?')
      args.push(p.kind)
    }
    const folder = p.folder.trim()
    if (folder) {
      // The directory part of the path: rtrim drops the file name.
      where.push(`rtrim(${PATH}, replace(${PATH}, '/', '')) LIKE ? ESCAPE '\\'`)
      args.push(contains(folder))
    }
    const camera = p.camera.trim()
    if (camera) {
      where.push(`json_extract(data, '$.camera') LIKE ? ESCAPE '\\'`)
      args.push(contains(camera))
    }
    if (p.from) {
      where.push(`substr(${DATE}, 1, 10) >= ?`)
      args.push(p.from)
    }
    if (p.to) {
      where.push(`substr(${DATE}, 1, 10) <= ?`)
      args.push(p.to)
    }
    const w = where.join(' AND ')
    const total = (db.prepare(`SELECT count(*) AS n FROM assets WHERE ${w}`).get(...args) as { n: number }).n
    const rows = db.prepare(`SELECT data FROM assets WHERE ${w} ORDER BY ${PATH} COLLATE NOCASE LIMIT ? OFFSET ?`).all(...args, p.limit, p.offset) as { data: string }[]
    return { rows: rows.map(r => JSON.parse(r.data)), total }
  })
}
