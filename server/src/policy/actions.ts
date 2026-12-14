import { DEVICE_ONLY, type StoreName } from '../../../src/api/collections'
import type { Grants } from '../auth/grants'
import type { Slice } from '../engine/slice'
import { STORES, bumpStage } from '../engine/stores'
import { phone10 } from '../util'
import { ALBUM, DISTRICTS, EVENTS, STATUS_ORDER, type OrderStatus } from '../../../src/lib/data'
import { poseById } from '../../../src/lib/poses'
import { MAX_POSE_REFS } from '../../../src/lib/store'
import type { Scope } from './scope'

/** Days of notice an online booking enquiry needs (was src/lib/muhurtham, removed with the booking pages). */
const LEAD_DAYS = 15
import { HOUSE_STUDIO_ID } from '../../../src/saas/house'

type Args = any[]

export interface Ctx {
  args: Args
  scope: Scope
  /** Grants after the call; `after` may add to them (new order, new studio). */
  grants: Grants
}

export interface Policy {
  /** Non-admin access. Admin may call every listed action unless `adminToo` is false. */
  allow: (c: Ctx) => boolean
  /** Loads the records the action reads and may change. */
  load: (s: Slice, c: Ctx) => void
  /** Replaces the plain `store.action(...args)` call. */
  run?: (c: Ctx, call: () => unknown) => unknown
  /** Runs after commit, with the action's return value. */
  after?: (c: Ctx, result: unknown) => void
}

const nobody = () => false

/** Patch keys only TTC admin may set. */
const ADMIN_STUDIO_KEYS = ['id', 'sub', 'pickerVersion', 'portalBanner', 'autoRemind', 'storageGb', 'cancelledAt', 'createdAt', 'phone']
const ADMIN_PROJECT_KEYS = ['id', 'studioId', 'code', 'pickerOverride', 'createdAt']
const ADMIN_EVENT_KEYS = ['id', 'studioId', 'code', 'createdAt']
const patchIsSafe = (patch: unknown, banned: string[]) => !!patch && typeof patch === 'object' && !Object.keys(patch).some(k => banned.includes(k))

// ── Building blocks ─────────────────────────────────────────────────────────

/** Customer of the order in args[0] (or admin). */
const customerOrder: Policy = {
  allow: c => c.scope.ownsOrder(c.args[0]),
  load: (s, c) => s.order(c.args[0]),
}
/** Studio that owns the event in args[0]. */
const studioEvent: Policy = {
  allow: c => c.scope.ownsEvent(c.args[0]),
  load: (s, c) => s.event(c.args[0]),
}
/** Studio that owns the project in args[0]. */
const studioProject: Policy = {
  allow: c => c.scope.ownsProject(c.args[0]),
  load: (s, c) => s.project(c.args[0]),
}
/** Studio, or its customer holding the project's link + PIN. */
const projectCustomer: Policy = {
  allow: c => c.scope.ownsProject(c.args[0]) || c.scope.gateProject(c.args[0]),
  load: (s, c) => s.project(c.args[0]),
}
/** Picking photos: the studio, or the gallery's customer while it is open (the page shows "not ready" before that). */
const picker: Policy = {
  allow: c => c.scope.ownsEvent(c.args[0]) || (c.scope.gateEvent(c.args[0]) && c.scope.event(c.args[0])?.status === 'open'),
  load: (s, c) => s.event(c.args[0]),
}
const adminStudio: Policy = { allow: nobody, load: (s, c) => s.studio(c.args[0]) }

// ── Customer order rules (the dashboard's own stage gates, enforced here) ──

type O = Record<string, any>
const stageAt = (o: O | undefined, s: OrderStatus) => !!o && STATUS_ORDER.indexOf(o.status) >= STATUS_ORDER.indexOf(s)
const stageAtMost = (o: O | undefined, s: OrderStatus) => !!o && STATUS_ORDER.indexOf(o.status) <= STATUS_ORDER.indexOf(s)
/** Selection is open from SELECT_PHOTOS until submitted or the order moves on. */
const selectionOpen = (o: O | undefined) => !!o && o.status === 'SELECT_PHOTOS' && !o.selectionSubmittedAt
const albumEditable = (o: O | undefined) => !!o && (stageAt(o, 'ALBUM_CUSTOMIZATION') || !!o.selectionSubmittedAt) && stageAtMost(o, 'ALBUM_CUSTOMIZATION')
const shortText = (v: unknown, max: number) => typeof v === 'string' && v.length <= max
const oneOf = (v: unknown, list: readonly { key: string }[]) => typeof v === 'string' && list.some(x => x.key === v)

