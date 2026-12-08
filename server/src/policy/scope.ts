import { COLLECTIONS, type Change, type Coll, type Snapshot } from '../../../src/api/collections'
import type { Grants } from '../auth/grants'
import type { Doc, Docs } from '../docs'
import { phone10 } from '../util'
import { deriveStatus, linksLive } from '../../../src/saas/usage'
import { HOUSE_STUDIO_ID } from '../../../src/saas/house'

type D = Record<string, any>

/** Studio fields a customer page needs (brand, picker, link status). The rest stays with the studio. */
const BRAND = ['id', 'name', 'slug', 'logoUrl', 'accent', 'watermark', 'whatsapp', 'lang', 'defaultQuota', 'defaultWindowDays', 'sub', 'pickerVersion', 'featureDefaults', 'portalBanner', 'cancelledAt', 'onboarded'] as const
/** Crew fields the client dashboard's team card shows. Phone and availability stay with the studio. */
const WORKER_PUBLIC = ['id', 'name', 'role', 'district', 'rating', 'jobs'] as const

/** Same length as the PIN so the PIN boxes render; the real check happens on the server. */
export const maskPin = (d: D) => (typeof d.pin === 'string' && d.pin ? { ...d, pin: '•'.repeat(d.pin.length) } : d)
export const brand = (d: D) => pick(d, BRAND)

const pick = (d: D, keys: readonly string[]) => Object.fromEntries(keys.filter(k => k in d).map(k => [k, d[k]]))
const omit = (d: D, keys: string[]) => Object.fromEntries(Object.entries(d).filter(([k]) => !keys.includes(k)))

/**
 * Answers "may this session see / touch that record" for one request.
 * Lookups hit SQLite and are memoised for the request.
 */
export class Scope {
  private memo = new Map<string, any>()
  /**
   * `acting` is set for POST /api/act: writes then also need a running subscription
   * (studio) or a live link with the feature switched on (customer). Reads stay as they are,
   * so a paused studio still sees its own data behind the renew screen.
   */
  constructor(public g: Grants, private docs: Docs, private acting = false) {}

  get admin() {
    return !!this.g.admin
  }
  private doc(coll: Coll, id: string | undefined): D | undefined {
    if (!id) return undefined
    const k = coll + ':' + id
    if (!this.memo.has(k)) this.memo.set(k, this.docs.get(coll, id))
    return this.memo.get(k)
  }
  private cached<T>(k: string, f: () => T): T {
    if (!this.memo.has(k)) this.memo.set(k, f())
    return this.memo.get(k)
  }

  /** The session's own studio, whatever its subscription state (profile, plan choice). */
  isStudio(id: unknown) {
    return !!this.g.studioId && this.g.studioId === id
  }
  /** The session's own studio; when acting, its paid term must also be running. */
  ownsStudio(id: unknown) {
    return this.isStudio(id) && (!this.acting || this.studioActive(id))
  }
  /** The project whose gallery this event is, if any. */
  linkedProject(eventId: string, studioId: string): D | undefined {
    return this.cached('lp:' + eventId, () => this.docs.by('projects', 'owner', studioId).map(d => d.doc).find(p => p.galleryEventId === eventId))
  }
  exists(coll: Coll, id: unknown) {
    return typeof id === 'string' && !!this.doc(coll, id)
  }
  ownsOrder(id: unknown, doc?: D) {
    if (typeof id !== 'string') return false
    if (this.g.orderIds.includes(id)) return true
    const o = doc ?? this.doc('orders', id)
    return !!o && !!this.g.customer && phone10(o.client?.contact) === this.g.customer
  }
  ownsEvent(id: unknown, doc?: D) {
    const e = doc ?? this.doc('events', id as string)
    return !!e && this.ownsStudio(e.studioId)
  }
  /** The studio is paid and running: its own writes are allowed. */
  studioActive(id: unknown) {
    const s = this.doc('studios', id as string)
    return !!s && deriveStatus(s as any) === 'active'
  }
  /** The studio's customer links still open (paid, or inside the grace days after a lapse). */
  studioLinksLive(id: unknown) {
    const s = this.doc('studios', id as string)
    return !!s && linksLive(s as any)
  }
  /**
   * Customer side of a gallery: opened with its PIN, linked to a project (same studio) opened
   * with its PIN, or made for the customer's verified phone. Closed once the studio's links lapse.
   */
  gateEvent(id: unknown, doc?: D) {
    if (typeof id !== 'string') return false
    const e = doc ?? this.doc('events', id)
    if (!e || !this.studioLinksLive(e.studioId)) return false
    // A cancelled project closes its gallery for every customer path, the verified phone too.
    if (this.linkedProject(id, e.studioId)?.status === 'cancelled') return false
    const opened =
      this.g.gates.events.includes(id) ||
      // Only a project of the same studio can lend its PIN to a gallery.
      this.gatedProjects().some(p => p.galleryEventId === id && p.studioId === e.studioId) ||
      (!!this.g.customer && phone10(e.clientPhone) === this.g.customer) ||
      this.ownsOrderGallery(id, e)
    if (!opened || !this.acting) return opened
    // Writes also need the studio to have left the gallery switched on for this customer.
    return this.linkedProject(id, e.studioId)?.features?.gallery !== false && this.orderGalleryOn(id, e)
  }
  /** S4: the gallery of one of this customer's own TTC orders (house studio only). */
  ownsOrderGallery(id: string, e: D) {
    return e.studioId === HOUSE_STUDIO_ID && this.customerOrders().some(o => o.doc.galleryEventId === id)
  }
  /** A TTC order whose gallery this is has not switched the gallery off. */
  private orderGalleryOn(id: string, e: D) {
    if (e.studioId !== HOUSE_STUDIO_ID) return true
    return this.cached('og:' + id, () => this.docs.by('orders', 'parent', id).every(o => o.doc.features?.gallery !== false))
  }
  seesEvent(id: unknown, doc?: D) {
    return this.admin || this.ownsEvent(id, doc) || this.gateEvent(id, doc)
  }
  ownsProject(id: unknown, doc?: D) {
    const p = doc ?? this.doc('projects', id as string)
    return !!p && this.ownsStudio(p.studioId)
  }
  gateProject(id: unknown) {
    if (typeof id !== 'string' || !this.g.gates.projects.includes(id)) return false
    const p = this.doc('projects', id)
    return !!p && p.status !== 'cancelled' && this.studioLinksLive(p.studioId)
  }
  ownsDrive(id: unknown, doc?: D) {
    const d = doc ?? this.doc('drives', id as string)
    return !!d && this.ownsStudio(d.studioId)
  }
  event(id: unknown) {
    return this.doc('events', id as string)
  }
  order(id: unknown) {
    return this.doc('orders', id as string)
  }
  project(id: unknown) {
    return this.doc('projects', id as string)
  }
  proof(id: unknown) {
    return this.doc('proofs', id as string)
  }

