import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { toMe } from '../auth/grants'
import { saveGrants, type Ctx } from '../context'
import { Scope } from '../policy/scope'
import { policyFor } from '../policy/actions'
import { HttpError, bad, forbid } from '../util'
import { STORES } from '../engine/stores'
import { decodeUnset } from '../../../src/api/unset'

const Act = z.object({
  store: z.enum(['ttc', 'studio', 'os']),
  action: z.string().regex(/^[a-zA-Z][A-Za-z0-9]{0,60}$/),
  args: z.array(z.unknown()).max(8),
})

/** Money actions keep what changed hands in the audit row: amount, mode, reason. */
const MONEY = new Set(['ttc.logPayment', 'ttc.refundPayment', 'ttc.voidPayment', 'ttc.addAdjustment', 'ttc.removeAdjustment', 'studio.markPaid', 'studio.revokePaid'])

/** TTC actions that stamp the admin's name on what they record. */
const SIGNED = new Set(['logPayment', 'refundPayment', 'voidPayment', 'editOrderDetails', 'closeOrder', 'reopenOrder', 'setStatus'])

/** Order admin actions whose reason goes into the audit row too. */
const REASONED = new Set(['ttc.editOrderDetails', 'ttc.closeOrder', 'ttc.reopenOrder', 'ttc.setStatus', 'ttc.setPendrive'])

function auditTarget(store: string, action: string, args: unknown[], docs: Ctx['docs']): string | undefined {
  const target = typeof args[0] === 'string' ? args[0] : undefined
  if (!target || !(MONEY.has(`${store}.${action}`) || REASONED.has(`${store}.${action}`))) return target
  if (action === 'voidPayment') {
    const p = (docs.get('orders', target)?.payments ?? []).find((x: { id: string }) => x.id === args[1])
    return `${target} ${p ? `${p.kind === 'refund' ? 'refund ' : ''}₹${p.amount} ${p.mode}` : String(args[1])} · ${String(args[2] ?? '').slice(0, 200)}`
  }
  if (action === 'removeAdjustment') {
    const a = (docs.get('orders', target)?.adjustments ?? []).find((x: { id: string }) => x.id === args[1])
    return `${target} ${a ? `${a.label} ₹${a.amount}` : String(args[1])}`
  }
  return `${target} ${JSON.stringify(args.slice(1)).slice(0, 300)}`
}

/** GET /api/sync (first load), POST /api/act (every store action), GET /api/live (SSE). */
export default async function dataRoutes(app: FastifyInstance, ctx: Ctx) {
  const { docs, engine, hub } = ctx

  app.get('/api/sync', async req => {
    const scope = new Scope(req.auth.grants, docs)
    return { me: toMe(req.auth.grants), seq: hub.seq, snapshot: scope.snapshot() }
  })

  app.post('/api/act', { config: { rateLimit: { max: 900, timeWindow: '1 minute' } } }, async (req, reply) => {
    const parsed = Act.parse(req.body)
    const { store, action } = parsed
    // Cleared fields arrive as a marker (JSON has no undefined); see src/api/unset.ts.
    const args = decodeUnset(parsed.args) as unknown[]
    const policy = policyFor(store, action)
    if (!policy) throw bad('device_only')
    const fn = engine.action(store, action)
    if (!fn) throw new HttpError(404, 'unknown_action', `${store}.${action} does not exist`)

    const grants = structuredClone(req.auth.grants)
    const scope = new Scope(grants, docs, true)
    const c = { args, scope, grants }
    if (!scope.admin && !policy.allow(c)) throw forbid()

    // Read before the action runs: a removed adjustment is gone afterwards.
    const auditInfo = scope.admin ? auditTarget(store, action, args, docs) : undefined
    const slice = engine.slice()
    policy.load(slice, c)
    const { result, changes } = engine.run(slice, () => {
      // Payments carry the name of the admin who recorded them; the store reads it from its session.
      if (scope.admin && store === 'ttc' && SIGNED.has(action)) STORES.ttc.setState({ session: { role: 'admin', name: grants.admin?.name ?? 'admin' } })
      return policy.run ? policy.run(c, () => fn(...args)) : fn(...args)
    })
    policy.after?.(c, result)

    if (JSON.stringify(grants) !== JSON.stringify(req.auth.grants)) saveGrants(ctx, req, reply, grants)
    if (scope.admin) ctx.audit(grants.admin?.name, `${store}.${action}`, auditInfo)
    return { result: result ?? null, seq: hub.seq, changes: new Scope(grants, docs).filter(changes), me: toMe(grants) }
  })

  app.get('/api/live', (req, reply) => {
    const last = Number(req.headers['last-event-id'] ?? (req.query as { since?: string }).since)
    reply.hijack()
    hub.attach(reply.raw, req.auth.tokenHash, Number.isFinite(last) ? last : undefined)
  })
}