function albumSpecOk(a: any): boolean {
  if (!a || typeof a !== 'object') return false
  return oneOf(a.cover, ALBUM.covers) && oneOf(a.color, ALBUM.colors) && oneOf(a.paper, ALBUM.papers) && oneOf(a.size, ALBUM.sizes) && oneOf(a.font, ALBUM.fonts)
    && (ALBUM.sheetOptions as readonly number[]).includes(a.sheets)
    && shortText(a.title, 80) && shortText(a.subtitle, 80)
    && (a.layout === undefined || oneOf(a.layout, ALBUM.layouts))
}

/** The customer's own order, read for the rule; admin skips `allow` altogether. */
const order = (c: Ctx) => c.scope.order(c.args[0])
const customerRule = (rule: (o: O | undefined, c: Ctx) => boolean): Policy => ({
  // A cancelled or lost order takes no more customer changes.
  allow: c => c.scope.ownsOrder(c.args[0]) && !order(c)?.closed && rule(order(c), c),
  load: (s, c) => s.order(c.args[0]),
})

// ── The table ───────────────────────────────────────────────────────────────

/** A reference photo as the browser sends it: only our own uploaded JPEGs, by the client. */
const MEDIA_JPG = /^\/media\/files\/[A-Za-z0-9-]{1,64}\.jpg$/
function poseRefOk(r: any, o: O | undefined): boolean {
  return !!o && !!r && typeof r === 'object'
    && typeof r.id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(r.id)
    && typeof r.src === 'string' && MEDIA_JPG.test(r.src) && typeof r.thumb === 'string' && MEDIA_JPG.test(r.thumb)
    && shortText(r.name, 200) && Number.isFinite(r.w) && Number.isFinite(r.h) && r.w > 0 && r.h > 0
    && r.by === 'client' && shortText(r.at, 40)
    && (o.poseRefs?.length ?? 0) < MAX_POSE_REFS
}

const TTC: Record<string, Policy> = {
  captureLead: { allow: c => leadOk(c.args), load: () => {} },
  // The browser sends its draft as the only argument; the store action reads it from state.
  submitEnquiry: {
    allow: c => isDraft(c.args[0]),
    load: s => s.allOrders(),
    run: c => {
      // One phone format for every order, so the customer's login finds it.
      const n = phone10(c.args[0].contact)
      STORES.ttc.setState({ draft: { ...c.args[0], contact: `+91 ${n.slice(0, 5)} ${n.slice(5)}` } })
      return STORES.ttc.getState().submitEnquiry()
    },
    // The device that sent the enquiry may follow it without logging in; other orders on the phone need the code.
    after: (c, id) => {
      if (typeof id === 'string' && !c.grants.orderIds.includes(id)) c.grants.orderIds.push(id)
    },
  },
  saveShowroomQuote: { allow: nobody, load: s => s.allOrders() },
  toggleSelection: customerRule((o, c) => selectionOpen(o) && shortText(c.args[1], 80) && (o!.selection?.length ?? 0) < 2000),
  submitSelection: customerRule(o => selectionOpen(o)),
  saveAlbum: customerRule((o, c) => albumEditable(o) && albumSpecOk(c.args[1])),
  submitReview: customerRule((o, c) => stageAt(o, 'EVENT_PICTURES') && Number.isInteger(c.args[1]) && c.args[1] >= 1 && c.args[1] <= 5 && shortText(c.args[2], 2000)),
  ratePose: customerRule((o, c) => !!o?.poses && !o.poses.submittedAt && (o.poses.ids ?? []).includes(c.args[1]) && (c.args[2] === undefined || c.args[2] === null || ['yes', 'no', 'maybe'].includes(c.args[2]))),
  submitPoses: {
    ...customerRule(o => !!o?.poses && !o.poses.submittedAt),
    // The crew's shot list is built here from the plan, never from text the browser sends.
    run: c => {
      const plan = order(c)?.poses
      const titles = (plan?.ids ?? []).filter((id: string) => plan.picks?.[id] === 'yes').map((id: string) => poseById(id)?.title.en).filter(Boolean)
      return STORES.ttc.getState().submitPoses(c.args[0], titles)
    },
  },
  // Admin may add or remove any; the client adds their own and removes only what they added.
  addPoseRef: customerRule((o, c) => poseRefOk(c.args[1], o)),
  removePoseRef: customerRule((o, c) => typeof c.args[1] === 'string' && (o?.poseRefs ?? []).some((r: O) => r.id === c.args[1] && r.by === 'client')),
}

