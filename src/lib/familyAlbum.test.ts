import { describe, expect, it } from 'vitest'
import { DEFAULT_ALBUM, PROOF_SETS } from './data'
import { FAMILY_ALBUM_MAX, decodeFamilyAlbum, encodeFamilyAlbum, familyAlbumUrl } from './familyAlbum'

const photos = PROOF_SETS.traditional.slice(0, 8)
const spec = { ...DEFAULT_ALBUM, title: 'Meena & Arun', subtitle: '14 · 02 · 2027', layout: 'story' }

describe('family album link', () => {
  it('round-trips the design and photos, Tamil included', () => {
    const t = { ...spec, title: 'மீனா & அருண்' }
    expect(decodeFamilyAlbum(encodeFamilyAlbum({ spec: t, photos }))).toEqual({ spec: t, photos })
  })

  it('accepts the hash with its # and builds the URL', () => {
    const url = familyAlbumUrl('https://example.com', { spec, photos })
    expect(url.startsWith('https://example.com/e/album#')).toBe(true)
    expect(decodeFamilyAlbum(url.split('/e/album')[1])?.photos).toEqual(photos)
  })

  it('rejects damaged links and links with no known photos', () => {
    expect(decodeFamilyAlbum('not-a-link')).toBeNull()
    expect(decodeFamilyAlbum(btoa(JSON.stringify({ v: 1, ph: ['nope'] })))).toBeNull()
  })

  it('falls back to defaults for unknown design keys and drops unknown photos', () => {
    const raw = btoa(JSON.stringify({ v: 1, c: 'gold', k: 'x', p: 'y', z: 'z', f: 'q', n: 99, t: 5, s: '', l: 'zzz', ph: ['nope', photos[0]] }))
    const a = decodeFamilyAlbum(raw)!
    expect(a.photos).toEqual([photos[0]])
    expect(a.spec).toMatchObject({ cover: DEFAULT_ALBUM.cover, color: DEFAULT_ALBUM.color, sheets: DEFAULT_ALBUM.sheets, title: '', layout: 'classic' })
  })

  it('caps the photo count so the link stays short', () => {
    const many = Array.from({ length: 100 }, (_, i) => photos[i % photos.length])
    expect(decodeFamilyAlbum(encodeFamilyAlbum({ spec, photos: many }))!.photos).toHaveLength(FAMILY_ALBUM_MAX)
  })
})