  private gatedProjects(): D[] {
    return this.cached('gp', () => this.g.gates.projects.map(id => this.doc('projects', id)).filter(Boolean) as D[])
  }
  private customerEvents(): D[] {
    return this.cached('ce', () => {
      const out = this.g.customer ? this.docs.by('events', 'parent', this.g.customer).map(d => d.doc) : []
      // S4: the galleries of the customer's own orders, whatever phone the gallery was made for.
      for (const o of this.customerOrders()) {
        const e = o.doc.galleryEventId ? this.doc('events', o.doc.galleryEventId) : undefined
        if (e && e.studioId === HOUSE_STUDIO_ID && !out.some(x => x.id === e.id)) out.push(e)
      }
      return out
    })
  }
  /** Studios whose brand this session sees through a customer link. */
  private brandStudios(): Set<string> {
    return this.cached('bs', () => {
      const ids = new Set<string>()
      for (const p of this.gatedProjects()) ids.add(p.studioId)
      for (const id of this.g.gates.events) {
        const e = this.doc('events', id)
        if (e) ids.add(e.studioId)
      }
      for (const e of this.customerEvents()) ids.add(e.studioId)
      return ids
    })
  }
  private customerWorkers(): Set<string> {
    return this.cached('cw', () => {
      const ids = new Set<string>()
      for (const o of this.customerOrders()) for (const w of o.doc.workerIds ?? []) ids.add(w)
      return ids
    })
  }
  customerOrders(): Doc[] {
    return this.cached('co', () => {
      const out = new Map<string, any>()
      if (this.g.customer) for (const d of this.docs.by('orders', 'owner', this.g.customer)) out.set(d.id, d.doc)
      for (const id of this.g.orderIds) {
        const o = this.doc('orders', id)
        if (o) out.set(id, o)
      }
      return [...out].map(([id, doc]) => ({ id, doc }))
    })
  }