const STUDIO: Record<string, Policy> = {
  signupStudio: {
    allow: c => !!c.grants.verified && phone10(c.args[0]?.phone) === c.grants.verified && !c.grants.studioId,
    load: s => s.allStudios(),
    after: (c, id) => {
      if (typeof id !== 'string') return
      if (!c.grants.admin) {
        c.grants.studioId = id
        delete c.grants.verified
      }
    },
  },
  // A pending or paused studio can still finish its profile and pick the plan it will pay for.
  updateStudio: { allow: c => c.scope.isStudio(c.args[0]) && patchIsSafe(c.args[1], ADMIN_STUDIO_KEYS), load: (s, c) => s.studioBase(c.args[0]) },
  changePlan: { allow: c => c.scope.isStudio(c.args[0]), load: (s, c) => s.studioBase(c.args[0]) },

  createEvent: { allow: c => c.scope.ownsStudio(c.args[0]), load: (s, c) => s.studio(c.args[0]) },
  updateEvent: { allow: c => c.scope.ownsEvent(c.args[0]) && patchIsSafe(c.args[1], ADMIN_EVENT_KEYS), load: (s, c) => s.event(c.args[0]) },
  deleteEvent: studioEvent,
  openEvent: studioEvent,
  reopenEvent: studioEvent,
  closeEvent: studioEvent,
  archiveEvent: studioEvent,
  logActivity: { allow: c => c.scope.seesEvent(c.args[0]), load: (s, c) => s.event(c.args[0]) },

  addProofs: {
    // Ids come from the browser: one that already belongs to another event would move that photo here.
    allow: c => c.scope.ownsEvent(c.args[0]) && Array.isArray(c.args[1]) && c.args[1].every((p: any) => proofIsSafe(p, c.args[0]) && (c.scope.proof(p.id)?.eventId ?? c.args[0]) === c.args[0]),
    load: (s, c) => s.event(c.args[0]),
  },
  removeProofs: {
    allow: c => Array.isArray(c.args[0]) && c.args[0].every((id: string) => { const p = c.scope.proof(id); return !!p && c.scope.ownsEvent(p.eventId) }),
    load: (s, c) => { for (const id of c.args[0] as string[]) s.proof(id) },
  },
  updateProof: {
    allow: c => { const p = c.scope.proof(c.args[0]); return !!p && c.scope.ownsEvent(p.eventId) && patchIsSafe(c.args[1], ['id', 'eventId', 'url', 'thumbUrl']) },
    load: (s, c) => s.proof(c.args[0]),
  },

  // The couple (through the gate) asks once a gallery is submitted; only the owning studio dismisses it.
  askReopen: {
    allow: c => (c.scope.ownsEvent(c.args[0]) || c.scope.gateEvent(c.args[0])) && ['submitted', 'closed'].includes(c.scope.event(c.args[0])?.status ?? ''),
    load: (s, c) => s.event(c.args[0]),
  },
  seeReopenAsk: studioEvent,
  togglePick: picker,
  setPicks: studioEvent,
  setPickNote: picker,
  submitSelection: {
    ...picker,
    // The couple submitting also moves the linked project to "selection received".
    run: (c, call) => {
      const out = call()
      for (const p of STORES.os.getState().projects as { id: string; galleryEventId?: string }[])
        if (p.galleryEventId === c.args[0]) bumpStage(p.id, 'selection_received')
      return out
    },
  },

  // A browser-chosen id must be new, or it would take over another studio's drive.
  addDrive: { allow: c => c.scope.ownsStudio(c.args[0]?.studioId) && (c.args[0]?.id === undefined || !c.scope.exists('drives', c.args[0].id)), load: (s, c) => s.studioBase(c.args[0]?.studioId) },
  updateDrive: { allow: c => c.scope.ownsDrive(c.args[0]) && patchIsSafe(c.args[1], ['id', 'studioId']), load: (s, c) => s.drive(c.args[0]) },
  removeDrive: { allow: c => c.scope.ownsDrive(c.args[0]), load: (s, c) => s.drive(c.args[0]) },
  recordScan: { allow: c => c.scope.ownsDrive(c.args[0]?.driveId) && !c.scope.exists('scans', c.args[0]?.id), load: (s, c) => s.drive(c.args[0]?.driveId) },

  markPaid: adminStudio,
  markPending: adminStudio,
  revokePaid: adminStudio,
  declineStudio: adminStudio,
  cancelStudio: adminStudio,
  logStudioMessage: { allow: nobody, load: (s, c) => s.studioBase(c.args[0]?.studioId) },
  updatePlan: { allow: nobody, load: () => {} },
}

