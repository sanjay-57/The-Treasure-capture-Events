import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { LAST_RESORT, NOT_AT_HAND, acceptFingerprint, assetsCsv, cameraName, detectScope, diffAssets, duplicateGroups, eventsFromAssets, exifDate, exifToFields, fingerprintOf, folderOf, folderStats, folderTree, kindOf, markerFileIn, matchSelection, needsRemovalConfirm, parseMarker, pathSkipped, searchAssets, sourceFromFiles, splitName, takeFingerprint, toAsset, verifyCsv, verifyReport, type StoredAsset } from './scan'

const at = (d: string) => new Date(d).getTime()
const A = (path: string, extra: Partial<StoredAsset> = {}, driveId = 'd1'): StoredAsset => ({ ...toAsset(driveId, { path, bytes: 100, modified: at('2026-02-01T10:00:00Z') }), ...extra })

describe('names and kinds', () => {
  it('detects kinds case-insensitively', () => {
    expect(kindOf('NEF')).toBe('raw')
    expect(kindOf('cr3')).toBe('raw')
    expect(kindOf('JPG')).toBe('photo')
    expect(kindOf('HEIC')).toBe('photo')
    expect(kindOf('MOV')).toBe('video')
    expect(kindOf('xmp')).toBe('other')
    expect(kindOf('')).toBe('other')
  })
  it('splits filename and extension like Proof.filename', () => {
    expect(splitName('DSC_4821.NEF')).toEqual({ filename: 'DSC_4821', ext: 'NEF' })
    expect(splitName('a.b.jpg')).toEqual({ filename: 'a.b', ext: 'jpg' })
    expect(splitName('README')).toEqual({ filename: 'README', ext: '' })
  })
  it('guesses the event folder, skipping a year level', () => {
    expect(folderOf('2026/Sharma wedding/RAW/DSC_1.NEF')).toBe('2026/Sharma wedding')
    expect(folderOf('Sharma wedding/RAW/DSC_1.NEF')).toBe('Sharma wedding')
    expect(folderOf('2026/DSC_1.NEF')).toBe('2026')
    expect(folderOf('DSC_1.NEF')).toBeUndefined()
  })
  it('skips hidden and system paths', () => {
    expect(pathSkipped('.Spotlight-V100/Store/x')).toBe(true)
    expect(pathSkipped('$RECYCLE.BIN/x.jpg')).toBe(true)
    expect(pathSkipped('System Volume Information/a')).toBe(true)
    expect(pathSkipped('2026/._DSC_1.NEF')).toBe(true)
    expect(pathSkipped('2026/.DS_Store')).toBe(true)
    expect(pathSkipped('.tce-drive.json')).toBe(true)
    expect(pathSkipped('2026/Sharma/DSC_1.NEF')).toBe(false)
  })
  it('builds assets from pass-1 entries', () => {
    const a = toAsset('d1', { path: '2026/Sharma/RAW/DSC_4821.NEF', bytes: 5, modified: at('2026-01-02T00:00:00Z') })
    expect(a).toMatchObject({ id: 'd1:2026/Sharma/RAW/DSC_4821.NEF', filename: 'DSC_4821', ext: 'NEF', kind: 'raw', folder: '2026/Sharma', modifiedAt: '2026-01-02T00:00:00.000Z' })
  })
})

describe('diffAssets', () => {
  it('finds added, removed and changed; keeps metadata for unchanged', () => {
    const prev = [A('a/1.jpg', { camera: 'X', metaAt: 'y' }), A('a/2.jpg'), A('a/3.jpg')]
    const next = [A('a/1.jpg'), A('a/2.jpg', { bytes: 999 }), A('a/4.jpg')]
    const d = diffAssets(prev, next)
    expect(d.added.map(a => a.path)).toEqual(['a/4.jpg'])
    expect(d.removed.map(a => a.path)).toEqual(['a/3.jpg'])
    expect(d.changed.map(a => a.path)).toEqual(['a/2.jpg'])
    expect(d.unchanged[0]).toMatchObject({ path: 'a/1.jpg', camera: 'X', metaAt: 'y' })
  })
  it('treats a new mtime as changed', () => {
    const d = diffAssets([A('x.jpg')], [A('x.jpg', { modifiedAt: '2026-03-01T00:00:00.000Z' })])
    expect(d.changed).toHaveLength(1)
  })
})

