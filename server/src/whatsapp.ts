/**
 * WhatsApp Cloud API (Meta). Sending works from any machine with internet; receiving
 * (the webhook) needs a public HTTPS address, so it only runs on the VPS or a tunnel.
 *
 * Turned on by WA_TOKEN + WA_PHONE_ID + WA_APP_SECRET in server/.env. Without them the
 * server behaves as before: login codes appear on the admin screen and staff read them out.
 * Setup steps: docs/whatsapp-setup.md.
 */
import { createHmac } from 'node:crypto'
import { sameText } from './util'

export interface WaConfig {
  token: string
  phoneId: string
  appSecret: string
  /** Any string you choose; pasted into Meta's webhook form too. */
  verifyToken: string
  /** Approved Authentication template with a "Copy code" button. */
  otpTemplate: string
  otpLang: string
  apiVersion: string
  /** Automatic payment reminders to studios (jobs/reminders.ts). Undefined = off. */
  remind?: { renewal: string; due: string }
}

export class WaError extends Error {
  constructor(message: string, public status: number, public code?: number) {
    super(message)
  }
}

/** India numbers: the server keeps the last 10 digits, Meta wants 91XXXXXXXXXX. */
export const waNumber = (phone10: string) => (phone10.length === 10 ? '91' + phone10 : phone10)

export class WhatsApp {
  constructor(public cfg: WaConfig, private fetchFn: typeof fetch = fetch) {}

  private async post(payload: Record<string, unknown>): Promise<string> {
    const res = await this.fetchFn(`https://graph.facebook.com/${this.cfg.apiVersion}/${this.cfg.phoneId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.cfg.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', ...payload }),
      signal: AbortSignal.timeout(15_000),
    })
    const json = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { message?: string; code?: number } }
    if (!res.ok || !json.messages?.[0]?.id) throw new WaError(json.error?.message ?? `WhatsApp answered ${res.status}`, res.status, json.error?.code)
    return json.messages[0].id
  }

  /** Login code through the Authentication template: the code fills the body and the copy button. */
  sendOtp(phone10: string, code: string) {
    return this.post({
      to: waNumber(phone10),
      type: 'template',
      template: {
        name: this.cfg.otpTemplate,
        language: { code: this.cfg.otpLang },
        components: [
          { type: 'body', parameters: [{ type: 'text', text: code }] },
          { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: code }] },
        ],
      },
    })
  }

  /** Any approved template; params fill {{1}}, {{2}}… in the body. */
  sendTemplate(phone10: string, name: string, lang: string, params: string[] = []) {
    return this.post({
      to: waNumber(phone10),
      type: 'template',
      template: { name, language: { code: lang }, components: params.length ? [{ type: 'body', parameters: params.map(text => ({ type: 'text', text })) }] : [] },
    })
  }

  /** Free text. Meta only delivers it within 24 hours of the customer's last message. */
  sendText(phone10: string, body: string) {
    return this.post({ to: waNumber(phone10), type: 'text', text: { body, preview_url: true } })
  }

  /** Meta signs each webhook call with the App secret: X-Hub-Signature-256: sha256=<hex>. */
  verifySignature(raw: Buffer, header: string | undefined): boolean {
    if (!header) return false
    const want = 'sha256=' + createHmac('sha256', this.cfg.appSecret).update(raw).digest('hex')
    return sameText(want, header)
  }
}

export interface WaIncoming {
  id: string
  /** Last 10 digits. */
  phone: string
  name?: string
  text: string
  at: string
}

export interface WaStatus {
  id: string
  status: string
  at: string
  error?: string
}

const iso = (unix: unknown) => {
  const n = Number(unix)
  return Number.isFinite(n) && n > 0 ? new Date(n * 1000).toISOString() : new Date().toISOString()
}

/** Pulls messages and delivery ticks out of a webhook body; ignores anything else. */
export function parseWebhook(body: any): { messages: WaIncoming[]; statuses: WaStatus[] } {
  const messages: WaIncoming[] = []
  const statuses: WaStatus[] = []
  for (const entry of Array.isArray(body?.entry) ? body.entry : []) {
    for (const change of Array.isArray(entry?.changes) ? entry.changes : []) {
      const v = change?.value
      if (!v) continue
      const names = new Map<string, string>()
      for (const c of Array.isArray(v.contacts) ? v.contacts : []) if (c?.wa_id) names.set(String(c.wa_id), String(c.profile?.name ?? ''))
      for (const m of Array.isArray(v.messages) ? v.messages : []) {
        if (!m?.id || !m?.from) continue
        const text =
          m.type === 'text' ? m.text?.body
          : m.type === 'button' ? m.button?.text
          : m.type === 'interactive' ? (m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title)
          : m.type === 'image' || m.type === 'video' || m.type === 'document' ? (m[m.type]?.caption ? `[${m.type}] ${m[m.type].caption}` : `[${m.type}]`)
          : `[${m.type ?? 'message'}]`
        messages.push({ id: String(m.id), phone: String(m.from).replace(/\D/g, '').slice(-10), name: names.get(String(m.from)) || undefined, text: String(text ?? '').slice(0, 4000), at: iso(m.timestamp) })
      }
      for (const s of Array.isArray(v.statuses) ? v.statuses : []) {
        if (!s?.id || !s?.status) continue
        statuses.push({ id: String(s.id), status: String(s.status), at: iso(s.timestamp), error: s.errors?.[0]?.title ?? s.errors?.[0]?.message })
      }
    }
  }
  return { messages, statuses }
}
