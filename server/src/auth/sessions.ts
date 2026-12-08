import type { DB } from '../db'
import { now, sha256, token } from '../util'
import type { Docs } from '../docs'
import { liveGates } from './gates'
import { emptyGrants, isEmpty, type Grants } from './grants'

export const COOKIE = 'ttc_sid'
const DAYS = 30

export interface Auth {
  tokenHash?: string
  grants: Grants
}

export class Sessions {
  private q: Record<string, any>
  /** With `docs`, customer-link grants are checked against the current PIN and project status on every read. */
  constructor(db: DB, private docs?: Docs) {
    this.q = {
      get: db.prepare('SELECT grants, expires_at FROM sessions WHERE token_hash = ?'),
      ins: db.prepare('INSERT INTO sessions (token_hash, grants, created_at, expires_at, user_agent, ip) VALUES (?, ?, ?, ?, ?, ?)'),
      upd: db.prepare('UPDATE sessions SET grants = ?, expires_at = ? WHERE token_hash = ?'),
      del: db.prepare('DELETE FROM sessions WHERE token_hash = ?'),
      sweep: db.prepare('DELETE FROM sessions WHERE expires_at < ?'),
      adminOk: db.prepare('SELECT 1 ok FROM admins WHERE id = ? AND disabled = 0'),
    }
  }

  private expiry() {
    return new Date(Date.now() + DAYS * 864e5).toISOString()
  }

  /** Grants for a cookie token; empty if unknown or expired. */
  read(tok: string | undefined): Auth {
    if (!tok) return { grants: emptyGrants() }
    const h = sha256(tok)
    return this.readHash(h)
  }
  readHash(h: string): Auth {
    const row = this.q.get.get(h) as { grants: string; expires_at: string } | undefined
    if (!row || row.expires_at < now()) return { grants: emptyGrants() }
    let grants: Grants = { ...emptyGrants(), ...JSON.parse(row.grants) }
    // A disabled or removed admin loses admin rights on their next request, on every device.
    if (grants.admin && !this.q.adminOk.get(grants.admin.id)) delete grants.admin
    // A regenerated PIN or a cancelled project shuts the link on devices let in before.
    if (this.docs) grants = liveGates(this.docs, grants)
    return { tokenHash: h, grants }
  }

  /** Saves new grants. Returns a fresh token when the device had no session. */
  write(auth: Auth, grants: Grants, ua?: string, ip?: string): { token?: string; tokenHash?: string } {
    if (isEmpty(grants)) {
      if (auth.tokenHash) this.q.del.run(auth.tokenHash)
      return {}
    }
    if (auth.tokenHash) {
      this.q.upd.run(JSON.stringify(grants), this.expiry(), auth.tokenHash)
      return { tokenHash: auth.tokenHash }
    }
    const t = token()
    const h = sha256(t)
    this.q.ins.run(h, JSON.stringify(grants), now(), this.expiry(), ua?.slice(0, 200) ?? null, ip ?? null)
    return { token: t, tokenHash: h }
  }

  sweep() {
    this.q.sweep.run(now())
  }
}

/** Failed-attempt counter for PINs, codes and passwords. */
export class Attempts {
  private q: Record<string, any>
  constructor(db: DB) {
    this.q = {
      count: db.prepare('SELECT COUNT(*) n FROM attempts WHERE key = ? AND at > ?'),
      nth: db.prepare('SELECT at FROM attempts WHERE key = ? AND at > ? ORDER BY at DESC LIMIT 1 OFFSET ?'),
      add: db.prepare('INSERT INTO attempts (key, at) VALUES (?, ?)'),
      clear: db.prepare('DELETE FROM attempts WHERE key = ?'),
      sweep: db.prepare('DELETE FROM attempts WHERE at < ?'),
    }
  }
  /** True when `key` failed `max` times in the last `minutes`. */
  locked(key: string, max = 5, minutes = 15): boolean {
    const since = new Date(Date.now() - minutes * 60_000).toISOString()
    return (this.q.count.get(key, since) as { n: number }).n >= max
  }
  /** Milliseconds until `key` is below `max` fails in the window again; 0 when it is not locked. */
  lockedFor(key: string, max = 5, minutes = 15): number {
    const since = new Date(Date.now() - minutes * 60_000).toISOString()
    const row = this.q.nth.get(key, since, max - 1) as { at: string } | undefined
    return row ? Math.max(1, Date.parse(row.at) + minutes * 60_000 - Date.now()) : 0
  }
  fail(key: string) {
    this.q.add.run(key, now())
  }
  clear(key: string) {
    this.q.clear.run(key)
  }
  sweep() {
    this.q.sweep.run(new Date(Date.now() - 864e5).toISOString())
  }
}