const OS: Record<string, Policy> = {
  updateSettings: { allow: c => c.scope.ownsStudio(c.args[0]), load: (s, c) => s.studioBase(c.args[0]) },
  createProject: { allow: c => c.scope.ownsStudio(c.args[0]) && galleryIsOwn(c, c.args[1]?.galleryEventId), load: (s, c) => s.studio(c.args[0]) },
  updateProject: {
    allow: c => c.scope.ownsProject(c.args[0]) && patchIsSafe(c.args[1], ADMIN_PROJECT_KEYS) && galleryIsOwn(c, c.args[1]?.galleryEventId),
    load: (s, c) => s.project(c.args[0]),
  },
  deleteProject: { ...studioProject, load: (s, c) => s.project(c.args[0], true) },
  ensureGallery: { ...studioProject, load: (s, c) => s.project(c.args[0]).studio(c.scope.project(c.args[0])?.studioId) },
  setStage: {
    // The couple's own submit may move the stage forward to "selection received", never back; anything else is the studio's.
    allow: c => c.scope.ownsProject(c.args[0]) || (c.scope.gateProject(c.args[0]) && c.args[1] === 'selection_received'),
    load: (s, c) => s.project(c.args[0]),
    run: (c, call) => (c.scope.ownsProject(c.args[0]) ? call() : bumpStage(c.args[0], 'selection_received')),
  },
  acceptContract: projectCustomer,
  addRequest: projectCustomer,
  setPosePick: { ...projectCustomer, allow: c => c.scope.ownsProject(c.args[0]) || (c.scope.gateProject(c.args[0]) && posesOpen(c)) },
  submitPoses: { ...projectCustomer, allow: c => c.scope.ownsProject(c.args[0]) || (c.scope.gateProject(c.args[0]) && posesOpen(c)) },
  upsertDeliverable: { ...studioProject, allow: c => c.scope.ownsProject(c.args[0]) && galleryIsOwn(c, c.args[1]?.galleryEventId) },
}
for (const name of [
  'setProjectStatus', 'regeneratePin', 'upsertEvent', 'removeEvent', 'setQuoteLines', 'setMilestones', 'recordPayment', 'removePayment',
  'removeDeliverable', 'updateContract', 'updateRequest', 'setEventMapsUrl', 'addDocument', 'removeDocument',
  'setFeatures', 'setReligion', 'setTheme', 'setPosePlan', 'togglePoseSend', 'reopenPoses',
]) OS[name] = studioProject

// ── S4: TTC's own orders on the photo pipeline ("TTC as tenant one") ────────
// An order's gallery is a studio event under the house studio (order.galleryEventId).

/** The TTC orders of the gallery in args[0], as the store holds them during the action. */
const ordersOfGallery = (eventId: string) => (STORES.ttc.getState().orders as O[]).filter(o => o.galleryEventId === eventId)
const eventStatus = (id: string) => (STORES.studio.getState().events as O[]).find(e => e.id === id)?.status
/** Also loads the gallery's TTC orders and lets them follow what the gallery did. */
function ordersFollow(p: Policy, follow: (o: O, eventId: string) => void): Policy {
  return {
    ...p,
    load: (s, c) => {
      p.load(s, c)
      s.galleryOrders(c.args[0])
    },
    run: (c, call) => {
      const out = p.run ? p.run(c, call) : call()
      for (const o of ordersOfGallery(c.args[0])) follow(o, c.args[0])
      return out
    },
  }
}
// Submitted by the customer or a family member: the order's selection is submitted too.
STUDIO.submitSelection = ordersFollow(STUDIO.submitSelection, (o, id) => {
  if (eventStatus(id) === 'submitted') STORES.ttc.getState().submitGallerySelection(o.id)
})
// Admin reopened the gallery: the order's selection opens again (C4).
STUDIO.reopenEvent = ordersFollow(STUDIO.reopenEvent, (o, id) => {
  if (eventStatus(id) === 'open' && o.selectionSubmittedAt) STORES.ttc.getState().reopenSelection(o.id)
})
// An order with a gallery is chosen on the gallery; the stock-proof hearts are closed for it.
for (const name of ['toggleSelection', 'submitSelection']) {
  const p = TTC[name]
  TTC[name] = { ...p, allow: c => p.allow(c) && !order(c)?.galleryEventId }
}
/** Admin only; loads the order, its gallery and the house studio. */
const orderGallery: Policy = {
  allow: nobody,
  load: (s, c) => {
    s.orderWithGallery(c.args[0])
    s.studioBase(HOUSE_STUDIO_ID)
  },
}
TTC.ensureOrderGallery = orderGallery
TTC.setPhotoQuota = orderGallery
TTC.reopenSelection = orderGallery
TTC.submitGallerySelection = orderGallery
TTC.setOrderPicker = { allow: nobody, load: (s, c) => s.order(c.args[0]) }

