import { dirOf, nameKey, type FsDirHandle, type FsFileHandle, type SelectionMatch } from '../scan'
import type { Asset } from '../types'

/**
 * "Copy chosen RAWs to a folder": the originals a client picked, copied from a
 * scanned drive into a new folder (Chrome / Edge desktop, File System Access).
 * Lightroom / Camera Raw sidecars (`NAME.xmp` next to the RAW) travel along.
 */

export interface CopyItem {
  /** Path from the drive root, as scanned. */
  path: string
  /** File name inside the destination folder. */
  name: string
  bytes: number
  /** A Lightroom .xmp travelling with its RAW, not one of the chosen files. */
  sidecar?: boolean
}

export interface CopyGroup {
  driveId: string
  items: CopyItem[]
  /** Chosen originals in this group, sidecars not counted. */
  files: number
  bytes: number
}

const baseName = (path: string) => path.slice(path.lastIndexOf('/') + 1)

/** One group per drive, most files first. Every group lands in the same folder, so destination names never collide across drives either. */
export function copyPlan(m: SelectionMatch, assets: Asset[]): CopyGroup[] {
  const sideKey = (driveId: string, dir: string, stem: string) => `${driveId}\u0000${dir}\u0000${nameKey(stem)}`
  const sidecars = new Map<string, Asset>()
  for (const a of assets) if (a.ext.toLowerCase() === 'xmp') sidecars.set(sideKey(a.driveId, dirOf(a.path), a.filename), a)

  const groups = new Map<string, CopyGroup>()
  const taken = new Set<string>()
  const add = (g: CopyGroup, a: Asset, sidecar = false) => {
    let name = baseName(a.path)
    const dot = name.lastIndexOf('.')
    for (let i = 2; taken.has(name.toLowerCase()); i++) name = dot > 0 ? `${baseName(a.path).slice(0, dot)} (${i})${baseName(a.path).slice(dot)}` : `${baseName(a.path)} (${i})`
    taken.add(name.toLowerCase())
    g.items.push(sidecar ? { path: a.path, name, bytes: a.bytes, sidecar } : { path: a.path, name, bytes: a.bytes })
    g.bytes += a.bytes
  }
  const best = [...m.best.values()].sort((a, b) => a.path.localeCompare(b.path))
  for (const a of best) {
    let g = groups.get(a.driveId)
    if (!g) groups.set(a.driveId, (g = { driveId: a.driveId, items: [], files: 0, bytes: 0 }))
    add(g, a)
    g.files++
    const side = a.kind === 'raw' ? sidecars.get(sideKey(a.driveId, dirOf(a.path), a.filename)) : undefined
    if (side) add(g, side, true)
  }
  return [...groups.values()].sort((a, b) => b.files - a.files || a.driveId.localeCompare(b.driveId))
}

/** `outside`: the file is on the drive, but not inside the folder that was picked. */
export type CopyFailure = 'missing' | 'full' | 'error' | 'outside'

export interface CopyResult {
  copied: number
  /** Already in the destination with the same size (a re-run). */
  skipped: number
  /** Chosen files now in the destination (copied or already there); sidecars not counted. */
  originals: number
  failed: { path: string; reason: CopyFailure }[]
  stopped: boolean
}

const errName = (e: unknown) => (e as DOMException | undefined)?.name ?? ''

/** Walks a scanned path from the drive root. Throws NotFoundError when it's gone. */
export async function resolveFile(root: FsDirHandle, path: string): Promise<File> {
  const parts = path.split('/').filter(Boolean)
  let dir = root
  for (const seg of parts.slice(0, -1)) {
    if (!dir.getDirectoryHandle) throw new DOMException('No directory access', 'NotSupportedError')
    dir = await dir.getDirectoryHandle(seg)
  }
  return (await dir.getFileHandle(parts[parts.length - 1])).getFile()
}

/**
 * Where the plan's files sit under the picked folder: '' when it is the drive
 * itself, 'A/B' when the folder A/B inside the drive was picked, null when the
 * first files can't be found either way. A folder inside the drive has no
 * marker to prove which drive it is, so there the file size must match the
 * scan as well.
 */
