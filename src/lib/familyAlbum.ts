/**
 * Family link for the e-album: `/e/album#<payload>`.
 *
 * The album design and the chosen photo keys travel in the link's hash (base64url JSON),
 * the same way invitation links do, so family can watch without logging in and nothing
 * is sent to a server. When the real server holds the photos, the payload becomes a short
 * token and the page fetches the album instead; the page itself stays the same.
 */
import { ALBUM, DEFAULT_ALBUM, type AlbumSpec } from './data'
import { IMG, type ImgKey } from './images'

export const FAMILY_ALBUM_PATH = '/e/album'

/** Most photos a link carries; keeps the URL short enough for WhatsApp. */
export const FAMILY_ALBUM_MAX = 60

export interface FamilyAlbum {
  spec: AlbumSpec
  /** Stock photo keys, or with `gallery` the proof ids of that gallery. */
  photos: string[]
  /**
   * S4: the share code of the order's gallery. Its photos are private, so the page asks for
   * the gallery PIN (the same one the family uses to choose) before it can show them.
   */
  gallery?: string
}

const GALLERY_CODE = /^[a-z0-9]{4,32}$/
const PROOF_ID = /^[A-Za-z0-9_-]{1,64}$/

interface Wire {
  v: 1
  c: string
  k: string
  p: string
  z: string
  f: string
  n: number
  t: string
  s: string
  l?: string
  ph: string[]
  g?: string
}

const toB64Url = (s: string) => {
  let bin = ''
  for (const b of new TextEncoder().encode(s)) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const fromB64Url = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'))
  return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)))
}

const pick = (list: readonly { key: string }[], v: unknown, fallback: string) =>
  typeof v === 'string' && list.some(o => o.key === v) ? v : fallback

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')

export function encodeFamilyAlbum({ spec, photos, gallery }: FamilyAlbum): string {
  const w: Wire = {
    v: 1,
    c: spec.cover,
    k: spec.color,
    p: spec.paper,
    z: spec.size,
    f: spec.font,
    n: spec.sheets,
    t: spec.title,
    s: spec.subtitle,
    ph: photos.slice(0, FAMILY_ALBUM_MAX),
  }
  if (spec.layout) w.l = spec.layout
  if (gallery) w.g = gallery
  return toB64Url(JSON.stringify(w))
}

/** Null for a damaged or hand-edited link, so the page can say so kindly. */
export function decodeFamilyAlbum(payload: string): FamilyAlbum | null {
  try {
    const w = JSON.parse(fromB64Url(payload.replace(/^#/, ''))) as Partial<Wire>
    if (w.v !== 1 || !Array.isArray(w.ph)) return null
    const gallery = typeof w.g === 'string' && GALLERY_CODE.test(w.g) ? w.g : undefined
    if (w.g !== undefined && !gallery) return null
    const photos = w.ph.filter((k): k is string => typeof k === 'string' && (gallery ? PROOF_ID.test(k) : k in IMG)).slice(0, FAMILY_ALBUM_MAX)
    if (!photos.length) return null
    const sheets = (ALBUM.sheetOptions as readonly number[]).includes(w.n as number) ? (w.n as number) : DEFAULT_ALBUM.sheets
    const spec: AlbumSpec = {
      cover: pick(ALBUM.covers, w.c, DEFAULT_ALBUM.cover),
      color: pick(ALBUM.colors, w.k, DEFAULT_ALBUM.color),
      paper: pick(ALBUM.papers, w.p, DEFAULT_ALBUM.paper),
      size: pick(ALBUM.sizes, w.z, DEFAULT_ALBUM.size),
      font: pick(ALBUM.fonts, w.f, DEFAULT_ALBUM.font),
      sheets,
      title: text(w.t, 80),
      subtitle: text(w.s, 80),
    }
    if (w.l !== undefined) spec.layout = pick(ALBUM.layouts, w.l, ALBUM.layouts[0].key)
    return gallery ? { spec, photos, gallery } : { spec, photos }
  } catch {
    return null
  }
}

export const familyAlbumUrl = (origin: string, album: FamilyAlbum) => `${origin}${FAMILY_ALBUM_PATH}#${encodeFamilyAlbum(album)}`
