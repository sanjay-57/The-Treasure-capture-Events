import type { FolderStat } from '../scan'
import type { Drive } from '../types'

/**
 * The Events view: each event folder across every drive of the studio, how
 * many full copies exist, how many are offsite, and whether it meets 3-2-1
 * (three copies, one of them offsite; browsers can't tell media types apart,
 * so "two kinds of media" is left to the photographer). Pure, so the same
 * numbers come from local rows (mock mode) or the server's folder totals.
 */

/** A gallery or project the folder seems to belong to. */
export interface EventLink {
  kind: 'gallery' | 'project'
  id: string
  title: string
  to: string
  /** Client names ("Anu & Vel"). */
  names?: string
}

export interface Holder {
  driveId: string
  folder: string
  files: number
  media: number
  bytes: number
  /** Holds at least 90% of the biggest copy's photos and videos. */
  full: boolean
  /** Counts as a copy: a full copy on a drive in use (retired and missing drives don't). */
  counts: boolean
  offsite: boolean
}

export type Rule321 = 'ok' | 'thin' | 'risk'

export interface EventCopies {
  key: string
  name: string
  holders: Holder[]
  copies: number
  offsite: number
  /** ok = 3+ copies with one offsite; thin = 2+ copies; risk = one copy or none. */
  rule: Rule321
  media: number
  bytes: number
  from: string
  to: string
  link?: EventLink
}

const FULL_SHARE = 0.9

/** "2026/Sharma Wedding" and "Sharma_wedding" are the same event: last folder, lower case, letters and digits only. */
export const eventKey = (folder: string) =>
  folder
    .slice(folder.lastIndexOf('/') + 1)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

const words = (s: string) => eventKey(s).split(' ').filter(w => w.length >= 3 && w !== 'and')

/** How well a folder key fits a gallery or project: 3 same title, 2 one holds the other, 1 every client name appears; 0 none. */
function fit(key: string, l: EventLink): number {
  const title = eventKey(l.title)
  if (title && title === key) return 3
  if (title.length >= 4 && (key.includes(title) || (key.length >= 4 && title.includes(key)))) return 2
  const names = words(l.names ?? '')
  const have = new Set(key.split(' '))
  return names.length && names.every(n => have.has(n)) ? 1 : 0
}

export const rule321 = (copies: number, offsite: number): Rule321 => (copies >= 3 && offsite >= 1 ? 'ok' : copies >= 2 ? 'thin' : 'risk')

export function eventCopies(stats: FolderStat[], drives: Pick<Drive, 'id' | 'status' | 'offsite'>[], links: EventLink[] = []): EventCopies[] {
  const byId = new Map(drives.map(d => [d.id, d]))
  const groups = new Map<string, FolderStat[]>()
  for (const s of stats) {
    if (!byId.has(s.driveId)) continue
    const k = eventKey(s.folder)
    if (!k) continue
    const g = groups.get(k)
    if (g) g.push(s)
    else groups.set(k, [s])
  }
  const out: EventCopies[] = []
  for (const [key, g] of groups) {
    // One drive can hold the event twice (2025/X and Backup/X): add them up per drive.
    const per = new Map<string, Holder>()
    let from = ''
    let to = ''
    for (const s of g) {
      const h = per.get(s.driveId)
      if (h) {
        h.files += s.files
        h.media += s.media
        h.bytes += s.bytes
      } else per.set(s.driveId, { driveId: s.driveId, folder: s.folder, files: s.files, media: s.media, bytes: s.bytes, full: false, counts: false, offsite: false })
      if (s.from && (!from || s.from < from)) from = s.from
      if (s.to && (!to || s.to > to)) to = s.to
    }
    const holders = [...per.values()]
    const media = Math.max(...holders.map(h => h.media))
    if (media <= 0) continue
    for (const h of holders) {
      const d = byId.get(h.driveId)!
      h.full = h.media >= media * FULL_SHARE
      h.counts = h.full && d.status === 'ok'
      h.offsite = !!d.offsite
    }
    holders.sort((a, b) => Number(b.counts) - Number(a.counts) || b.media - a.media)
    const copies = holders.filter(h => h.counts).length
    const offsite = holders.filter(h => h.counts && h.offsite).length
    // The name as most drives spell it.
    const names = new Map<string, number>()
    for (const s of g) {
      const n = s.folder.slice(s.folder.lastIndexOf('/') + 1)
      names.set(n, (names.get(n) ?? 0) + 1)
    }
    const name = [...names].sort((a, b) => b[1] - a[1])[0][0]
    let link: EventLink | undefined
    let best = 0
    for (const l of links) {
      const f = fit(key, l)
      if (f > best || (f === best && f > 0 && l.kind === 'project' && link?.kind === 'gallery')) {
        best = f
        link = l
      }
    }
    out.push({ key, name, holders, copies, offsite, rule: rule321(copies, offsite), media, bytes: Math.max(...holders.map(h => h.bytes)), from, to, link })
  }
  return out.sort((a, b) => (a.to < b.to ? 1 : a.to > b.to ? -1 : a.name.localeCompare(b.name)))
}

/** Files on `driveId` with no copy on another drive in use. Retired and missing drives are not backups. */
export function onlyHere<T extends { driveId: string; fingerprint?: string }>(driveId: string, all: T[], usable: Set<string>): number {
  const elsewhere = new Set<string>()
  for (const a of all) if (a.fingerprint && a.driveId !== driveId && usable.has(a.driveId)) elsewhere.add(a.fingerprint)
  let n = 0
  for (const a of all) if (a.driveId === driveId && a.fingerprint && !elsewhere.has(a.fingerprint)) n++
  return n
}
