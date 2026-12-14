import type { Asset, AssetKind, Drive, Scan } from './types'
import { idbAll, idbDeleteWhere, idbPutMany, idbDel } from './blobs'
import { BMFF_EXT, blobReader, readVideoMeta } from './meta'

/**
 * Storage devices manager: reads a photographer's drive in the browser and
 * keeps METADATA only (names, sizes, dates, EXIF, a fingerprint). File
 * contents never leave the machine.
 *
 * Two readers:
 *  - File System Access (`showDirectoryPicker`, Chrome / Edge desktop). Can
 *    write a `.tce-drive.json` marker so the drive is recognised next time.
 *  - `<input webkitdirectory>` (Firefox, Safari). Read-only: the user says
 *    which drive it is.
 *
 * The top half of this file is pure (unit-tested); the bottom half touches the
 * browser and IndexedDB.
 */

// ─── Kinds and paths ─────────────────────────────────────────────────────────

export const RAW_EXT = new Set(['cr2', 'cr3', 'nef', 'nrw', 'arw', 'srf', 'sr2', 'dng', 'raf', 'orf', 'rw2', 'pef', 'srw', '3fr', 'iiq', 'x3f'])
export const PHOTO_EXT = new Set(['jpg', 'jpeg', 'heic', 'heif', 'png', 'tif', 'tiff', 'webp'])
export const VIDEO_EXT = new Set(['mp4', 'mov', 'm4v', 'avi', 'mts', 'm2ts', 'mkv', 'mxf', '3gp'])

export function kindOf(ext: string): AssetKind {
  const e = ext.toLowerCase().replace(/^\./, '')
  if (RAW_EXT.has(e)) return 'raw'
  if (PHOTO_EXT.has(e)) return 'photo'
  if (VIDEO_EXT.has(e)) return 'video'
  return 'other'
}

/** "DSC_4821.NEF" → { filename: "DSC_4821", ext: "NEF" }. Dotfiles and no-dot names keep ext "". */
export function splitName(name: string): { filename: string; ext: string } {
  const i = name.lastIndexOf('.')
  if (i <= 0 || i === name.length - 1) return { filename: name, ext: '' }
  return { filename: name.slice(0, i), ext: name.slice(i + 1) }
}

export const MARKER_FILE = '.tce-drive.json'

const SKIP_DIRS = new Set(['.spotlight-v100', '.trashes', '.fseventsd', '.temporaryitems', '.documentrevisions-v100', 'system volume information', '$recycle.bin', 'recycler', '.trash', 'lost+found'])
const SKIP_FILES = new Set(['thumbs.db', 'desktop.ini', '.ds_store', MARKER_FILE])

/** Hidden and system folders the walk never enters. */
export const skipDir = (name: string) => name.startsWith('.') || SKIP_DIRS.has(name.toLowerCase())
/** OS litter (AppleDouble `._x`, .DS_Store, Thumbs.db) and our own marker. */
export const skipFile = (name: string) => name.startsWith('._') || SKIP_FILES.has(name.toLowerCase()) || (name.startsWith('.') && name.length < 3)

/** True when any folder on the path is hidden or system (used for the FileList reader). */
export const pathSkipped = (path: string) => {
  const parts = path.split('/')
  return parts.slice(0, -1).some(skipDir) || skipFile(parts[parts.length - 1])
}

/** Directory part of a path: "2026/Sharma/RAW/a.NEF" → "2026/Sharma/RAW"; root files → "". */
export const dirOf = (path: string) => {
  const i = path.lastIndexOf('/')
  return i < 0 ? '' : path.slice(0, i)
}

/** Event folder guess: first path segment, or the second when the first is a year ("2026/Sharma wedding/…"). */
export function folderOf(path: string): string | undefined {
  const parts = path.split('/').filter(Boolean)
  if (parts.length < 2) return undefined
  if (/^(19|20)\d{2}$/.test(parts[0]) && parts.length >= 3) return `${parts[0]}/${parts[1]}`
  return parts[0]
}

/** Stable id so a rescan overwrites the same IndexedDB record. */
export const assetId = (driveId: string, path: string) => `${driveId}:${path}`

/** One file as pass 1 sees it. */
export interface Entry {
  path: string
  bytes: number
  /** ms since epoch */
  modified: number
}

/**
 * Stored shape. `metaAt` marks pass 2 (EXIF / header / fingerprint) as done
 * for this version of the file; it is local to the scanner and not part of
 * the shared Asset type.
 */
export type StoredAsset = Asset & {
  metaAt?: string
  /** Verify read a different fingerprint than `fingerprint`; see takeFingerprint. */
  fpNow?: string
}

export function toAsset(driveId: string, e: Entry): StoredAsset {
  const name = e.path.slice(e.path.lastIndexOf('/') + 1)
  const { filename, ext } = splitName(name)
  return {
    id: assetId(driveId, e.path),
    driveId,
    path: e.path,
    filename,
    ext,
    kind: kindOf(ext),
    bytes: e.bytes,
    modifiedAt: new Date(e.modified || 0).toISOString(),
    folder: folderOf(e.path),
  }
}

// ─── Diff ────────────────────────────────────────────────────────────────────

export interface Moved {
  from: StoredAsset
  /** The record at the new path, carrying `from`'s EXIF and fingerprint. */
  to: StoredAsset
}

export interface Diff {
  added: StoredAsset[]
  removed: StoredAsset[]
  changed: StoredAsset[]
  /** Previous records, metadata intact. */
  unchanged: StoredAsset[]
  /** Same name, size and date at a new path (a renamed or moved folder). */
  moved: Moved[]
  /** Previous records the walk could not vouch for (unreadable folder, outside a subfolder scan, or a removal the user declined). Kept as they are. */
  kept: StoredAsset[]
}

export interface DiffOpts {
  /** Only this folder was walked (a subfolder of the drive was picked). "" = the whole drive. */
  scope?: string
  /** Folders or files the walk could not read. Their old rows stay. */
  unreadable?: string[]
}

/** True when `path` is `dir` or inside it. "" holds everything. */
export const isUnder = (path: string, dir: string) => !dir || path === dir || path.startsWith(dir + '/')

