import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { verifyPassword } from '../auth/password'
import { dropRealm, toMe } from '../auth/grants'
import type { Change } from '../../../src/api/collections'
import { saveGrants, type Ctx } from '../context'
import { brand, maskPin } from '../policy/scope'
import { HttpError, bad, digits, notFound, now, phone10, sameText } from '../util'
import { linksLive } from '../../../src/saas/usage'
import { isFresh } from '../auth/firebase'
import { linkClosed, pinStamp, projectOf as linkedProject } from '../auth/gates'

type D = Record<string, any>

const CODE_MINUTES = 10
/** Login codes per phone per day: 4 digits must not be guessable by asking for code after code. */
const CODES_PER_DAY = 10
/**
 * Wrong customer PINs. Many guests share one IP on a wedding Wi-Fi, so the per-IP limit is only a
 * speed bump (10 in 15 min, that IP alone); what stops guessing is the count per PIN across all
 * devices: 30 an hour, 50 a day. At most 50 guesses a day means a 4-digit PIN takes about 100 days
 * on average, and under 1 in 14 over a two-week selection window. Devices that already opened the
 * link keep working while it is locked.
 */
const GATE_PER_IP = { max: 10, minutes: 15 }
const GATE_PER_PIN_HOUR = { max: 30, minutes: 60 }
const GATE_PER_PIN_DAY = { max: 50, minutes: 24 * 60 }

const lockedMessage = (ms: number) => {
  const min = Math.ceil(ms / 60_000)
  const when = min <= 90 ? `${min} minute${min === 1 ? '' : 's'}` : `${Math.ceil(min / 60)} hours`
  return `Too many wrong PINs. Try again in ${when}, or ask the studio for the PIN.`
}
const limit = (max: number) => ({ config: { rateLimit: { max, timeWindow: '1 minute' } } })

const Phone = z.string().min(6).max(30)
const Purpose = z.enum(['customer', 'studio'])

