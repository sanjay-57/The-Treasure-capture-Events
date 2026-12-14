import { describe, expect, it } from 'vitest'
import type { FolderStat } from '../scan'
import { eventCopies, eventKey, onlyHere, rule321 } from './copies'

const st = (driveId: string, folder: string, media = 100, extra: Partial<FolderStat> = {}): FolderStat => ({ driveId, folder, files: media, media, bytes: media * 10, from: '2026-01-10T00:00:00.000Z', to: '2026-01-11T00:00:00.000Z', ...extra })
const drives = [
  { id: 'a', status: 'ok' as const },
  { id: 'b', status: 'ok' as const, offsite: true },
  { id: 'c', status: 'ok' as const },
  { id: 'old', status: 'retired' as const },
  { id: 'lost', status: 'missing' as const },
]

describe('events across drives (D6)', () => {
  it('groups the same event under different parent folders and spellings', () => {
    expect(eventKey('2026/Sharma_Wedding')).toBe('sharma wedding')
    const rows = eventCopies([st('a', '2026/Sharma wedding'), st('b', 'Backups/Sharma_Wedding'), st('c', 'Sharma wedding')], drives)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ name: 'Sharma wedding', copies: 3, offsite: 1, rule: 'ok', media: 100 })
  })
  it("retired and missing drives, and partial copies, don't count", () => {
    const [r] = eventCopies([st('a', 'Anu'), st('old', 'Anu'), st('lost', 'Anu'), st('c', 'Anu', 40)], drives)
    expect(r.copies).toBe(1)
    expect(r.rule).toBe('risk')
    const by = Object.fromEntries(r.holders.map(h => [h.driveId, h]))
    expect(by.old).toMatchObject({ full: true, counts: false })
    expect(by.lost).toMatchObject({ full: true, counts: false })
    expect(by.c).toMatchObject({ full: false, counts: false })
    expect(r.holders[0].driveId).toBe('a')
  })
  it('scores 3-2-1', () => {
    expect(rule321(3, 1)).toBe('ok')
    expect(rule321(3, 0)).toBe('thin')
    expect(rule321(2, 1)).toBe('thin')
    expect(rule321(1, 1)).toBe('risk')
    expect(rule321(0, 0)).toBe('risk')
  })
  it('links a folder to its gallery or project, preferring the project', () => {
    const links = [
      { kind: 'gallery' as const, id: 'g1', title: 'Sharma wedding', names: 'Priya & Arun', to: '/studio/galleries/g1' },
      { kind: 'project' as const, id: 'p1', title: 'Sharma wedding', names: 'Priya & Arun', to: '/studio/events/p1' },
      { kind: 'gallery' as const, id: 'g2', title: 'Engagement', names: 'Divya & Karthik', to: '/studio/galleries/g2' },
    ]
    const rows = eventCopies([st('a', '2026/Sharma wedding'), st('a', '2026/Divya Karthik reception'), st('a', 'Misc')], drives, links)
    const by = Object.fromEntries(rows.map(r => [r.key, r.link?.id]))
    expect(by['sharma wedding']).toBe('p1')
    expect(by['divya karthik reception']).toBe('g2')
    expect(by.misc).toBeUndefined()
  })
  it('leaves out folders with no photos or videos and drives of other studios', () => {
    expect(eventCopies([st('a', 'Docs', 0), st('zz', 'Anu')], drives)).toEqual([])
  })
  it('"only copy" ignores copies on retired or missing drives', () => {
    const all = [
      { driveId: 'a', fingerprint: 'f1' },
      { driveId: 'a', fingerprint: 'f2' },
      { driveId: 'a', fingerprint: 'f3' },
      { driveId: 'b', fingerprint: 'f1' },
      { driveId: 'old', fingerprint: 'f2' },
      { driveId: 'a' },
    ]
    expect(onlyHere('a', all, new Set(['a', 'b', 'c']))).toBe(2)
  })
})
