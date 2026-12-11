import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FEATURED, poseMinutes, posePrice, poseTimeBudget, posesFor, setPosePricing } from './poses'
import { isPoseAdjustment, useStore } from './store'

const ID = 'TTC-2026-0151'
const order = () => useStore.getState().orders.find(o => o.id === ID)!
const S = () => useStore.getState()

/** Sends a guide, likes the given poses, passes on the rest, and sends the picks. */
function pick(ids: string[], liked: string[]) {
  S().sendPoses(ID, ids, [])
  for (const id of ids) S().ratePose(ID, id, liked.includes(id) ? 'yes' : 'no')
  S().submitPoses(ID, [])
}

describe('pose pricing', () => {
  afterEach(() => setPosePricing(undefined))

  it('has a price and minutes for each of the 24 featured poses', () => {
    expect(Object.keys(FEATURED)).toHaveLength(24)
    expect(posePrice({ id: 'rec-entry' })).toBe(3500)
    expect(posePrice({ id: 'wed-forehead' })).toBe(0)
    expect(poseMinutes({ id: 'pre-sunset' })).toBe(20)
    // Poses outside the featured set are included and take the default time.
    expect(posePrice({ id: 'wed-walk' })).toBe(0)
    expect(poseMinutes({ id: 'wed-walk' })).toBe(5)
  })
  it('the studio can change a price and go back to the default', () => {
    setPosePricing({ 'rec-entry': { price: 4000 } })
    expect(posePrice({ id: 'rec-entry' })).toBe(4000)
    expect(poseMinutes({ id: 'rec-entry' })).toBe(15)
    setPosePricing(undefined)
    expect(posePrice({ id: 'rec-entry' })).toBe(3500)
  })
  it('sets aside a quarter of the booked time for posing, at least 30 minutes', () => {
    expect(poseTimeBudget(4)).toBe(60)
    expect(poseTimeBudget(10)).toBe(150)
    expect(poseTimeBudget(1)).toBe(30)
  })
  it('lists featured poses first', () => {
    const list = posesFor('reception', [])
    expect(list.findIndex(p => p.id === 'rec-entry')).toBeLessThan(list.findIndex(p => p.id === 'rec-cake'))
  })
})

describe('signature poses on the bill', () => {
  beforeEach(() => S().resetDemo())
  afterEach(() => S().savePosePricing('rec-entry', null))

  it('adds the liked signature poses when the client sends the picks', () => {
    const before = order().quote.total
    const gst = order().invoice.gstPct
    pick(['rec-entry', 'rec-twirl', 'wed-first-look'], ['rec-entry', 'rec-twirl'])
    const lines = order().adjustments.filter(isPoseAdjustment)
    expect(lines.map(a => [a.id, a.amount])).toEqual([['pose:rec-entry', 3500]])
    expect(lines[0].label).toBe('Signature pose · Grand entry')
    expect(order().quote.total).toBe(before + Math.round(3500 * (1 + gst / 100)))
    expect(order().quoteHistory.at(-1)?.note).toContain('Signature poses')
  })
  it('sending again never bills twice, and an un-liked pose comes off', () => {
    pick(['rec-entry', 'wed-first-look'], ['rec-entry', 'wed-first-look'])
    const total = order().quote.total
    const history = order().quoteHistory.length
    S().reopenPoses(ID)
    S().submitPoses(ID, [])
    expect(order().adjustments.filter(isPoseAdjustment)).toHaveLength(2)
    expect(order().quote.total).toBe(total)
    expect(order().quoteHistory).toHaveLength(history)
    S().reopenPoses(ID)
    S().ratePose(ID, 'wed-first-look', 'no')
    S().submitPoses(ID, [])
    expect(order().adjustments.filter(isPoseAdjustment).map(a => a.id)).toEqual(['pose:rec-entry'])
  })
  it('keeps the billed price until the client sends again', () => {
    pick(['rec-entry'], ['rec-entry'])
    S().savePosePricing('rec-entry', { price: 5000 })
    expect(order().adjustments.find(isPoseAdjustment)?.amount).toBe(3500)
    S().reopenPoses(ID)
    S().submitPoses(ID, [])
    expect(order().adjustments.find(isPoseAdjustment)?.amount).toBe(5000)
  })
  it('a pose the studio takes out of the guide comes off the bill', () => {
    pick(['rec-entry', 'rec-twirl'], ['rec-entry'])
    S().sendPoses(ID, ['rec-twirl'], [])
    expect(order().adjustments.some(isPoseAdjustment)).toBe(false)
  })
  it('gives the crew a timed shot list with signature poses marked', () => {
    pick(['rec-entry', 'rec-twirl'], ['rec-entry', 'rec-twirl'])
    const msg = S().outbox.find(m => m.template === 'shot_list' && m.orderId === ID)
    expect(msg?.body).toContain('Grand entry · 15 min ★')
    expect(msg?.body).toContain('about 20 min')
  })
})
