import { useEffect, useState } from 'react'
import { idbAll, idbPutMany } from '../blobs'
import { acceptFingerprint, type StoredAsset } from '../scan'
import { useStudioStore } from '../store'
import type { Drive } from '../types'
import { catalogueOnServer, readStamp, serverCounts, serverSink, syncDrive, uploadAll, writeStamp } from './catalogue'

/**
 * Asset reads for the drive screens. Assets live in IndexedDB (200k+ per
 * drive), so they are loaded per drive on demand and cached in memory until a
 * scan or delete invalidates that drive.
 */

const cache = new Map<string, StoredAsset[]>()
const listeners = new Set<() => void>()

export function invalidateAssets(driveId?: string) {
  if (driveId) cache.delete(driveId)
  else cache.clear()
  listeners.forEach(f => f())
}

async function load(driveId: string): Promise<StoredAsset[]> {
  const hit = cache.get(driveId)
  if (hit) return hit
  const local = await idbAll<StoredAsset>('assets', 'driveId', driveId)
  // LAN mode: read the server's copy when this browser has none or an older one.
  const rows = await syncDrive(driveId, local, useStudioStore.getState().drives.find(d => d.id === driveId)?.lastScanAt)
  cache.set(driveId, rows)
  return rows
}

/** All assets of the given drives, or null while loading. */
export function useDriveAssets(driveIds: string[]): StoredAsset[] | null {
  const key = driveIds.join('|')
  const [tick, setTick] = useState(0)
  const [state, setState] = useState<{ key: string; tick: number; rows: StoredAsset[] } | null>(null)
  useEffect(() => {
    const f = () => setTick(t => t + 1)
    listeners.add(f)
    return () => {
      listeners.delete(f)
    }
  }, [])
  useEffect(() => {
    let live = true
    const ids = key ? key.split('|') : []
    Promise.all(ids.map(load))
      .then(parts => live && setState({ key, tick, rows: parts.length === 1 ? parts[0] : parts.flat() }))
      .catch(() => live && setState({ key, tick, rows: [] }))
    return () => {
      live = false
    }
  }, [key, tick])
  return state && state.key === key ? state.rows : null
}

/**
 * LAN mode, on the drives list: sends this browser's rows for any drive the
 * server holds none of (scanned before the catalogue moved to the server) or
 * whose last push failed. Runs once per visit, quietly.
 */
export function useCatalogueUpload(drives: Drive[]) {
  const key = drives.map(d => d.id).join('|')
  useEffect(() => {
    if (!catalogueOnServer() || !key) return
    let live = true
    const list = useStudioStore.getState().drives.filter(d => key.split('|').includes(d.id))
    serverCounts()
      .then(async counts => {
        for (const d of list) {
          if (!live) return
          const stamp = readStamp(d.id)
          if (!stamp.dirty && (counts[d.id] ?? 0) > 0) continue
          const local = await idbAll<StoredAsset>('assets', 'driveId', d.id)
          if (!local.length) continue
          await uploadAll(d.id, local)
          writeStamp(d.id, { at: d.lastScanAt })
        }
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [key])
}

/**
 * After a verify: the photographer says the files that read differently are
 * fine, so their new fingerprint becomes the one to check against. Returns
 * how many rows changed.
 */
export async function acceptFingerprints(driveId: string, rows: StoredAsset[]): Promise<number> {
  const done = rows.filter(a => a.driveId === driveId && a.fpNow).map(acceptFingerprint)
  if (!done.length) return 0
  await idbPutMany('assets', done)
  if (catalogueOnServer()) {
    const sink = serverSink(driveId)
    await sink.put(done)
    await sink.flush()
    // A newer lastScanAt makes other laptops read the rows again (as ScanFlow's finish does).
    const at = new Date().toISOString()
    useStudioStore.getState().updateDrive(driveId, { lastScanAt: at })
    writeStamp(driveId, { at, dirty: sink.failed })
  }
  invalidateAssets(driveId)
  return done.length
}

export const SIX_MONTHS_MS = 182 * 86_400_000

/** Not scanned for six months (or never). Retired drives are never stale. */
export const isStale = (d: Drive, now = Date.now()) => d.status !== 'retired' && (!d.lastScanAt || now - new Date(d.lastScanAt).getTime() > SIX_MONTHS_MS)

export const NOT_SEEN_MS = 30 * 86_400_000

/** When the drive was last plugged in here: a scan, a verify, or a scan that was stopped. */
export const lastSeenOf = (d: Drive) => d.lastSeenAt ?? d.lastScanAt

/** In use, but not plugged in for 30 days (counted from when it was added if never seen). Missing and retired drives aren't flagged. */
export const notSeen = (d: Drive, now = Date.now()) => d.status === 'ok' && now - new Date(lastSeenOf(d) ?? d.createdAt).getTime() > NOT_SEEN_MS

/** "2 TB", "500gb", "1.5 T", "931" (GB) → bytes (decimal units, as drives are sold). Empty → undefined. */
export function parseCapacity(input: string): number | undefined | null {
  const s = input.trim().toLowerCase().replace(/,/g, '')
  if (!s) return undefined
  const m = s.match(/^(\d+(?:\.\d+)?)\s*(t|tb|g|gb|m|mb)?$/)
  if (!m) return null
  const n = parseFloat(m[1])
  const unit = m[2]?.[0] ?? 'g'
  const mult = unit === 't' ? 1e12 : unit === 'm' ? 1e6 : 1e9
  return n > 0 ? Math.round(n * mult) : null
}

/** Bytes → the short form parseCapacity reads back ("2 TB", "500 GB"). */
export function capacityText(bytes?: number): string {
  if (!bytes) return ''
  if (bytes >= 1e12) return `${+(bytes / 1e12).toFixed(2)} TB`
  return `${+(bytes / 1e9).toFixed(1)} GB`
}

export function downloadText(name: string, text: string, type = 'text/csv') {
  const url = URL.createObjectURL(new Blob(['﻿' + text], { type: `${type};charset=utf-8` }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export const nf = (n: number) => n.toLocaleString('en-IN')
