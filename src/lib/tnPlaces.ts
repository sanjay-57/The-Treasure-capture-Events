import type { LatLng } from './geo'

/*
 * Tamil Nadu's 38 districts and their areas (towns, nagars, villages) for the
 * venue step's "district, then area" picker. Built from the India Post
 * All India Pincode Directory (data.gov.in, via the dropdevrahul/pincodes-india
 * mirror): one entry per post-office locality, office suffixes (SO/BO/HO)
 * stripped, near-duplicates merged. Coordinates come from the same file and
 * are rough, so they only feed the travel estimate; the map looks the place up
 * by name. Points far from the rest of their district were dropped.
 *
 * tnPlaces.json rows: [district English, district Tamil, [[area, lat?, lng?], …]].
 * It is ~100 KB gzipped, so it loads on demand.
 */

export interface TnArea {
  name: string
  ll?: LatLng
}

export interface TnDistrict {
  en: string
  ta: string
  areas: TnArea[]
}

type Raw = [string, string, ([string] | [string, number, number])[]][]

export function parseTnPlaces(raw: Raw): TnDistrict[] {
  return raw.map(([en, ta, rows]) => ({
    en,
    ta,
    areas: rows.map(r => (r.length === 3 ? { name: r[0], ll: { lat: r[1], lng: r[2] } } : { name: r[0] })),
  }))
}

let cache: Promise<TnDistrict[]> | undefined
export function loadTnPlaces(): Promise<TnDistrict[]> {
  cache ??= import('./tnPlaces.json').then(m => parseTnPlaces(m.default as unknown as Raw))
  return cache
}

/**
 * Spelling-tolerant key: Tamil names are written many ways in English
 * (Thirunagar / Tirunagar, Pudhur / Puthur / Pudur), so drop h after t/d/z,
 * fold long vowels and collapse doubled letters.
 */
export function placeKey(s: string): string {
  let k = s.toLowerCase().replace(/[^a-z]/g, '')
  for (const [a, b] of [['th', 't'], ['dh', 'd'], ['zh', 'l'], ['oo', 'u'], ['ee', 'i'], ['aa', 'a']] as const) k = k.split(a).join(b)
  return k.replace(/(.)\1+/g, '$1')
}

/** Areas of one district matching typed text: whole-name prefix first, then a word prefix, then anywhere. */
export function searchAreas(district: TnDistrict | undefined, q: string, limit = 8): TnArea[] {
  if (!district) return []
  const key = placeKey(q)
  if (!key) return []
  const starts: TnArea[] = []
  const word: TnArea[] = []
  const inside: TnArea[] = []
  for (const a of district.areas) {
    const k = placeKey(a.name)
    if (k.startsWith(key)) starts.push(a)
    else if (a.name.split(/[\s-]+/).some(w => placeKey(w).startsWith(key))) word.push(a)
    else if (key.length >= 3 && k.includes(key)) inside.push(a)
  }
  return [...starts, ...word, ...inside].slice(0, limit)
}

/** Areas across every district, for typing before a district is chosen. Each hit carries its district. */
export function searchAllAreas(all: TnDistrict[], q: string, limit = 8): (TnArea & { district: TnDistrict })[] {
  const key = placeKey(q)
  if (key.length < 2) return []
  const starts: (TnArea & { district: TnDistrict })[] = []
  const rest: (TnArea & { district: TnDistrict })[] = []
  for (const d of all) {
    for (const a of searchAreas(d, q, limit)) (placeKey(a.name).startsWith(key) ? starts : rest).push({ ...a, district: d })
  }
  return [...starts, ...rest].slice(0, limit)
}

/**
 * Postal districts that belong to each booking district's region, beyond its
 * own: the India Post list files Pallavaram, Tambaram and Avadi under
 * Chengalpattu and Thiruvallur, though customers call them Chennai.
 */
export const NEARBY_DISTRICTS: Record<string, string[]> = {
  Chennai: ['Chengalpattu', 'Kanchipuram', 'Thiruvallur'],
  Coimbatore: ['Tiruppur', 'The Nilgiris'],
  Madurai: ['Sivaganga', 'Virudhunagar'],
  Thanjavur: ['Thiruvarur', 'Pudukkottai'],
  Tirunelveli: ['Tenkasi', 'Thoothukudi'],
  Salem: ['Namakkal', 'Dharmapuri'],
  Theni: [],
  Dindigul: [],
}

/**
 * Areas for a booking district: its own postal district first, then the
 * nearby ones, then the rest of the state, so a place filed under a
 * neighbouring district is still found. Each hit carries its postal district.
 */
export function searchRegionAreas(all: TnDistrict[], home: string, q: string, limit = 8): (TnArea & { district: TnDistrict })[] {
  const order = [home, ...(NEARBY_DISTRICTS[home] ?? [])].map(n => findTnDistrict(all, n)).filter((d): d is TnDistrict => !!d)
  const out: (TnArea & { district: TnDistrict })[] = []
  const seen = new Set<string>()
  const add = (a: TnArea & { district: TnDistrict }) => {
    const k = `${a.district.en}|${a.name}`
    if (out.length < limit && !seen.has(k)) {
      seen.add(k)
      out.push(a)
    }
  }
  for (const d of order) for (const a of searchAreas(d, q, limit)) add({ ...a, district: d })
  if (out.length < limit) for (const a of searchAllAreas(all, q, limit)) add(a)
  return out
}

/** Districts matching typed text, in English (any spelling) or Tamil. */
export function searchDistricts(all: TnDistrict[], q: string): TnDistrict[] {
  const text = q.trim()
  if (!text) return all
  const key = placeKey(text)
  const hit = (d: TnDistrict) => d.ta.includes(text) || (!!key && placeKey(d.en).includes(key))
  const starts = all.filter(d => d.ta.startsWith(text) || (!!key && placeKey(d.en).startsWith(key)))
  return [...starts, ...all.filter(d => hit(d) && !starts.includes(d))]
}

/** Finds a district by English name, case-insensitively ("madurai" → Madurai). */
export const findTnDistrict = (all: TnDistrict[], name: string) => all.find(d => d.en.toLowerCase() === name.toLowerCase())

/** What the map searches for: "Tirunagar, Madurai, Tamil Nadu". */
export const areaQuery = (area: string, district: string) => [area.trim(), district, 'Tamil Nadu'].filter(Boolean).join(', ')
