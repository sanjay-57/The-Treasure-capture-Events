import { describe, expect, it } from 'vitest'
import raw from './tnPlaces.json'
import { NEARBY_DISTRICTS, findTnDistrict, parseTnPlaces, placeKey, searchAreas, searchRegionAreas } from './tnPlaces'

const all = parseTnPlaces(raw as never)

describe('tnPlaces', () => {
  it('has all 38 districts', () => {
    expect(all).toHaveLength(38)
    expect(all.every(d => d.ta && d.areas.length > 50)).toBe(true)
  })

  it('folds Tamil spellings', () => {
    expect(placeKey('Thirunagar')).toBe(placeKey('Tirunagar'))
    expect(placeKey('Pudhur')).toBe(placeKey('Pudur'))
  })

  it('finds Tirunagar in Madurai however it is spelled', () => {
    const madurai = findTnDistrict(all, 'madurai')
    expect(searchAreas(madurai, 'thiruna').map(a => a.name)).toContain('Tirunagar')
    expect(searchAreas(madurai, 'nagar').length).toBeGreaterThan(3)
  })

  it('returns nothing for empty text or no district', () => {
    expect(searchAreas(all[0], '  ')).toEqual([])
    expect(searchAreas(undefined, 'anna')).toEqual([])
  })
})

describe('typed search', () => {
  it('finds districts by any spelling or in Tamil', async () => {
    const { searchDistricts, searchAllAreas } = await import('./tnPlaces')
    expect(searchDistricts(all, 'tiruchi')[0].en).toBe('Tiruchirappalli')
    expect(searchDistricts(all, 'மதுரை')[0].en).toBe('Madurai')
    expect(searchDistricts(all, '')).toHaveLength(38)
    const hits = searchAllAreas(all, 'tirunagar')
    expect(hits.some(h => h.name === 'Tirunagar' && h.district.en === 'Madurai')).toBe(true)
  })
})

describe('searchRegionAreas', () => {
  it('finds Pallavaram for a Chennai booking (filed under Chengalpattu)', () => {
    const hits = searchRegionAreas(all, 'Chennai', 'pallavara')
    expect(hits[0]?.name).toBe('Pallavaram')
    expect(hits[0]?.district.en).toBe('Chengalpattu')
  })

  it('puts the home district first', () => {
    expect(searchRegionAreas(all, 'Madurai', 'tirunagar')[0]?.district.en).toBe('Madurai')
  })

  it('every nearby district exists in the list', () => {
    for (const [home, near] of Object.entries(NEARBY_DISTRICTS)) for (const n of [home, ...near]) expect(findTnDistrict(all, n), n).toBeDefined()
  })
})
