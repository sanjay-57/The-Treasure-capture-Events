import { isLan } from '../api/mode'
import { uploadFile } from '../api/upload'
import { idbDel, idbPut } from '../saas/blobs'
import { useStoredUrl } from './idbUrl'
import { RAW_EXTS, prepareFile, splitName } from '../saas/upload'
import type { PoseRef } from './store'

/*
 * Reference photos the client adds to their pose guide from their own gallery.
 *
 * Every file is turned into a 2048 px JPEG + 480 px thumbnail in the browser
 * (EXIF rotation applied), so the studio gets one format whatever the phone
 * or PC sent. Formats:
 *  - JPEG, PNG, WebP, GIF, AVIF, BMP: decoded by the browser.
 *  - HEIC / HEIF (iPhone): Safari decodes them; everywhere else the heic-to
 *    decoder (libheif, LGPL, ~3 MB) is loaded on demand, only for those files.
 *  - Camera RAW (DNG, CR2, CR3, NEF, ARW, RAF, ORF, RW2): the full-size JPEG
 *    preview the camera embeds is used, as in the photographer uploader.
 *  - TIFF: works where the browser decodes it (Safari); otherwise the client
 *    is asked to send a JPG.
 * Storage: the studio server in LAN mode, IndexedDB in the browser-only demo.
 */

export const POSE_REF_ACCEPT = [
  'image/*',
  ...['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'bmp', 'heic', 'heif', 'tif', 'tiff'].map(e => `.${e}`),
  ...RAW_EXTS.map(e => `.${e.toLowerCase()}`),
].join(',')

/** Bigger than any phone photo or RAW we expect; stops someone picking a video by mistake. */
const MAX_INPUT_BYTES = 120 * 1024 * 1024

const IMAGE_EXT = new Set(['JPG', 'JPEG', 'PNG', 'WEBP', 'GIF', 'AVIF', 'BMP', 'HEIC', 'HEIF', 'TIF', 'TIFF', ...RAW_EXTS])
const isHeic = (f: File) => /^image\/hei[cf]/i.test(f.type) || /^HEI[CF]$/.test(splitName(f.name).ext)
const isTiff = (f: File) => /tiff/i.test(f.type) || /^TIFF?$/.test(splitName(f.name).ext)

export class RefError extends Error {
  constructor(public code: 'not_image' | 'too_big' | 'tiff' | 'heic' | 'decode') {
    super(code)
  }
}

export const isImageFile = (f: File) => f.type.startsWith('image/') || IMAGE_EXT.has(splitName(f.name).ext)

async function prepare(file: File) {
  if (!isImageFile(file)) throw new RefError('not_image')
  if (file.size > MAX_INPUT_BYTES) throw new RefError('too_big')
  try {
    const r = await prepareFile(file, { watermark: '' })
    if (r.kind === 'ok') return r.data
  } catch {
    /* fall through to the format-specific paths */
  }
  if (isHeic(file)) {
    try {
      const { heicTo } = await import('heic-to')
      const jpg = await heicTo({ blob: file, type: 'image/jpeg', quality: 0.92 })
      const r = await prepareFile(new File([jpg], `${splitName(file.name).stem}.jpg`, { type: 'image/jpeg' }), { watermark: '' })
      if (r.kind === 'ok') return r.data
    } catch {
      throw new RefError('heic')
    }
  }
  throw new RefError(isTiff(file) ? 'tiff' : 'decode')
}

const newId = () => `pr${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

/** File → stored preview + thumbnail → the PoseRef to add to the order. */
export async function makePoseRef(file: File, by: PoseRef['by']): Promise<PoseRef> {
  const data = await prepare(file)
  const id = newId()
  const base = { id, name: file.name.slice(0, 200), w: data.w, h: data.h, by, at: new Date().toISOString() }
  if (isLan()) {
    const [full, small] = await Promise.all([uploadFile(data.preview, `${id}.jpg`), uploadFile(data.thumb, `${id}.t.jpg`)])
    return { ...base, src: full.url, thumb: small.url }
  }
  await idbPut('uploads', data.preview, `poseref:${id}`)
  await idbPut('uploads', data.thumb, `poseref:${id}.t`)
  return { ...base, src: `idb:poseref:${id}`, thumb: `idb:poseref:${id}.t` }
}

/** Frees the demo copies; server files stay (they are small and unlisted). */
export async function forgetPoseRef(ref: PoseRef) {
  for (const s of [ref.src, ref.thumb]) if (s.startsWith('idb:')) await idbDel('uploads', s.slice(4)).catch(() => {})
}

/** A usable <img> URL for a stored ref (object URL for the demo copies). */
export const useRefUrl = useStoredUrl

/**
 * Photo for a pose the studio adds to its library: any format above, made
 * into one JPEG of at most 1200 px on the long edge (cards are 3:4 and crop).
 */
export async function makePoseImage(file: File): Promise<string> {
  const data = await prepare(file)
  const bitmap = await createImageBitmap(data.preview)
  const s = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * s)
  canvas.height = Math.round(bitmap.height * s)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new RefError('decode')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const jpg = await new Promise<Blob>((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new RefError('decode'))), 'image/jpeg', 0.84))
  const id = newId().replace('pr', 'pi')
  if (isLan()) return (await uploadFile(jpg, `${id}.jpg`)).url
  await idbPut('uploads', jpg, `pose:${id}`)
  return `idb:pose:${id}`
}