export default async function authRoutes(app: FastifyInstance, ctx: Ctx) {
  const { db, docs, attempts, hub } = ctx
  const q = {
    admin: db.prepare('SELECT id, name, password_hash, disabled FROM admins WHERE name = ?'),
    seen: db.prepare('UPDATE admins SET last_login_at = ? WHERE id = ?'),
    recent: db.prepare('SELECT COUNT(*) n FROM otps WHERE phone = ? AND created_at > ?'),
    retire: db.prepare('UPDATE otps SET used_at = ? WHERE phone = ? AND purpose = ? AND used_at IS NULL'),
    insert: db.prepare('INSERT INTO otps (phone, purpose, code, name, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)'),
    live: db.prepare('SELECT id, code, attempts FROM otps WHERE phone = ? AND purpose = ? AND used_at IS NULL AND expires_at > ? ORDER BY id DESC LIMIT 1'),
    tried: db.prepare('UPDATE otps SET attempts = attempts + 1 WHERE id = ?'),
    use: db.prepare('UPDATE otps SET used_at = ? WHERE id = ?'),
  }

  app.get('/api/me', async req => toMe(req.auth.grants))

  app.post('/api/auth/admin/login', limit(10), async (req, reply) => {
    const body = z.object({ name: z.string().min(1).max(60), password: z.string().min(1).max(200) }).parse(req.body)
    const key = 'admin:' + body.name.toLowerCase()
    if (attempts.locked(key)) throw new HttpError(429, 'locked', 'Too many tries. Wait 15 minutes.')
    const row = q.admin.get(body.name) as { id: string; name: string; password_hash: string; disabled: number } | undefined
    if (!row || row.disabled || !verifyPassword(body.password, row.password_hash)) {
      attempts.fail(key)
      throw new HttpError(401, 'wrong_login', 'Name or password is wrong.')
    }
    attempts.clear(key)
    q.seen.run(now(), row.id)
    saveGrants(ctx, req, reply, { ...req.auth.grants, admin: { id: row.id, name: row.name } })
    ctx.audit(row.name, 'login')
    return toMe(req.auth.grants)
  })

  /** Makes a 4-digit code. On the LAN it appears on the admin screen; staff read it out. */
  app.post('/api/auth/code/request', limit(10), async req => {
    const body = z.object({ phone: Phone, purpose: Purpose }).parse(req.body)
    const phone = phone10(body.phone)
    if (phone.length !== 10) throw bad('bad_phone')
    let name = 'New photographer'
    if (body.purpose === 'customer') {
      const order = docs.by('orders', 'owner', phone)[0]?.doc
      const event = docs.by('events', 'parent', phone)[0]?.doc
      if (!order && !event) throw notFound('no_booking')
      name = order?.client?.name ?? event?.clientNames ?? 'Customer'
    } else {
      const st = docs.by('studios', 'code', phone)[0]?.doc
      if (st) name = st.name
    }
    const since = new Date(Date.now() - CODE_MINUTES * 60_000).toISOString()
    const fixed = ctx.cfg.fixedCode
    if (!fixed && (q.recent.get(phone, since) as { n: number }).n >= 3) throw new HttpError(429, 'too_many_codes', 'Three codes were sent already. Wait 10 minutes.')
    const today = new Date(Date.now() - 86_400_000).toISOString()
    if (!fixed && (q.recent.get(phone, today) as { n: number }).n >= CODES_PER_DAY) throw new HttpError(429, 'too_many_codes', 'Too many codes today. Try again tomorrow or call the studio.')
    q.retire.run(now(), phone, body.purpose)
    const code = fixed ?? digits(4)
    const expiresAt = new Date(Date.now() + CODE_MINUTES * 60_000).toISOString()
    const info = q.insert.run(phone, body.purpose, code, name, now(), expiresAt)
    // On WhatsApp when it is set up; if Meta refuses, staff can still read the code off the admin screen.
    let via: 'whatsapp' | 'staff' = 'staff'
    if (ctx.wa && !fixed) {
      try {
        const wamid = await ctx.wa.sendOtp(phone, code)
        db.prepare("INSERT INTO wa_messages (id, phone, direction, kind, body, name, status, at) VALUES (?, ?, 'out', 'otp', 'Login code', ?, 'sent', ?)").run(wamid, phone, name, now())
        via = 'whatsapp'
      } catch (e) {
        app.log.warn(`WhatsApp login code to ${phone} failed: ${(e as Error).message}`)
      }
    }
    if (fixed) return { ok: true, expiresAt, via }
    hub.toAdmins('code', { id: Number(info.lastInsertRowid), phone, purpose: body.purpose, name, code, expiresAt, via })
    if (ctx.cfg.logOtp) app.log.info(`Login code for ${name} (${phone}, ${body.purpose}): ${code}`)
    return { ok: true, expiresAt, via }
  })

  app.post('/api/auth/code/verify', limit(20), async (req, reply) => {
    const body = z.object({ phone: Phone, purpose: Purpose, code: z.string().regex(/^\d{4}$/) }).parse(req.body)
    const phone = phone10(body.phone)
    const row = q.live.get(phone, body.purpose, now()) as { id: number; code: string; attempts: number } | undefined
    if (!row) throw new HttpError(400, 'code_expired', 'Ask for a new code.')
    if (row.attempts >= 5) {
      q.use.run(now(), row.id)
      throw new HttpError(429, 'locked', 'Too many wrong codes. Ask for a new one.')
    }
    if (!sameText(row.code, body.code)) {
      q.tried.run(row.id)
      throw new HttpError(401, 'wrong_code', 'That code is not right.')
    }
    q.use.run(now(), row.id)
    hub.toAdmins('code-used', { id: row.id })
    return signIn(req, reply, phone, body.purpose)
  })

  /** A verified phone signs in: a customer to their bookings, a studio to its account (or on to sign-up). */
  const signIn = (req: FastifyRequest, reply: FastifyReply, phone: string, purpose: 'customer' | 'studio') => {
    const g = structuredClone(req.auth.grants)
    if (purpose === 'customer') g.customer = phone
    else {
      const st = docs.by('studios', 'code', phone).map(d => d.doc).find(s => !s.cancelledAt)
      if (st) {
        g.studioId = st.id
        delete g.verified
      } else g.verified = phone
    }
    saveGrants(ctx, req, reply, g)
    return toMe(g)
  }

  /**
   * Studio sign-in by Firebase SMS OTP. The browser signs in to Firebase with the phone and the
   * 6-digit SMS code, then sends Firebase's ID token here; the server checks it with the Admin SDK
   * and trusts only the phone number inside it. Indian numbers only, matching the SMS region policy.
   */
  app.post('/api/auth/firebase', limit(20), async (req, reply) => {
    const body = z.object({ idToken: z.string().min(20).max(5000), purpose: z.literal('studio') }).parse(req.body)
    if (!ctx.phoneCheck) throw new HttpError(503, 'firebase_off', 'SMS sign-in is not set up on this server.')
    let checked: { phone: string; authTime: number }
    try {
      checked = await ctx.phoneCheck(body.idToken)
    } catch (e) {
      app.log.warn(`Firebase token refused: ${(e as Error).message}`)
      throw new HttpError(401, 'bad_token', 'Sign-in could not be confirmed. Ask for a new code.')
    }
    if (!isFresh(checked.authTime)) throw new HttpError(401, 'bad_token', 'Sign-in could not be confirmed. Ask for a new code.')
    if (!/^\+91\d{10}$/.test(checked.phone)) throw new HttpError(400, 'bad_phone', 'Use an Indian mobile number.')
    return signIn(req, reply, phone10(checked.phone), body.purpose)
  })

  const projectOf = (event: D | undefined) => linkedProject(docs, event)

  /** Customer link + PIN: /gallery/:code, /poses/:code, /p/:code (project) or /s/:code (gallery). */
  // Successful opens count too, so this is set for a hall full of guests on one Wi-Fi; wrong PINs are limited below.
  app.post('/api/auth/gate', limit(60), async (req, reply) => {
    const body = z.object({ code: z.string().min(4).max(32), pin: z.string().max(12).optional() }).parse(req.body)
    const code = body.code.toLowerCase()
    const project = docs.by('projects', 'code', code)[0]?.doc
    const event = project ? undefined : docs.by('events', 'code', code)[0]?.doc
    if (!project && !event) throw notFound('no_link')
    const studio = docs.get('studios', (project ?? event).studioId)
    if (!studio || !linksLive(studio as any)) throw new HttpError(403, 'paused', 'The studio has paused this link.')
    // A cancelled project's links close too; the page shows the same "contact the studio" notice.
    if (linkClosed(docs, project ? 'project' : 'event', (project ?? event).id)) throw new HttpError(403, 'paused', 'The studio has closed this link.')
    // A project's gallery opened by its own code still needs the project PIN.
    const owner = project ?? (projectOf(event)?.pin ? projectOf(event) : event)!
    const pin: string | undefined = owner.pin
    // Counted per PIN, not per code: the project code and its gallery's own code share one PIN.
    const pinKey = `gate:${owner.id}`
    const key = `${pinKey}:${req.ip}`
    const wait = Math.max(
      attempts.lockedFor(key, GATE_PER_IP.max, GATE_PER_IP.minutes),
      attempts.lockedFor(pinKey, GATE_PER_PIN_HOUR.max, GATE_PER_PIN_HOUR.minutes),
      attempts.lockedFor(pinKey, GATE_PER_PIN_DAY.max, GATE_PER_PIN_DAY.minutes),
    )
    if (wait) throw new HttpError(429, 'locked', lockedMessage(wait), { retryAfter: Math.ceil(wait / 1000) })
    if (pin && !sameText(pin, body.pin ?? '')) {
      attempts.fail(key)
      attempts.fail(pinKey)
      throw new HttpError(401, 'wrong_pin', 'That PIN is not right.')
    }
    attempts.clear(key)
    const g = structuredClone(req.auth.grants)
    const list = project ? g.gates.projects : g.gates.events
    const id = (project ?? event).id
    if (!list.includes(id)) list.push(id)
    // Remembers which PIN let this device in, so a regenerated PIN shuts it out again.
    g.gates.stamps = { ...g.gates.stamps, [id]: pinStamp(owner) }
    saveGrants(ctx, req, reply, g)
    return { me: toMe(g), kind: project ? 'project' : 'event', id }
  })

  /**
   * What a customer link shows before the PIN: the studio's brand, the title, date and cover,
   * and photo metadata (images stay locked except the cover). Nothing private: no phone,
   * venues, money, notes, WhatsApp group or the gallery's own code.
   */
  app.get('/api/gate/:code', limit(60), async req => {
    const code = (req.params as { code: string }).code.toLowerCase()
    const project = docs.by('projects', 'code', code)[0]?.doc
    const event = project ? (project.galleryEventId ? docs.get('events', project.galleryEventId) : undefined) : docs.by('events', 'code', code)[0]?.doc
    if (!project && !event) throw notFound('no_link')
    if (project && event && event.studioId !== project.studioId) throw notFound('no_link')
    const studio = docs.get('studios', (project ?? event).studioId)
    const live = !!studio && linksLive(studio as any) && !linkClosed(docs, project ? 'project' : 'event', (project ?? event).id)
    const changes: Change[] = []
    if (studio) changes.push({ coll: 'studios', id: studio.id, doc: brand(studio) })
    if (project) changes.push({ coll: 'projects', id: project.id, doc: beforePin(project) })
    if (event) {
      const pin = project ? project.pin : projectOf(event)?.pin || event.pin
      changes.push({ coll: 'events', id: event.id, doc: maskPin({ ...event, pin, clientPhone: '', code: project ? '' : event.code }) })
      if (live) for (const d of docs.by('proofs', 'parent', event.id)) changes.push({ coll: 'proofs', id: d.id, doc: d.doc })
    }
    return { changes }
  })

  app.post('/api/auth/logout', async (req, reply) => {
    const body = z.object({ realm: z.enum(['admin', 'customer', 'studio', 'gate']).optional() }).parse(req.body ?? {})
    saveGrants(ctx, req, reply, dropRealm(req.auth.grants, body.realm))
    return toMe(req.auth.grants)
  })
}

/** A project as its PIN screen may see it: names, date, theme and pose status only. */
function beforePin(project: D): D {
  const p = maskPin(project)
  return {
    ...p,
    phone: '', email: undefined, externalLink: undefined, whatsappGroup: undefined,
    events: (p.events ?? []).map((e: D) => ({ id: e.id, name: e.name, date: e.date, time: '', venue: '' })),
    quote: { ...p.quote, lines: [] }, deliverables: [], milestones: [], payments: [], requests: [], documents: [],
    contract: { ...p.contract, body: '', extraTerms: '' },
    moodboard: { notes: '', images: [] },
    poses: p.poses ? { ...p.poses, picks: {} } : undefined,
  }
}
