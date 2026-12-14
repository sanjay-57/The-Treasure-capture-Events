import type { PoseDef } from '../../lib/poses'
import { makePoseImage } from '../../lib/poseRefs'
import { splitName } from '../upload'
import { useOsStore } from '../os/store'

/*
 * The studio's own pose gallery: photos it uploads from its phone or computer,
 * kept in its OS settings (settings.poses). Any of them can be added to a
 * customer's pose list; the list keeps a copy (PosePlan.own) so the customer
 * page never needs the gallery itself.
 */

export const isGalleryPose = (id: string) => id.startsWith('sp-')

/** "bride_walk-2.jpg" → "Bride walk 2"; camera names (IMG_1234, DSC0012, PXL_…) → empty. */
export function titleFromFile(name: string): string {
  const stem = splitName(name).stem.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (!stem || /^\d/.test(stem) || /^(img|dscn?|pxl|mvimg)[\s\d]/i.test(stem) || /^(photo|image|whatsapp image|screenshot)\b/i.test(stem)) return ''
  return (stem.charAt(0).toUpperCase() + stem.slice(1)).slice(0, 80)
}

const newId = () => `sp-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

/**
 * Turns picked files into gallery poses and saves them to the studio's gallery.
 * Unnamed photos are called "Pose 7", "Pose 8"… after what is already there.
 */
export async function addGalleryPhotos(studioId: string, files: File[], untitled: (n: number) => string): Promise<{ added: PoseDef[]; failed: number }> {
  const added: PoseDef[] = []
  let failed = 0
  for (const f of files) {
    try {
      const image = await makePoseImage(f)
      const count = (useOsStore.getState().settings[studioId]?.poses?.length ?? 0) + added.length
      const title = titleFromFile(f.name) || untitled(count + 1)
      added.push({ id: newId(), title: { en: title, ta: title }, events: [], steps: [], image })
    } catch {
      failed++
    }
  }
  if (added.length) {
    const cur = useOsStore.getState().settings[studioId]?.poses ?? []
    useOsStore.getState().updateSettings(studioId, { poses: [...added, ...cur] })
  }
  return { added, failed }
}

export function saveGalleryPose(studioId: string, pose: PoseDef) {
  const cur = useOsStore.getState().settings[studioId]?.poses ?? []
  useOsStore.getState().updateSettings(studioId, { poses: cur.map(p => (p.id === pose.id ? pose : p)) })
}

/** Takes the pose out of the gallery. Lists that already have it keep their copy. */
export function deleteGalleryPose(studioId: string, id: string) {
  const cur = useOsStore.getState().settings[studioId]?.poses ?? []
  useOsStore.getState().updateSettings(studioId, { poses: cur.filter(p => p.id !== id) })
}