/** EXIF, header and fingerprint fields: what a move carries over. */
const META_KEYS = ['takenAt', 'camera', 'serial', 'lens', 'w', 'h', 'durationSec', 'codec', 'fingerprint', 'fpNow', 'metaAt'] as const

/** Name + size + modified date: how a file is recognised after its folder was renamed or moved. */
export const moveKey = (a: Pick<Asset, 'filename' | 'ext' | 'bytes' | 'modifiedAt'>) => `${a.filename}.${a.ext}`.toLowerCase() + '\u0000' + a.bytes + '\u0000' + a.modifiedAt

/**
 * Compares a fresh walk (`next`, pass-1 fields only) with what was stored.
 * Same path + same size + same mtime = unchanged (keeps EXIF and fingerprint);
 * a different size or mtime = changed (metadata dropped, pass 2 redoes it).
 * A new path whose name, size and date match a vanished one is a move, and
 * keeps that file's metadata. Rows outside `scope` or under an unreadable
 * folder are kept, never counted as removed.
 */
export function diffAssets(prev: StoredAsset[], next: StoredAsset[], opts: DiffOpts = {}): Diff {
  const old = new Map(prev.map(a => [a.path, a]))
  const out: Diff = { added: [], removed: [], changed: [], unchanged: [], moved: [], kept: [] }
  const seen = new Set<string>()
  for (const n of next) {
    seen.add(n.path)
    const o = old.get(n.path)
    if (!o) out.added.push(n)
    else if (o.bytes !== n.bytes || o.modifiedAt !== n.modifiedAt) out.changed.push(n)
    else out.unchanged.push(o)
  }
  const scope = opts.scope ?? ''
  const unreadable = opts.unreadable ?? []
  for (const o of prev) {
    if (seen.has(o.path)) continue
    if (!isUnder(o.path, scope) || unreadable.some(u => isUnder(o.path, u))) out.kept.push(o)
    else out.removed.push(o)
  }
  if (out.added.length && out.removed.length) {
    const pool = new Map<string, StoredAsset[]>()
    for (const o of out.removed) {
      const k = moveKey(o)
      const g = pool.get(k)
      if (g) g.push(o)
      else pool.set(k, [o])
    }
    const gone = new Set<string>()
    out.added = out.added.filter(n => {
      const o = pool.get(moveKey(n))?.shift()
      if (!o) return true
      const to: StoredAsset = { ...n }
      for (const k of META_KEYS) if (o[k] !== undefined) (to as unknown as Record<string, unknown>)[k] = o[k]
      out.moved.push({ from: o, to })
      gone.add(o.id)
      return false
    })
    out.removed = out.removed.filter(o => !gone.has(o.id))
  }
  return out
}

/** A rescan that would drop more than this share of a drive's files asks first. */
export const REMOVE_CONFIRM_SHARE = 0.2
export const needsRemovalConfirm = (removed: number, total: number) => removed > 0 && total > 0 && removed / total > REMOVE_CONFIRM_SHARE

/**
 * Where a picked folder sits on an already-scanned drive. Picking a folder
 * inside the drive gives paths relative to that folder; this finds the stored
 * folder with the picked folder's name whose files match the walked ones, so
 * the scan only touches that folder. "" = the drive's top folder (or unknown).
 */
export function detectScope(rootName: string, prev: Pick<Asset, 'path'>[], sample: Pick<Entry, 'path'>[]): string {
  if (!rootName || !prev.length || !sample.length) return ''
  const paths = new Set(prev.map(a => a.path))
  const direct = sample.filter(e => paths.has(e.path)).length
  const dirs = new Set<string>()
  for (const a of prev) for (let d = dirOf(a.path); d && !dirs.has(d); d = dirOf(d)) dirs.add(d)
  let best = ''
  let hits = direct
  for (const d of dirs) {
    if (d.slice(d.lastIndexOf('/') + 1) !== rootName) continue
    const h = sample.filter(e => paths.has(`${d}/${e.path}`)).length
    if (h > hits) {
      best = d
      hits = h
    }
  }
  return best && hits >= Math.max(1, sample.length * 0.3) ? best : ''
}

export interface DriveCounts {
  fileCount: number
  photoCount: number
  videoCount: number
  rawCount: number
  usedBytes: number
}

export function countsOf(assets: Asset[]): DriveCounts {
  const c: DriveCounts = { fileCount: 0, photoCount: 0, videoCount: 0, rawCount: 0, usedBytes: 0 }
  for (const a of assets) {
    c.fileCount++
    c.usedBytes += a.bytes
    if (a.kind === 'photo') c.photoCount++
    else if (a.kind === 'raw') c.rawCount++
    else if (a.kind === 'video') c.videoCount++
  }
  return c
}

// ─── Derived views ───────────────────────────────────────────────────────────

export const dateOf = (a: Asset) => a.takenAt || a.modifiedAt

export interface DetectedEvent {
  folder: string
  files: number
  photos: number
  raws: number
  videos: number
  bytes: number
  /** Earliest / latest takenAt || modifiedAt, ISO. */
  from: string
  to: string
}

/** Groups assets by their guessed event folder, newest first. Folders with no photo, raw or video are left out. */
export function eventsFromAssets(assets: Asset[]): DetectedEvent[] {
  const m = new Map<string, DetectedEvent>()
  for (const a of assets) {
    if (!a.folder) continue
    let e = m.get(a.folder)
    const d = dateOf(a)
    if (!e) m.set(a.folder, (e = { folder: a.folder, files: 0, photos: 0, raws: 0, videos: 0, bytes: 0, from: '', to: '' }))
    e.files++
    e.bytes += a.bytes
    if (a.kind === 'photo') e.photos++
    else if (a.kind === 'raw') e.raws++
    else if (a.kind === 'video') e.videos++
    // Media dates only: a sidecar edited last week should not stretch the range.
    if (a.kind !== 'other') {
      if (!e.from || d < e.from) e.from = d
      if (!e.to || d > e.to) e.to = d
    }
  }
  return [...m.values()].filter(e => e.photos + e.raws + e.videos > 0).sort((a, b) => (a.to < b.to ? 1 : a.to > b.to ? -1 : a.folder.localeCompare(b.folder)))
}

