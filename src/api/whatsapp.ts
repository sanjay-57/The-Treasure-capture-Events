import { useCallback, useEffect, useState } from 'react'
import { api } from './client'
import { WA_EVENT } from './live'
import { isLan } from './mode'

/** One row of server/src/routes/whatsapp.ts. */
export interface WaMessage {
  id: string
  /** Last 10 digits. */
  phone: string
  direction: 'in' | 'out'
  kind: 'text' | 'template' | 'otp'
  body: string
  name: string | null
  /** sent → delivered → read, or failed; 'received' for incoming. */
  status: string
  error: string | null
  actor: string | null
  at: string
}

/** Meta allows free text only within 24 hours of the customer's last message. */
export const WINDOW_MS = 24 * 3600_000

export const windowOpen = (msgs: { direction?: 'in' | 'out'; at: string }[], at = Date.now()) =>
  msgs.some(m => m.direction === 'in' && at - Date.parse(m.at) < WINDOW_MS)

export const sendWaText = (phone: string, text: string) => api<{ id: string; at: string }>('/api/admin/whatsapp/send', { body: { phone, text } })
export const sendWaTemplate = (phone: string, name: string, params: string[] = [], lang = 'en', preview?: string) =>
  api<{ id: string; at: string }>('/api/admin/whatsapp/template', { body: { phone, name, params, lang, preview } })

/**
 * The live WhatsApp inbox on the server. `enabled` is false in the browser-only
 * preview and when the server has no WhatsApp settings; the page then works as before.
 */
export function useWhatsApp() {
  const [state, setState] = useState<{ enabled: boolean; messages: WaMessage[] }>({ enabled: false, messages: [] })
  const refresh = useCallback(() => {
    if (!isLan()) return Promise.resolve()
    return api<{ enabled: boolean; messages: WaMessage[] }>('/api/admin/whatsapp').then(setState, () => {})
  }, [])
  useEffect(() => {
    if (!isLan()) return
    void refresh()
    const on = () => void refresh()
    window.addEventListener(WA_EVENT, on)
    // The live stream covers most of it; this catches anything missed while offline.
    const timer = setInterval(on, 60_000)
    return () => {
      window.removeEventListener(WA_EVENT, on)
      clearInterval(timer)
    }
  }, [refresh])
  return { ...state, refresh }
}

/** One row of the server's reminders table (server/src/jobs/reminders.ts). */
export interface ReminderRow {
  cycle: string
  step: string
  status: 'sent' | 'failed'
  attempts: number
  error: string | null
  at: string
}

/**
 * Automatic payment reminders for one studio. `on` is null in the browser-only preview
 * (no server to ask), false when the server has WA_REMINDERS off.
 */
export function useStudioReminders(studioId: string) {
  const [state, setState] = useState<{ on: boolean | null; rows: ReminderRow[] }>({ on: null, rows: [] })
  useEffect(() => {
    if (!isLan()) return
    let live = true
    api<{ on: boolean; rows: ReminderRow[] }>(`/api/admin/reminders/${encodeURIComponent(studioId)}`).then(r => live && setState(r), () => {})
    return () => {
      live = false
    }
  }, [studioId])
  return state
}
