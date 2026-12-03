import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { Lang } from './i18n'
import { setImageOverrides, type ImgKey } from './images'
import {
  DEFAULT_ALBUM, PROOF_SETS, SEED_WORKERS, STATUS_META, STATUS_ORDER, eventByKey,
  type AlbumSpec, type CrowdKey, type DistrictKey, type EventKey, type GalleryCover, type OrderStatus, type VenueType, type Worker,
} from './data'
import {
  EMPTY_CART, MAX_SESSIONS, MIN_SESSIONS, SESSION_HOURS, resolvePrices, sessionsForHours, setCartQty, tierCart,
  type Cart, type CatalogueId, type FixedTier, type PriceMap,
} from './catalogue'
import { computeQuote, retotal, type Adjustment, type Quote } from './pricing'
import type { GalleryCat } from './gallery'
import { setCustomPoses, type Faith, type PoseDef } from './poses'
import type { FeatureFlags } from '../saas/types'

/*
 * Front-end mock of the backend. Everything persists to localStorage so the
 * admin and client views stay in sync across reloads and tabs. Each action
 * notes the API call that will replace it once the backend exists.
 *
 * Billing is the studio's own: quotes are computed from the catalogue, frozen
 * into the order, and adjusted / re-quoted by the admin. No third-party
 * invoicing service.
 */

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
  distanceKm: number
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
  distanceKm: 0,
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
  distanceKm: number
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

export interface Lead {
  id: string
  name: string
  contact: string
  at: string
  source: string
  /** Language the visitor wants to be contacted in. */
  lang?: Lang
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
  /** Admin edits to public-site text, keyed `${scope}.${key}` (see siteCopy in i18n). Absent means the default. */
  text?: Record<string, Partial<Record<Lang, string>>>
}

