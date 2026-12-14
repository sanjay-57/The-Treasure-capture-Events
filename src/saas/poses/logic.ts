import { eventByKey, type EventKey } from '../../lib/data'
import { FAITHS, POSE_EVENTS, faithsFor, isGroupPose, poseById, posesFor, type Faith, type PoseDef } from '../../lib/poses'
import type { PosePlan } from '../os/types'

/** Pose ids from the library for an event: the common set plus the religion's ritual poses. */
export function poseSetFor(eventKey: EventKey, religion?: Faith): string[] {
  return posesFor(eventKey, religion ? [religion] : [], true).map(p => p.id)
}

/**
 * The pose event for a project's Type text ("Puberty ceremony" → puberty).
 * Exact name first, then a key or name contained in the text; wedding when nothing fits.
 */
export function eventKeyOf(type: string): EventKey {
  const t = type.trim().toLowerCase()
  if (!t) return 'wedding'
  const exact = POSE_EVENTS.find(k => k === t || eventByKey(k)?.name.en.toLowerCase() === t)
  if (exact) return exact
  const alias = ALIASES.find(([word]) => t.includes(word))
  if (alias) return alias[1]
  const loose = POSE_EVENTS.find(k => t.includes(k) || t.includes((eventByKey(k)?.name.en ?? '').toLowerCase()))
  return loose ?? 'wedding'
}

/** Words studios type for an event, checked longest-first in order. */
const ALIASES: [string, EventKey][] = [
  ['pre-wedding', 'prewedding'], ['post-wedding', 'prewedding'], ['pre wedding', 'prewedding'], ['post wedding', 'prewedding'], ['couple shoot', 'prewedding'],
  ['baby shower', 'babyshower'], ['valaikappu', 'babyshower'], ['valaikaapu', 'babyshower'], ['seemantham', 'babyshower'], ['maternity', 'babyshower'],
  ['baby shoot', 'babyshoot'], ['newborn', 'babyshoot'],
  ['manjal', 'puberty'], ['neerattu', 'puberty'], ['puberty', 'puberty'],
  ['ear piercing', 'earpiercing'], ['ear-piercing', 'earpiercing'], ['kaadhu', 'earpiercing'],
  ['naming', 'naming'], ['cradle', 'naming'], ['namakaranam', 'naming'],
  ['engagement', 'engagement'], ['nichayathartham', 'engagement'], ['reception', 'reception'],
  ['birthday', 'birthday'], ['outdoor', 'outdoor'], ['portfolio', 'model'], ['model', 'model'], ['corporate', 'corporate'],
  ['marriage', 'wedding'], ['wedding', 'wedding'],
]

/**
 * Extra pose categories that make sense on top of each event: an outdoor session
 * after a puberty ceremony, a couple shoot with a wedding, baby portraits with a baby shower.
 */
const EXTRAS: Record<EventKey, EventKey[]> = {
  wedding: ['outdoor', 'prewedding'],
  engagement: ['outdoor', 'prewedding'],
  reception: ['outdoor', 'prewedding'],
  puberty: ['outdoor'],
  earpiercing: ['outdoor', 'babyshoot'],
  naming: ['outdoor', 'babyshoot'],
  birthday: ['outdoor'],
  babyshower: ['outdoor', 'babyshoot'],
  babyshoot: ['outdoor'],
  prewedding: ['outdoor'],
  outdoor: ['prewedding', 'babyshoot'],
  model: ['outdoor'],
  corporate: ['outdoor'],
} as Record<EventKey, EventKey[]>

/** Type dropdown options: the pose events by name, plus the project's own text if it is something else. */
export function eventTypeOptions(current: string, lang: 'en' | 'ta'): { value: string; label: string }[] {
  const opts = POSE_EVENTS.map(k => ({ value: eventByKey(k)?.name.en ?? k, label: eventByKey(k)?.name[lang] ?? k }))
  const cur = current.trim()
  return cur && !opts.some(o => o.value.toLowerCase() === cur.toLowerCase()) ? [{ value: cur, label: cur }, ...opts] : opts
}

