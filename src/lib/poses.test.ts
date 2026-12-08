import { afterEach, describe, expect, it } from 'vitest'
import { POSES, isGroupPose, poseById, posesFor, setCustomPoses, studioPoses, type PoseDef } from './poses'

const mine = (over: Partial<PoseDef> = {}): PoseDef => ({
  id: 'my-a',
  title: { en: 'Mine', ta: 'என்னுடையது' },
  events: ['wedding'],
  steps: [{ who: 'both', text: { en: 'Stand close.', ta: 'அருகில் நில்லுங்கள்.' } }],
  image: '/media/files/f-a.jpg',
  ...over,
})

afterEach(() => setCustomPoses([]))

describe('pose library', () => {
  it("adds the studio's own poses only where asked", () => {
    setCustomPoses([mine()])
    expect(posesFor('wedding', [], true).some(p => p.id === 'my-a')).toBe(true)
    // The photographer platform never gets them.
    expect(posesFor('wedding', []).some(p => p.id === 'my-a')).toBe(false)
    expect(poseById('my-a')?.custom).toBe(true)
  })

  it('a removed pose leaves the library but still resolves for guides already sent', () => {
    setCustomPoses([mine({ hidden: true })])
    expect(studioPoses().some(p => p.id === 'my-a')).toBe(false)
    expect(posesFor('wedding', [], true).some(p => p.id === 'my-a')).toBe(false)
    expect(poseById('my-a')?.title.en).toBe('Mine')
  })

  it('lists main-guest and highlight poses before group shots', () => {
    const list = posesFor('corporate', [])
    const firstGroup = list.findIndex(isGroupPose)
    expect(firstGroup).toBeGreaterThan(0)
    expect(list.slice(firstGroup).every(isGroupPose)).toBe(true)
  })

  it('every built-in pose has a picture', async () => {
    const { existsSync } = await import('node:fs')
    const missing = POSES.filter(p => !existsSync(new URL(`../../public/poses/${p.id}.webp`, import.meta.url)))
    expect(missing.map(p => p.id)).toEqual([])
  })
})
