import { api } from '../../api/client'
import { isLan } from '../../api/mode'
import { idbDeleteWhere, idbPutMany } from '../blobs'
import { useStudioStore } from '../store'
import type { AssetQuery, CatalogueSink, DupPage, FolderStat, StoredAsset } from '../scan'

/**
 * The drive catalogue on the studio server (LAN mode only; docs/backend-plan.md).
 * Each browser still keeps its own copy in IndexedDB for speed; the server
 * copy is the one every laptop shares. Scans push rows as they go, in batches
 * of 2000; a browser with no rows (new laptop, cleared data) or an older copy
 * reads them back. In mock mode nothing here talks to a server.
 */

export const catalogueOnServer = () => isLan()

export const BATCH = 2000
const REMOVE_BATCH = 20000
const PAGE = 50000
const url = (driveId: string) => `/api/drives/${encodeURIComponent(driveId)}/assets`

// ─── Which version of the catalogue this browser holds ───────────────────────

/** `at`: the drive's lastScanAt this copy matches. `dirty`: rows the server never got. */
interface Stamp {
  at?: string
  dirty?: boolean
}
const KEY = (driveId: string) => `tce-cat:${driveId}`

export function readStamp(driveId: string): Stamp {
  try {
    const s = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY(driveId)) : null
    return s ? (JSON.parse(s) as Stamp) : {}
  } catch {
    return {}
  }
}

export function writeStamp(driveId: string, s: Stamp | null) {
  try {
    if (s) localStorage.setItem(KEY(driveId), JSON.stringify(s))
    else localStorage.removeItem(KEY(driveId))
  } catch {
    /* private mode */
  }
}

// ─── Push ────────────────────────────────────────────────────────────────────

/**
 * Sends scan rows to the server, 2000 at a time, one request after another.
 * A failed request doesn't stop the scan: `failed` turns true and the whole
 * catalogue is sent again later (see syncDrive).
 */
export function serverSink(driveId: string): CatalogueSink & { failed: boolean } {
  let up: StoredAsset[] = []
  let rm: string[] = []
  const send = async (upsert: StoredAsset[], remove: string[]) => {
    if (sink.failed || (!upsert.length && !remove.length)) return
    try {
      await api(url(driveId), { body: { upsert, remove } })
    } catch {
      sink.failed = true
    }
  }
  const sink = {
    failed: false,
    async put(rows: StoredAsset[]) {
      up.push(...rows)
      while (up.length >= BATCH) await send(up.splice(0, BATCH), [])
    },
    async remove(ids: string[]) {
      rm.push(...ids)
      while (rm.length >= REMOVE_BATCH) await send([], rm.splice(0, REMOVE_BATCH))
    },
    async flush() {
      // Removals first: the server deletes before it upserts within one call.
      while (rm.length) await send([], rm.splice(0, REMOVE_BATCH))
      while (up.length) await send(up.splice(0, BATCH), [])
      up = []
      rm = []
    },
  }
  return sink
}

/** Replaces the server's copy of a drive with `rows`. */
export async function uploadAll(driveId: string, rows: StoredAsset[]) {
  await api(url(driveId), { body: { replaceAll: true, upsert: rows.slice(0, BATCH) } })
  for (let i = BATCH; i < rows.length; i += BATCH) await api(url(driveId), { body: { upsert: rows.slice(i, i + BATCH) } })
}

// ─── Read back ───────────────────────────────────────────────────────────────

export async function pullAll(driveId: string): Promise<StoredAsset[]> {
  const out: StoredAsset[] = []
  for (let offset = 0; ; offset += PAGE) {
    const page = await api<StoredAsset[]>(`${url(driveId)}?limit=${PAGE}&offset=${offset}`)
    out.push(...page)
    if (page.length < PAGE) return out
  }
}

/** Rows the server holds per drive of the signed-in studio. */
export const serverCounts = () => api<Record<string, number>>(`/api/drives/catalogue${asStudio('?')}`)

/** TTC admin viewing a studio's panel (or TTC's own drives, S4) names the studio; the server allows that for admin only. */
function asStudio(lead: '?' | '&'): string {
  const s = useStudioStore.getState().session
  return s?.viewAsAdmin ? `${lead}studioId=${encodeURIComponent(s.studioId)}` : ''
}

/**
 * Brings this browser's copy of one drive in line with the server and returns
 * the rows to show. `local` is what IndexedDB holds now; `lastScanAt` is the
 * drive record's (shared through the store).
 *  - rows the server never got (a failed push) → send them all again;
 *  - no local rows, or an older copy than the last scan → read the server's;
 *  - local rows but none on the server (scanned before this existed) → send them.
 * Errors leave the local copy as it is.
 */
export async function syncDrive(driveId: string, local: StoredAsset[], lastScanAt: string | undefined): Promise<StoredAsset[]> {
  if (!catalogueOnServer()) return local
  const stamp = readStamp(driveId)
  try {
    if (stamp.dirty) {
      await uploadAll(driveId, local)
      writeStamp(driveId, { at: stamp.at ?? lastScanAt })
      return local
    }
    if (local.length && stamp.at && stamp.at === lastScanAt) return local
    const remote = await pullAll(driveId)
    if (!remote.length) {
      if (local.length) await uploadAll(driveId, local)
      writeStamp(driveId, { at: lastScanAt })
      return local
    }
    await idbDeleteWhere('assets', 'driveId', driveId)
    for (let i = 0; i < remote.length; i += 5000) await idbPutMany('assets', remote.slice(i, i + 5000))
    writeStamp(driveId, { at: lastScanAt })
    return remote
  } catch {
    return local
  }
}

// ─── Queries the server answers (so the browser doesn't hold every row) ──────

export interface SearchPage {
  rows: StoredAsset[]
  total: number
}

export function serverSearch(q: AssetQuery, limit: number, offset = 0): Promise<SearchPage> {
  const p = new URLSearchParams({ q: q.text?.trim() ?? '', folder: q.folder?.trim() ?? '', camera: q.camera?.trim() ?? '', from: q.from ?? '', to: q.to ?? '', limit: String(limit), offset: String(offset) })
  if (q.kind && q.kind !== 'all') p.set('kind', q.kind)
  return api<SearchPage>(`/api/assets/search?${p}${asStudio('&')}`)
}

/** Every match, page by page (CSV export). */
export async function serverSearchAll(q: AssetQuery): Promise<StoredAsset[]> {
  const out: StoredAsset[] = []
  for (let offset = 0; ; offset += BATCH) {
    const page = await serverSearch(q, BATCH, offset)
    out.push(...page.rows)
    if (page.rows.length < BATCH || out.length >= page.total) return out
  }
}

export const serverFolders = () => api<FolderStat[]>(`/api/assets/folders${asStudio('?')}`)

/** Duplicate groups that include a file on this drive, worked out on the server (scan.ts duplicateGroups in the browser). */
export const serverDuplicates = (driveId: string, limit: number, offset = 0) => api<DupPage>(`/api/drives/${encodeURIComponent(driveId)}/duplicates?limit=${limit}&offset=${offset}`)

/**
 * Asks the browser not to clear IndexedDB under storage pressure. Chrome
 * decides quietly; Firefox may ask the user, so call it from a click.
 */
export function requestPersist() {
  try {
    const s = typeof navigator !== 'undefined' ? navigator.storage : undefined
    if (s?.persist) void s.persisted().then(yes => (yes ? true : s.persist())).catch(() => {})
  } catch {
    /* not supported */
  }
}