  /** The record as this session may see it, or undefined when hidden. */
  view(coll: Coll, id: string, doc: D): D | undefined {
    if (this.admin) return doc
    switch (coll) {
      case 'cms':
      case 'plans':
        return doc
      case 'orders': {
        if (!this.ownsOrder(id, doc)) return undefined
        // Which ritual sets were included is the studio's call; the customer only rates poses.
        const seen = doc.poses ? { ...doc, poses: omit(doc.poses, ['faiths']) } : doc
        // The admin's order history and the reason for a cancel or loss stay with the studio.
        if (!seen.log && !seen.closed) return seen
        return { ...omit(seen, ['log', 'closed']), ...(seen.closed ? { closed: pick(seen.closed, ['kind', 'at']) } : {}) }
      }
      case 'workers':
        return this.customerWorkers().has(id) ? pick(doc, WORKER_PUBLIC) : undefined
      case 'leads':
      case 'outbox':
        return undefined
      case 'studios':
        // TTC's own notes on the account stay with TTC.
        if (this.ownsStudio(id)) return omit(doc, ['notes'])
        return this.brandStudios().has(id) ? pick(doc, BRAND) : undefined
      case 'events':
        if (this.ownsEvent(id, doc)) return doc
        // The customer's own order gallery keeps its PIN, so they can share it with family.
        if (this.ownsOrderGallery(id, doc)) return doc
        return this.gateEvent(id, doc) ? maskPin(doc) : undefined
      case 'proofs':
        return this.seesEvent(doc.eventId) ? doc : undefined
      case 'picks':
        return this.seesEvent(id) ? doc : undefined
      case 'activity':
        return this.ownsEvent(doc.eventId) ? doc : undefined
      case 'drives':
        return this.ownsStudio(doc.studioId) ? doc : undefined
      case 'scans':
        return this.ownsDrive(doc.driveId) ? doc : undefined
      case 'terms':
      case 'messages':
        return this.ownsStudio(doc.studioId) ? doc : undefined
      case 'projects':
        if (this.ownsStudio(doc.studioId)) return doc
        return this.gateProject(id) ? maskPin(doc) : undefined
      case 'settings':
        return this.ownsStudio(id) || this.gatedProjects().some(p => p.studioId === id && this.gateProject(p.id)) ? doc : undefined
    }
  }

  /** Changes this session should hear about, shaped for it. */
  filter(changes: Change[]): Change[] {
    const out: Change[] = []
    for (const c of changes) {
      if (c.doc === null) {
        if (c.prev && this.view(c.coll, c.id, c.prev as D)) out.push({ coll: c.coll, id: c.id, doc: null })
        continue
      }
      const v = this.view(c.coll, c.id, c.doc as D)
      if (v) out.push({ coll: c.coll, id: c.id, doc: v, ...(c.prepend ? { prepend: true } : {}) })
    }
    return out
  }

  /** Everything this session may see, for first load (GET /api/sync). */
  snapshot(): Snapshot {
    const snap: Snapshot = {}
    const put = (coll: Coll, docs: Doc[]) => {
      const list = (snap[coll] ??= [])
      const have = new Set(list.map(d => d.id))
      for (const d of docs) {
        if (have.has(d.id)) continue
        const v = this.view(coll, d.id, d.doc)
        if (v) {
          list.push({ id: d.id, doc: v })
          have.add(d.id)
        }
      }
    }
    if (this.admin) {
      for (const c of COLLECTIONS) put(c.coll, this.docs.all(c.coll))
      return snap
    }
    put('cms', this.docs.all('cms'))
    put('plans', this.docs.all('plans'))

    const events = new Map<string, D>()
    if (this.g.customer || this.g.orderIds.length) {
      const orders = this.customerOrders()
      put('orders', orders)
      put('workers', [...this.customerWorkers()].map(id => ({ id, doc: this.doc('workers', id) })).filter(d => d.doc))
      for (const e of this.customerEvents()) events.set(e.id, e)
    }
    const sid = this.g.studioId
    if (sid) {
      put('studios', this.docs.by('studios', 'owner', sid))
      put('settings', this.docs.by('settings', 'owner', sid))
      for (const c of ['terms', 'messages', 'drives', 'projects'] as const) put(c, this.docs.by(c, 'owner', sid))
      for (const d of this.docs.by('drives', 'owner', sid)) put('scans', this.docs.by('scans', 'parent', d.id))
      for (const d of this.docs.by('events', 'owner', sid)) events.set(d.id, d.doc)
    }
    for (const p of this.gatedProjects()) {
      put('projects', [{ id: p.id, doc: p }])
      put('settings', this.docs.by('settings', 'owner', p.studioId))
      const e = p.galleryEventId && this.doc('events', p.galleryEventId)
      if (e && e.studioId === p.studioId) events.set(e.id, e)
    }
    for (const id of this.g.gates.events) {
      const e = this.doc('events', id)
      if (e) events.set(id, e)
    }
    put('studios', [...this.brandStudios()].map(id => ({ id, doc: this.doc('studios', id) })).filter(d => d.doc))
    put('events', [...events.values()].map(e => ({ id: e.id, doc: e })))
    for (const id of events.keys()) {
      put('proofs', this.docs.by('proofs', 'parent', id))
      put('picks', this.docs.by('picks', 'parent', id))
      if (this.ownsEvent(id)) put('activity', this.docs.by('activity', 'parent', id))
    }
    return snap
  }
}