describe('derived views', () => {
  const assets = [
    A('2026/Sharma wedding/RAW/DSC_1.NEF', { takenAt: '2026-01-10T05:00:00.000Z', bytes: 30 }),
    A('2026/Sharma wedding/RAW/DSC_2.NEF', { takenAt: '2026-01-11T05:00:00.000Z', bytes: 30 }),
    A('2026/Sharma wedding/RAW/DSC_2.xmp', { modifiedAt: '2026-06-01T00:00:00.000Z', bytes: 1 }),
    A('2026/Sharma wedding/Video/C001.MP4', { takenAt: '2026-01-10T06:00:00.000Z', bytes: 500 }),
    A('Misc/notes.txt'),
  ]
  it('groups events by folder with counts and media date range', () => {
    const ev = eventsFromAssets(assets)
    expect(ev).toHaveLength(1)
    expect(ev[0]).toMatchObject({ folder: '2026/Sharma wedding', files: 4, raws: 2, videos: 1, photos: 0, bytes: 561, from: '2026-01-10T05:00:00.000Z', to: '2026-01-11T05:00:00.000Z' })
  })
  it('builds a folder tree with recursive counts', () => {
    const t = folderTree(assets)
    expect(t.files).toBe(5)
    const y = t.children.find(c => c.name === '2026')!
    expect(y.files).toBe(4)
    const w = y.children[0]
    expect(w.children.map(c => c.name)).toEqual(['RAW', 'Video'])
    expect(w.children[0]).toMatchObject({ files: 3, bytes: 61, path: '2026/Sharma wedding/RAW' })
  })
  it('groups duplicates by fingerprint, or name and size, around one drive (D7)', () => {
    const g = duplicateGroups(
      [
        A('a.jpg', { fingerprint: 'f1' }, 'd2'),
        A('b.jpg', { fingerprint: 'f1' }),
        A('c.jpg', { fingerprint: 'f2' }),
        A('x/IMG_1.JPG', { bytes: 300 }),
        A('y/img_1.jpg', { bytes: 300 }, 'd2'),
        A('z/IMG_1.JPG', { bytes: 301 }, 'd2'),
        A('n.txt'),
        A('m/n.txt', {}, 'd2'),
        A('p.jpg', { fingerprint: 'f9' }, 'd2'),
        A('q.jpg', { fingerprint: 'f9' }, 'd3'),
      ],
      'd1',
    )
    // Sidecars and other files never group; groups without a d1 file are left out; most bytes first.
    expect(g.map(x => [x.key, x.by, x.count])).toEqual([
      ['n:img_1.jpg:300', 'name', 2],
      ['f:f1', 'fingerprint', 2],
    ])
    // This drive's file first.
    expect(g[1].rows.map(a => a.driveId)).toEqual(['d1', 'd2'])
  })
  it('searches by text, kind, folder, camera and date; caps rows', () => {
    const rows = [...assets, A('2025/Old/IMG_1.JPG', { camera: 'Canon EOS R5', takenAt: '2025-05-05T00:00:00.000Z' })]
    expect(searchAssets(rows, { text: 'dsc_2' }).total).toBe(2)
    expect(searchAssets(rows, { kind: 'raw' }).total).toBe(2)
    expect(searchAssets(rows, { folder: 'video' }).total).toBe(1)
    expect(searchAssets(rows, { camera: 'eos' }).rows[0].filename).toBe('IMG_1')
    expect(searchAssets(rows, { from: '2026-01-11', to: '2026-01-31' }).total).toBe(1)
    const capped = searchAssets(rows, {}, 2)
    expect(capped.rows).toHaveLength(2)
    expect(capped.total).toBe(6)
  })
  it('exports CSV with quoting', () => {
    const csv = assetsCsv([A('a/b, c.jpg')], () => ({ label: 'Drive "A"', kept: 'Shelf 1' }))
    const line = csv.split('\n')[1]
    expect(line.startsWith('"Drive ""A""",Shelf 1,"a/b, c.jpg"')).toBe(true)
  })
})