export type Session =
  | { role: 'client'; orderId: string; name: string; contact: string }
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
  captureLead: (name: string, contact: string, source?: string) => void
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

  /** PATCH /orders/:id/status → triggers the client WhatsApp template. */
  setStatus: (orderId: string, status: OrderStatus) => void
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
export function requote(o: Pick<Order, 'eventType' | 'cart' | 'distanceKm' | 'adjustments' | 'invoice'>, prices: PriceMap): Quote {
  return computeQuote({ eventType: o.eventType, cart: o.cart, distanceKm: o.distanceKm, adjustments: o.adjustments, gstPct: o.invoice.gstPct }, prices)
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
  crowd: CrowdKey; venueType: VenueType; venueName: string; venueAddress: string; km: number; date: string; time: string
  tier: FixedTier; extras?: Partial<Record<CatalogueId, number>>; sessions?: number; discount?: number
  status: OrderStatus; created: number; paid: number[]; workers: string[]; selection?: string[]
}): Order {
  const ev = eventByKey(p.eventType)!
  let cart = tierCart(ev.tiers, p.tier, p.sessions ?? sessionsForHours(p.hours), p.hours)
  for (const [id, qty] of Object.entries(p.extras ?? {})) cart = { ...setCartQty(cart, id as CatalogueId, qty as number), tier: cart.tier }
  if (p.extras) cart = { ...cart, tier: 'custom' }
  const adjustments: Adjustment[] = p.discount ? [{ id: uid(), label: 'Season discount', amount: -p.discount, at: daysAgo(p.created - 1) }] : []
  const invoice: InvoiceMeta = { issuedAt: daysAgo(p.created), sentAt: p.status === 'ENQUIRY' ? undefined : daysAgo(p.created - 1), gstPct: 0, schedule: DEFAULT_SCHEDULE, note: '' }
  const base = { eventType: p.eventType, cart, distanceKm: p.km, adjustments, invoice }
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
    distanceKm: p.km,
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
    seedOrder({ id: 'TTC-2026-0142', name: 'Priya & Karthik', contact: '+91 98765 43210', email: 'priya.k@example.com', district: 'madurai', eventType: 'wedding', hours: 10, crowd: 'grand', venueType: 'mahal', venueName: 'Sri Meenakshi Mahal', venueAddress: 'Anna Nagar, Madurai', km: 8, date: daysAhead(-24), time: '06:00', tier: 'premium', sessions: 2, extras: { ledwall: 1 }, discount: 5000, status: 'SELECT_PHOTOS', created: 70, paid: [40000, 60000], workers: ['w1', 'w6'], selection: ['t_couple_garland', 't_bride_silk', 't_ritual_fire'] }),
    seedOrder({ id: 'TTC-2026-0151', name: 'Aishwarya Menon', contact: '+91 91234 56780', district: 'chennai', eventType: 'reception', hours: 6, crowd: 'large', venueType: 'mahal', venueName: 'ECR Beach Resort', venueAddress: 'East Coast Road, Chennai', km: 34, date: daysAhead(18), time: '18:30', tier: 'standard', extras: { ledwall: 1 }, status: 'TEAM_MEETING', created: 12, paid: [15000], workers: ['w2'] }),
    seedOrder({ id: 'TTC-2026-0156', name: 'Lakshmi Narayanan', contact: '+91 99401 22110', district: 'thanjavur', eventType: 'puberty', hours: 4, crowd: 'medium', venueType: 'home', venueName: '', venueAddress: 'Medical College Road, Thanjavur', km: 5, date: daysAhead(9), time: '09:00', tier: 'basic', status: 'BRIDE_GROOM_MEETING', created: 8, paid: [5000], workers: ['w5'] }),
    seedOrder({ id: 'TTC-2026-0160', name: 'Divya & Arjun', contact: '+91 90031 45566', district: 'dindigul', eventType: 'prewedding', hours: 6, crowd: 'intimate', venueType: 'home', venueName: 'Kodaikanal lake', venueAddress: 'Kodaikanal, Dindigul', km: 42, date: daysAhead(32), time: '05:30', tier: 'standard', status: 'ENQUIRY', created: 1, paid: [], workers: [] }),
    seedOrder({ id: 'TTC-2026-0128', name: 'Sneha & Vikram', contact: '+91 97877 66554', district: 'coimbatore', eventType: 'wedding', hours: 12, crowd: 'grand', venueType: 'mahal', venueName: 'Codissia Convention Hall', venueAddress: 'Avinashi Road, Coimbatore', km: 12, date: daysAhead(-60), time: '07:30', tier: 'premium', sessions: 2, extras: { minibook: 2 }, status: 'ALBUM_CUSTOMIZATION', created: 110, paid: [50000, 60000], workers: ['w3', 'w1'] }),
    seedOrder({ id: 'TTC-2026-0117', name: 'Deepa & Senthil', contact: '+91 98945 33221', district: 'tirunelveli', eventType: 'engagement', hours: 5, crowd: 'large', venueType: 'mahal', venueName: 'Temple mandapam', venueAddress: 'Town, Tirunelveli', km: 3, date: daysAhead(-90), time: '17:00', tier: 'standard', status: 'DELIVERED', created: 140, paid: [20000, 32200], workers: ['w7'] }),
    seedOrder({ id: 'TTC-2026-0133', name: 'Ravi Shankar', contact: '+91 93456 78123', district: 'salem', eventType: 'birthday', hours: 3, crowd: 'medium', venueType: 'home', venueName: '', venueAddress: 'Fairlands, Salem', km: 4, date: daysAhead(-40), time: '17:00', tier: 'basic', extras: { photobooth: 1 }, status: 'BILLED', created: 55, paid: [10000], workers: ['w4'] }),
    seedOrder({ id: 'TTC-2026-0162', name: 'Meera Raghavan', contact: '+91 98400 11223', district: 'chennai', eventType: 'babyshower', hours: 3, crowd: 'intimate', venueType: 'home', venueName: '', venueAddress: 'Adyar, Chennai', km: 9, date: daysAhead(21), time: '10:00', tier: 'standard', status: 'ENQUIRY', created: 0, paid: [], workers: [] }),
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
    name: 'The Treasure Capture Events',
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
export function posesMessage(order: Order, count: number, resend: boolean): string {
  const first = order.client.name.split(/[ &]/)[0]
  return `வணக்கம் ${first}! ${resend ? 'We have updated your pose guide' : 'Your pose guide is ready'} — ${count} poses picked for your ${eventByKey(order.eventType)?.name.en ?? 'event'}.\nTap “I like it” or “Not for me” on each, then send it back to us.\n→ treasurecaptureevents.in/dashboard/poses\nRef: ${order.id}`
}

/** WhatsApp body for a status change (also used by admin to preview before sending). */
export function statusMessage(order: Order, status: OrderStatus): string {
  const meta = STATUS_META[status]
  const first = order.client.name.split(/[ &]/)[0]
  return `வணக்கம் ${first}! ${meta.name.ta} / ${meta.name.en}.\n${meta.desc.en}${meta.cta ? `\n→ treasurecaptureevents.in${meta.cta.to}` : ''}\nRef: ${order.id}`
}

/** A new ENQUIRY order with its quote snapshot and draft invoice; null when the draft is missing required fields. */
function buildOrder(d: BookingDraft, seq: number, priceMap: PriceMap, gstPct: number, source: Order['source']): Order | null {
  if (!d.district || !d.eventType || !d.name || !d.contact) return null
  const fy = financialYear()
  const id = `TTC-${fy}-${String(seq).padStart(4, '0')}`
  const invoice: InvoiceMeta = { issuedAt: now(), gstPct, schedule: DEFAULT_SCHEDULE, note: '' }
  const quote = requote({ eventType: d.eventType, cart: d.cart, distanceKm: d.distanceKm, adjustments: [], invoice }, priceMap)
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
    venueAddress: d.venueAddress,
    venueCoords: d.venueCoords,
    distanceKm: d.distanceKm,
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
  const lines = [
    ...order.quote.sections
      .map(s => ({ name: s.name.en, amount: s.lines.filter(l => l.kind !== 'saving').reduce((n, l) => n + l.amount, 0) }))
      .filter(s => s.amount !== 0)
      .map(s => `• ${s.name}: ${inr(s.amount)}`),
    ...(saving < 0 ? [`• Package saving: ${inr(saving)}`] : []),
  ].join('\n')
  const first = order.client.name.split(/[ &]/)[0]
  return `வணக்கம் ${first}! Here is your estimate for the ${ev?.name.en ?? order.eventType}${order.date ? ` on ${order.date}` : ''}.\n${lines}\nTotal: ${inr(order.quote.total)}\nQuote ${order.invoiceId} · Ref ${order.id}\nWe will call to confirm the date before anything is paid. — The Treasure Capture Events`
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

        captureLead: (name, contact, source = 'popup') => {
          const lead = { id: uid(), name, contact, at: now(), source, lang: get().lang }
          set(s => ({ lead, leadPromptDone: true, leads: [lead, ...s.leads], draft: { ...s.draft, name: s.draft.name || name, contact: s.draft.contact || contact } }))
        },
        dismissLeadPrompt: () => set({ leadPromptDone: true }),

        updateDraft: patch =>
          set(s => {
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
          const order = buildOrder(d, nextOrderSeq(get().orders), prices(), gstForNewQuote(get().cms.catalogue), 'web')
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
          const order = buildOrder(d, nextOrderSeq(get().orders), prices(), gstForNewQuote(get().cms.catalogue), 'showroom')
          if (!order) return null
          const lead: Lead = { id: uid(), name: d.name, contact: d.contact, at: now(), source: 'showroom', lang: get().lang }
          set(s => ({ orders: [order, ...s.orders], leads: [lead, ...s.leads] }))
          pushMessage({ audience: 'client', to: d.contact, toName: d.name, template: 'quote_sent', body: quoteMessage(order), orderId: order.id })
          return order.id
        },

        loginClient: contact => {
          const n = normalizePhone(contact)
          const order = get().orders.find(o => normalizePhone(o.client.contact) === n)
          if (!order) return false
          set({ session: { role: 'client', orderId: order.id, name: order.client.name, contact: order.client.contact } })
          return true
        },
        loginAdmin: name => set({ session: { role: 'admin', name } }),
        logout: () => set({ session: null }),

        setStatus: (orderId, status) => {
          const order = get().orders.find(o => o.id === orderId)
          if (!order || order.status === status) return
          patchOrder(orderId, o => ({ ...o, status, history: [...o.history, { status, at: now() }] }))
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
            body: `நன்றி! Payment of ${inr(amount)} received for ${o.invoiceId}. Receipt ${entry.receiptNo}. ${due > 0 ? `Balance: ${inr(due)}` : credit > 0 ? `Fully paid ✓ · ${inr(credit)} more than the bill — we will refund it or keep it as credit, as you prefer.` : 'Fully paid ✓'}`,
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
            body: `வணக்கம்! We have refunded ${inr(amount)} for ${o.invoiceId} (${reason}). Voucher ${entry.receiptNo}. ${due > 0 ? `Balance: ${inr(due)}` : 'Nothing is due.'}`,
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
          const list = likedTitles.map((x, i) => `${i + 1}. ${x}`).join('\n')
          for (const w of get().workers.filter(x => o.workerIds.includes(x.id))) {
            pushMessage({
              audience: 'worker', to: w.phone, toName: w.name.en, template: 'shot_list', orderId,
              body: `Shot list ready · ${o.client.name}\n${likedTitles.length} poses chosen for ${o.date || 'TBC'}:\n${list}\nNotes & pictures: treasurecaptureevents.in/admin/poses/${o.id}\nRef: ${o.id}`,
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
        resetDemo: () => set(s => ({ ...initialData(), lang: s.lang, langSwitchId: s.langSwitchId, leadPromptDone: true })),
      }
    },
    {
      name: 'ttc-store-v2',
      version: 6,
      storage: createJSONStorage(() => localStorage),
      // v1: new default hero slides (landscape frames only).
      // v2: billing ids no longer third-party prefixed.
      // v3: hero slides without faces; warmer default banner copy.
      // v4: catalogue-based cart and in-house billing — orders and the draft are reseeded.
      // v5: phase 1 catalogue (hours, candid styles, packages with targets) — orders and the draft are reseeded again.
      // v6: the old "₹5,000 advance" banner becomes the muhurtham + free e-invite / e-album banner (40 % advance rule).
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
        if (version < 6 && p.cms?.banner?.en?.includes('₹5,000 advance')) p.cms = { ...p.cms, banner: { ...p.cms.banner, en: SEED_CMS.banner.en, ta: SEED_CMS.banner.ta } }
        return p as State & Actions
      },
      partialize: s => {
        const { langSwitchId: _ignored, ...rest } = s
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
useStore.subscribe((s, prev) => {
  if (s.cms.poses !== prev.cms.poses) setCustomPoses(s.cms.poses)
})