export async function findRoot(root: FsDirHandle, items: CopyItem[]): Promise<string | null> {
  for (const it of items.slice(0, 3)) {
    const parts = it.path.split('/').filter(Boolean)
    for (let k = 0; k < parts.length; k++) {
      try {
        const f = await resolveFile(root, parts.slice(k).join('/'))
        if (k === 0 || f.size === it.bytes) return parts.slice(0, k).join('/')
      } catch {
        /* try one folder deeper; a single file may also have been moved */
      }
    }
  }
  return items.length === 0 ? '' : null
}

/** True when `root` is the drive's top folder (the scanned paths resolve as they are). */
export const looksLikeRoot = async (root: FsDirHandle, items: CopyItem[]) => (await findRoot(root, items)) === ''

/**
 * Copies one file at a time (drives are fastest read in order). Skips names
 * already there with the same size, so a re-run after a cable pull resumes.
 * A full destination stops the run; everything left is reported as `full`.
 * `strip` is findRoot's answer when a folder inside the drive was picked:
 * files under it are read from there, the others are reported as `outside`.
 */
export async function copyFiles(
  root: FsDirHandle,
  dest: FsDirHandle,
  items: CopyItem[],
  opts: { onProgress?: (done: number, bytes: number) => void; signal?: { aborted: boolean }; strip?: string } = {},
): Promise<CopyResult> {
  const r: CopyResult = { copied: 0, skipped: 0, originals: 0, failed: [], stopped: false }
  const strip = opts.strip ? opts.strip + '/' : ''
  let bytes = 0
  for (let i = 0; i < items.length; i++) {
    const it = items[i]
    if (opts.signal?.aborted) {
      r.stopped = true
      break
    }
    if (strip && !it.path.startsWith(strip)) {
      r.failed.push({ path: it.path, reason: 'outside' })
      opts.onProgress?.(i + 1, bytes)
      continue
    }
    let file: File
    try {
      file = await resolveFile(root, it.path.slice(strip.length))
    } catch (e) {
      r.failed.push({ path: it.path, reason: errName(e) === 'NotFoundError' || errName(e) === 'TypeMismatchError' ? 'missing' : 'error' })
      opts.onProgress?.(i + 1, bytes)
      continue
    }
    try {
      const have = await (await dest.getFileHandle(it.name)).getFile()
      if (have.size === file.size) {
        r.skipped++
        if (!it.sidecar) r.originals++
        bytes += file.size
        opts.onProgress?.(i + 1, bytes)
        continue
      }
    } catch {
      /* not there yet */
    }
    let w: Awaited<ReturnType<NonNullable<FsFileHandle['createWritable']>>> | undefined
    try {
      const fh = await dest.getFileHandle(it.name, { create: true })
      if (!fh.createWritable) throw new DOMException('No write access', 'NotAllowedError')
      w = await fh.createWritable()
      await w.write(file)
      await w.close()
      r.copied++
      if (!it.sidecar) r.originals++
      bytes += file.size
    } catch (e) {
      await w?.abort?.().catch(() => {})
      if (errName(e) === 'QuotaExceededError') {
        for (const rest of items.slice(i)) r.failed.push({ path: rest.path, reason: 'full' })
        r.stopped = true
        break
      }
      r.failed.push({ path: it.path, reason: 'error' })
    }
    opts.onProgress?.(i + 1, bytes)
  }
  return r
}

type PickerWindow = Window & { showDirectoryPicker?: (o?: { mode?: 'read' | 'readwrite'; id?: string }) => Promise<FsDirHandle> }

/** Folder picker. Resolves null on cancel. */
export async function pickFolder(mode: 'read' | 'readwrite', id: string): Promise<FsDirHandle | null> {
  try {
    return await (window as PickerWindow).showDirectoryPicker!({ mode, id })
  } catch (e) {
    if (errName(e) === 'AbortError') return null
    throw e
  }
}

/** Short fingerprint of a selection, so a saved "copied on…" note is dropped when the client's choice changes. */
export function selectionSig(keys: Iterable<string>): string {
  const list = [...keys].sort()
  let h = 5381
  for (const k of list) for (let i = 0; i < k.length; i++) h = ((h << 5) + h + k.charCodeAt(i)) | 0
  return `${list.length}:${(h >>> 0).toString(36)}`
}