describe('matchSelection', () => {
  const assets = [
    A('2026/Sharma/RAW/DSC_1.NEF'),
    A('2026/Sharma/RAW/DSC_2.NEF'),
    A('2026/Sharma/JPG/DSC_1.JPG'),
    A('2026/Sharma/JPG/DSC_3.JPG'),
    A('Backup/Sharma/DSC_1.NEF', {}, 'd2'),
    A('Backup/Sharma/DSC_2.NEF', {}, 'd2'),
  ]
  it('prefers RAW, groups by folder, reports missing and backups', () => {
    const m = matchSelection(['DSC_1', 'dsc_2', 'DSC_3', 'DSC_9', 'DSC_9'], assets)
    expect(m.best.get('dsc_1')?.ext).toBe('NEF')
    expect(m.best.get('dsc_3')?.ext).toBe('JPG')
    expect(m.missing).toEqual(['DSC_9'])
    expect(m.locations[0]).toEqual({ driveId: 'd1', dir: '2026/Sharma/RAW', count: 2 })
    expect(m.alsoOn).toEqual([{ driveId: 'd2', count: 2 }])
  })
  it('only uses retired drives as a last resort', () => {
    const m = matchSelection(['DSC_1'], assets, new Set(['d1']))
    expect(m.best.get('dsc_1')?.driveId).toBe('d2')
  })
  it('counts the chosen files a drive could hand over to an equal copy elsewhere', () => {
    const m = matchSelection(['DSC_1', 'DSC_2', 'DSC_3'], assets)
    // DSC_1 and DSC_2 are RAW on d2 as well; DSC_3 is only on d1.
    expect(m.spare.get('d1')).toBe(2)
  })
  it('a drive that is not at hand gives way to an equal copy, but its RAW still beats a JPEG elsewhere', () => {
    const cost = (id: string) => (id === 'd1' ? NOT_AT_HAND : 0)
    const m = matchSelection(['DSC_1', 'DSC_3'], [...assets, A('Proofs/DSC_3.NEF', {}, 'd1'), A('Jpegs/DSC_3.JPG', {}, 'd2')], cost)
    expect(m.best.get('dsc_1')?.driveId).toBe('d2')
    expect(m.best.get('dsc_3')).toMatchObject({ driveId: 'd1', ext: 'NEF' })
    expect(m.spare.get('d1')).toBeUndefined()
  })
  it('a missing drive comes after a retired one', () => {
    const cost = (id: string) => (id === 'd1' ? 2 * LAST_RESORT : id === 'd2' ? LAST_RESORT : 0)
    expect(matchSelection(['DSC_1'], assets, cost).best.get('dsc_1')?.driveId).toBe('d2')
  })
})