const TABLE: Record<StoreName, Record<string, Policy>> = { ttc: TTC, studio: STUDIO, os: OS }

/**
 * Policy for store.action. Actions not in the table (new ones other chats add) are
 * admin-only and load their whole store, so they work for admin without a server change.
 */
export function policyFor(store: StoreName, action: string): Policy | undefined {
  if (DEVICE_ONLY[store].includes(action)) return undefined
  const p = TABLE[store][action]
  if (!p) return { allow: nobody, load: s => s.everything(store) }
  if (store === 'ttc' || UNPAID_OK.has(action)) return p
  // A photographer whose plan is pending, paused or cancelled sees the pay wall; the server agrees.
  return { ...p, allow: c => p.allow(c) && (!c.scope.g.studioId || c.scope.studioActive(c.scope.g.studioId)) }
}

/** Studio actions that still work before payment or after a lapse: signing up, profile, choosing a plan. */
const UNPAID_OK = new Set(['signupStudio', 'updateStudio', 'changePlan', 'updateSettings'])

/** A gallery may only be linked to a project of the same studio. */
function galleryIsOwn(c: Ctx, eventId: unknown): boolean {
  if (eventId === undefined || eventId === null || eventId === '') return true
  return c.scope.ownsEvent(eventId)
}

export const LISTED = TABLE

const DAY = 86_400_000
/** The customer may still answer the pose list: switched on and not yet sent. */
function posesOpen(c: Ctx): boolean {
  const p = c.scope.project(c.args[0])
  return !!p?.poses && p.features?.poses !== false && !p.poses.submittedAt
}

/** A lead from the popup or the Contact form: a real mobile, short text, and only the fields the form has. */
function leadOk([name, contact, source, details]: Args): boolean {
  if (!shortText(name, 80) || typeof contact !== 'string' || contact.length > 20 || phone10(contact).length !== 10) return false
  if (source !== undefined && !shortText(source, 20)) return false
  if (details === undefined) return true
  if (!details || typeof details !== 'object' || Array.isArray(details)) return false
  const { event, district, date, message, ...rest } = details
  return !Object.keys(rest).length
    && (event === undefined || oneOf(event, EVENTS))
    && (district === undefined || district === 'other' || oneOf(district, DISTRICTS))
    && (date === undefined || (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)))
    && (message === undefined || shortText(message, 800))
}

function isDraft(d: any): boolean {
  if (!d || typeof d !== 'object' || !d.cart || typeof d.cart !== 'object') return false
  if (!shortText(d.name, 80) || !d.name.trim() || (d.partner !== undefined && !shortText(d.partner, 80))) return false
  if (typeof d.contact !== 'string' || phone10(d.contact).length !== 10) return false
  if (d.email !== undefined && !shortText(d.email, 120)) return false
  if (d.notes !== undefined && !shortText(d.notes, 4000)) return false
  if (!shortText(d.venueName ?? '', 200) || !shortText(d.venueAddress ?? '', 400)) return false
  if (d.venueArea !== undefined) {
    const a = d.venueArea
    if (!a || typeof a !== 'object' || !shortText(a.district, 40) || !shortText(a.name, 80)) return false
    if (a.region !== undefined && !shortText(a.region, 40)) return false
    if (a.ll !== undefined && !(a.ll && Number.isFinite(a.ll.lat) && Number.isFinite(a.ll.lng) && Math.abs(a.ll.lat) <= 90 && Math.abs(a.ll.lng) <= 180)) return false
  }
  // Only events the booking flow offers (baby shoot and other contact-only events are enquiries by phone).
  const ev = EVENTS.find(e => e.key === d.eventType)
  if (!ev || ev.bookable === false) return false
  // Same lead time as the date picker; one day of slack for time zones.
  if (d.date) {
    const t = Date.parse(d.date)
    if (Number.isNaN(t) || t < Date.now() + (LEAD_DAYS - 1) * DAY - DAY) return false
  }
  if (d.voiceNote !== undefined && (typeof d.voiceNote?.url !== 'string' || d.voiceNote.url.length > 3_000_000)) return false
  return true
}

/** Proofs may only point at this server's media for that event, or at an https URL (seed images). */
function proofIsSafe(p: any, eventId: string): boolean {
  if (!p || typeof p !== 'object' || p.eventId !== eventId || typeof p.id !== 'string') return false
  const ok = (u: unknown) => u === undefined || (typeof u === 'string' && (u.startsWith(`/media/proofs/${eventId}/`) || u.startsWith('https://')))
  return ok(p.url) && ok(p.thumbUrl)
}
