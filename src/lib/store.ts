import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { Lang } from './i18n'
import { setImageOverrides, type ImgKey } from './images'
import {
  DEFAULT_ALBUM, PROOF_SETS, SEED_WORKERS, STATUS_META, STATUS_ORDER, eventByKey, statusName,
  type AlbumSpec, type CrowdKey, type DistrictKey, type EventKey, type GalleryCover, type OrderStatus, type VenueType, type Worker,
} from './data'
import {
  EMPTY_CART, MAX_SESSIONS, MIN_SESSIONS, SESSION_HOURS, resolvePrices, sessionsForHours, setCartQty, tierCart,
  type Cart, type CatalogueId, type FixedTier, type PriceMap,
} from './catalogue'
import { computeQuote, retotal, type Adjustment, type Quote } from './pricing'
import type { GalleryCat } from './gallery'
import { poseById, poseMinutes, posePrice, setCustomPoses, setPosePricing, type Faith, type PoseDef, type PosePricing } from './poses'
import type { FeatureFlags } from '../saas/types'
import type { PickerVersion } from '../saas/types'
import { useStudioStore } from '../saas/store'
import { HOUSE_STUDIO_ID, houseStudio } from '../saas/house'
import { cleanQuota, orderPhotoQuota } from './orderGallery'

/*
 * Front-end mock of the backend. Everything persists to localStorage so the
 * admin and client views stay in sync across reloads and tabs. Each action
 * notes the API call that will replace it once the backend exists.
 *
 * Billing is the studio's own: quotes are computed from the catalogue, frozen
 * into the order, and adjusted / re-quoted by the admin. No third-party
 * invoicing service.
 */

/** The typed address, with the picked area and district added when the customer did not write them. */
export function addressWithArea(d: Pick<BookingDraft, 'venueAddress' | 'venueArea'>): string {
  const typed = d.venueAddress.trim()
  const a = d.venueArea
  if (!a) return typed
  const low = typed.toLowerCase()
  const add = [a.name, a.district].filter(x => x && !low.includes(x.toLowerCase()))
  return [typed, ...add].filter(Boolean).join(', ')
}

// ─── Types ───────────────────────────────────────────────────────────────────

export interface BookingDraft {
  district: DistrictKey | ''
  eventType: EventKey | ''
  durationHours: number
  crowd: CrowdKey
  venueType: VenueType
  venueName: string
  venueAddress: string
  /** Venue pin from a search result or "Use my location"; drives the travel estimate. Optional, so older saved drafts and orders still load. */
  venueCoords?: { lat: number; lng: number }
  /** District and area picked from the Tamil Nadu list, e.g. Madurai · Tirunagar. `ll` is a rough centre for the travel estimate. Optional, so older drafts still load. */
  venueArea?: { district: string; name: string; ll?: { lat: number; lng: number }; /** Booking district the area was picked under; `district` is its postal district. */ region?: string }
  date: string
  time: string
  dateCertainty: 'exact' | 'tentative'
  cart: Cart
  /** Who to call. For a couple event (wedding, engagement, reception, pre-wedding) the first of the pair, `partner` the second. */
  name: string
  /** Couple events only: the second name. Optional so drafts saved before this field still load. */
  partner?: string
  contact: string
  email: string
  notes: string
  /** A spoken message for the studio, recorded on the package step. */
  voiceNote?: VoiceNote
}

/** A short recording kept as a data URL until the backend can take uploads. */
export interface VoiceNote {
  url: string
  mime: string
  seconds: number
  at: string
}

export const EMPTY_DRAFT: BookingDraft = {
  district: '',
  eventType: '',
  durationHours: 4,
  crowd: 'medium',
  venueType: 'mahal',
  venueName: '',
  venueAddress: '',
  date: '',
  time: '',
  dateCertainty: 'exact',
  cart: EMPTY_CART,
  name: '',
  contact: '',
  email: '',
  notes: '',
}

/** The name an order is filed under: "Priya & Karthik" for a couple event with both names, else the one name. */
export function draftClientName(d: Pick<BookingDraft, 'name' | 'partner' | 'eventType'>): string {
  const name = d.name.trim()
  const partner = eventByKey(d.eventType)?.couple ? (d.partner ?? '').trim() : ''
  return partner ? `${name} & ${partner}` : name
}

export interface Payment {
  id: string
  /** Always positive; a refund says so in `kind`. */
  amount: number
  mode: 'upi' | 'cash' | 'bank'
  at: string
  note?: string
  /** Money paid back to the customer. Absent = money received. */
  kind?: 'refund'
  /** Printed on the receipt, e.g. TTCS-2026-0142/R2. Older entries get theirs from their place in the list. */
  receiptNo?: string
  /** Admin who recorded it, when known. */
  by?: string
  /** A mistaken entry stays on record, struck through and left out of every total. */
  voided?: { at: string; reason: string; by?: string }
}

export type MilestoneKey = 'advance' | 'event' | 'delivery'
export interface Milestone {
  key: MilestoneKey
  /** Share of the invoice total, in percent. The three add up to 100. */
  pct: number
}

export const DEFAULT_SCHEDULE: Milestone[] = [
  { key: 'advance', pct: 40 },
  { key: 'event', pct: 60 },
]

export interface InvoiceMeta {
  /** When the quote was first issued (enquiry time) — re-quotes keep the number, bump `revisedAt`. */
  issuedAt: string
  revisedAt?: string
  /** Set when the studio marks the invoice as sent to the client. */
  sentAt?: string
  gstPct: number
  schedule: Milestone[]
  /** Free-text note printed under the totals. */
  note: string
}

export interface QuoteRevision {
  at: string
  total: number
  note: string
}

/** The pose guide the studio sent: chosen once the advance is paid, rated by the client before the shoot. */
export interface PosePlan {
  /** Ritual sets included alongside the common poses. Admin-only; never shown to the client. */
  faiths: Faith[]
  /** Pose ids sent, in display order. */
  ids: string[]
  sentAt: string
  picks: Record<string, 'yes' | 'no'>
  submittedAt?: string
}

/** Most reference photos one order can hold. */
export const MAX_POSE_REFS = 40

/**
 * A photo the client (or studio) added from their own gallery to show a look
 * they want. Lives on the order, not the pose plan, so re-sending the guide
 * keeps it. `src`/`thumb` are server URLs in LAN mode, `idb:<key>` in the
 * browser-only demo.
 */
export interface PoseRef {
  id: string
  src: string
  thumb: string
  /** Original file name, for the download. */
  name: string
  w: number
  h: number
  by: 'client' | 'admin'
  at: string
}

export interface Order {
  id: string
  createdAt: string
  client: { name: string; contact: string; email?: string }
  district: DistrictKey
  eventType: EventKey
  durationHours: number
  crowd: CrowdKey
  venueType: VenueType
  venueName: string
  venueAddress: string
  /** Venue pin from a search result or "Use my location"; drives the travel estimate. Optional, so older saved drafts and orders still load. */
  venueCoords?: { lat: number; lng: number }
  date: string
  time: string
  dateCertainty: 'exact' | 'tentative'
  /** What the client configured (or the studio re-quoted). */
  cart: Cart
  /** Discounts and extras added by the studio after the consultation. */
  adjustments: Adjustment[]
  notes: string
  voiceNote?: VoiceNote
  /** Snapshot: catalogue lines + travel + adjustments + tax. `total` is the billed amount. */
  quote: Quote
  invoice: InvoiceMeta
  quoteHistory: QuoteRevision[]
  status: OrderStatus
  history: { status: OrderStatus; at: string }[]
  payments: Payment[]
  customerId: string
  invoiceId: string
  workerIds: string[]
  /** Photo ids chosen in the proofing portal — the only thing persisted per the PRD. */
  selection: string[]
  selectionSubmittedAt?: string
  album?: AlbumSpec & { submittedAt: string }
  review?: { rating: number; text: string; at: string }
  poses?: PosePlan
  /** Reference photos from the client's gallery, shown to the client and the studio. */
  poseRefs?: PoseRef[]
  /** Free text, e.g. "Chettinad traditional". Admin-only note for now; shown in the order header. */
  theme?: string
  /** When set, the poses panel starts from [religion]. */
  religion?: Faith
  /** Which client dashboard pages are on. undefined (or a missing key) = on, today's behaviour. */
  features?: Partial<FeatureFlags>
  delivery?: { courier: string; tracking: string; dispatchedAt: string }
  /** Gallery cover set by the studio; the client dashboard falls back to defaults when absent. */
  cover?: GalleryCover
  /** Where the quote was made: the public booking flow (default) or the studio showroom. */
  source?: 'web' | 'showroom'
  /** Site language when the order was made: client WhatsApp messages go out in it. Missing on old orders, which get Tamil. */
  lang?: Lang
  /** Final delivery is on a pendrive (owner's decision, Dec 2026): ready at the studio, then handed over. */
  pendrive?: PendriveStatus
  /** Cancelled or lost: out of the active lists and totals. The stage stays where it was, so reopening is lossless. */
  closed?: { kind: 'cancelled' | 'lost'; at: string; reason: string; by?: string }
  /** Admin changes kept with their reasons (details edited, cancelled, lost, reopened, moved back). Admin-only on the server. */
  log?: OrderLogEntry[]

  // Photo pipeline (S4, "TTC as tenant one"): see src/lib/orderGallery.ts.
  /** The order's gallery: a studio event under the house studio (src/saas/house.ts). Unset = stock proofs. */
  galleryEventId?: string
  /** Photo picker for this order (A3). Unset = the browser's demo switch, else the grid. */
  picker?: PickerVersion
  /** Photos to choose, set by admin. Unset = one per album sheet (C7, still to confirm with the client). */
  photoQuota?: number
}

