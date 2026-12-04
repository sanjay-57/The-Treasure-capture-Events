import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useStore } from '../lib/store'
import { applyMe, hydrate, preferRole } from './sync'

/** C2 in LAN mode: one phone, several bookings. */

const base = () => useStore.getState().orders[0]
const order = (id: string, extra: object = {}) => ({ ...base(), id, client: { name: 'N ' + id, contact: '+91 98765 43210' }, ...extra })
const me = { orderIds: [], customer: '9876543210', gates: { projects: [], events: [] } }

const memory = new Map<string, string>()
vi.stubGlobal('sessionStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
})

beforeEach(() => {
  memory.clear()
  preferRole(null)
  useStore.setState({ session: null })
})

describe('order switcher on the LAN server', () => {
  it('opens a live booking first and lists every booking of the phone', () => {
    hydrate({ orders: [{ id: 'A', doc: order('A', { closed: { kind: 'cancelled', at: 'x' } }) }, { id: 'B', doc: order('B') }] })
    applyMe(me)
    expect(useStore.getState().session).toMatchObject({ role: 'client', orderId: 'B', orderIds: ['A', 'B'] })
  })
  it('keeps the switched booking, also after a reload of the session', () => {
    hydrate({ orders: [{ id: 'A', doc: order('A') }, { id: 'B', doc: order('B') }] })
    applyMe(me)
    expect(useStore.getState().session).toMatchObject({ orderId: 'A' })
    useStore.getState().switchOrder('B')
    applyMe(me)
    expect(useStore.getState().session).toMatchObject({ orderId: 'B' })
    // A reload starts with no session; the tab remembers the pick.
    useStore.setState({ session: null })
    applyMe(me)
    expect(useStore.getState().session).toMatchObject({ orderId: 'B' })
  })
  it('will not switch to a booking outside this login', () => {
    hydrate({ orders: [{ id: 'A', doc: order('A') }, { id: 'C', doc: { ...order('C'), client: { name: 'Other', contact: '+91 90000 00000' } } }] })
    applyMe(me)
    useStore.getState().switchOrder('C')
    expect(useStore.getState().session).toMatchObject({ orderId: 'A' })
  })
})
