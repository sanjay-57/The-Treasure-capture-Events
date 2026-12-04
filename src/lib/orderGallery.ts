import { albumSheets } from './catalogue'
import type { Cart } from './catalogue'

/**
 * TTC orders on the studio photo pipeline (S4, "TTC as tenant one"). An order points at
 * its gallery with `order.galleryEventId`; the gallery is a studio event under the house
 * studio (src/saas/house.ts). Pure helpers here, so the store, the screens and the tests
 * share them without importing a store.
 */

/**
 * Photos the customer is asked to choose when nobody set a number for the order.
 * Today's rule: one photo per album sheet (24 for soft copies only). The client has not
 * decided a number per package yet (audit C7), so this stays until they do.
 */
export const defaultPhotoQuota = (o: { cart: Cart }) => albumSheets(o.cart) || 24

/** The order's photo quota: the number admin set, else the default above. */
export const orderPhotoQuota = (o: { cart: Cart; photoQuota?: number }) => o.photoQuota ?? defaultPhotoQuota(o)

/** A quota admin may type: a whole number from 1 to 5000. */
export const cleanQuota = (n: unknown): number | undefined => (typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 5000 ? n : undefined)

interface EventLike {
  id: string
  status: string
}
interface OrderLike {
  id: string
  galleryEventId?: string
  selectionSubmittedAt?: string
}

/**
 * What the order must do after its gallery changed (browser-only mock mode; the server does
 * the same inside studio.submitSelection and studio.reopenEvent):
 * - gallery submitted (by the customer or a family member) → the order's selection is submitted;
 * - gallery reopened by admin → the order's selection opens again.
 */
export function galleryEffects(prev: readonly EventLike[], next: readonly EventLike[], orders: readonly OrderLike[]): { submit: string[]; reopen: string[] } {
  const before = new Map(prev.map(e => [e.id, e.status]))
  const submit: string[] = []
  const reopen: string[] = []
  for (const e of next) {
    const was = before.get(e.id)
    if (was === e.status) continue
    const o = orders.find(x => x.galleryEventId === e.id)
    if (!o) continue
    if (e.status === 'submitted' && !o.selectionSubmittedAt) submit.push(o.id)
    else if (e.status === 'open' && (was === 'submitted' || was === 'closed') && o.selectionSubmittedAt) reopen.push(o.id)
  }
  return { submit, reopen }
}