export interface PendriveStatus {
  state: 'ready' | 'handed'
  readyAt: string
  /** YYYY-MM-DD, when it was handed over. */
  handedAt?: string
  /** Shown to the customer, e.g. "Collect from the Madurai studio". */
  note?: string
}

export interface OrderLogEntry {
  at: string
  kind: 'edited' | 'cancelled' | 'lost' | 'reopened' | 'moved_back'
  note: string
  by?: string
}

/** Client and event fields admin may correct. Event type, hours and distance change the price, so they go through a re-quote. */
export type OrderDetailsPatch = Partial<Pick<Order, 'district' | 'date' | 'time' | 'dateCertainty' | 'venueType' | 'venueName' | 'venueAddress' | 'crowd' | 'notes'>> & {
  client?: Partial<Order['client']>
}

export interface OutboxMessage {
  id: string
  channel: 'whatsapp'
  audience: 'client' | 'worker'
  to: string
  toName: string
  template: string
  body: string
  at: string
  orderId?: string
}

export interface Lead extends LeadDetails {
  id: string
  name: string
  contact: string
  at: string
  source: string
  /** Language the visitor wants to be contacted in. */
  lang?: Lang
}

/** What the Contact form adds to a name and number. */
export interface LeadDetails {
  event?: EventKey
  /** A district key, or 'other'. */
  district?: DistrictKey | 'other'
  /** YYYY-MM-DD */
  date?: string
  message?: string
}

export interface CmsState {
  /** Announcement strip above the nav. */
  banner: { enabled: boolean; en: string; ta: string; link: string }
  /** Home hero slides for each language, as image keys or external URLs. */
  heroSlides: { en: string[]; ta: string[] }
  /** Gallery items hidden by the admin. */
  hiddenGallery: string[]
  /** Extra gallery items added by URL. */
  extraGallery: { id: string; url: string; cat: GalleryCat; titleEn: string; titleTa: string; district: DistrictKey; tone: 'modern' | 'traditional' | 'both' }[]
  /** Studio contact info shown in the footer / contact page. */
  studio: { phone: string; whatsapp: string; email: string; addressEn: string; addressTa: string; googleReviewUrl: string }
  /** Rate card edits: price overrides per catalogue item and the default GST. */
  catalogue: {
    prices: Partial<Record<CatalogueId, number>>
    /** GST rate used when GST is switched on. */
    gstPct: number
    /** The GST switch. Off (the default) = new quotes carry no GST. Older saved data without it: on when a rate was set. */
    gstOn?: boolean
    /** Printed on invoices that carry GST. */
    gstin?: string
    sac?: string
    /** Package savings the admin last reviewed, keyed `kind.tier.variant`. A different live value shows a drift warning. */
    savings?: Record<string, number>
  }
  /** Bank details printed on invoices. */
  bank: { upi: string; name: string; acc: string; ifsc: string; branchEn: string; branchTa: string }
  /** Admin replacements for photo slots across the public site, by image key. Absent means the stock photo. */
  images?: Partial<Record<ImgKey, string>>
  /** Poses the studio added to its own library (admin → Pose library). */
  poses?: PoseDef[]
  /** Studio edits to a featured pose's price and shooting minutes, by pose id (see FEATURED in poses.ts). */
  posePricing?: Record<string, Partial<PosePricing>>
  /** Admin edits to public-site text, keyed `${scope}.${key}` (see siteCopy in i18n). Absent means the default. */
  text?: Record<string, Partial<Record<Lang, string>>>
}

export type Session =
  | { role: 'client'; orderId: string; name: string; contact: string; /** LAN mode: every order this login may open (the switcher's list). */ orderIds?: string[] }
  | { role: 'admin'; name: string }
  | null

interface State {
  lang: Lang
  /** Bumped on each language switch; drives the curtain transition. */
  langSwitchId: number
  lead: Lead | null
  leadPromptDone: boolean
  session: Session
  draft: BookingDraft
  orders: Order[]
  leads: Lead[]
  workers: Worker[]
  outbox: OutboxMessage[]
  cms: CmsState
  /** Gallery photo ids the visitor has hearted; can be attached to an enquiry. */
  moodboard: string[]
}

interface Actions {
  setLang: (lang: Lang) => void
  captureLead: (name: string, contact: string, source?: string, details?: LeadDetails) => void
  dismissLeadPrompt: () => void

  /** Patches the draft; changing the event re-expands a fixed tier for that event. */
  updateDraft: (patch: Partial<BookingDraft>) => void
  resetDraft: () => void
  /** Picks a fixed tier (expands to its preset cart) or switches to custom keeping the current items. */
  setTier: (tier: FixedTier | 'custom', variant?: number) => void
  /** Empties the cart (the customer tapped the active package again). */
  clearCart: () => void
  setCartItem: (id: CatalogueId, qty: number) => void
  setSessions: (n: number) => void
  /** POST /enquiries → creates Order + draft invoice, WhatsApp ack. Returns the order id. */
  submitEnquiry: () => string | null
  /** Showroom "Save as quote": Lead + ENQUIRY order + draft invoice + WhatsApp quote, without touching the visitor's session or draft. */
  saveShowroomQuote: (d: BookingDraft) => string | null

  /** Client OTP login (mocked: any 4-digit code). Returns false when no order matches the number. */
  loginClient: (contact: string) => boolean
  loginAdmin: (name: string) => void
  logout: () => void

  /** PATCH /orders/:id/status → triggers the client WhatsApp template, unless `quiet` (moving back without messaging). */
  setStatus: (orderId: string, status: OrderStatus, opts?: { quiet?: boolean; reason?: string }) => void
  /** POST /orders/:id/payments → records the payment against the invoice. */
  logPayment: (orderId: string, payment: Pick<Payment, 'amount' | 'mode' | 'note'>) => void
  /** Money paid back to the customer, with the reason. Kept as its own entry with a receipt number. */
  refundPayment: (orderId: string, refund: { amount: number; mode: Payment['mode']; reason: string }) => void
  /** A payment entered by mistake: kept on record with the reason, left out of the totals. */
  voidPayment: (orderId: string, paymentId: string, reason: string) => void
  /** POST /orders/:id/assign → WhatsApp dispatch to the worker. */
  assignWorker: (orderId: string, workerId: string) => void
  unassignWorker: (orderId: string, workerId: string) => void
  setDelivery: (orderId: string, courier: string, tracking: string) => void

  // Order admin (A1, C5). Admin-only on the server: none of these are in server/src/policy/actions.ts.
  /** Corrects client and event details; the change and the reason go into the order's log. Never re-prices. */
  editOrderDetails: (orderId: string, patch: OrderDetailsPatch, reason: string) => void
  /** Cancelled or lost, with the reason. No message to the customer and no money moved. */
  closeOrder: (orderId: string, kind: 'cancelled' | 'lost', reason: string) => void
  reopenOrder: (orderId: string, reason: string) => void
  /** Pendrive delivery status; null clears it. */
  setPendrive: (orderId: string, p: { state: PendriveStatus['state']; handedAt?: string; note?: string } | null) => void
  /** Customer with several bookings on one phone: which one the dashboard shows. Device only. */
  switchOrder: (orderId: string) => void

  // Photo pipeline (S4). Admin-only on the server, except what the studio actions run for the customer.
  /** Makes the order's gallery under the house studio (once) and returns its event id. */
  ensureOrderGallery: (orderId: string) => string | undefined
  /** A3: grid or swipe light table for this order; null = back to the default. */
  setOrderPicker: (orderId: string, picker: PickerVersion | null) => void
  /** Photos to choose; null = back to the default (album sheets). Keeps the gallery's quota in step. */
  setPhotoQuota: (orderId: string, quota: number | null) => void
  /** C4: the customer may change the selection again; the gallery reopens for `extraDays` too. */
  reopenSelection: (orderId: string, extraDays?: number) => void
  /** The gallery was submitted: its picks become the order's selection, then the usual submit. */
  submitGallerySelection: (orderId: string) => void

  // Billing — PATCH /orders/:id/quote …
  /** Re-prices the order from a new cart at today's catalogue prices; keeps a revision entry. The only billing action that re-prices. */
  updateOrderCart: (orderId: string, cart: Cart, note?: string) => void
  addAdjustment: (orderId: string, label: string, amount: number) => void
  removeAdjustment: (orderId: string, adjustmentId: string) => void
  setInvoiceMeta: (orderId: string, patch: Partial<InvoiceMeta>) => void
  /** Marks the invoice sent and queues the WhatsApp message with the quote summary. */
  sendInvoice: (orderId: string) => void
  /** Admin rate-card edit. Only new quotes pick it up; existing orders keep their snapshot. */
  setCataloguePrice: (id: CatalogueId, price: number | null) => void

  toggleSelection: (orderId: string, photoId: string) => void
  submitSelection: (orderId: string) => void
  setGalleryCover: (orderId: string, cover: GalleryCover | undefined) => void
  saveAlbum: (orderId: string, spec: AlbumSpec) => void
  submitReview: (orderId: string, rating: number, text: string) => void