/**
 * Which duplicate group a file falls in: its fingerprint, or (not
 * fingerprinted yet) its name and size. Photos and videos only. The server
 * builds the same key in SQL (server/src/routes/drives.ts DUP_KEY).
 */
export function dupKey(a: Pick<Asset, 'kind' | 'fingerprint' | 'filename' | 'ext' | 'bytes'>): string | undefined {
  if (a.kind === 'other') return undefined
  return a.fingerprint ? `f:${a.fingerprint}` : `n:${`${a.filename}.${a.ext}`.toLowerCase()}:${a.bytes}`
}

export interface DupGroup {
  key: string
  /** fingerprint = same content; name = same name and size, not fingerprinted yet. */
  by: 'fingerprint' | 'name'
  bytes: number
  /** Files in the group; `rows` may hold fewer (the server sends 20 at most). */
  count: number
  /** The given drive's files first, then by path. */
  rows: StoredAsset[]
}

/** One page of a drive's duplicates, as /api/drives/:id/duplicates returns it. */
export interface DupPage {
  rows: DupGroup[]
  total: number
  /** Files on this drive with no copy on another drive in use. */
  onlyHere: number
  /** Photos and videos on this drive with no fingerprint yet. */
  unprinted: number
}

/** Groups of 2+ files with the same dupKey that include a file on `driveId`, most bytes first. */
export function duplicateGroups(assets: StoredAsset[], driveId: string): DupGroup[] {
  const m = new Map<string, StoredAsset[]>()
  for (const a of assets) {
    const k = dupKey(a)
    if (!k) continue
    const g = m.get(k)
    if (g) g.push(a)
    else m.set(k, [a])
  }
  const out: DupGroup[] = []
  for (const [key, g] of m) {
    if (g.length < 2 || !g.some(a => a.driveId === driveId)) continue
    g.sort((a, b) => Number(b.driveId === driveId) - Number(a.driveId === driveId) || byPath.compare(a.path, b.path))
    out.push({ key, by: key.startsWith('f:') ? 'fingerprint' : 'name', bytes: Math.max(...g.map(a => a.bytes)), count: g.length, rows: g })
  }
  return out.sort((a, b) => b.bytes * b.count - a.bytes * a.count || (a.key < b.key ? -1 : 1))
}

export interface TreeNode {
  name: string
  path: string
  files: number
  bytes: number
  children: TreeNode[]
}

/** Folder tree with recursive file counts and sizes; children sorted by name. */
export function folderTree(assets: Asset[]): TreeNode {
  const root: TreeNode = { name: '', path: '', files: 0, bytes: 0, children: [] }
  const index = new Map<string, TreeNode>([['', root]])
  const nodeFor = (dir: string): TreeNode => {
    const hit = index.get(dir)
    if (hit) return hit
    const parent = nodeFor(dirOf(dir))
    const n: TreeNode = { name: dir.slice(dir.lastIndexOf('/') + 1), path: dir, files: 0, bytes: 0, children: [] }
    parent.children.push(n)
    index.set(dir, n)
    return n
  }
  for (const a of assets) {
    let n: TreeNode | undefined = nodeFor(dirOf(a.path))
    // Walk up adding to every ancestor.
    for (let dir = n.path; ; dir = dirOf(dir)) {
      n = index.get(dir)!
      n.files++
      n.bytes += a.bytes
      if (dir === '') break
    }
  }
  const sort = (n: TreeNode) => {
    n.children.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    n.children.forEach(sort)
  }
  sort(root)
  return root
}

// ─── Search ──────────────────────────────────────────────────────────────────

export interface AssetQuery {
  text?: string
  folder?: string
  /** yyyy-mm-dd, inclusive, on takenAt || modifiedAt */
  from?: string
  to?: string
  camera?: string
  kind?: AssetKind | 'all'
}

export function matchesQuery(a: Asset, q: AssetQuery): boolean {
  if (q.kind && q.kind !== 'all' && a.kind !== q.kind) return false
  const text = q.text?.trim().toLowerCase()
  if (text && !`${a.filename}.${a.ext}`.toLowerCase().includes(text) && !a.path.toLowerCase().includes(text)) return false
  const folder = q.folder?.trim().toLowerCase()
  if (folder && !dirOf(a.path).toLowerCase().includes(folder)) return false
  const cam = q.camera?.trim().toLowerCase()
  if (cam && !(a.camera ?? '').toLowerCase().includes(cam)) return false
  const d = dateOf(a).slice(0, 10)
  if (q.from && d < q.from) return false
  if (q.to && d > q.to) return false
  return true
}

const byPath = new Intl.Collator(undefined, { numeric: true })

/** Filters, sorts every match by path, then caps. `total` is the uncapped match count. */
export function searchAssets<T extends Asset>(assets: T[], q: AssetQuery, cap = 500): { rows: T[]; total: number } {
  const rows = assets.filter(a => matchesQuery(a, q))
  rows.sort((a, b) => byPath.compare(a.path, b.path))
  return { rows: rows.length > cap ? rows.slice(0, cap) : rows, total: rows.length }
}

/** One event folder on one drive: what the Events view and the server's /api/assets/folders return. */
export interface FolderStat {
  driveId: string
  folder: string
  files: number
  /** Photos, RAWs and videos. */
  media: number
  bytes: number
  /** Earliest / latest media date, ISO; '' when there is no media. */
  from: string
  to: string
}

/** Per drive and event folder totals (same rules as eventsFromAssets, kept per drive). */
export function folderStats(assets: Asset[]): FolderStat[] {
  const m = new Map<string, FolderStat>()
  for (const a of assets) {
    if (!a.folder) continue
    const k = `${a.driveId}\u0000${a.folder}`
    let s = m.get(k)
    if (!s) m.set(k, (s = { driveId: a.driveId, folder: a.folder, files: 0, media: 0, bytes: 0, from: '', to: '' }))
    s.files++
    s.bytes += a.bytes
    if (a.kind === 'other') continue
    s.media++
    const d = dateOf(a)
    if (!s.from || d < s.from) s.from = d
    if (!s.to || d > s.to) s.to = d
  }
  return [...m.values()]
}

