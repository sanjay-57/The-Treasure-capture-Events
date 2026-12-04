import { create } from 'zustand'
import { act, ApiError } from './client'
import type { StoreName } from './collections'
import { applyChanges, applyMe, fullSync, onServerApplied } from './sync'

/**
 * Customer taps that must not be lost on a bad connection (hearts, notes, pose answers).
 * Each call already ran on this device; here it is sent to the server in order, kept while
 * the server can't be reached, and sent again when the phone is back online. Kept in
 * localStorage too, so a tab closed while offline sends them the next time it opens.
 *
 * Only calls that are safe to repeat go here (togglePick with its wanted state, setPickNote,
 * setPosePick): a resend, or running them again over fresh server data, gives the same result.
 */

export interface QueuedCall {
  id: number
  store: StoreName
  action: string
  args: unknown[]
  /** Groups calls for the screen that shows their state (the gallery's event id, the project id). */
  tag: string
}

interface OutboxState {
  calls: QueuedCall[]
  sending: boolean
  /** The last send could not reach the server; calls wait for the connection. */
  offline: boolean
}

export const useOutbox = create<OutboxState>(() => ({ calls: [], sending: false, offline: false }))

const KEY = 'ttc-outbox'
type Local = (...a: unknown[]) => unknown
let localOf: (store: StoreName, action: string) => Local | undefined = () => undefined
let nextId = 1
let timer: ReturnType<typeof setTimeout> | undefined
let backoff = 2000

const save = () => {
  try {
    const calls = useOutbox.getState().calls.map(({ store, action, args, tag }) => ({ store, action, args, tag }))
    if (calls.length) localStorage.setItem(KEY, JSON.stringify(calls))
    else localStorage.removeItem(KEY)
  } catch {
    /* private mode: kept in memory only */
  }
}

/** Network trouble or a server restarting: try again later. Anything else is a real refusal. */
const transient = (e: unknown) => !(e instanceof ApiError) || e.status === 0 || e.status === 429 || e.status === 502 || e.status === 503 || e.status === 504

function schedule(ms: number) {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => void pump(), ms)
}

async function pump() {
  const s = useOutbox.getState()
  if (s.sending || !s.calls.length) return
  const c = s.calls[0]
  useOutbox.setState({ sending: true })
  try {
    const r = await act(c.store, c.action, c.args)
    backoff = 2000
    useOutbox.setState(x => ({ calls: x.calls.filter(y => y.id !== c.id), sending: false, offline: false }))
    save()
    applyChanges(r.changes)
    applyMe(r.me)
  } catch (e) {
    if (transient(e)) {
      useOutbox.setState({ sending: false, offline: true })
      schedule(backoff)
      backoff = Math.min(30_000, backoff * 2)
      return
    }
    // Refused (gallery closed or submitted meanwhile): drop it and show the server's state again.
    useOutbox.setState(x => ({ calls: x.calls.filter(y => y.id !== c.id), sending: false }))
    save()
    const { toast } = await import('../lib/ui')
    toast(e instanceof ApiError && e.status === 403 ? 'This can’t be changed any more.' : e instanceof Error ? e.message : 'Could not save.', 'ruby')
    void fullSync().catch(() => {})
  }
  void pump()
}

/** Queues a call that already ran on this device and sends it. */
export function enqueue(store: StoreName, action: string, args: unknown[], tag: string) {
  useOutbox.setState(x => ({ calls: [...x.calls, { id: nextId++, store, action, args, tag }] }))
  save()
  void pump()
}

/** Runs the waiting calls again on this device, so fresh server data doesn't hide them until they are sent. */
function replay() {
  for (const c of useOutbox.getState().calls) localOf(c.store, c.action)?.(...c.args)
}

/**
 * Wires the outbox: `local` finds the device-side store action (before it was swapped for the
 * server call). Loads calls a closed tab left behind and starts sending them.
 */
export function startOutbox(local: typeof localOf) {
  localOf = local
  onServerApplied(replay)
  if (typeof window !== 'undefined')
    window.addEventListener('online', () => {
      backoff = 2000
      void pump()
    })
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Omit<QueuedCall, 'id'>[]
    if (Array.isArray(saved) && saved.length) {
      useOutbox.setState({ calls: saved.map(c => ({ ...c, id: nextId++ })) })
      replay()
      void pump()
    }
  } catch {
    /* nothing saved */
  }
}

/** Resolves true once every call with this tag reached the server, false when it can't be reached. */
export function settled(tag: string): Promise<boolean> {
  const done = (s: OutboxState) => !s.calls.some(c => c.tag === tag)
  if (done(useOutbox.getState())) return Promise.resolve(true)
  return new Promise(resolve => {
    // Waits for one send attempt: done, or it failed for want of a connection.
    let tried = useOutbox.getState().sending
    const stop = useOutbox.subscribe(s => {
      if (s.sending) tried = true
      if (done(s)) {
        stop()
        resolve(true)
      } else if (tried && !s.sending && s.offline) {
        stop()
        resolve(false)
      }
    })
    void pump()
  })
}