  /** POST /orders/:id/poses → sends the pose guide (after the advance) and WhatsApps the client. Re-sending keeps earlier ratings. */
  sendPoses: (orderId: string, ids: string[], faiths: Faith[]) => void
  ratePose: (orderId: string, poseId: string, verdict: 'yes' | 'no' | null) => void
  /** Client locks in their picks; the assigned crew get the shot list (liked pose titles) on WhatsApp. */
  submitPoses: (orderId: string, likedTitles: string[]) => void
  /** Admin lets the client change their picks again. */
  reopenPoses: (orderId: string) => void
  /** Adds one reference photo (already uploaded or stored) to the order. */
  addPoseRef: (orderId: string, ref: PoseRef) => void
  removePoseRef: (orderId: string, refId: string) => void
  /** PATCH /orders/:id { theme } */
  setOrderTheme: (orderId: string, theme: string) => void
  /** PATCH /orders/:id { religion } */
  setOrderReligion: (orderId: string, faith: Faith | undefined) => void
  /** PATCH /orders/:id { features } (merged) */
  setOrderFeatures: (orderId: string, patch: Partial<FeatureFlags>) => void

  upsertWorker: (worker: Worker) => void
  removeWorker: (id: string) => void
  updateCms: (patch: Partial<CmsState>) => void
  /** Adds or replaces one of the studio's own poses. */
  savePose: (pose: PoseDef) => void
  /** Takes a studio pose out of the library (or puts it back). Guides already sent keep it. */
  hidePose: (id: string, hidden: boolean) => void
  /** Sets a pose's price and minutes; null goes back to the defaults. Only picks sent later use the new price. */
  savePosePricing: (id: string, pricing: Partial<PosePricing> | null) => void
  /** Replace one site photo with the studio's own URL; null restores the stock photo. */
  setSiteImage: (key: ImgKey, url: string | null) => void
  sendMessage: (msg: Omit<OutboxMessage, 'id' | 'at' | 'channel'>) => void
  /** Demo only: jump an order to any stage with consistent data (selection, album, delivery, payments). */
  demoJumpTo: (orderId: string, status: OrderStatus) => void
  toggleMood: (id: string) => void
  clearMood: () => void
  resetDemo: () => void
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const uid = () => Math.random().toString(36).slice(2, 10)
const now = () => new Date().toISOString()
const daysAgo = (d: number) => new Date(Date.now() - d * 864e5).toISOString()
const daysAhead = (d: number) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10)

/** Not cancelled or lost: counts in the active lists and totals. */
export const isOpenOrder = (o: Pick<Order, 'closed'>) => !o.closed
/** sessionStorage key for the booking a customer last switched to (LAN mode keeps no session in localStorage). */
export const ORDER_PICK_KEY = 'ttc-order'

/** Payments and refunds that count (not voided). */
export const livePayments = (o: Pick<Order, 'payments'>) => o.payments.filter(p => !p.voided)
/** Received minus refunded. */
export const paidTotal = (o: Pick<Order, 'payments'>) => livePayments(o).reduce((s, p) => s + (p.kind === 'refund' ? -p.amount : p.amount), 0)
export const balanceDue = (o: Order) => Math.max(0, o.quote.total - paidTotal(o))
/** Paid beyond the total: owed back to the customer, or carried as credit. */
export const creditDue = (o: Order) => Math.max(0, paidTotal(o) - o.quote.total)
/** The receipt number of an entry; entries saved before numbering get theirs from their place in the list. */
export const receiptNo = (o: Pick<Order, 'payments' | 'invoiceId'>, p: Payment) => p.receiptNo ?? `${o.invoiceId}/R${o.payments.indexOf(p) + 1}`
/** Whether GST is switched on for new quotes (older saved data without the switch: on when a rate was set). */
export const gstOn = (c: CmsState['catalogue']) => c.gstOn ?? c.gstPct > 0
/** GST percentage a new quote carries. */
export const gstForNewQuote = (c: CmsState['catalogue']) => (gstOn(c) ? c.gstPct || 18 : 0)
export const normalizePhone = (s: string) => s.replace(/\D/g, '').slice(-10)

/** Events the booking flow takes; the rest (baby shoot) are by phone. */
export const isBookable = (key: EventKey) => eventByKey(key)?.bookable !== false

/** A lead record; details are kept only when given. */
export function makeLead(name: string, contact: string, source: string, details: LeadDetails | undefined, lang: Lang): Lead {
  const extra = Object.fromEntries(Object.entries(details ?? {}).filter(([, v]) => typeof v === 'string' && v.trim())) as LeadDetails
  return { id: uid(), name, contact, at: now(), source, lang, ...extra }
}

/**
 * This device remembers who it is (no popup again, name and number prefilled in booking).
 * Shared with the LAN layer, where the lead itself is saved on the server.
 */
export function leadOnDevice(s: { draft: BookingDraft }, lead: Lead): { lead: Lead; leadPromptDone: true; draft: BookingDraft } {
  return { lead, leadPromptDone: true, draft: { ...s.draft, name: s.draft.name || lead.name, contact: s.draft.contact || lead.contact } }
}

/** Payment milestones with rupee amounts and how much of each is already covered. */
export function milestones(o: Order): { key: MilestoneKey; pct: number; amount: number; paid: number; done: boolean }[] {
  let remaining = paidTotal(o)
  return o.invoice.schedule.map((m, i, all) => {
    const amount = i === all.length - 1 ? o.quote.total - all.slice(0, -1).reduce((s, x) => s + Math.round((o.quote.total * x.pct) / 100), 0) : Math.round((o.quote.total * m.pct) / 100)
    const paid = Math.min(amount, Math.max(0, remaining))
    remaining -= paid
    return { key: m.key, pct: m.pct, amount, paid, done: amount > 0 && paid >= amount }
  })
}

export type InvoiceState = 'draft' | 'sent' | 'partial' | 'paid'
export function invoiceState(o: Order): InvoiceState {
  const paid = paidTotal(o)
  if (o.quote.total > 0 && paid >= o.quote.total) return 'paid'
  if (paid > 0) return 'partial'
  return o.invoice.sentAt ? 'sent' : 'draft'
}

/** Re-computes an order's quote from its cart, adjustments and tax at the given prices. */
export function requote(o: Pick<Order, 'eventType' | 'cart' | 'district' | 'adjustments' | 'invoice'>, prices: PriceMap): Quote {
  return computeQuote({ eventType: o.eventType, cart: o.cart, district: o.district, adjustments: o.adjustments, gstPct: o.invoice.gstPct }, prices)
}

function historyUpTo(status: OrderStatus, startDaysAgo: number) {
  const idx = STATUS_ORDER.indexOf(status)
  return STATUS_ORDER.slice(0, idx + 1).map((s, i) => ({ status: s, at: daysAgo(Math.max(0, startDaysAgo - i * 6)) }))
}

const invoiceNumber = (seq: number, year = new Date().getFullYear()) => `TTCS-${year}-${String(seq).padStart(4, '0')}`

/** Indian financial year (April to March) by its starting year: Feb 2027 → 2026. */
export const financialYear = (d = new Date()) => (d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1)

/**
 * Next booking number in this financial year: one above the highest already
 * used, so deleted or imported orders never cause a repeat. The server runs
 * this against every order, so its count is the shared counter.
 */
export function nextOrderSeq(orders: readonly Pick<Order, 'id'>[], fy = financialYear()): number {
  const re = new RegExp(`^TTC-${fy}-(\\d+)$`)
  return orders.reduce((max, o) => Math.max(max, Number(re.exec(o.id)?.[1] ?? 0)), 0) + 1
}

function seedOrder(p: {
  id: string; name: string; contact: string; email?: string; district: DistrictKey; eventType: EventKey; hours: number
  crowd: CrowdKey; venueType: VenueType; venueName: string; venueAddress: string; date: string; time: string
  tier: FixedTier; extras?: Partial<Record<CatalogueId, number>>; sessions?: number; discount?: number
  status: OrderStatus; created: number; paid: number[]; workers: string[]; selection?: string[]
}): Order {
  const ev = eventByKey(p.eventType)!
  let cart = tierCart(ev.tiers, p.tier, p.sessions ?? sessionsForHours(p.hours), p.hours)
  for (const [id, qty] of Object.entries(p.extras ?? {})) cart = { ...setCartQty(cart, id as CatalogueId, qty as number), tier: cart.tier }
  if (p.extras) cart = { ...cart, tier: 'custom' }
  const adjustments: Adjustment[] = p.discount ? [{ id: uid(), label: 'Season discount', amount: -p.discount, at: daysAgo(p.created - 1) }] : []
  const invoice: InvoiceMeta = { issuedAt: daysAgo(p.created), sentAt: p.status === 'ENQUIRY' ? undefined : daysAgo(p.created - 1), gstPct: 0, schedule: DEFAULT_SCHEDULE, note: '' }
  const base = { eventType: p.eventType, cart, district: p.district, adjustments, invoice }
  const quote = requote(base, resolvePrices())
  return {
    id: p.id,
    createdAt: daysAgo(p.created),
    client: { name: p.name, contact: p.contact, email: p.email },
    district: p.district,
    eventType: p.eventType,
    durationHours: p.hours,
    crowd: p.crowd,
    venueType: p.venueType,
    venueName: p.venueName,
    venueAddress: p.venueAddress,
    date: p.date,
    time: p.time,
    dateCertainty: 'exact',
    cart,
    adjustments,
    notes: '',
    quote,
    invoice,
    quoteHistory: [{ at: daysAgo(p.created), total: quote.total, note: 'Quote generated from enquiry' }],
    status: p.status,
    history: historyUpTo(p.status, p.created),
    payments: seedPayments(p.paid, quote.total, p.created),
    customerId: 'CU-' + p.id.slice(-4),
    invoiceId: invoiceNumber(Number(p.id.slice(-4))),
    workerIds: p.workers,
    selection: p.selection ?? [],
  }
}

