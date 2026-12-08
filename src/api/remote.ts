import { EMPTY_DRAFT, leadOnDevice, makeLead, type BookingDraft, type LeadDetails } from '../lib/store'
import { toast } from '../lib/ui'
import { act, api, ApiError } from './client'
import { DEVICE_ONLY, type StoreName } from './collections'
import { applyChanges, applyMe, currentMe, fullSync, STORES } from './sync'
import { logout as serverLogout } from './auth'
import { enqueue, startOutbox } from './outbox'
import { markRefused } from './saved'

/** Taps that must feel instant (hearts, yes/no): run here first, then the server's answer replaces them. */
const OPTIMISTIC: Record<StoreName, string[]> = {
  ttc: ['toggleSelection', 'ratePose'],
  studio: ['togglePick', 'setPickNote'],
  os: ['setPosePick'],
}

/**
 * Optimistic taps that are safe to send again go through the outbox, which keeps them while the
 * phone is offline and resends them. Returns the tag the screen watches, or null for the plain path
 * (a togglePick without its wanted state is a flip, and a flip must not be repeated).
 */
const QUEUED: Record<string, (args: unknown[]) => string | null> = {
  'studio.togglePick': a => (typeof a[3] === 'boolean' ? String(a[0]) : null),
  'studio.setPickNote': a => String(a[0]),
  'os.setPosePick': a => String(a[0]),
}

/** Arguments the store action reads from state instead of taking them. */
const ARGS: Record<string, () => unknown[]> = {
  'ttc.submitEnquiry': () => [structuredClone(STORES.ttc.getState().draft)],
}

/** Device-side follow-ups the local action used to do. */
const AFTER: Record<string, (result: unknown, args: unknown[]) => void> = {
  'ttc.submitEnquiry': (id, [d]) => {
    const draft = d as BookingDraft
    if (typeof id === 'string') STORES.ttc.setState({ draft: { ...EMPTY_DRAFT, name: draft.name, contact: draft.contact } })
  },
}

/** Device-only actions that must also tell the server (sign out, demo reset). */
const DEVICE_HOOKS: Record<string, (local: (...a: unknown[]) => unknown, args: unknown[]) => unknown> = {
  'ttc.logout': (local, args) => {
    const role = STORES.ttc.getState().session?.role
    local(...args)
    void serverLogout(role === 'admin' ? 'admin' : 'customer').catch(() => {})
  },
  'studio.logoutStudio': (local, args) => {
    const viewAs = STORES.studio.getState().session?.viewAsAdmin
    local(...args)
    if (!viewAs) void serverLogout('studio').catch(() => {})
  },
  // One server reset covers all three stores; the other two are no-ops.
  'ttc.resetDemo': () => {
    if (!currentMe().admin) return toast('Only the studio admin can reset the demo.', 'ruby')
    void api('/api/admin/reset', { body: { mode: 'demo', confirm: 'RESET' } }).then(fullSync, (e: Error) => toast(e.message, 'ruby'))
  },
  'studio.resetStudioDemo': () => {},
  // The lead is saved on the server; this device still remembers it, so the popup stays closed and booking is prefilled.
  'ttc.captureLead': (local, args) => {
    const [name, contact, source = 'popup', details] = args as [string, string, string?, LeadDetails?]
    const s = STORES.ttc.getState()
    STORES.ttc.setState(leadOnDevice(s, makeLead(name, contact, source, details, s.lang)))
    return remote('ttc', 'captureLead', local)(...args)
  },
  'os.resetOsDemo': () => {},
}

/**
 * Swaps every server-owned store action for one that runs on the server. The stores'
 * files stay unchanged; mock mode never calls this. Actions that return a value
 * (submitEnquiry, createProject, createEvent, signupStudio, addDrive, ensureGallery,
 * saveShowroomQuote) return a Promise here, so their call sites `await` them.
 */
export function bindRemote() {
  const locals = new Map<string, (...a: unknown[]) => unknown>()
  for (const store of Object.keys(STORES) as StoreName[]) {
    const state = STORES[store].getState()
    const patch: Record<string, unknown> = {}
    for (const [name, fn] of Object.entries(state)) {
      if (typeof fn !== 'function') continue
      const local = fn as (...a: unknown[]) => unknown
      locals.set(`${store}.${name}`, local)
      const hook = DEVICE_HOOKS[`${store}.${name}`]
      if (hook) patch[name] = (...args: unknown[]) => hook(local, args)
      else if (!DEVICE_ONLY[store].includes(name)) patch[name] = remote(store, name, local)
    }
    STORES[store].setState(patch)
  }
  startOutbox((store, action) => locals.get(`${store}.${action}`))
}

function remote(store: StoreName, name: string, local: (...a: unknown[]) => unknown) {
  const key = `${store}.${name}`
  const optimistic = OPTIMISTIC[store].includes(name)
  return (...args: unknown[]) => {
    const localResult = optimistic ? local(...args) : undefined
    const tag = QUEUED[key]?.(args)
    if (tag) {
      enqueue(store, name, args, tag)
      return localResult
    }
    const sent = ARGS[key]?.() ?? args
    const p = act(store, name, sent).then(
      r => {
        applyChanges(r.changes)
        applyMe(r.me)
        AFTER[key]?.(r.result, sent)
        return r.result ?? undefined
      },
      (err: unknown) => {
        const msg = err instanceof ApiError ? (err.status === 403 ? 'Not allowed for this login.' : err.message) : 'Could not save. Try again.'
        toast(msg, 'ruby')
        if (optimistic) void fullSync().catch(() => {})
        markRefused(p)
        return undefined
      },
    )
    return optimistic ? localResult : p
  }
}