describe('EXIF mapping', () => {
  it('maps exifr output to asset fields', () => {
    expect(
      exifToFields({ Make: 'NIKON CORPORATION', Model: 'NIKON Z 6_2', DateTimeOriginal: new Date('2026-01-10T05:00:00Z'), BodySerialNumber: '6012345', LensModel: 'NIKKOR Z 24-70mm f/2.8 S', ExifImageWidth: 6048, ExifImageHeight: 4024 }),
    ).toEqual({ takenAt: '2026-01-10T05:00:00.000Z', camera: 'NIKON Z 6_2', serial: '6012345', lens: 'NIKKOR Z 24-70mm f/2.8 S', w: 6048, h: 4024 })
  })
  it('falls back across tag names and ignores junk', () => {
    const f = exifToFields({ Make: 'SONY', Model: 'ILCE-7M4', CreateDate: '2026:03:14 10:22:01', SerialNumber: 123, ImageWidth: 7008, ImageHeight: 0 })
    expect(f.camera).toBe('SONY ILCE-7M4')
    expect(f.serial).toBe('123')
    expect(f.w).toBe(7008)
    expect(f.h).toBeUndefined()
    expect(f.takenAt).toBe(new Date(2026, 2, 14, 10, 22, 1).toISOString())
    expect(exifToFields(null)).toEqual({})
  })
  it('dedupes make in camera names', () => {
    expect(cameraName('Canon', 'Canon EOS R5')).toBe('Canon EOS R5')
    expect(cameraName(undefined, 'X100V')).toBe('X100V')
    expect(cameraName('FUJIFILM', undefined)).toBe('FUJIFILM')
  })
  it('rejects empty EXIF dates', () => {
    expect(exifDate('0000:00:00 00:00:00')).toBeUndefined()
    expect(exifDate(42)).toBeUndefined()
  })
})

describe('fingerprint and marker', () => {
  it('is size plus SHA-1 of the first 1 MB', async () => {
    const big = new Uint8Array(1024 * 1024 + 10).map((_, i) => i % 251)
    const expected = createHash('sha1').update(big.subarray(0, 1024 * 1024)).digest('hex')
    expect(await fingerprintOf(big.length, big)).toBe(`${big.length}-${expected}`)
    const small = new Uint8Array([1, 2, 3])
    expect(await fingerprintOf(3, small.buffer)).toBe(`3-${createHash('sha1').update(small).digest('hex')}`)
  })
  it('parses the drive marker defensively', () => {
    expect(parseMarker('{"markerId":"u1","studioId":"s","label":"A","createdAt":"t"}')).toEqual({ markerId: 'u1', studioId: 's', label: 'A', createdAt: 't' })
    expect(parseMarker('{"label":"A"}')).toBeNull()
    expect(parseMarker('not json')).toBeNull()
  })
})