/** Demo payments, trimmed so they never add up to more than the bill. */
function seedPayments(paid: number[], total: number, created: number): Payment[] {
  let left = total
  return paid.flatMap((amount, i) => {
    const a = Math.min(amount, left)
    left -= a
    return a > 0 ? [{ id: uid(), amount: a, mode: i === 0 ? 'upi' as const : 'bank' as const, at: daysAgo(created - 2 - i * 10) }] : []
  })
}

/** Demo client login: +91 98765 43210 (order in the photo-selection stage). */
export const DEMO_CLIENT_PHONE = '9876543210'

/** Demo pose guides: the puberty ceremony is mid-rating, the engagement crew already has its shot list. */
function withSeedPoses(o: Order): Order {
  if (o.id === 'TTC-2026-0156') {
    const ids = ['wed-family', 'pub-portrait', 'pub-mirror', 'pub-parents', 'pub-petals', 'pub-swing', 'pub-manjal', 'pub-aarathi', 'pub-maaman', 'model-pallu']
    return { ...o, poses: { faiths: ['hindu'], ids, sentAt: daysAgo(3), picks: { 'wed-family': 'yes', 'pub-portrait': 'yes', 'pub-mirror': 'no' } } }
  }
  if (o.id === 'TTC-2026-0117') {
    const ids = ['wed-forehead', 'wed-backhug', 'wed-royal', 'wed-family', 'wed-bride-shoulder', 'wed-bride-entry', 'wed-foreheads', 'eng-rings', 'eng-ring-on', 'eng-shoulder', 'eng-laugh', 'eng-thamboolam', 'rec-cake', 'rec-stage']
    const no = new Set(['wed-bride-entry', 'eng-laugh', 'rec-cake'])
    return { ...o, poses: { faiths: ['hindu'], ids, sentAt: daysAgo(120), picks: Object.fromEntries(ids.map(id => [id, no.has(id) ? 'no' : 'yes'])), submittedAt: daysAgo(112) } }
  }
  return o
}

function seedOrders(): Order[] {
  return [
    seedOrder({ id: 'TTC-2026-0142', name: 'Priya & Karthik', contact: '+91 98765 43210', email: 'priya.k@example.com', district: 'madurai', eventType: 'wedding', hours: 10, crowd: 'grand', venueType: 'mahal', venueName: 'Sri Meenakshi Mahal', venueAddress: 'Anna Nagar, Madurai', date: daysAhead(-24), time: '06:00', tier: 'premium', sessions: 2, extras: { ledwall: 1 }, discount: 5000, status: 'SELECT_PHOTOS', created: 70, paid: [40000, 60000], workers: ['w1', 'w6'], selection: ['t_couple_garland', 't_bride_silk', 't_ritual_fire'] }),
    seedOrder({ id: 'TTC-2026-0151', name: 'Aishwarya Menon', contact: '+91 91234 56780', district: 'chennai', eventType: 'reception', hours: 6, crowd: 'large', venueType: 'mahal', venueName: 'ECR Beach Resort', venueAddress: 'East Coast Road, Chennai', date: daysAhead(18), time: '18:30', tier: 'standard', extras: { ledwall: 1 }, status: 'TEAM_MEETING', created: 12, paid: [15000], workers: ['w2'] }),
    seedOrder({ id: 'TTC-2026-0156', name: 'Lakshmi Narayanan', contact: '+91 99401 22110', district: 'thanjavur', eventType: 'puberty', hours: 4, crowd: 'medium', venueType: 'home', venueName: '', venueAddress: 'Medical College Road, Thanjavur', date: daysAhead(9), time: '09:00', tier: 'basic', status: 'BRIDE_GROOM_MEETING', created: 8, paid: [5000], workers: ['w5'] }),
    seedOrder({ id: 'TTC-2026-0160', name: 'Divya & Arjun', contact: '+91 90031 45566', district: 'dindigul', eventType: 'prewedding', hours: 6, crowd: 'intimate', venueType: 'home', venueName: 'Kodaikanal lake', venueAddress: 'Kodaikanal, Dindigul', date: daysAhead(32), time: '05:30', tier: 'standard', status: 'ENQUIRY', created: 1, paid: [], workers: [] }),
    seedOrder({ id: 'TTC-2026-0128', name: 'Sneha & Vikram', contact: '+91 97877 66554', district: 'coimbatore', eventType: 'wedding', hours: 12, crowd: 'grand', venueType: 'mahal', venueName: 'Codissia Convention Hall', venueAddress: 'Avinashi Road, Coimbatore', date: daysAhead(-60), time: '07:30', tier: 'premium', sessions: 2, extras: { minibook: 2 }, status: 'ALBUM_CUSTOMIZATION', created: 110, paid: [50000, 60000], workers: ['w3', 'w1'] }),
    seedOrder({ id: 'TTC-2026-0117', name: 'Deepa & Senthil', contact: '+91 98945 33221', district: 'tirunelveli', eventType: 'engagement', hours: 5, crowd: 'large', venueType: 'mahal', venueName: 'Temple mandapam', venueAddress: 'Town, Tirunelveli', date: daysAhead(-90), time: '17:00', tier: 'standard', status: 'DELIVERED', created: 140, paid: [20000, 32200], workers: ['w7'] }),
    seedOrder({ id: 'TTC-2026-0133', name: 'Ravi Shankar', contact: '+91 93456 78123', district: 'salem', eventType: 'birthday', hours: 3, crowd: 'medium', venueType: 'home', venueName: '', venueAddress: 'Fairlands, Salem', date: daysAhead(-40), time: '17:00', tier: 'basic', extras: { photobooth: 1 }, status: 'BILLED', created: 55, paid: [10000], workers: ['w4'] }),
    seedOrder({ id: 'TTC-2026-0162', name: 'Meera Raghavan', contact: '+91 98400 11223', district: 'chennai', eventType: 'babyshower', hours: 3, crowd: 'intimate', venueType: 'home', venueName: '', venueAddress: 'Adyar, Chennai', date: daysAhead(21), time: '10:00', tier: 'standard', status: 'ENQUIRY', created: 0, paid: [], workers: [] }),
  ].map(o => withSeedPoses(o)).map(o => o.id === 'TTC-2026-0117' ? { ...o, review: { rating: 5, text: 'Wonderful team.', at: daysAgo(70) }, delivery: { courier: 'Blue Dart', tracking: 'BD7784112', dispatchedAt: daysAgo(80) } } : o)
}

const SEED_CMS: CmsState = {
  banner: {
    enabled: true,
    en: 'This month’s muhurtham dates are filling up — book yours today. A free e-invitation and e-album come with every booking.',
    ta: 'முகூர்த்த நாட்கள் வேகமாக நிரம்புகின்றன — இன்றே உங்கள் நாளை உறுதிசெய்யுங்கள்.',
    link: '/book',
  },
  heroSlides: {
    en: ['m_hands_mehndi', 'm_hands_rings', 'm_decor_candle', 'm_ring_hands2'],
    ta: ['t_marigold_hands', 't_lamp_many', 't_ritual_hands', 't_tn_sunset'],
  },
  hiddenGallery: [],
  extraGallery: [],
  studio: {
    phone: '+91 98940 12345',
    whatsapp: '+91 98940 12345',
    email: 'hello@treasurecaptureevents.in',
    addressEn: '14, West Masi Street, Madurai 625001',
    addressTa: '14, மேற்கு மாசி வீதி, மதுரை 625001',
    googleReviewUrl: 'https://g.page/r/treasure-captures/review',
  },
  catalogue: { prices: {}, gstPct: 0 },
  bank: {
    upi: 'treasurecaptureevents@hdfcbank',
    name: 'The Treasure Captures Events',
    acc: '5010 0234 5678 91',
    ifsc: 'HDFC0001234',
    branchEn: 'West Masi Street, Madurai',
    branchTa: 'மேற்கு மாசி வீதி, மதுரை',
  },
}

function initialData(): State {
  return {
    lang: 'en',
    langSwitchId: 0,
    lead: null,
    leadPromptDone: false,
    session: null,
    draft: EMPTY_DRAFT,
    orders: seedOrders(),
    leads: [],
    workers: SEED_WORKERS,
    outbox: [],
    cms: SEED_CMS,
    moodboard: [],
  }
}

/** WhatsApp body that tells the client their pose guide is ready (or updated). */
/** Adjustment ids for signature poses: `pose:<poseId>`, so a re-send replaces them instead of adding twice. */
export const POSE_ADJ = 'pose:'
export const isPoseAdjustment = (a: Adjustment) => a.id.startsWith(POSE_ADJ)

/** Bill lines for the signature poses among these pose ids, at today's prices. */
export function poseCharges(o: Pick<Order, 'adjustments'>, ids: string[]): Adjustment[] {
  return ids.flatMap(id => {
    const p = poseById(id)
    const amount = p ? posePrice(p) : 0
    if (!p || !amount) return []
    const was = o.adjustments.find(a => a.id === POSE_ADJ + id)
    return [{ id: POSE_ADJ + id, label: `Signature pose · ${p.title.en}`, amount, at: was && was.amount === amount ? was.at : now() }]
  })
}

/** The language client WhatsApp messages are written in: the order's, else Tamil. */
export const msgLang = (o: Pick<Order, 'lang'>): Lang => o.lang ?? 'ta'

