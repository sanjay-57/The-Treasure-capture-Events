import type { Ctx } from '../context'
import { WaError } from '../whatsapp'
import { id, phone10 } from '../util'
import { dueReminder, reminderMessage } from '../../../src/saas/reminders'
import { planOf } from '../../../src/saas/usage'
import type { Plan, Studio } from '../../../src/saas/types'

/** Sends only between these hours, India time. */
const OPEN_HOUR = 10
const CLOSE_HOUR = 20
/** A failed reminder is tried again the next day, at most this many times in all. */
const MAX_ATTEMPTS = 3
const RETRY_MS = 20 * 3600_000

export interface ReminderRun {
  sent: number
  failed: number
}

const istHour = (d: Date) => Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }).format(d)) % 24

let running = false

/**
 * Sends each studio the payment reminder that has come due (src/saas/reminders.ts),
 * once per step. Safe to call often: the reminders table remembers what went out.
 */
export async function runReminders(ctx: Ctx, log: (m: string) => void = () => {}, now = new Date()): Promise<ReminderRun> {
  const out: ReminderRun = { sent: 0, failed: 0 }
  const tpl = ctx.wa?.cfg.remind
  if (!ctx.wa || !tpl || running) return out
  const h = istHour(now)
  if (h < OPEN_HOUR || h >= CLOSE_HOUR) return out
  running = true
  try {
    const { db } = ctx
    const q = {
      row: db.prepare('SELECT status, attempts, at FROM reminders WHERE studio_id = ? AND cycle = ? AND step = ?'),
      save: db.prepare(
        `INSERT INTO reminders (studio_id, cycle, step, status, attempts, wamid, error, at) VALUES (?, ?, ?, ?, 1, ?, ?, ?)
         ON CONFLICT (studio_id, cycle, step) DO UPDATE SET status = excluded.status, attempts = attempts + 1, wamid = excluded.wamid, error = excluded.error, at = excluded.at`,
      ),
      wa: db.prepare('INSERT OR IGNORE INTO wa_messages (id, phone, direction, kind, body, name, status, error, actor, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    }
    const plans = ctx.docs.all('plans').map(d => d.doc as Plan)
    if (!plans.length) return out

    for (const { doc } of ctx.docs.all('studios')) {
      const studio = doc as Studio
      const due = dueReminder(studio, now)
      if (!due) continue
      const prev = q.row.get(studio.id, due.cycle, due.step) as { status: string; attempts: number; at: string } | undefined
      if (prev && (prev.status === 'sent' || prev.attempts >= MAX_ATTEMPTS || now.getTime() - Date.parse(prev.at) < RETRY_MS)) continue
      const phone = phone10(studio.whatsapp || studio.phone)
      const at = now.toISOString()
      if (phone.length !== 10) {
        q.save.run(studio.id, due.cycle, due.step, 'failed', null, 'No valid WhatsApp number', at)
        out.failed++
        continue
      }
      const lang = studio.lang === 'ta' ? 'ta' : 'en'
      const msg = reminderMessage(studio, planOf(plans, studio.sub.plan), due.kind, due.endsAt, lang)
      const template = due.kind === 'renewal' ? tpl.renewal : tpl.due
      try {
        const wamid = await ctx.wa.sendTemplate(phone, template, lang, msg.params)
        q.save.run(studio.id, due.cycle, due.step, 'sent', wamid, null, at)
        q.wa.run(wamid, phone, 'out', 'template', msg.text, null, 'sent', null, 'auto', at)
        // Into the studio's message log on the admin page, as if staff had sent it.
        const slice = ctx.engine.slice().studioBase(studio.id)
        ctx.engine.run(slice, () => ctx.engine.action('studio', 'logStudioMessage')!({ studioId: studio.id, to: phone, body: msg.text, template: 'reminder', auto: true }))
        ctx.audit('auto', 'whatsapp.reminder', `${template} ${due.step} → ${studio.id}`)
        out.sent++
      } catch (e) {
        const error = e instanceof WaError ? e.message : String((e as Error)?.message ?? e)
        q.save.run(studio.id, due.cycle, due.step, 'failed', null, error, at)
        // Shows in the admin WhatsApp inbox as a failed message, so someone sees it.
        q.wa.run(id('remfail'), phone, 'out', 'template', msg.text, null, 'failed', error, 'auto', at)
        log(`Payment reminder to ${studio.name} failed: ${error}`)
        out.failed++
      }
    }
    if (out.sent || out.failed) log(`Payment reminders: ${out.sent} sent, ${out.failed} failed`)
    return out
  } finally {
    running = false
  }
}