const csvCell = (v: string | number | undefined) => {
  const s = v === undefined ? '' : String(v)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function assetsCsv(rows: Asset[], driveOf: (id: string) => Pick<Drive, 'label' | 'kept'> | undefined): string {
  const head = ['drive', 'kept', 'path', 'filename', 'ext', 'kind', 'bytes', 'modified', 'taken', 'camera', 'serial', 'lens', 'width', 'height', 'duration_sec', 'codec', 'fingerprint']
  const lines = rows.map(a => {
    const d = driveOf(a.driveId)
    return [d?.label, d?.kept, a.path, a.filename, a.ext, a.kind, a.bytes, a.modifiedAt, a.takenAt, a.camera, a.serial, a.lens, a.w, a.h, a.durationSec, a.codec, a.fingerprint].map(csvCell).join(',')
  })
  return [head.join(','), ...lines].join('\n')
}

// ─── Selection locator ───────────────────────────────────────────────────────

const KIND_RANK: Record<AssetKind, number> = { raw: 0, photo: 1, video: 2, other: 3 }
export const nameKey = (s: string) => s.trim().toLowerCase()

export interface Location {
  driveId: string
  dir: string
  count: number
}

export interface SelectionMatch {
  /** Chosen copy per requested name (lower-cased key). */
  best: Map<string, Asset>
  /** Requested names with no asset anywhere, original spelling, de-duplicated. */
  missing: string[]
  /** Where the chosen copies live, most first. */
  locations: Location[]
  /** Per other drive: how many requested names also have a copy there (backups). */
  alsoOn: { driveId: string; count: number }[]
  /** Per drive holding chosen copies: how many of them have a copy just as good (same kind or better) on a drive that costs nothing. */
  spare: Map<string, number>
}

/** Drive cost for a retired drive: outweighs the file kind, so it's used only when no drive in use has the file. */
export const LAST_RESORT = 10
/** Drive cost for a drive that isn't at hand: smaller than a step in file kind, so an equal copy elsewhere wins but a RAW here still beats a JPEG there. */
export const NOT_AT_HAND = 0.5

/**
 * Matches selected proof filenames (no extension) against drive assets,
 * case-insensitively. Prefers RAW, then photo; among equal kinds it picks the
 * folder holding the most matches so the summary reads "all 28 are in X".
 * `last` says which drives to hold back: a Set of retired drives (used only
 * when nothing else has the file), or a cost per drive (0 = use freely,
 * NOT_AT_HAND, LAST_RESORT; lowest cost plus kind wins).
 */
export type WantedFile = string | { filename: string; serial?: string }

export function matchSelection(filenames: WantedFile[], assets: Asset[], last: Set<string> | ((driveId: string) => number) = new Set()): SelectionMatch {
  const cost = typeof last === 'function' ? last : (id: string) => (last.has(id) ? LAST_RESORT : 0)
  const items = filenames
    .map(f => (typeof f === 'string' ? { filename: f.trim(), serial: undefined } : { filename: f.filename.trim(), serial: f.serial || undefined }))
    .filter(f => f.filename)
  // Two camera bodies can both write DSC_4818: a name chosen from more than one body needs each body's own file, matched by serial.
  const bodies = new Map<string, Set<string>>()
  for (const f of items) bodies.set(nameKey(f.filename), (bodies.get(nameKey(f.filename)) ?? new Set()).add(f.serial ?? ''))
  const split = (n: string) => (bodies.get(n)?.size ?? 0) > 1
  const keyOf = (name: string, serial?: string) => (split(nameKey(name)) ? `${nameKey(name)}\u0000${serial ?? ''}` : nameKey(name))
  const wanted = new Map<string, string>()
  for (const f of items) {
    const k = keyOf(f.filename, f.serial)
    if (!wanted.has(k)) wanted.set(k, split(nameKey(f.filename)) && f.serial ? `${f.filename} (serial ${f.serial})` : f.filename)
  }
  const cands = new Map<string, Asset[]>()
  for (const a of assets) {
    const k = keyOf(a.filename, a.serial)
    if (!wanted.has(k)) continue
    const g = cands.get(k)
    if (g) g.push(a)
    else cands.set(k, [a])
  }
  const rank = (a: Asset) => cost(a.driveId) + KIND_RANK[a.kind]
  const locKey = (a: Asset) => `${a.driveId}\u0000${dirOf(a.path)}`
  // How many names each location could serve at its best rank.
  const pool = new Map<string, number>()
  for (const g of cands.values()) {
    const top = Math.min(...g.map(rank))
    for (const k of new Set(g.filter(a => rank(a) === top).map(locKey))) pool.set(k, (pool.get(k) ?? 0) + 1)
  }
  const best = new Map<string, Asset>()
  const locs = new Map<string, Location>()
  const backups = new Map<string, Set<string>>()
  const spare = new Map<string, number>()
  for (const [k, g] of cands) {
    const top = Math.min(...g.map(rank))
    const pickA = g.filter(a => rank(a) === top).sort((a, b) => (pool.get(locKey(b)) ?? 0) - (pool.get(locKey(a)) ?? 0) || a.path.localeCompare(b.path))[0]
    best.set(k, pickA)
    const lk = locKey(pickA)
    const l = locs.get(lk)
    if (l) l.count++
    else locs.set(lk, { driveId: pickA.driveId, dir: dirOf(pickA.path), count: 1 })
    if (g.some(a => a.driveId !== pickA.driveId && cost(a.driveId) === 0 && KIND_RANK[a.kind] <= KIND_RANK[pickA.kind])) spare.set(pickA.driveId, (spare.get(pickA.driveId) ?? 0) + 1)
    for (const a of g) {
      if (a.driveId === pickA.driveId) continue
      const s = backups.get(a.driveId) ?? new Set<string>()
      s.add(k)
      backups.set(a.driveId, s)
    }
  }
  return {
    best,
    missing: [...wanted].filter(([k]) => !cands.has(k)).map(([, v]) => v),
    locations: [...locs.values()].sort((a, b) => b.count - a.count || a.dir.localeCompare(b.dir)),
    alsoOn: [...backups].map(([driveId, s]) => ({ driveId, count: s.size })).sort((a, b) => b.count - a.count),
    spare,
  }
}

// ─── EXIF mapping ────────────────────────────────────────────────────────────

export interface ExifFields {
  takenAt?: string
  camera?: string
  serial?: string
  lens?: string
  w?: number
  h?: number
}

const str = (v: unknown) => (typeof v === 'string' ? v.replace(/\0/g, '').trim() : typeof v === 'number' ? String(v) : '') || undefined
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : undefined)