export function posesMessage(order: Order, count: number, resend: boolean): string {
  const first = order.client.name.split(/[ &]/)[0]
  const ev = eventByKey(order.eventType)
  if (msgLang(order) === 'ta') {
    return `வணக்கம் ${first}! ${resend ? 'உங்கள் போஸ் வழிகாட்டியைப் புதுப்பித்துள்ளோம்' : 'உங்கள் போஸ் வழிகாட்டி தயார்'}.\n${ev?.name.ta ?? 'விழா'} · ${count} போஸ்கள் தேர்ந்துள்ளோம்.\nஒவ்வொன்றிலும் “பிடித்திருக்கிறது” அல்லது “வேண்டாம்” என்று தொட்டு, எங்களுக்குத் திருப்பி அனுப்புங்கள்.\n→ treasurecaptureevents.in/dashboard/poses\nபதிவு எண்: ${order.id}`
  }
  return `Vanakkam ${first}! ${resend ? 'We have updated your pose guide' : 'Your pose guide is ready'} — ${count} poses picked for your ${ev?.name.en ?? 'event'}.\nTap “I like it” or “Not for me” on each, then send it back to us.\n→ treasurecaptureevents.in/dashboard/poses\nRef: ${order.id}`
}

/** WhatsApp body for a status change (also used by admin to preview before sending). */
export function statusMessage(order: Order, status: OrderStatus): string {
  const meta = STATUS_META[status]
  const first = order.client.name.split(/[ &]/)[0]
  const link = meta.cta ? `\n→ treasurecaptureevents.in${meta.cta.to}` : ''
  return msgLang(order) === 'ta'
    ? `வணக்கம் ${first}! ${statusName(status, order.eventType, 'ta')}.\n${meta.desc.ta}${link}\nபதிவு எண்: ${order.id}`
    : `Vanakkam ${first}! ${statusName(status, order.eventType, 'en')}.\n${meta.desc.en}${link}\nRef: ${order.id}`
}

/** A new ENQUIRY order with its quote snapshot and draft invoice; null when the draft is missing required fields. */
function buildOrder(d: BookingDraft, seq: number, priceMap: PriceMap, gstPct: number, source: Order['source'], lang: Lang): Order | null {
  if (!d.district || !d.eventType || !isBookable(d.eventType) || !d.name || !d.contact) return null
  const fy = financialYear()
  const id = `TTC-${fy}-${String(seq).padStart(4, '0')}`
  const invoice: InvoiceMeta = { issuedAt: now(), gstPct, schedule: DEFAULT_SCHEDULE, note: '' }
  const quote = requote({ eventType: d.eventType, cart: d.cart, district: d.district, adjustments: [], invoice }, priceMap)
  return {
    id,
    createdAt: now(),
    client: { name: draftClientName(d), contact: d.contact, email: d.email || undefined },
    district: d.district,
    eventType: d.eventType,
    durationHours: d.durationHours,
    crowd: d.crowd,
    venueType: d.venueType,
    venueName: d.venueName,
    venueAddress: addressWithArea(d),
    venueCoords: d.venueCoords,
    date: d.date,
    time: d.time,
    dateCertainty: d.dateCertainty,
    cart: d.cart,
    adjustments: [],
    notes: d.notes,
    voiceNote: d.voiceNote,
    quote,
    invoice,
    quoteHistory: [{ at: now(), total: quote.total, note: source === 'showroom' ? 'Quote made in the showroom' : 'Quote generated from enquiry' }],
    status: 'ENQUIRY',
    history: [{ status: 'ENQUIRY', at: now() }],
    lang,
    payments: [],
    customerId: 'CU-' + uid().slice(0, 5).toUpperCase(),
    invoiceId: invoiceNumber(seq, fy),
    workerIds: [],
    selection: [],
    source,
  }
}

/** WhatsApp body carrying the quote — what the customer receives on submit and when the studio re-sends. */
export function quoteMessage(order: Order): string {
  const ev = eventByKey(order.eventType)
  const inr = (n: number) => `${n < 0 ? '−' : ''}₹${Math.abs(n).toLocaleString('en-IN')}`
  // Savings get their own line, so a section never shows a negative amount.
  const saving = order.quote.lines.filter(l => l.kind === 'saving').reduce((s, l) => s + l.amount, 0)
  const lang = msgLang(order)
  const lines = [
    ...order.quote.sections
      .map(s => ({ name: s.name[lang], amount: s.lines.filter(l => l.kind !== 'saving').reduce((n, l) => n + l.amount, 0) }))
      .filter(s => s.amount !== 0)
      .map(s => `• ${s.name}: ${inr(s.amount)}`),
    ...(saving < 0 ? [`• ${lang === 'ta' ? 'தொகுப்புச் சேமிப்பு' : 'Package saving'}: ${inr(saving)}`] : []),
  ].join('\n')
  const first = order.client.name.split(/[ &]/)[0]
  if (lang === 'ta') {
    return `வணக்கம் ${first}! உங்கள் மதிப்பீடு: ${ev?.name.ta ?? 'விழா'}${order.date ? ` · ${order.date}` : ''}\n${lines}\nமொத்தம்: ${inr(order.quote.total)}\nமதிப்பீடு ${order.invoiceId} · பதிவு எண் ${order.id}\nஎந்தக் கட்டணமும் செலுத்தும் முன், தேதியை உறுதிசெய்ய அழைப்போம். — The Treasure Captures Events`
  }
  return `Vanakkam ${first}! Here is your estimate for the ${ev?.name.en ?? order.eventType}${order.date ? ` on ${order.date}` : ''}.\n${lines}\nTotal: ${inr(order.quote.total)}\nQuote ${order.invoiceId} · Ref ${order.id}\nWe will call to confirm the date before anything is paid. — The Treasure Captures Events`
}

// ─── Store ───────────────────────────────────────────────────────────────────