describe('safe scans (D2, D3)', () => {
  const meta = { camera: 'Canon EOS R5', takenAt: '2026-01-10T05:00:00.000Z', fingerprint: '100-abc', metaAt: 'x' }
  it('matches a renamed folder on name, size and date and keeps the camera details', () => {
    const prev = [A('2026/Sharma/RAW/DSC_1.NEF', meta), A('2026/Sharma/RAW/DSC_2.NEF')]
    const next = [A('2026/Sharma wedding/RAW/DSC_1.NEF'), A('2026/Sharma wedding/RAW/DSC_2.NEF', { bytes: 555 })]
    const d = diffAssets(prev, next)
    expect(d.moved).toHaveLength(1)
    expect(d.moved[0].from.path).toBe('2026/Sharma/RAW/DSC_1.NEF')
    expect(d.moved[0].to).toMatchObject({ id: 'd1:2026/Sharma wedding/RAW/DSC_1.NEF', path: '2026/Sharma wedding/RAW/DSC_1.NEF', folder: '2026/Sharma wedding', ...meta })
    // Different size: not the same file.
    expect(d.added.map(a => a.path)).toEqual(['2026/Sharma wedding/RAW/DSC_2.NEF'])
    expect(d.removed.map(a => a.path)).toEqual(['2026/Sharma/RAW/DSC_2.NEF'])
  })
  it('pairs each vanished file with one new path only', () => {
    const d = diffAssets([A('a/IMG_1.JPG', meta)], [A('b/IMG_1.JPG'), A('c/IMG_1.JPG')])
    expect(d.moved).toHaveLength(1)
    expect(d.added).toHaveLength(1)
    expect(d.removed).toHaveLength(0)
  })
  it('keeps the rows of unreadable folders and files instead of removing them', () => {
    const prev = [A('Locked/a.jpg'), A('Locked/sub/b.jpg'), A('Open/c.jpg'), A('Open/bad.jpg'), A('Open/gone.jpg')]
    const d = diffAssets(prev, [A('Open/c.jpg')], { unreadable: ['Locked', 'Open/bad.jpg'] })
    expect(d.kept.map(a => a.path).sort()).toEqual(['Locked/a.jpg', 'Locked/sub/b.jpg', 'Open/bad.jpg'])
    expect(d.removed.map(a => a.path)).toEqual(['Open/gone.jpg'])
  })
  it('a subfolder scan only touches that folder', () => {
    const prev = [A('2025/Old/a.jpg'), A('2026/Sharma/RAW/1.NEF'), A('2026/Sharma/RAW/2.NEF')]
    const d = diffAssets(prev, [A('2026/Sharma/RAW/1.NEF')], { scope: '2026/Sharma' })
    expect(d.kept.map(a => a.path)).toEqual(['2025/Old/a.jpg'])
    expect(d.removed.map(a => a.path)).toEqual(['2026/Sharma/RAW/2.NEF'])
  })
  it('finds where a picked subfolder sits on the drive', () => {
    const prev = [A('2025/Old/a.jpg'), A('2026/Sharma/RAW/1.NEF'), A('2026/Sharma/RAW/2.NEF'), A('Backup/Other/x.jpg')]
    expect(detectScope('Sharma', prev, [{ path: 'RAW/1.NEF' }, { path: 'RAW/2.NEF' }, { path: 'RAW/3.NEF' }])).toBe('2026/Sharma')
    // The top folder of the drive: paths line up as they are.
    expect(detectScope('Drive A', prev, [{ path: '2026/Sharma/RAW/1.NEF' }])).toBe('')
    // A folder of that name, but none of its files: not a subfolder scan.
    expect(detectScope('Sharma', prev, [{ path: 'new/1.jpg' }, { path: 'new/2.jpg' }])).toBe('')
    expect(detectScope('Sharma', [], [{ path: 'RAW/1.NEF' }])).toBe('')
  })
  it('asks before removing more than 20% of a drive', () => {
    expect(needsRemovalConfirm(20, 100)).toBe(false)
    expect(needsRemovalConfirm(21, 100)).toBe(true)
    expect(needsRemovalConfirm(1, 2)).toBe(true)
    expect(needsRemovalConfirm(0, 100)).toBe(false)
    expect(needsRemovalConfirm(5, 0)).toBe(false)
  })
})

describe('drive marker on Firefox and Safari (D4)', () => {
  const file = (rel: string, text = 'x') => {
    const f = new File([text], rel.slice(rel.lastIndexOf('/') + 1))
    Object.defineProperty(f, 'webkitRelativePath', { value: rel })
    return f
  }
  it('reads .tce-drive.json from the picked folder list', async () => {
    const marker = JSON.stringify({ markerId: 'u-1', studioId: 's', label: 'Drive A', createdAt: 't' })
    const files = [file('Drive A/2026/x.jpg'), file('Drive A/2026/.tce-drive.json', '{"markerId":"wrong"}'), file('Drive A/.tce-drive.json', marker)]
    expect(markerFileIn(files)?.webkitRelativePath).toBe('Drive A/.tce-drive.json')
    const src = await sourceFromFiles(files)
    expect(src).toMatchObject({ reader: 'input', rootName: 'Drive A', canWrite: false, marker: { markerId: 'u-1', label: 'Drive A' } })
  })
  it('no marker, or a broken one, means "ask which drive"', async () => {
    expect((await sourceFromFiles([file('B/x.jpg')]))?.marker).toBeNull()
    expect((await sourceFromFiles([file('B/.tce-drive.json', 'oops')]))?.marker).toBeNull()
    expect(await sourceFromFiles([])).toBeNull()
  })
})

