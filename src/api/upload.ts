import { api } from './client'

/**
 * Sends one browser-made preview + thumbnail to the server. The proof record is added by studio.addProofs.
 * chapter and name only name the folder and file in storage (Reception/DSC_0001_…).
 */
export async function uploadProofFiles(eventId: string, proofId: string, preview: Blob, thumb: Blob, hints: { chapter?: string; name?: string } = {}) {
  const form = new FormData()
  form.append('preview', preview, `${proofId}.jpg`)
  form.append('thumb', thumb, `${proofId}.t.jpg`)
  const q = new URLSearchParams()
  if (hints.chapter) q.set('chapter', hints.chapter)
  if (hints.name) q.set('name', hints.name)
  const qs = q.toString()
  return api<{ url: string; thumbUrl: string; bytes: number }>(`/api/upload/proof/${eventId}/${proofId}${qs ? `?${qs}` : ''}`, { form })
}

/** CMS photos and logos. Returns a URL the site can use like any image URL. */
export async function uploadFile(file: Blob, name = 'file') {
  const form = new FormData()
  form.append('file', file, name)
  return api<{ url: string; bytes: number; type: string }>('/api/upload/file', { form })
}
