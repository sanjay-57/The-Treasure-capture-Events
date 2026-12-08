import { describe, expect, it } from 'vitest'
import { localISO, quickDates } from './dates'

const day = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d) }
const isoOf = (q: { d: Date }[]) => q.map(x => localISO(x.d))

describe('quickDates', () => {
  // Fri 4 Dec 2026
  const today = day('2026-12-04')

  it('offers today, tomorrow and the coming weekend when nothing is blocked', () => {
    const q = quickDates(today, today, 'en')
    expect(q.map(x => x.label)).toEqual(['Today', 'Tomorrow', 'Saturday', 'Sunday'])
    expect(isoOf(q)).toEqual(['2026-12-04', '2026-12-05', '2026-12-05', '2026-12-06'])
  })

  it('never offers a day inside the 15-day lead time', () => {
    const min = day('2026-12-19')
    const q = quickDates(today, min, 'en')
    expect(q.some(x => x.label === 'Today' || x.label === 'Tomorrow')).toBe(false)
    expect(isoOf(q)).toEqual(['2026-12-19', '2026-12-20'])
    expect(q.every(x => x.d >= min)).toBe(true)
    // A later weekend carries its date, not a bare "Saturday".
    expect(q[0].label).not.toBe('Saturday')
    expect(q[0].label).toMatch(/19/)
  })

  it('keeps tomorrow when the limit is tomorrow', () => {
    const q = quickDates(today, day('2026-12-05'), 'ta')
    expect(q.map(x => x.label).slice(0, 3)).toEqual(['நாளை', 'சனி', 'ஞாயிறு'])
  })
})

describe('localISO', () => {
  it('uses the local calendar day', () => {
    expect(localISO(new Date(2026, 0, 1, 0, 30))).toBe('2026-01-01')
    expect(localISO(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
  })
})