export const extraChoices = (main: EventKey): EventKey[] => (EXTRAS[main] ?? ['outdoor']).filter(k => k !== main && POSE_EVENTS.includes(k))

/**
 * The religions worth asking about for a project: those with ritual poses for
 * its event or one of its extra categories (wedding, engagement, puberty…).
 * Empty for events with no rituals (birthday, model, corporate…), so the
 * studio is never asked about religion there.
 */
export function religionsFor(main: EventKey, extras: EventKey[] = []): Faith[] {
  const keys = new Set<Faith>()
  for (const k of [main, ...extras]) for (const f of faithsFor(k, true)) keys.add(f)
  return FAITHS.map(f => f.key).filter(k => keys.has(k))
}

/** The project's religion if it still applies to its event, else none. */
export const activeReligion = (p: { type: string; religion?: Faith; poseExtras?: EventKey[] }): Faith | undefined =>
  p.religion && religionsFor(eventKeyOf(p.type), p.poseExtras ?? []).includes(p.religion) ? p.religion : undefined

/**
 * The main event's set (common + ritual), then each extra category's poses; no repeats, group shots last.
 * The studio's own gallery poses tagged for one of those events come first; untagged ones are only added by hand.
 */
export function projectPoseSet(main: EventKey, religion?: Faith, extras: EventKey[] = [], gallery: PoseDef[] = []): string[] {
  const faiths = religion ? [religion] : []
  const keys = [main, ...extras.filter(e => e !== main)]
  const seen = new Set<string>()
  const all: PoseDef[] = []
  for (const k of keys) for (const x of posesFor(k, faiths, true)) if (!seen.has(x.id)) (seen.add(x.id), all.push(x))
  const own = gallery.filter(g => g.events.some(e => keys.includes(e)))
  return [...own, ...all.filter(x => !isGroupPose(x)), ...all.filter(isGroupPose)].map(x => x.id)
}

/** A pose in a plan: one of the studio's own (copied into the plan) or from the library. */
export const planPoseById = (plan: Pick<PosePlan, 'own'>, id: string): PoseDef | undefined => plan.own?.find(p => p.id === id) ?? poseById(id)

/** The plan's poses in order, skipping ids that no longer exist. */
export function planPoses(plan: Pick<PosePlan, 'ids' | 'own'>): PoseDef[] {
  return plan.ids.map(id => planPoseById(plan, id)).filter((p): p is PoseDef => !!p)
}

/**
 * The `own` copies for a new id list: the gallery's current version of each studio pose in it,
 * else the copy the plan already had (the pose was since deleted from the gallery).
 */
export function ownFor(ids: string[], gallery: PoseDef[], prev: PoseDef[] = []): PoseDef[] {
  return ids.map(id => gallery.find(g => g.id === id) ?? prev.find(g => g.id === id)).filter((p): p is PoseDef => !!p)
}

export interface PoseProgress {
  total: number
  yes: number
  no: number
  answered: number
  left: number
  /** Every pose has an answer. */
  complete: boolean
}

export function poseProgress(plan: Pick<PosePlan, 'ids' | 'picks' | 'own'>): PoseProgress {
  const ids = planPoses(plan).map(p => p.id)
  let yes = 0
  let no = 0
  for (const id of ids) {
    if (plan.picks[id] === 'yes') yes++
    else if (plan.picks[id] === 'no') no++
  }
  const answered = yes + no
  return { total: ids.length, yes, no, answered, left: ids.length - answered, complete: ids.length > 0 && answered === ids.length }
}

/** The shoot-day list: the poses the client said yes to, in the studio's order. */
export function shotList(plan: Pick<PosePlan, 'ids' | 'picks' | 'own'>): PoseDef[] {
  return planPoses(plan).filter(p => plan.picks[p.id] === 'yes')
}

/** Moves one id up (-1) or down (+1); unchanged at the ends. */
export function moveId(ids: string[], id: string, dir: -1 | 1): string[] {
  const i = ids.indexOf(id)
  const j = i + dir
  if (i < 0 || j < 0 || j >= ids.length) return ids
  const out = [...ids]
  ;[out[i], out[j]] = [out[j], out[i]]
  return out
}

