import { planTotal, type Plan, type PlanKey, type Proof, type Studio, type StudioEvent, type StudioStatus } from './types'

// Same id as HOUSE_STUDIO_ID in ./house (not imported: house.ts pulls in the store).
const HOUSE_ID = 'st_ttc'

/** Pure plan, subscription and usage rules, shared by the studio account page and the TTC admin wing. */

export const GRACE_DAYS = 7
const DAY = 86_400_000

export const monthKey = (iso: string | Date) => {
  const d = typeof iso === 'string' ? new Date(iso) : iso
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function storageBytes(studioId: string, events: StudioEvent[], proofs: Proof[]): number {
  const ids = new Set(events.filter(e => e.studioId === studioId && e.status !== 'archived').map(e => e.id))
  return proofs.reduce((n, p) => (ids.has(p.eventId) ? n + p.bytes : n), 0)
}

export const planOf = (plans: Plan[], key: PlanKey) => plans.find(p => p.key === key) ?? plans[0]

/** The plan's preview storage cap in bytes (GB as 10^9, like formatBytes), or undefined for unlimited. */
export function storageCapBytes(plans: Plan[], key: PlanKey): number | undefined {
  const gb = planOf(plans, key)?.storageGb
  return typeof gb === 'number' && gb > 0 ? gb * 1e9 : undefined
}

/**
 * The studio's storage limit in bytes, or undefined for no limit. TTC admin's per-studio limit
 * (studio.storageGb) wins over the plan's; 0 there means no limit. TTC's own studio has none.
 */
export function studioCapBytes(studio: Pick<Studio, 'id' | 'sub' | 'storageGb'>, plans: Plan[]): number | undefined {
  if (studio.id === HOUSE_ID) return undefined
  const own = studio.storageGb
  if (typeof own === 'number' && own >= 0) return own > 0 ? own * 1e9 : undefined
  return storageCapBytes(plans, studio.sub?.plan)
}

/** Where the limit comes from, for the admin line under it. */
export const capSource = (studio: Pick<Studio, 'storageGb'>): 'studio' | 'plan' => (typeof studio.storageGb === 'number' && studio.storageGb >= 0 ? 'studio' : 'plan')

/** Share of the limit used, 0..∞ (undefined when there is no limit). */
export const storageShare = (used: number, cap: number | undefined) => (cap ? used / cap : undefined)

/** True when `adding` more bytes would go over the cap. */
export const overStorage = (used: number, adding: number, cap: number | undefined) => cap !== undefined && used + adding > cap

/** Shown in the upload queue and sent by the server when an upload is refused. */
export const storageFullMessage = (used: number, cap: number) =>
  `Storage full: ${formatBytes(used)} of ${formatBytes(cap)} used on your plan. Archive finished galleries to free space, then retry.`

const ms = (iso?: string) => (iso ? new Date(iso).getTime() : NaN)

/** Paid and the term has not run out. */
const paidAndRunning = (studio: Studio, now: Date) => studio.sub.payment === 'paid' && ms(studio.sub.endsAt) > now.getTime()

/**
 * pending until TTC marks Paid · active while the paid term runs · paused when revoked or expired ·
 * cancelled on decline. The only stored status is cancelledAt.
 */
export function deriveStatus(studio: Studio, now = new Date()): StudioStatus {
  if (studio.cancelledAt) return 'cancelled'
  if (studio.sub.payment === 'pending') return 'pending'
  if (studio.sub.payment === 'revoked') return 'paused'
  return paidAndRunning(studio, now) ? 'active' : 'paused'
}

/** Expired on this date (paid term ran out), else undefined. */
export function expiredOn(studio: Studio, now = new Date()): string | undefined {
  return studio.sub.payment === 'paid' && studio.sub.endsAt && ms(studio.sub.endsAt) <= now.getTime() ? studio.sub.endsAt : undefined
}

/** Whole days left in the paid term (0 when not running). */
export function daysLeft(studio: Studio, now = new Date()): number {
  if (!paidAndRunning(studio, now)) return 0
  return Math.max(0, Math.ceil((ms(studio.sub.endsAt) - now.getTime()) / DAY))
}

/** Adds calendar months in UTC, clamping to the month end (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(iso: string, months: number): string {
  const d = new Date(iso)
  const y = d.getUTCFullYear()
  const m = d.getUTCMonth() + months
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
  const out = new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), last), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds()))
  return out.toISOString()
}

/**
 * End of a running term paid `months` further, counted from the term's first day so month-end
 * clamps don't add up: started 31 Jan, ends 28 Feb, one more month ends 31 Mar (not 28 Mar).
 */
export function extendTerm(startedAt: string, endsAt: string, months: number): string {
  const s = new Date(startedAt)
  const e = new Date(endsAt)
  const covered = (e.getUTCFullYear() - s.getUTCFullYear()) * 12 + e.getUTCMonth() - s.getUTCMonth()
  const to = addMonths(startedAt, covered + months)
  // Never shorter than plain chaining (e.g. a start date that was edited by hand).
  return to > addMonths(endsAt, months) ? to : addMonths(endsAt, months)
}

/** The term a payment starting at `startedAt` buys on the studio's chosen plan. */
export function termFor(studio: Studio, plans: Plan[], startedAt: string): { from: string; to: string; amount: number } {
  const plan = planOf(plans, studio.sub.plan)
  return { from: startedAt, to: addMonths(startedAt, plan.months), amount: planTotal(plan) }
}

/** When links started their grace countdown: the revoke time, or the end of the term. */
function stoppedAt(studio: Studio, now: Date): number {
  if (studio.cancelledAt) return NaN
  // Revoking a term that had already run out must not restart the grace: count from whichever came first.
  if (studio.sub.payment === 'revoked') return studio.sub.endsAt ? Math.min(ms(studio.sub.changedAt), ms(studio.sub.endsAt)) : NaN
  if (studio.sub.payment === 'paid' && !paidAndRunning(studio, now)) return ms(studio.sub.endsAt)
  return NaN
}

/** Client links work while paid and running, and for GRACE_DAYS after a revoke or expiry. */
export function linksLive(studio: Studio, now = new Date()): boolean {
  if (deriveStatus(studio, now) === 'active') return true
  const t = stoppedAt(studio, now)
  return !Number.isNaN(t) && now.getTime() - t < GRACE_DAYS * DAY
}

/** A customer link opens: the studio's links are live and the project was not cancelled. */
export const linkOpen = (studio: Studio, project?: { status?: string }, now = new Date()) => linksLive(studio, now) && project?.status !== 'cancelled'

export function graceLeftDays(studio: Studio, now = new Date()): number {
  const t = stoppedAt(studio, now)
  if (Number.isNaN(t)) return 0
  return Math.max(0, Math.ceil((t + GRACE_DAYS * DAY - now.getTime()) / DAY))
}

/** Decimal units, as drives are sold and as macOS shows them: a 1 TB drive reads "1 TB", not "931 GB". */
export function formatBytes(n: number): string {
  if (n < 1000) return `${n} B`
  const u = ['KB', 'MB', 'GB', 'TB']
  let v = n / 1000
  let i = 0
  while (v >= 999.5 && i < u.length - 1) {
    v /= 1000
    i++
  }
  return `${v >= 100 ? v.toFixed(0) : +v.toFixed(1)} ${u[i]}`
}