describe('search and folder totals (D7, D8)', () => {
  it('sorts every match before capping', () => {
    const rows = [A('z/1.jpg'), A('b/1.jpg'), A('a/10.jpg'), A('a/9.jpg')]
    expect(searchAssets(rows, { kind: 'photo' }, 2).rows.map(a => a.path)).toEqual(['a/9.jpg', 'a/10.jpg'])
    expect(searchAssets(rows, { kind: 'photo' }, 2).total).toBe(4)
  })
  it('totals event folders per drive', () => {
    const s = folderStats([A('2026/X/1.NEF', { takenAt: '2026-01-02T00:00:00.000Z' }), A('2026/X/1.xmp', { bytes: 1 }), A('2026/X/2.jpg', {}, 'd2'), A('root.jpg')])
    expect(s).toHaveLength(2)
    expect(s.find(x => x.driveId === 'd1')).toMatchObject({ folder: '2026/X', files: 2, media: 1, bytes: 101, from: '2026-01-02T00:00:00.000Z', to: '2026-01-02T00:00:00.000Z' })
  })
})

describe('verify (D5)', () => {
  it('keeps the earlier fingerprint until the change is accepted', () => {
    const prev = A('a.NEF', { fingerprint: 'old', metaAt: 'x' })
    const next: StoredAsset = { ...prev }
    expect(takeFingerprint(prev, next, 'new', true)).toBe(true)
    expect(next).toMatchObject({ fingerprint: 'old', fpNow: 'new' })
    // Verified again, still different: still compared with the first reading.
    const again: StoredAsset = { ...next }
    expect(takeFingerprint(next, again, 'newer', true)).toBe(true)
    expect(again).toMatchObject({ fingerprint: 'old', fpNow: 'newer' })
    // Reads like the original again: the flag goes.
    const back: StoredAsset = { ...again }
    expect(takeFingerprint(again, back, 'old', true)).toBe(false)
    expect(back.fpNow).toBeUndefined()
    // Accepting adopts the new reading.
    expect(acceptFingerprint(again)).toMatchObject({ fingerprint: 'newer' })
    expect('fpNow' in acceptFingerprint(again)).toBe(false)
    // A normal scan, or a file never fingerprinted: just take it.
    const plain: StoredAsset = { ...prev }
    expect(takeFingerprint(prev, plain, 'new', false)).toBe(false)
    expect(plain.fingerprint).toBe('new')
    const fresh = A('b.NEF')
    expect(takeFingerprint(fresh, fresh, 'f', true)).toBe(false)
  })
  it('a moved file keeps a pending verify result', () => {
    const d = diffAssets([A('old/a.NEF', { fingerprint: 'old', fpNow: 'new', metaAt: 'x' })], [A('new/a.NEF')])
    expect(d.moved[0].to).toMatchObject({ fingerprint: 'old', fpNow: 'new' })
  })
  it('lists which files changed, went missing, are new or could not be read', () => {
    const prev = [A('a.NEF'), A('b.NEF'), A('c.NEF'), A('d.NEF')]
    const next = [A('a.NEF'), A('b.NEF', { bytes: 999 }), A('d.NEF'), A('e.NEF')]
    const diff = diffAssets(prev, next)
    const items = verifyReport({ diff, notFound: diff.removed }, { mismatchedPaths: ['d.NEF'], unreadablePaths: ['a.NEF'] }, next)
    expect(items.map(i => [i.kind, i.path, i.bytes])).toEqual([
      ['content', 'd.NEF', 100],
      ['unreadable', 'a.NEF', 100],
      ['missing', 'c.NEF', 100],
      ['changed', 'b.NEF', 999],
      ['new', 'e.NEF', 100],
    ])
    expect(verifyCsv(items, { label: 'Drive A' }).split('\n')[1]).toBe('Drive A,content,d.NEF,100')
    expect(verifyReport({ diff: diffAssets(prev, prev), notFound: [] }, null)).toEqual([])
  })
})