/** "2026:03:14 10:22:01" (EXIF, camera-local time) or a Date → ISO string. */
export function exifDate(v: unknown): string | undefined {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? undefined : v.toISOString()
  if (typeof v !== 'string') return undefined
  const m = v.match(/^(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}):(\d{2}):(\d{2})/)
  if (!m || m[1] === '0000') return undefined
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6])
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString()
}

/** "Canon" + "Canon EOS R5" → "Canon EOS R5"; "NIKON CORPORATION" + "NIKON Z 6_2" → "NIKON Z 6_2"; "SONY" + "ILCE-7M4" → "SONY ILCE-7M4". */
export function cameraName(make?: string, model?: string): string | undefined {
  const mk = str(make)
  const md = str(model)
  if (!md) return mk
  if (!mk) return md
  const first = mk.split(/\s+/)[0].toLowerCase()
  return md.toLowerCase().startsWith(first) ? md : `${mk} ${md}`
}

/** Maps an exifr output object (merged, revived) to Asset fields. */
export function exifToFields(t: Record<string, unknown> | null | undefined): ExifFields {
  if (!t) return {}
  const out: ExifFields = {
    takenAt: exifDate(t.DateTimeOriginal) ?? exifDate(t.CreateDate) ?? exifDate(t.DateTimeDigitized),
    camera: cameraName(t.Make as string, t.Model as string),
    serial: str(t.BodySerialNumber) ?? str(t.SerialNumber) ?? str(t.CameraSerialNumber) ?? str(t.InternalSerialNumber),
    lens: str(t.LensModel) ?? str(t.Lens),
    w: num(t.ExifImageWidth) ?? num(t.PixelXDimension) ?? num(t.ImageWidth),
    h: num(t.ExifImageHeight) ?? num(t.PixelYDimension) ?? num(t.ImageHeight),
  }
  for (const k of Object.keys(out) as (keyof ExifFields)[]) if (out[k] === undefined) delete out[k]
  return out
}

// ─── Fingerprint ─────────────────────────────────────────────────────────────

export const FP_BYTES = 1024 * 1024

const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('')

/** `${size}-${sha1(first 1 MB)}`. `head` is the first min(size, 1 MB) bytes. */
export async function fingerprintOf(size: number, head: ArrayBuffer | Uint8Array): Promise<string> {
  const data = head instanceof Uint8Array ? head : new Uint8Array(head)
  const slice = data.length > FP_BYTES ? data.subarray(0, FP_BYTES) : data
  return `${size}-${hex(await crypto.subtle.digest('SHA-1', slice as unknown as BufferSource))}`
}

// ════════════════════════════════════════════════════════════════════════════
// Browser half
// ════════════════════════════════════════════════════════════════════════════

/* Minimal File System Access shapes (not in the ES2020 + DOM lib we compile with). */
interface FsHandle {
  kind: 'file' | 'directory'
  name: string
}
export interface FsFileHandle extends FsHandle {
  kind: 'file'
  getFile(): Promise<File>
  createWritable?(): Promise<{ write(data: string | Blob): Promise<void>; close(): Promise<void>; abort?(): Promise<void> }>
}
export interface FsDirHandle extends FsHandle {
  kind: 'directory'
  values(): AsyncIterable<FsFileHandle | FsDirHandle>
  getFileHandle(name: string, opts?: { create?: boolean }): Promise<FsFileHandle>
  getDirectoryHandle?(name: string, opts?: { create?: boolean }): Promise<FsDirHandle>
  queryPermission?(d: { mode: 'read' | 'readwrite' }): Promise<PermissionState>
  requestPermission?(d: { mode: 'read' | 'readwrite' }): Promise<PermissionState>
}
type PickerWindow = Window & { showDirectoryPicker?: (o?: { mode?: 'read' | 'readwrite'; id?: string }) => Promise<FsDirHandle> }

/** Chrome / Edge desktop. Safe to call during prerender. */
export const supportsFsa = () => typeof window !== 'undefined' && typeof (window as PickerWindow).showDirectoryPicker === 'function' && window.isSecureContext

export interface Marker {
  markerId: string
  studioId: string
  label: string
  createdAt: string
}

export const parseMarker = (text: string): Marker | null => {
  try {
    const m = JSON.parse(text) as Partial<Marker>
    return typeof m.markerId === 'string' && m.markerId ? { markerId: m.markerId, studioId: String(m.studioId ?? ''), label: String(m.label ?? ''), createdAt: String(m.createdAt ?? '') } : null
  } catch {
    return null
  }
}

