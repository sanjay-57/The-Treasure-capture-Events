import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'
import type { Ctx } from '../context'
import { parseWebhook, WaError } from '../whatsapp'
import { HttpError, bad, forbid, now, phone10 } from '../util'

export const WEBHOOK_PATH = '/api/whatsapp/webhook'

/** Meta allows free text only within 24 hours of the customer's last message. */
const WINDOW_MS = 24 * 3600_000

export default async function whatsappRoutes(app: FastifyInstance, ctx: Ctx) {
  const { db, hub } = ctx
  const q = {
    insert: db.prepare('INSERT OR IGNORE INTO wa_messages (id, phone, direction, kind, body, name, status, error, actor, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    status: db.prepare('UPDATE wa_messages SET status = ?, error = COALESCE(?, error), status_at = ? WHERE id = ?'),
    lastIn: db.prepare("SELECT MAX(at) at FROM wa_messages WHERE phone = ? AND direction = 'in'"),
    recent: db.prepare('SELECT id, phone, direction, kind, body, name, status, error, actor, at FROM wa_messages ORDER BY at DESC LIMIT ?'),
    thread: db.prepare('SELECT id, phone, direction, kind, body, name, status, error, actor, at FROM wa_messages WHERE phone = ? ORDER BY at DESC LIMIT 200'),
  }
  const admin = (req: FastifyRequest) => {
    const a = req.auth.grants.admin
    if (!a) throw forbid('admin_only')
    return a
  }
  const wa = () => {
    if (!ctx.wa) throw new HttpError(503, 'whatsapp_off', 'WhatsApp is not set up on this server.')
    return ctx.wa
  }
  const windowOpen = (phone: string) => {
    const at = (q.lastIn.get(phone) as { at: string | null }).at
    return !!at && Date.now() - Date.parse(at) < WINDOW_MS
  }
  /** Meta's refusal shown to the admin in plain words. */
  const fail = (e: unknown): never => {
    if (e instanceof WaError) throw new HttpError(502, 'whatsapp_refused', e.message)
    throw e
  }

  // ─── Webhook (Meta → us) ──────────────────────────────────────────────────

  // The signature is over the exact bytes Meta sent, so keep them. Scoped to this plugin only.
  app.addContentTypeParser('application/json', { parseAs: 'buffer' }, (req, body, done) => {
    ;(req as FastifyRequest & { rawBody?: Buffer }).rawBody = body as Buffer
    if (!(body as Buffer).length) return done(null, {})
    try {
      done(null, JSON.parse((body as Buffer).toString('utf8')))
    } catch (e) {
      ;(e as { statusCode?: number }).statusCode = 400
      done(e as Error, undefined)
    }
  })

  /** Meta's one-time check when the webhook URL is saved in the app dashboard. */
  app.get(WEBHOOK_PATH, async (req, reply) => {
    const p = req.query as Record<string, string | undefined>
    const cfg = ctx.wa?.cfg
    if (!cfg?.verifyToken || p['hub.mode'] !== 'subscribe' || p['hub.verify_token'] !== cfg.verifyToken) return reply.code(403).send('forbidden')
    return reply.type('text/plain').send(p['hub.challenge'] ?? '')
  })

  app.post(WEBHOOK_PATH, { config: { rateLimit: { max: 600, timeWindow: '1 minute' } } }, async (req, reply) => {
    const w = ctx.wa
    const raw = (req as FastifyRequest & { rawBody?: Buffer }).rawBody
    if (!w || !raw || !w.verifySignature(raw, req.headers['x-hub-signature-256'] as string | undefined)) return reply.code(401).send({ error: 'bad_signature' })
    const { messages, statuses } = parseWebhook(req.body)
    db.transaction(() => {
      for (const m of messages) q.insert.run(m.id, m.phone, 'in', 'text', m.text, m.name ?? null, 'received', null, null, m.at)
      for (const s of statuses) q.status.run(s.status, s.error ?? null, s.at, s.id)
    })()
    for (const m of messages) hub.toAdmins('wa', { ...m, direction: 'in' })
    for (const s of statuses) hub.toAdmins('wa-status', s)
    // Meta retries anything that is not a quick 200.
    return { ok: true }
  })

  // ─── Admin ────────────────────────────────────────────────────────────────

  /** Whether WhatsApp is on, plus the latest messages; the page groups them by phone. */
  app.get('/api/admin/whatsapp', async req => {
    admin(req)
    return { enabled: !!ctx.wa, messages: q.recent.all(500) }
  })

  app.get('/api/admin/whatsapp/:phone', async req => {
    admin(req)
    const phone = phone10((req.params as { phone: string }).phone)
    if (phone.length !== 10) throw bad('bad_phone')
    return { windowOpen: windowOpen(phone), messages: q.thread.all(phone) }
  })

  /** A reply typed by staff. Outside the 24-hour window Meta needs a template instead. */
  app.post('/api/admin/whatsapp/send', { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async req => {
    const me = admin(req)
    const body = z.object({ phone: z.string().min(6).max(30), text: z.string().trim().min(1).max(4000) }).parse(req.body)
    const phone = phone10(body.phone)
    if (phone.length !== 10) throw bad('bad_phone')
    if (!windowOpen(phone)) throw new HttpError(409, 'window_closed', 'The customer has not written in the last 24 hours. Send a template instead.')
    const wamid = await wa().sendText(phone, body.text).catch(fail)
    const at = now()
    q.insert.run(wamid, phone, 'out', 'text', body.text, null, 'sent', null, me.name, at)
    ctx.audit(me.name, 'whatsapp.send', phone)
    return { id: wamid, at }
  })

  /** An approved template, e.g. booking_confirmed with the couple's name and date. */
  app.post('/api/admin/whatsapp/template', { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async req => {
    const me = admin(req)
    const body = z
      .object({
        phone: z.string().min(6).max(30),
        name: z.string().regex(/^[a-z0-9_]{1,512}$/),
        lang: z.string().regex(/^[a-z]{2}(_[A-Z]{2})?$/).default('en'),
        params: z.array(z.string().max(1000)).max(10).default([]),
        /** What the admin sees in the thread, e.g. the filled-in message text. */
        preview: z.string().max(4000).optional(),
      })
      .parse(req.body)
    const phone = phone10(body.phone)
    if (phone.length !== 10) throw bad('bad_phone')
    const wamid = await wa().sendTemplate(phone, body.name, body.lang, body.params).catch(fail)
    const at = now()
    q.insert.run(wamid, phone, 'out', 'template', body.preview ?? `[${body.name}] ${body.params.join(' · ')}`, null, 'sent', null, me.name, at)
    ctx.audit(me.name, 'whatsapp.template', `${body.name} → ${phone}`)
    return { id: wamid, at }
  })

  /** Automatic payment reminders for one studio: whether the server sends them, and what went out (jobs/reminders.ts). */
  app.get('/api/admin/reminders/:studioId', async req => {
    admin(req)
    const studioId = (req.params as { studioId: string }).studioId
    const rows = db.prepare('SELECT cycle, step, status, attempts, error, at FROM reminders WHERE studio_id = ? ORDER BY at DESC LIMIT 50').all(studioId)
    return { on: !!ctx.wa?.cfg.remind, rows }
  })

  /** Test hook used by the admin "Send a test" button: a template to the admin's own phone. */
  app.post('/api/admin/whatsapp/test', { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } }, async req => {
    const me = admin(req)
    const body = z.object({ phone: z.string().min(6).max(30) }).parse(req.body)
    const phone = phone10(body.phone)
    if (phone.length !== 10) throw bad('bad_phone')
    // hello_world is the template every new WhatsApp app has, approved by Meta.
    const wamid = await wa().sendTemplate(phone, 'hello_world', 'en_US').catch(fail)
    q.insert.run(wamid, phone, 'out', 'template', '[hello_world] test', null, 'sent', null, me.name, now())
    return { id: wamid }
  })
}
