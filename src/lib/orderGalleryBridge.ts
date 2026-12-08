import { useStudioStore } from '../saas/store'
import { galleryEffects } from './orderGallery'
import { useStore } from './store'

/**
 * Mock mode only (no server): when an order's gallery is submitted or reopened in this
 * browser, the order follows, as the server does inside studio.submitSelection and
 * studio.reopenEvent (server/src/policy/actions.ts). Covers the dashboard, the family
 * link and the admin's Selection tab alike.
 */
let bound = false
export function bindOrderGalleryBridge() {
  if (bound) return
  bound = true
  useStudioStore.subscribe((s, prev) => {
    if (s.events === prev.events) return
    const { submit, reopen } = galleryEffects(prev.events, s.events, useStore.getState().orders)
    const ttc = useStore.getState()
    for (const id of submit) ttc.submitGallerySelection(id)
    for (const id of reopen) ttc.reopenSelection(id)
  })
}