export const newMarkerId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`)

/** A picked folder, from either reader. */
export interface Source {
  reader: 'fsa' | 'input'
  rootName: string
  /** Marker read from the root (both readers). */
  marker: Marker | null
  /** Whether we hold write permission (FSA readwrite granted). */
  canWrite: boolean
  dir?: FsDirHandle
  files?: File[]
}

/**
 * Opens the folder picker. Resolves null if the user cancels (or refuses the
 * write prompt, which Chrome reports the same way); offer `mode: 'read'` then.
 */
export async function pickFsa(mode: 'read' | 'readwrite' = 'readwrite'): Promise<Source | null> {
  const w = window as PickerWindow
  let dir: FsDirHandle
  try {
    dir = await w.showDirectoryPicker!({ mode, id: 'tce-drive' })
  } catch (e) {
    if ((e as DOMException)?.name === 'AbortError') return null
    throw e
  }
  let canWrite = false
  try {
    canWrite = (await dir.queryPermission?.({ mode: 'readwrite' })) === 'granted'
  } catch {
    canWrite = false
  }
  let marker: Marker | null = null
  try {
    const fh = await dir.getFileHandle(MARKER_FILE)
    marker = parseMarker(await (await fh.getFile()).text())
  } catch {
    marker = null
  }
  return { reader: 'fsa', rootName: dir.name, marker, canWrite, dir }
}

const relPath = (f: File) => (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name

/** The `.tce-drive.json` in the picked folder's top level, if the list has it. */
export const markerFileIn = (files: File[]) => files.find(f => {
  const parts = relPath(f).split('/')
  return parts.length === 2 && parts[1] === MARKER_FILE
})

/**
 * Wraps a FileList from `<input webkitdirectory>` (Firefox, Safari). These
 * browsers can't write the marker, but they list it, so a drive marked by
 * Chrome or Edge is still recognised here.
 */
export async function sourceFromFiles(list: FileList | File[]): Promise<Source | null> {
  const files = Array.from(list)
  if (!files.length) return null
  const mf = markerFileIn(files)
  let marker: Marker | null = null
  if (mf) {
    try {
      marker = parseMarker(await mf.text())
    } catch {
      marker = null
    }
  }
  return { reader: 'input', rootName: relPath(files[0]).split('/')[0], marker, canWrite: false, files }
}

/** Writes (or rewrites) the marker. Returns false when the browser refuses. */
export async function writeMarker(src: Source, marker: Marker): Promise<boolean> {
  if (src.reader !== 'fsa' || !src.dir) return false
  try {
    if (!src.canWrite && src.dir.requestPermission) src.canWrite = (await src.dir.requestPermission({ mode: 'readwrite' })) === 'granted'
    if (!src.canWrite) return false
    const fh = await src.dir.getFileHandle(MARKER_FILE, { create: true })
    if (!fh.createWritable) return false
    const w = await fh.createWritable()
    await w.write(JSON.stringify(marker, null, 2))
    await w.close()
    src.marker = marker
    return true
  } catch {
    return false
  }
}

const yieldUi = () => new Promise<void>(r => setTimeout(r, 0))

export interface WalkProgress {
  files: number
  bytes: number
  dir: string
}

/** Pass 1 walk. `onBatch` receives entries every ~500 files; File getters are kept for pass 2. */
async function walk(src: Source, signal: AbortSignal, onBatch: (b: Entry[]) => Promise<void>, onProgress: (p: WalkProgress) => void, files: Map<string, () => Promise<File>>, unreadable: string[]) {
  let batch: Entry[] = []
  const prog: WalkProgress = { files: 0, bytes: 0, dir: '' }
  const push = async (e: Entry) => {
    batch.push(e)
    prog.files++
    prog.bytes += e.bytes
    if (batch.length >= 500) {
      const b = batch
      batch = []
      await onBatch(b)
      onProgress({ ...prog })
      await yieldUi()
    }
  }
  if (src.reader === 'input') {
    for (const f of src.files ?? []) {
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
      const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name
      const path = rel.split('/').slice(1).join('/') || f.name
      if (pathSkipped(path)) continue
      files.set(path, async () => f)
      await push({ path, bytes: f.size, modified: f.lastModified })
    }
  } else if (src.dir) {
    const stack: { dir: FsDirHandle; path: string }[] = [{ dir: src.dir, path: '' }]
    while (stack.length) {
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
      const { dir, path } = stack.pop()!
      prog.dir = path
      onProgress({ ...prog })
      const fileHandles: FsFileHandle[] = []
      const subdirs: { dir: FsDirHandle; path: string }[] = []
      try {
        for await (const h of dir.values()) {
          if (h.kind === 'directory') {
            if (!skipDir(h.name)) subdirs.push({ dir: h, path: path ? `${path}/${h.name}` : h.name })
          } else if (!skipFile(h.name)) fileHandles.push(h)
        }
      } catch {
        unreadable.push(path) // unreadable folder (permissions): its old rows stay, keep walking
        continue
      }
      // getFile() per file is the slow part; run a few at a time.
      for (let i = 0; i < fileHandles.length; i += 16) {
        if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
        const chunk = fileHandles.slice(i, i + 16)
        const got = await Promise.all(chunk.map(h => h.getFile().then(f => ({ h, f }), () => null)))
        for (let j = 0; j < got.length; j++) {
          const g = got[j]
          if (!g) {
            unreadable.push(path ? `${path}/${chunk[j].name}` : chunk[j].name)
            continue
          }
          const p = path ? `${path}/${g.h.name}` : g.h.name
          const h = g.h
          files.set(p, () => h.getFile())
          await push({ path: p, bytes: g.f.size, modified: g.f.lastModified })
        }
      }
      // Reverse so the walk visits folders in name order.
      subdirs.sort((a, b) => b.path.localeCompare(a.path))
      stack.push(...subdirs)
    }
  }
  if (batch.length) await onBatch(batch)
  onProgress({ ...prog })
}

// ─── Partial-progress note (localStorage) ────────────────────────────────────

export interface ScanNote {
  driveId: string
  phase: 'walk' | 'meta'
  startedAt: string
  files: number
}

const NOTE_KEY = (driveId: string) => `tce-scan:${driveId}`
export const readScanNote = (driveId: string): ScanNote | null => {
  try {
    const s = typeof localStorage !== 'undefined' ? localStorage.getItem(NOTE_KEY(driveId)) : null
    return s ? (JSON.parse(s) as ScanNote) : null
  } catch {
    return null
  }
}
const writeScanNote = (n: ScanNote | null, driveId: string) => {
  try {
    if (n) localStorage.setItem(NOTE_KEY(driveId), JSON.stringify(n))
    else localStorage.removeItem(NOTE_KEY(driveId))
  } catch {
    /* private mode */
  }
}

// ─── Pass 1 ──────────────────────────────────────────────────────────────────

export interface Pass1Result {
  diff: Diff
  /** All current assets after the walk. */
  assets: StoredAsset[]
  counts: DriveCounts
  scan: Scan
  /** path → File getter, for pass 2 in the same session. */
  files: Map<string, () => Promise<File>>
  /** The folder of the drive that was walked ("" = all of it). */
  scope: string
  /** Folders or files that could not be read; their rows were kept. */
  unreadable: string[]
  /** Files kept because more than 20% would have gone and the user said keep them (0 = not asked, or removed). */
  declined: number
  /** Files the walk should have seen but did not: removed, or kept because the user said so. */
  notFound: StoredAsset[]
}

/**
 * Where scan rows go besides this browser (the studio server in LAN mode).
 * `put` and `remove` may buffer; `flush` sends what is left.
 */
export interface CatalogueSink {
  put(rows: StoredAsset[]): Promise<void>
  remove(ids: string[]): Promise<void>
  flush(): Promise<void>
}

async function idbDelMany(ids: string[]) {
  for (let i = 0; i < ids.length; i += 500) await Promise.all(ids.slice(i, i + 500).map(id => idbDel('assets', id)))
}

/**
 * Walks the drive, diffs against the stored assets, writes new and changed
 * records in batches of 500 as it goes (so a closed tab keeps what was read),
 * then deletes removed ones. A scan of a folder inside the drive only touches
 * that folder; unreadable folders keep their rows; moved files keep their
 * metadata; and when more than 20% of the drive would go, `confirmRemove`
 * decides (no callback = keep them). Store updates are the caller's
 * (recordScan / updateDrive), so this file stays free of the Zustand store.
 */
export async function runPass1(
  src: Source,
  driveId: string,
  opts: { signal: AbortSignal; onProgress: (p: WalkProgress) => void; scanId: string; sink?: CatalogueSink; confirmRemove?: (removed: number, total: number) => Promise<boolean> },
): Promise<Pass1Result> {
  const t0 = Date.now()
  const prev = await idbAll<StoredAsset>('assets', 'driveId', driveId)
  const old = new Map(prev.map(a => [a.path, a]))
  const walked = new Map<string, () => Promise<File>>()
  const unread: string[] = []
  const fresh: StoredAsset[] = []
  let scope: string | undefined
  const note: ScanNote = { driveId, phase: 'walk', startedAt: new Date().toISOString(), files: 0 }
  const sink = opts.sink
  writeScanNote(note, driveId)
  try {
    await walk(
      src,
      opts.signal,
      async batch => {
        // The first batch tells whether a folder inside the drive was picked.
        if (scope === undefined) scope = detectScope(src.rootName, prev, batch)
        const toWrite: StoredAsset[] = []
        for (const e of batch) {
          const a = toAsset(driveId, scope ? { ...e, path: `${scope}/${e.path}` } : e)
          fresh.push(a)
          const o = old.get(a.path)
          if (!o || o.bytes !== a.bytes || o.modifiedAt !== a.modifiedAt) toWrite.push(a)
        }
        if (toWrite.length) {
          await idbPutMany('assets', toWrite)
          await sink?.put(toWrite)
        }
        note.files = fresh.length
        writeScanNote(note, driveId)
      },
      opts.onProgress,
      walked,
      unread,
    )
  } catch (e) {
    await sink?.flush().catch(() => {})
    throw e
  }
  const sc = scope ?? ''
  const files = sc ? new Map([...walked].map(([k, v]) => [`${sc}/${k}`, v])) : walked
  const unreadable = sc ? unread.map(u => (u ? `${sc}/${u}` : sc)) : unread
  let diff = diffAssets(prev, fresh, { scope: sc, unreadable })
  if (diff.moved.length) {
    const rows = diff.moved.map(m => m.to)
    const gone = diff.moved.map(m => m.from.id)
    await idbPutMany('assets', rows)
    await idbDelMany(gone)
    await sink?.put(rows)
    await sink?.remove(gone)
  }
  let declined = 0
  const notFound = diff.removed
  if (needsRemovalConfirm(diff.removed.length, prev.length) && !(opts.confirmRemove && (await opts.confirmRemove(diff.removed.length, prev.length)))) {
    declined = diff.removed.length
    diff = { ...diff, kept: [...diff.kept, ...diff.removed], removed: [] }
  }
  if (diff.removed.length) {
    const gone = diff.removed.map(a => a.id)
    await idbDelMany(gone)
    await sink?.remove(gone)
  }
  await sink?.flush()
  const assets = [...diff.unchanged, ...diff.kept, ...diff.added, ...diff.changed, ...diff.moved.map(m => m.to)]
  writeScanNote({ ...note, phase: 'meta' }, driveId)
  return {
    diff,
    assets,
    counts: countsOf(assets),
    files,
    scope: sc,
    unreadable,
    declined,
    notFound,
    scan: { id: opts.scanId, driveId, at: new Date().toISOString(), added: diff.added.length, removed: diff.removed.length, changed: diff.changed.length, moved: diff.moved.length, kept: diff.kept.length, durationSec: Math.round((Date.now() - t0) / 1000) },
  }
}

export const clearScanNote = (driveId: string) => writeScanNote(null, driveId)

// ─── Pass 2 ──────────────────────────────────────────────────────────────────

export interface Pass2Progress {
  done: number
  total: number
  /** Verify mode: files whose content fingerprint no longer matches. */
  mismatched: number
}

/** Media files that still need pass 2 (or all media in verify mode). */
export const needsMeta = (a: StoredAsset, verify = false) => a.kind !== 'other' && (verify || !a.metaAt)

export class Pass2 {
  private paused = false
  private stopped = false
  private wake: (() => void) | null = null
  readonly progress: Pass2Progress
  readonly mismatchedPaths: string[] = []
  /** Files listed by pass 1 that could not be opened or read now. */
  readonly unreadablePaths: string[] = []

  constructor(
    private queue: StoredAsset[],
    private files: Map<string, () => Promise<File>>,
    private opts: { verify?: boolean; fingerprints?: boolean; concurrency?: number; onProgress: (p: Pass2Progress) => void; sink?: CatalogueSink },
  ) {
    this.progress = { done: 0, total: queue.length, mismatched: 0 }
  }

  pause() {
    this.paused = true
  }
  resume() {
    this.paused = false
    this.wake?.()
    this.wake = null
  }
  stop() {
    this.stopped = true
    this.resume()
  }
  get isPaused() {
    return this.paused
  }

  private async gate() {
    while (this.paused && !this.stopped) await new Promise<void>(r => (this.wake = r))
  }

  /** Runs to the end (or stop). Returns the updated assets. */
  async run(): Promise<StoredAsset[]> {
    const out: StoredAsset[] = []
    let pending: StoredAsset[] = []
    let next = 0
    const flush = async () => {
      if (!pending.length) return
      const b = pending
      pending = []
      await idbPutMany('assets', b)
      await this.opts.sink?.put(b)
    }
    const exifr = await import('exifr').then(m => m.default).catch(() => null)
    const worker = async () => {
      while (!this.stopped) {
        await this.gate()
        if (this.stopped) break
        const i = next++
        if (i >= this.queue.length) break
        const a = this.queue[i]
        const updated = await this.one(a, exifr)
        if (updated) {
          out.push(updated)
          pending.push(updated)
          if (pending.length >= 500) await flush()
        }
        this.progress.done++
        if (this.progress.done % 8 === 0 || this.progress.done === this.progress.total) {
          this.opts.onProgress({ ...this.progress })
          await yieldUi()
        }
      }
    }
    await Promise.all(Array.from({ length: this.opts.concurrency ?? 4 }, worker))
    await flush()
    await this.opts.sink?.flush()
    this.opts.onProgress({ ...this.progress })
    return out
  }

  private async one(a: StoredAsset, exifr: { parse: (f: Blob, o: object) => Promise<unknown> } | null): Promise<StoredAsset | null> {
    // No getter: a row the walk did not reach (kept from an unreadable folder or a declined removal).
    const get = this.files.get(a.path)
    if (!get) return null
    let file: File
    try {
      file = await get()
    } catch {
      this.unreadablePaths.push(a.path)
      return null
    }
    const next: StoredAsset = { ...a, metaAt: new Date().toISOString() }
    if ((a.kind === 'photo' || a.kind === 'raw') && exifr) {
      try {
        const tags = (await exifr.parse(file, { tiff: true, exif: true, ifd0: true, ifd1: false, gps: false, interop: false, xmp: false, icc: false, iptc: false, jfif: false, ihdr: true, makerNote: false, userComment: false, mergeOutput: true, reviveValues: true })) as Record<string, unknown> | undefined
        Object.assign(next, exifToFields(tags))
      } catch {
        /* CR3, RAF, RW2, X3F and damaged files: exifr can't read them; keep pass-1 fields */
      }
    } else if (a.kind === 'video' && BMFF_EXT.has(a.ext.toLowerCase())) {
      try {
        const m = await readVideoMeta(blobReader(file), file.size)
        if (m) {
          if (m.durationSec) next.durationSec = m.durationSec
          if (m.w) next.w = m.w
          if (m.h) next.h = m.h
          if (m.codec) next.codec = m.codec
        }
      } catch {
        /* unreadable header */
      }
    }
    if (this.opts.fingerprints !== false || this.opts.verify) {
      try {
        const fp = await fingerprintOf(file.size, await file.slice(0, FP_BYTES).arrayBuffer())
        if (takeFingerprint(a, next, fp, !!this.opts.verify)) {
          this.progress.mismatched++
          this.mismatchedPaths.push(a.path)
        }
      } catch {
        this.unreadablePaths.push(a.path)
      }
    }
    return next
  }
}

// ─── Verify (D5) ─────────────────────────────────────────────────────────────

/**
 * Sets `next`'s fingerprint from a fresh read. Returns true when verify finds
 * the start of the file changed while its size and date did not.
 *
 * Verify never overwrites the earlier fingerprint by itself: the new one goes
 * in `fpNow` and `fingerprint` stays, so the next verify still compares with
 * the file as it was first read (silent corruption keeps showing up), and
 * duplicates still pair the file with its backups. acceptFingerprint adopts
 * the new value once the photographer says the change was theirs.
 */
export function takeFingerprint(prev: StoredAsset, next: StoredAsset, fp: string, verify: boolean): boolean {
  if (verify && prev.fingerprint && prev.fingerprint !== fp) {
    next.fingerprint = prev.fingerprint
    next.fpNow = fp
    return true
  }
  next.fingerprint = fp
  delete next.fpNow
  return false
}

/** The photographer accepts the file as it reads now. */
export function acceptFingerprint(a: StoredAsset): StoredAsset {
  const { fpNow, ...rest } = a
  return fpNow ? { ...rest, fingerprint: fpNow } : rest
}

/**
 * content: same size and date, different start of file (possible damage).
 * changed: size or date changed. missing: not on the drive any more.
 * new: not seen before. unreadable: listed, but could not be read.
 */
export type VerifyKind = 'content' | 'changed' | 'missing' | 'new' | 'unreadable'

export interface VerifyItem {
  kind: VerifyKind
  path: string
  bytes: number
}

export const VERIFY_KINDS: VerifyKind[] = ['content', 'unreadable', 'missing', 'changed', 'new']

/** Every file a verify found different, worst first, then by path. */
export function verifyReport(p1: Pick<Pass1Result, 'diff' | 'notFound'>, pass2: { mismatchedPaths: string[]; unreadablePaths: string[] } | null, assets: Pick<Asset, 'path' | 'bytes'>[] = []): VerifyItem[] {
  const size = new Map(assets.map(a => [a.path, a.bytes]))
  const out: VerifyItem[] = []
  const add = (kind: VerifyKind, path: string, bytes = size.get(path) ?? 0) => out.push({ kind, path, bytes })
  for (const p of pass2?.mismatchedPaths ?? []) add('content', p)
  for (const p of pass2?.unreadablePaths ?? []) add('unreadable', p)
  for (const a of p1.notFound) add('missing', a.path, a.bytes)
  for (const a of p1.diff.changed) add('changed', a.path, a.bytes)
  for (const a of p1.diff.added) add('new', a.path, a.bytes)
  const rank = (k: VerifyKind) => VERIFY_KINDS.indexOf(k)
  return out.sort((a, b) => rank(a.kind) - rank(b.kind) || byPath.compare(a.path, b.path))
}

export function verifyCsv(items: VerifyItem[], drive?: Pick<Drive, 'label'>): string {
  const head = ['drive', 'status', 'path', 'bytes']
  return [head.join(','), ...items.map(i => [drive?.label, i.kind, i.path, i.bytes].map(csvCell).join(','))].join('\n')
}

/** Removes every asset of a drive (used when the drive is deleted). */
export async function deleteDriveAssets(driveId: string) {
  await idbDeleteWhere('assets', 'driveId', driveId)
  clearScanNote(driveId)
}
