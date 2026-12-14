import { describe, expect, it } from 'vitest'
import { POSES, type PoseDef } from '../../lib/poses'
import { titleFromFile } from './gallery'
import { moveId, ownFor, planPoses, poseProgress, poseSetFor, projectPoseSet, shotList } from './logic'

describe('pose plans', () => {
  it('religion adds its ritual poses to the common set', () => {
    const common = poseSetFor('wedding')
    const hindu = poseSetFor('wedding', 'hindu')
    const muslim = poseSetFor('wedding', 'muslim')
    expect(common.length).toBeGreaterThan(0)
    expect(hindu).toEqual(expect.arrayContaining(common))
    expect(hindu).toContain('wed-thaali')
    expect(muslim).not.toContain('wed-thaali')
    expect(common.every(id => !POSES.find(p => p.id === id)!.faith)).toBe(true)
  })

  it('counts answers and ignores ids no longer in the library', () => {
    const plan = { ids: ['wed-first-look', 'wed-walk', 'wed-thaali', 'gone-pose'], picks: { 'wed-first-look': 'yes', 'wed-walk': 'no', 'gone-pose': 'yes' } as const }
    expect(poseProgress(plan)).toEqual({ total: 3, yes: 1, no: 1, answered: 2, left: 1, complete: false })
    expect(poseProgress({ ...plan, picks: { ...plan.picks, 'wed-thaali': 'yes' } }).complete).toBe(true)
    expect(poseProgress({ ids: [], picks: {} }).complete).toBe(false)
  })

  it('shot list keeps the studio order and only yes answers', () => {
    const plan = { ids: ['wed-walk', 'wed-first-look', 'wed-thaali'], picks: { 'wed-first-look': 'yes', 'wed-walk': 'yes', 'wed-thaali': 'no' } as const }
    expect(shotList(plan).map(p => p.id)).toEqual(['wed-walk', 'wed-first-look'])
  })

  it('moves ids within bounds', () => {
    expect(moveId(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c'])
    expect(moveId(['a', 'b', 'c'], 'c', 1)).toEqual(['a', 'b', 'c'])
  })
})

describe('studio gallery poses', () => {
  const mine = (id: string, events: PoseDef['events'] = []): PoseDef => ({ id, title: { en: id, ta: id }, events, steps: [], image: '/media/files/x.jpg' })

  it('a plan shows its own copies of gallery poses, in order', () => {
    const plan = { ids: ['sp-a', 'wed-first-look', 'sp-gone'], picks: { 'sp-a': 'yes' } as const, own: [mine('sp-a')] }
    expect(planPoses(plan).map(p => p.id)).toEqual(['sp-a', 'wed-first-look'])
    expect(shotList(plan).map(p => p.id)).toEqual(['sp-a'])
  })

  it('keeps the old copy when the pose left the gallery, takes the new one when edited', () => {
    const old = mine('sp-a')
    expect(ownFor(['sp-a'], [], [old])).toEqual([old])
    const renamed = { ...old, title: { en: 'New', ta: 'New' } }
    expect(ownFor(['sp-a', 'wed-walk'], [renamed], [old])).toEqual([renamed])
  })

  it('fill adds tagged gallery poses first, never untagged ones', () => {
    const set = projectPoseSet('wedding', undefined, [], [mine('sp-tagged', ['wedding']), mine('sp-free'), mine('sp-other', ['birthday'])])
    expect(set[0]).toBe('sp-tagged')
    expect(set).not.toContain('sp-free')
    expect(set).not.toContain('sp-other')
  })

  it('names uploads from the file name, not camera names', () => {
    expect(titleFromFile('bride_walk-2.jpg')).toBe('Bride walk 2')
    expect(titleFromFile('IMG_1234.HEIC')).toBe('')
    expect(titleFromFile('DSC0012.jpg')).toBe('')
    expect(titleFromFile('20261201_101010.jpg')).toBe('')
  })
})