export const useStore = create<State & Actions>()(
  persist(
    (set, get) => {
      const patchOrder = (id: string, fn: (o: Order) => Order) =>
        set(s => ({ orders: s.orders.map(o => (o.id === id ? fn(o) : o)) }))

      const pushMessage = (msg: Omit<OutboxMessage, 'id' | 'at' | 'channel'>) =>
        set(s => ({ outbox: [{ ...msg, id: uid(), at: now(), channel: 'whatsapp' as const }, ...s.outbox].slice(0, 200) }))

      const prices = () => resolvePrices(get().cms.catalogue.prices)
      const adminName = () => { const s = get().session; return s?.role === 'admin' ? s.name : undefined }
      const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`

      /**
       * Rebuilds an order's quote snapshot after a billing change. Discounts and GST
       * keep the frozen item prices (`retotal`); only a new cart re-prices (`reprice`).
       */
      const rebill = (id: string, fn: (o: Order) => Order, note?: string, reprice = false) =>
        patchOrder(id, o => {
          const next = fn(o)
          const quote = reprice ? requote(next, prices()) : retotal(next.quote, next.adjustments, next.invoice.gstPct)
          const changed = quote.total !== o.quote.total
          return {
            ...next,
            quote,
            invoice: { ...next.invoice, revisedAt: changed ? now() : next.invoice.revisedAt },
            quoteHistory: changed || note ? [...next.quoteHistory, { at: now(), total: quote.total, note: note ?? 'Quote updated' }] : next.quoteHistory,
          }
        })

      return {
        ...initialData(),

        setLang: lang => {
          if (lang === get().lang) return
          set(s => ({ lang, langSwitchId: s.langSwitchId + 1 }))
        },

        captureLead: (name, contact, source = 'popup', details) => {
          const lead = makeLead(name, contact, source, details, get().lang)
          set(s => ({ ...leadOnDevice(s, lead), leads: [lead, ...s.leads] }))
        },
        dismissLeadPrompt: () => set({ leadPromptDone: true }),

        updateDraft: patch =>
          set(s => {
            // Contact-only events (baby shoot) are enquiries by phone, never a booking draft.
            if (patch.eventType && !isBookable(patch.eventType)) { const { eventType: _drop, ...rest } = patch; patch = rest }
            const draft = { ...s.draft, ...patch }
            const eventChanged = patch.eventType !== undefined && patch.eventType !== s.draft.eventType
            const ev = draft.eventType ? eventByKey(draft.eventType) : undefined
            // A fresh cart fills from the package; a cart the customer cleared on purpose stays empty.
            if (ev && (eventChanged || (!Object.keys(draft.cart.items).length && draft.cart.tier !== 'custom'))) {
              const tier = draft.cart.tier === 'custom' ? 'standard' : draft.cart.tier
              draft.cart = tierCart(ev.tiers, tier, draft.cart.sessions, draft.durationHours)
            }
            return { draft }
          }),
        resetDraft: () => set(s => ({ draft: { ...EMPTY_DRAFT, name: s.lead?.name ?? '', contact: s.lead?.contact ?? '' } })),
        setTier: (tier, variant) =>
          set(s => {
            const ev = s.draft.eventType ? eventByKey(s.draft.eventType) : undefined
            if (tier === 'custom' || !ev) return { draft: { ...s.draft, cart: { ...s.draft.cart, tier: 'custom' } } }
            return { draft: { ...s.draft, cart: tierCart(ev.tiers, tier, s.draft.cart.sessions, s.draft.durationHours, variant) } }
          }),
        clearCart: () => set(s => ({ draft: { ...s.draft, cart: { ...s.draft.cart, tier: 'custom', variant: undefined, album: undefined, items: {} } } })),
        setCartItem: (id, qty) => set(s => ({ draft: { ...s.draft, cart: setCartQty(s.draft.cart, id, qty) } })),
        setSessions: n => set(s => { const sessions = Math.min(MAX_SESSIONS, Math.max(MIN_SESSIONS, Math.round(n))); return { draft: { ...s.draft, durationHours: sessions * SESSION_HOURS, cart: { ...s.draft.cart, sessions, hours: sessions * SESSION_HOURS } } } }),

        submitEnquiry: () => {
          const d = get().draft
          const order = buildOrder(d, nextOrderSeq(get().orders), prices(), gstForNewQuote(get().cms.catalogue), 'web', get().lang)
          if (!order) return null
          set(s => ({
            orders: [order, ...s.orders],
            session: { role: 'client', orderId: order.id, name: order.client.name, contact: d.contact },
            draft: { ...EMPTY_DRAFT, name: d.name, contact: d.contact },
          }))
          pushMessage({ audience: 'client', to: d.contact, toName: order.client.name, template: 'quote_sent', body: quoteMessage(order), orderId: order.id })
          return order.id
        },

        saveShowroomQuote: d => {
          const order = buildOrder(d, nextOrderSeq(get().orders), prices(), gstForNewQuote(get().cms.catalogue), 'showroom', get().lang)
          if (!order) return null
          const lead: Lead = { id: uid(), name: d.name, contact: d.contact, at: now(), source: 'showroom', lang: get().lang }
          set(s => ({ orders: [order, ...s.orders], leads: [lead, ...s.leads] }))
          pushMessage({ audience: 'client', to: d.contact, toName: d.name, template: 'quote_sent', body: quoteMessage(order), orderId: order.id })
          return order.id
        },

        loginClient: contact => {
          const n = normalizePhone(contact)
          const mine = get().orders.filter(o => normalizePhone(o.client.contact) === n)
          // Several bookings on one phone: open a live one first; the dashboard switcher reaches the rest.
          const order = mine.find(o => !o.closed) ?? mine[0]
          if (!order) return false
          set({ session: { role: 'client', orderId: order.id, name: order.client.name, contact: order.client.contact } })
          return true
        },
        loginAdmin: name => set({ session: { role: 'admin', name } }),
        logout: () => set({ session: null }),

        setStatus: (orderId, status, opts) => {
          const order = get().orders.find(o => o.id === orderId)
          if (!order || order.status === status) return
          patchOrder(orderId, o => ({ ...o, status, history: [...o.history, { status, at: now() }] }))
          const back = STATUS_ORDER.indexOf(status) < STATUS_ORDER.indexOf(order.status)
          if (back) {
            const note = `${STATUS_META[order.status].name.en} → ${STATUS_META[status].name.en}${opts?.quiet ? ' (customer not messaged)' : ''}${opts?.reason?.trim() ? `: ${opts.reason.trim()}` : ''}`
            patchOrder(orderId, o => ({ ...o, log: [...(o.log ?? []), { at: now(), kind: 'moved_back', note, by: adminName() }] }))
          }
          if (opts?.quiet) return
          pushMessage({ audience: 'client', to: order.client.contact, toName: order.client.name, template: `status_${status.toLowerCase()}`, body: statusMessage(order, status), orderId })
        },

        logPayment: (orderId, payment) => {
          const amount = Math.round(payment.amount)
          if (!(amount > 0)) return
          const before = get().orders.find(x => x.id === orderId)
          if (!before) return
          const entry: Payment = { amount, mode: payment.mode, note: payment.note?.trim() || undefined, id: uid(), at: now(), receiptNo: `${before.invoiceId}/R${before.payments.length + 1}`, by: adminName() }
          patchOrder(orderId, o => ({ ...o, payments: [...o.payments, entry] }))
          const o = get().orders.find(x => x.id === orderId)!
          const due = balanceDue(o)
          const credit = creditDue(o)
          pushMessage({
            audience: 'client', to: o.client.contact, toName: o.client.name, template: 'payment_received', orderId,
            body: msgLang(o) === 'ta'
              ? `நன்றி! ${o.invoiceId} விலைப்பட்டியலுக்கு ${inr(amount)} பெற்றுக்கொண்டோம். ரசீது ${entry.receiptNo}. ${due > 0 ? `மீதம்: ${inr(due)}` : credit > 0 ? `முழுவதும் செலுத்தப்பட்டது ✓ · பில்லை விட ${inr(credit)} கூடுதல்; உங்கள் விருப்பப்படி திருப்பித் தருவோம், அல்லது வரவாக வைத்திருப்போம்.` : 'முழுவதும் செலுத்தப்பட்டது ✓'}`
              : `Thank you! Payment of ${inr(amount)} received for ${o.invoiceId}. Receipt ${entry.receiptNo}. ${due > 0 ? `Balance: ${inr(due)}` : credit > 0 ? `Fully paid ✓ · ${inr(credit)} more than the bill — we will refund it or keep it as credit, as you prefer.` : 'Fully paid ✓'}`,
          })
        },
        refundPayment: (orderId, refund) => {
          const amount = Math.round(refund.amount)
          const reason = refund.reason.trim()
          const before = get().orders.find(x => x.id === orderId)
          if (!before || !(amount > 0) || !reason) return
          const entry: Payment = { amount, mode: refund.mode, note: reason, kind: 'refund', id: uid(), at: now(), receiptNo: `${before.invoiceId}/R${before.payments.length + 1}`, by: adminName() }
          patchOrder(orderId, o => ({ ...o, payments: [...o.payments, entry] }))
          const o = get().orders.find(x => x.id === orderId)!
          const due = balanceDue(o)
          pushMessage({
            audience: 'client', to: o.client.contact, toName: o.client.name, template: 'payment_refunded', orderId,
            body: msgLang(o) === 'ta'
              ? `வணக்கம்! ${o.invoiceId} விலைப்பட்டியலுக்கு ${inr(amount)} திருப்பி அளித்துள்ளோம் (${reason}). வவுச்சர் ${entry.receiptNo}. ${due > 0 ? `மீதம்: ${inr(due)}` : 'செலுத்த வேண்டியது எதுவும் இல்லை.'}`
              : `Vanakkam! We have refunded ${inr(amount)} for ${o.invoiceId} (${reason}). Voucher ${entry.receiptNo}. ${due > 0 ? `Balance: ${inr(due)}` : 'Nothing is due.'}`,
          })
        },
        voidPayment: (orderId, paymentId, reason) => {
          const why = reason.trim()
          if (!why) return
          patchOrder(orderId, o => ({ ...o, payments: o.payments.map(p => (p.id === paymentId && !p.voided ? { ...p, voided: { at: now(), reason: why, by: adminName() } } : p)) }))
        },

        assignWorker: (orderId, workerId) => {
          const o = get().orders.find(x => x.id === orderId)
          const w = get().workers.find(x => x.id === workerId)
          if (!o || !w || o.workerIds.includes(workerId)) return
          patchOrder(orderId, x => ({ ...x, workerIds: [...x.workerIds, workerId] }))
          const ev = eventByKey(o.eventType)
          pushMessage({
            audience: 'worker', to: w.phone, toName: w.name.en, template: 'job_dispatch', orderId,
            body: `New job · ${ev?.name.en ?? o.eventType}\n📅 ${o.date || 'TBC'} ${o.time}\n📍 ${o.venueName ? o.venueName + ', ' : ''}${o.venueAddress}\n👤 ${o.client.name} · ${o.client.contact}\nRef: ${o.id}`,
          })
        },
        unassignWorker: (orderId, workerId) => patchOrder(orderId, o => ({ ...o, workerIds: o.workerIds.filter(w => w !== workerId) })),

        setDelivery: (orderId, courier, tracking) => patchOrder(orderId, o => ({ ...o, delivery: { courier, tracking, dispatchedAt: now() } })),

        editOrderDetails: (orderId, patch, reason) => {
          const why = reason.trim()
          const o = get().orders.find(x => x.id === orderId)
          if (!o || !why || !patch || typeof patch !== 'object') return
          const clean = (v: unknown) => (typeof v === 'string' ? v.trim() : v)
          const n = patch.client?.contact !== undefined ? normalizePhone(patch.client.contact) : ''
          const client = { ...o.client }
          if (patch.client?.name !== undefined && String(clean(patch.client.name))) client.name = String(clean(patch.client.name))
          // One phone format for every order, so the customer's login still finds it.
          if (n.length === 10) client.contact = `+91 ${n.slice(0, 5)} ${n.slice(5)}`
          if (patch.client?.email !== undefined) client.email = String(clean(patch.client.email)) || undefined
          const keys = ['district', 'date', 'time', 'dateCertainty', 'venueType', 'venueName', 'venueAddress', 'crowd', 'notes'] as const
          const next: Order = { ...o, client }
          for (const k of keys) if (patch[k] !== undefined) (next as unknown as Record<string, unknown>)[k] = clean(patch[k])
          const changed: string[] = []
          for (const k of ['name', 'contact', 'email'] as const) if ((o.client[k] ?? '') !== (client[k] ?? '')) changed.push(`${k === 'contact' ? 'phone' : k}: ${o.client[k] || '—'} → ${client[k] || '—'}`)
          for (const k of keys) if ((o[k] ?? '') !== (next[k] ?? '')) changed.push(`${k}: ${String(o[k] ?? '') || '—'} → ${String(next[k] ?? '') || '—'}`)
          if (!changed.length) return
          patchOrder(orderId, () => ({ ...next, log: [...(o.log ?? []), { at: now(), kind: 'edited', note: `${changed.join('; ')}. Reason: ${why}`, by: adminName() }] }))
        },
        closeOrder: (orderId, kind, reason) => {
          const why = reason.trim()
          if (!why || (kind !== 'cancelled' && kind !== 'lost')) return
          patchOrder(orderId, o => (o.closed ? o : { ...o, closed: { kind, at: now(), reason: why, by: adminName() }, log: [...(o.log ?? []), { at: now(), kind, note: why, by: adminName() }] }))
        },
        reopenOrder: (orderId, reason) => {
          const why = reason.trim()
          if (!why) return
          patchOrder(orderId, o => (o.closed ? { ...o, closed: undefined, log: [...(o.log ?? []), { at: now(), kind: 'reopened', note: `Was ${o.closed.kind}. ${why}`, by: adminName() }] } : o))
        },
        setPendrive: (orderId, p) =>
          patchOrder(orderId, o => {
            if (!p) return { ...o, pendrive: undefined }
            if (p.state !== 'ready' && p.state !== 'handed') return o
            const handedAt = p.state === 'handed' ? (p.handedAt && /^\d{4}-\d{2}-\d{2}$/.test(p.handedAt) ? p.handedAt : now().slice(0, 10)) : undefined
            return { ...o, pendrive: { state: p.state, readyAt: o.pendrive?.readyAt ?? now(), handedAt, note: p.note?.trim().slice(0, 300) || undefined } }
          }),
        switchOrder: orderId => {
          const s = get().session
          const o = get().orders.find(x => x.id === orderId)
          if (s?.role !== 'client' || !o) return
          if (s.orderIds ? !s.orderIds.includes(orderId) : normalizePhone(o.client.contact) !== normalizePhone(s.contact)) return
          set({ session: { ...s, orderId, name: o.client.name } })
          try {
            sessionStorage.setItem(ORDER_PICK_KEY, orderId)
          } catch {}
        },

        updateOrderCart: (orderId, cart, note) => rebill(orderId, o => ({ ...o, cart }), note ?? 'Items re-quoted by the studio', true),
        addAdjustment: (orderId, label, amount) => {
          const n = Math.round(amount)
          if (!label.trim() || !n) return
          rebill(orderId, o => ({ ...o, adjustments: [...o.adjustments, { id: uid(), label: label.trim(), amount: n, at: now() }] }), `${n < 0 ? 'Discount' : 'Extra'}: ${label.trim()} (${n < 0 ? '−' : '+'}${inr(Math.abs(n))})`)
        },
        removeAdjustment: (orderId, adjustmentId) => {
          const a = get().orders.find(o => o.id === orderId)?.adjustments.find(x => x.id === adjustmentId)
          if (!a) return
          rebill(orderId, o => ({ ...o, adjustments: o.adjustments.filter(x => x.id !== adjustmentId) }), `Removed: ${a.label} (${a.amount < 0 ? '−' : '+'}${inr(Math.abs(a.amount))})`)
        },
        setInvoiceMeta: (orderId, patch) => {
          const o = get().orders.find(x => x.id === orderId)
          const gst = patch.gstPct !== undefined && o && patch.gstPct !== o.invoice.gstPct ? (patch.gstPct > 0 ? `GST ${patch.gstPct}% added` : 'GST removed') : undefined
          rebill(orderId, x => ({ ...x, invoice: { ...x.invoice, ...patch, gstPct: Math.max(0, patch.gstPct ?? x.invoice.gstPct) } }), gst)
        },
        sendInvoice: orderId => {
          patchOrder(orderId, o => ({ ...o, invoice: { ...o.invoice, sentAt: now() } }))
          const o = get().orders.find(x => x.id === orderId)
          if (o) pushMessage({ audience: 'client', to: o.client.contact, toName: o.client.name, template: 'quote_sent', body: quoteMessage(o), orderId })
        },
        setCataloguePrice: (id, price) =>
          set(s => {
            const next = { ...s.cms.catalogue.prices }
            if (price === null) delete next[id]
            else next[id] = Math.max(0, Math.round(price))
            return { cms: { ...s.cms, catalogue: { ...s.cms.catalogue, prices: next } } }
          }),

        toggleSelection: (orderId, photoId) =>
          patchOrder(orderId, o => ({ ...o, selection: o.selection.includes(photoId) ? o.selection.filter(p => p !== photoId) : [...o.selection, photoId] })),
        submitSelection: orderId => {
          patchOrder(orderId, o => ({ ...o, selectionSubmittedAt: now() }))
          const o = get().orders.find(x => x.id === orderId)
          if (o && o.status === 'SELECT_PHOTOS') get().setStatus(orderId, 'ALBUM_CUSTOMIZATION')
        },
        setGalleryCover: (orderId, cover) => patchOrder(orderId, o => ({ ...o, cover })),
        saveAlbum: (orderId, spec) => patchOrder(orderId, o => ({ ...o, album: { ...spec, submittedAt: now() } })),
        submitReview: (orderId, rating, text) => patchOrder(orderId, o => ({ ...o, review: { rating, text, at: now() } })),

        sendPoses: (orderId, ids, faiths) => {
          const o = get().orders.find(x => x.id === orderId)
          if (!o || !ids.length) return
          const resend = !!o.poses
          const picks = Object.fromEntries(Object.entries(o.poses?.picks ?? {}).filter(([id]) => ids.includes(id)))
          patchOrder(orderId, x => ({ ...x, poses: { faiths, ids, sentAt: now(), picks, submittedAt: undefined } }))
          const dropped = o.adjustments.filter(a => isPoseAdjustment(a) && !ids.includes(a.id.slice(POSE_ADJ.length)))
          if (dropped.length) rebill(orderId, x => ({ ...x, adjustments: x.adjustments.filter(a => !dropped.includes(a)) }), `Signature poses removed from the guide (${dropped.length})`)
          pushMessage({ audience: 'client', to: o.client.contact, toName: o.client.name, template: resend ? 'poses_updated' : 'poses_ready', orderId, body: posesMessage(o, ids.length, resend) })
        },
        ratePose: (orderId, poseId, verdict) =>
          patchOrder(orderId, o => {
            if (!o.poses || o.poses.submittedAt) return o
            const picks = { ...o.poses.picks }
            if (verdict) picks[poseId] = verdict
            else delete picks[poseId]
            return { ...o, poses: { ...o.poses, picks } }
          }),
        submitPoses: (orderId, likedTitles) => {
          const o = get().orders.find(x => x.id === orderId)
          if (!o?.poses || o.poses.submittedAt) return
          patchOrder(orderId, x => (x.poses ? { ...x, poses: { ...x.poses, submittedAt: now() } } : x))
          // The plan is the record; titles the caller sends only fill in for poses the library no longer has.
          const plan = o.poses
          const liked = plan.ids.filter(id => plan.picks[id] === 'yes')
          const known = liked.map(poseById).filter((p): p is PoseDef => !!p)
          const charges = poseCharges(o, liked)
          const before = o.adjustments.filter(isPoseAdjustment)
          const same = before.length === charges.length && charges.every(c => before.some(a => a.id === c.id && a.amount === c.amount))
          if (!same) {
            const total = charges.reduce((n, c) => n + c.amount, 0)
            rebill(orderId, x => ({ ...x, adjustments: [...x.adjustments.filter(a => !isPoseAdjustment(a)), ...charges] }), charges.length ? `Signature poses: ${charges.length} (+₹${total.toLocaleString('en-IN')})` : 'Signature poses removed')
          }
          const lines = known.length
            ? known.map((p, i) => `${i + 1}. ${p.title.en} · ${poseMinutes(p)} min${posePrice(p) ? ' ★' : ''}`)
            : likedTitles.map((x, i) => `${i + 1}. ${x}`)
          const minutes = known.reduce((n, p) => n + poseMinutes(p), 0)
          for (const w of get().workers.filter(x => o.workerIds.includes(x.id))) {
            pushMessage({
              audience: 'worker', to: w.phone, toName: w.name.en, template: 'shot_list', orderId,
              body: `Shot list ready · ${o.client.name}\n${lines.length} poses chosen for ${o.date || 'TBC'}${minutes ? ` (about ${minutes} min)` : ''}:\n${lines.join('\n')}${charges.length ? '\n★ = signature pose, set up the props' : ''}\nNotes & pictures: treasurecaptureevents.in/admin/poses/${o.id}\nRef: ${o.id}`,
            })
          }
        },
        reopenPoses: orderId => patchOrder(orderId, o => (o.poses ? { ...o, poses: { ...o.poses, submittedAt: undefined } } : o)),
        addPoseRef: (orderId, ref) =>
          patchOrder(orderId, o => {
            const list = (o.poseRefs ?? []).filter(r => r.id !== ref.id)
            return list.length >= MAX_POSE_REFS ? o : { ...o, poseRefs: [...list, ref] }
          }),
        removePoseRef: (orderId, refId) => patchOrder(orderId, o => ({ ...o, poseRefs: (o.poseRefs ?? []).filter(r => r.id !== refId) })),
        setOrderTheme: (orderId, theme) => patchOrder(orderId, o => ({ ...o, theme: theme || undefined })),
        setOrderReligion: (orderId, religion) => patchOrder(orderId, o => ({ ...o, religion })),
        setOrderFeatures: (orderId, f) => patchOrder(orderId, o => ({ ...o, features: { ...o.features, ...f } })),

        // ─── Photo pipeline (S4): the order's gallery is a studio event under the house studio ───
        ensureOrderGallery: orderId => {
          const o = get().orders.find(x => x.id === orderId)
          if (!o) return undefined
          const studio = useStudioStore.getState()
          if (o.galleryEventId && studio.events.some(e => e.id === o.galleryEventId)) return o.galleryEventId
          if (!studio.studios.some(s => s.id === HOUSE_STUDIO_ID)) useStudioStore.setState(s => ({ studios: [...s.studios, houseStudio(get().cms.studio.whatsapp, now())] }))
          const pin = String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, '0')
          const ev = useStudioStore.getState().createEvent(HOUSE_STUDIO_ID, {
            title: `${o.client.name} · ${eventByKey(o.eventType)?.name.en ?? o.eventType}`,
            date: o.date,
            clientNames: o.client.name,
            clientPhone: o.client.contact,
            pin,
            quota: orderPhotoQuota(o),
            deadline: new Date(Date.now() + 14 * 864e5).toISOString(),
            lang: 'en',
          })
          patchOrder(orderId, x => ({ ...x, galleryEventId: ev.id }))
          return ev.id
        },
        setOrderPicker: (orderId, picker) => patchOrder(orderId, o => ({ ...o, picker: picker ?? undefined })),
        setPhotoQuota: (orderId, quota) => {
          const q = quota === null ? undefined : cleanQuota(quota)
          if (quota !== null && q === undefined) return
          patchOrder(orderId, o => ({ ...o, photoQuota: q }))
          const o = get().orders.find(x => x.id === orderId)
          if (o?.galleryEventId) useStudioStore.getState().updateEvent(o.galleryEventId, { quota: orderPhotoQuota(o) })
        },
        reopenSelection: (orderId, extraDays = 7) => {
          const o = get().orders.find(x => x.id === orderId)
          // Once the album is in production the selection stays as it is.
          if (!o || STATUS_ORDER.indexOf(o.status) > STATUS_ORDER.indexOf('ALBUM_CUSTOMIZATION')) return
          if (o.selectionSubmittedAt) patchOrder(orderId, x => ({ ...x, selectionSubmittedAt: undefined }))
          if (o.status === 'ALBUM_CUSTOMIZATION') get().setStatus(orderId, 'SELECT_PHOTOS', { quiet: true, reason: 'Photo selection reopened' })
          const ev = o.galleryEventId ? useStudioStore.getState().events.find(e => e.id === o.galleryEventId) : undefined
          if (ev && (ev.status === 'submitted' || ev.status === 'closed')) useStudioStore.getState().reopenEvent(ev.id, Math.max(1, Math.min(60, Math.round(extraDays))))
        },
        submitGallerySelection: orderId => {
          const o = get().orders.find(x => x.id === orderId)
          if (!o?.galleryEventId || o.selectionSubmittedAt) return
          const st = useStudioStore.getState()
          const live = new Set(st.proofs.filter(p => p.eventId === o.galleryEventId).map(p => p.id))
          const ids = (st.picks[o.galleryEventId] ?? []).map(p => p.proofId).filter(id => live.has(id))
          patchOrder(orderId, x => ({ ...x, selection: ids }))
          get().submitSelection(orderId)
        },

        upsertWorker: worker =>
          set(s => ({ workers: s.workers.some(w => w.id === worker.id) ? s.workers.map(w => (w.id === worker.id ? worker : w)) : [...s.workers, worker] })),
        removeWorker: id => set(s => ({ workers: s.workers.filter(w => w.id !== id) })),
        updateCms: patch => set(s => ({ cms: { ...s.cms, ...patch } })),
        savePose: pose =>
          set(s => {
            const list = s.cms.poses ?? []
            const clean: PoseDef = { ...pose, custom: true }
            return { cms: { ...s.cms, poses: list.some(p => p.id === pose.id) ? list.map(p => (p.id === pose.id ? clean : p)) : [...list, clean] } }
          }),
        hidePose: (id, hidden) => set(s => ({ cms: { ...s.cms, poses: (s.cms.poses ?? []).map(p => (p.id === id ? { ...p, hidden } : p)) } })),
        savePosePricing: (id, pricing) =>
          set(s => {
            const map = { ...(s.cms.posePricing ?? {}) }
            const clean: Partial<PosePricing> = {}
            if (pricing && Number.isFinite(pricing.price)) clean.price = Math.max(0, Math.round(pricing.price!))
            if (pricing && Number.isFinite(pricing.minutes)) clean.minutes = Math.max(1, Math.round(pricing.minutes!))
            if (Object.keys(clean).length) map[id] = clean
            else delete map[id]
            return { cms: { ...s.cms, posePricing: map } }
          }),
        setSiteImage: (key, url) =>
          set(s => {
            const images = { ...(s.cms.images ?? {}) }
            if (url) images[key] = url
            else delete images[key]
            return { cms: { ...s.cms, images } }
          }),
        sendMessage: pushMessage,
        demoJumpTo: (orderId, status) => {
          const o = get().orders.find(x => x.id === orderId)
          if (!o) return
          const idx = STATUS_ORDER.indexOf(status)
          const proofs = [...PROOF_SETS.traditional.slice(0, 10), ...PROOF_SETS.modern.slice(0, 8)]
          const pastSelection = idx > STATUS_ORDER.indexOf('SELECT_PHOTOS')
          const pastAlbum = idx > STATUS_ORDER.indexOf('ALBUM_CUSTOMIZATION')
          const delivered = status === 'DELIVERED'
          const basePayments = o.payments.filter(p => p.note !== 'demo-final').slice(0, 2)
          const paid = paidTotal({ payments: basePayments })
          patchOrder(orderId, x => ({
            ...x,
            status,
            history: historyUpTo(status, (idx + 1) * 6),
            selection: pastSelection && x.selection.length < 12 ? proofs : !pastSelection && idx < STATUS_ORDER.indexOf('SELECT_PHOTOS') ? [] : x.selection,
            selectionSubmittedAt: pastSelection ? daysAgo(12) : undefined,
            album: pastAlbum ? x.album ?? { ...DEFAULT_ALBUM, cover: 'silk', color: 'ruby', paper: 'lustre', sheets: 35, title: x.client.name, subtitle: '12 · 02 · 2026', submittedAt: daysAgo(8) } : idx < STATUS_ORDER.indexOf('ALBUM_CUSTOMIZATION') ? undefined : x.album,
            delivery: delivered ? { courier: 'Blue Dart', tracking: 'BD' + x.id.slice(-4) + '7781', dispatchedAt: daysAgo(3) } : undefined,
            review: delivered ? x.review : undefined,
            payments: delivered && x.quote.total > paid
              ? [...basePayments, { id: uid(), amount: x.quote.total - paid, mode: 'bank', at: daysAgo(2), note: 'demo-final' }]
              : basePayments,
          }))
          pushMessage({ audience: 'client', to: o.client.contact, toName: o.client.name, template: `status_${status.toLowerCase()}`, body: statusMessage({ ...o, status }, status), orderId })
        },
        toggleMood: id => set(s => ({ moodboard: s.moodboard.includes(id) ? s.moodboard.filter(m => m !== id) : [...s.moodboard, id] })),
        clearMood: () => set({ moodboard: [] }),
        resetDemo: () => set(s => ({ ...initialData(), lang: s.lang, langSwitchId: s.langSwitchId, leadPromptDone: false })),
      }
    },
    {
      name: 'ttc-store-v2',
      version: 7,
      storage: createJSONStorage(() => localStorage),
      // v1: new default hero slides (landscape frames only).
      // v2: billing ids no longer third-party prefixed.
      // v3: hero slides without faces; warmer default banner copy.
      // v4: catalogue-based cart and in-house billing — orders and the draft are reseeded.
      // v5: phase 1 catalogue (hours, candid styles, packages with targets) — orders and the draft are reseeded again.
      // v6: the old "₹5,000 advance" banner becomes the muhurtham + free e-invite / e-album banner (40 % advance rule).
      // v7: the booking draft is no longer saved on the device; drop any draft a browser kept from before.
      migrate: (persisted, version) => {
        const p = persisted as State
        if (version < 4) {
          const fresh = initialData()
          p.orders = fresh.orders
          p.draft = fresh.draft
          p.session = p.session?.role === 'admin' ? p.session : null
          p.cms = { ...fresh.cms, ...(p.cms ?? {}), catalogue: fresh.cms.catalogue, bank: fresh.cms.bank }
        } else if (version < 5) {
          const fresh = initialData()
          p.orders = fresh.orders
          p.draft = fresh.draft
          p.cms = { ...p.cms, catalogue: { ...fresh.cms.catalogue, gstPct: p.cms?.catalogue?.gstPct ?? 0 } }
        }
        if (version < 7) p.draft = EMPTY_DRAFT
        if (version < 6 && p.cms?.banner?.en?.includes('₹5,000 advance')) p.cms = { ...p.cms, banner: { ...p.cms.banner, en: SEED_CMS.banner.en, ta: SEED_CMS.banner.ta } }
        return p as State & Actions
      },
      partialize: s => {
        // The booking draft lives in memory only: a reload or a new visit starts a fresh booking.
        const { langSwitchId: _ignored, draft: _draft, ...rest } = s
        return Object.fromEntries(Object.entries(rest).filter(([, v]) => typeof v !== 'function'))
      },
    },
  ),
)

// ─── Selectors ───────────────────────────────────────────────────────────────

/** The order belonging to the logged-in client, if any. */
export function useMyOrder(): Order | undefined {
  return useStore(s => (s.session?.role === 'client' ? s.orders.find(o => o.id === (s.session as { orderId: string }).orderId) : undefined))
}

/** Catalogue prices with the admin's overrides, memoised per override map. */
let priceCache: { src: unknown; map: PriceMap } | null = null
export function usePrices(): PriceMap {
  const overrides = useStore(s => s.cms.catalogue.prices)
  if (!priceCache || priceCache.src !== overrides) priceCache = { src: overrides, map: resolvePrices(overrides) }
  return priceCache.map
}

export { DEFAULT_ALBUM }

// Keep the image helpers in sync with admin replacements, so photoUrl() picks them up everywhere.
setImageOverrides(useStore.getState().cms.images)
useStore.subscribe(s => setImageOverrides(s.cms.images))
setCustomPoses(useStore.getState().cms.poses)
setPosePricing(useStore.getState().cms.posePricing)
useStore.subscribe((s, prev) => {
  if (s.cms.poses !== prev.cms.poses) setCustomPoses(s.cms.poses)
  if (s.cms.posePricing !== prev.cms.posePricing) setPosePricing(s.cms.posePricing)
})
