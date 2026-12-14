/**
 * Automatic payment reminders to photographer studios, sent on WhatsApp by the
 * server (server/src/jobs/reminders.ts). Pure: the admin page uses the same
 * schedule to show "next reminder on …". Studios' own customers get nothing from here.
 *
 * A "cycle" is one thing the studio owes: a paid term that is ending (keyed by its end
 * date) or a payment that was revoked (keyed by when). Paying again starts a new cycle.
 */
import { PRODUCT } from './brand'
import { planTotal, type Plan, type Studio } from './types'

const DAY = 86_400_000

/** Days before the paid term ends. */
export const BEFORE_DAYS = [7, 1]
/** Days after the term ended. Day 0 is the day the account goes on hold. */
export const AFTER_DAYS = [0, 3, 7, 14, 30]
/** Days after a revoke. None on day 0: staff send the "on hold" message by hand when they revoke. */
export const REVOKED_DAYS = [3, 7, 14, 30]
/** The last reminder may still go out this many days late (server was off); after that staff take over. */
export const LAST_WINDOW_DAYS = 7

/** renewal: the plan is about to end. due: the plan ended or the payment was revoked, the account is on hold. */
export type ReminderKind = 'renewal' | 'due'

export interface ReminderPoint {
  /** e.g. 'b7' (7 days before), 'a3' (3 days after), 'r14' (14 days after a revoke). */
  step: string
  kind: ReminderKind
  /** When it becomes due (ms). */
  at: number
}

export interface ReminderPlan {
  cycle: string
  /** Term end date, for the renewal message. */
  endsAt?: string
  points: ReminderPoint[]
}

const ms = (iso?: string) => (iso ? Date.parse(iso) : NaN)

/** The reminders this studio is scheduled for in its current cycle, or null when none apply. */
export function reminderPlan(studio: Studio): ReminderPlan | null {
  if (studio.cancelledAt || studio.autoRemind === false) return null
  const sub = studio.sub
  if (sub.payment === 'revoked') {
    const base = ms(sub.changedAt)
    if (Number.isNaN(base)) return null
    return { cycle: `revoked:${sub.changedAt}`, points: REVOKED_DAYS.map(d => ({ step: `r${d}`, kind: 'due', at: base + d * DAY })) }
  }
  // Pending sign-ups are still waiting for an admin decision: staff follow them up by hand.
  if (sub.payment !== 'paid') return null
  const end = ms(sub.endsAt)
  if (Number.isNaN(end)) return null
  const start = ms(sub.startedAt)
  const points: ReminderPoint[] = [
    ...BEFORE_DAYS.map(d => ({ step: `b${d}`, kind: 'renewal' as const, at: end - d * DAY })),
    ...AFTER_DAYS.map(d => ({ step: `a${d}`, kind: 'due' as const, at: end + d * DAY })),
  ].filter(p => Number.isNaN(start) || p.at > start + DAY) // a term shorter than a week: no reminder the day it was paid
  return { cycle: `term:${sub.endsAt}`, endsAt: sub.endsAt, points }
}

/**
 * The reminder to send now, if any: the latest step that has come due, while it is
 * still current. Missed earlier steps are skipped, never sent in a burst.
 */
export function dueReminder(studio: Studio, now = new Date()): (ReminderPoint & { cycle: string; endsAt?: string }) | null {
  const plan = reminderPlan(studio)
  if (!plan) return null
  const t = now.getTime()
  let i = -1
  plan.points.forEach((p, k) => {
    if (p.at <= t) i = k
  })
  if (i < 0) return null
  const until = plan.points[i + 1]?.at ?? plan.points[i].at + LAST_WINDOW_DAYS * DAY
  if (t >= until) return null
  return { ...plan.points[i], cycle: plan.cycle, endsAt: plan.endsAt }
}

/** The next reminder still to come, for the admin page. */
export function nextReminder(studio: Studio, now = new Date()): ReminderPoint | null {
  return reminderPlan(studio)?.points.find(p => p.at > now.getTime()) ?? null
}

// ─── Wording ────────────────────────────────────────────────────────────────
// The template bodies approved on Meta must match these (docs/whatsapp-setup.md).
// Params are what fills {{1}}, {{2}}, … in that order.

const firstName = (s: Studio) => s.ownerName.trim().split(/\s+/)[0] || s.ownerName || s.name
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`
const date = (iso: string, lang: 'en' | 'ta') =>
  new Date(iso).toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })

export interface ReminderMessage {
  params: string[]
  /** The message as the studio reads it; kept in the logs. */
  text: string
}

export function reminderMessage(studio: Studio, plan: Plan, kind: ReminderKind, endsAt: string | undefined, lang: 'en' | 'ta' = studio.lang): ReminderMessage {
  const name = firstName(studio)
  const amount = inr(planTotal(plan))
  if (kind === 'renewal' && endsAt) {
    const when = date(endsAt, lang)
    const params = [name, studio.name, when, amount]
    const text =
      lang === 'ta'
        ? `வணக்கம் ${name}! ${PRODUCT.name}-ல் ${studio.name} கணக்கின் திட்டம் ${when} அன்று முடிகிறது. கேலரிகளும் வாடிக்கையாளர் இணைப்புகளும் தடையின்றி இயங்க ${amount} செலுத்தி புதுப்பிக்கவும் (UPI அல்லது வங்கிப் பரிமாற்றம்). செலுத்திய பின் இங்கே பதில் அனுப்புங்கள். நன்றி — The Treasure Captures Events`
        : `Hi ${name}, the ${PRODUCT.name} plan for ${studio.name} ends on ${when}. Renew for ${amount} by UPI or bank transfer to keep your galleries and client links running, and reply here once paid. Thank you — The Treasure Captures Events`
    return { params, text }
  }
  const params = [name, studio.name, amount]
  const text =
    lang === 'ta'
      ? `வணக்கம் ${name}! ${PRODUCT.name}-ல் ${studio.name} கணக்கு கட்டணம் நிலுவையில் இருப்பதால் நிறுத்தி வைக்கப்பட்டுள்ளது. ${amount} செலுத்த வேண்டும் (UPI அல்லது வங்கிப் பரிமாற்றம்). செலுத்திய பின் இங்கே பதில் அனுப்புங்கள்; உடனே மீண்டும் இயக்குகிறோம். நன்றி — The Treasure Captures Events`
      : `Hi ${name}, the ${PRODUCT.name} account for ${studio.name} is on hold because ${amount} is due. Pay by UPI or bank transfer and reply here, and we will switch it back on right away. Thank you — The Treasure Captures Events`
  return { params, text }
}
