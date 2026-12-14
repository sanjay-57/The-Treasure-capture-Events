import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as clientCopy from './client/copy'
import { posesCopy } from './poses/copy'
import { accentVars, contrast, STAGE_BG } from './theme'

/** Customer pages carry the studio's brand only (plan Phase 6). */
const BANNED = /treasure|\bTTC\b|PRODUCT|LogoMark|PoweredBy|ttc-/i

const strings = (o: unknown): string[] =>
  typeof o === 'string' ? [o] : o && typeof o === 'object' ? Object.values(o).flatMap(strings) : []

/** The one allowed line: the admin-controlled portal banner constant (decision D2), matched exactly. */
const BANNER_LINE = "export const MADE_WITH_BANNER = 'Made with Shotcut · by The Treasure Captures Events'"

/** Source with comments removed, so notes like "never TTC ruby" are allowed. */
const stripComments = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1')

function files(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) return files(p)
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [p] : []
  })
}

describe('white-label customer pages', () => {
  it('client gallery and pose copy never names TTC', () => {
    const all = [...strings(Object.fromEntries(Object.entries(clientCopy).filter(([, v]) => typeof v === 'object'))), ...strings(posesCopy)]
    expect(all.length).toBeGreaterThan(50)
    expect(all.filter(s => BANNED.test(s))).toEqual([])
  })

  it('client, portal and poses source renders no TTC brand', () => {
    const root = join(process.cwd(), 'src/saas')
    const hits = ['client', 'portal', 'poses']
      .flatMap(d => files(join(root, d)))
      .flatMap(f => stripComments(readFileSync(f, 'utf8')).split('\n').filter(l => BANNED.test(l) && l.trim() !== BANNER_LINE).map(l => `${f}: ${l.trim()}`))
    expect(hits).toEqual([])
  })
})

describe('accent safety on the dark stage', () => {
  const vars = (hex: string) => accentVars(hex) as Record<string, string>
  // Seeds: sign-up default, Lens & Light, Kural Frames, Nila Weddings; then the extremes and a mid crimson.
  const cases = ['#1f1f22', '#1f4e79', '#7a3e1d', '#2f5d50', '#000000', '#ffffff', '#c80e2d']

  it.each(cases)('%s: --accent-vis reaches 3:1 and --accent-vis-text 4.5:1 on #0a0a0a', hex => {
    const v = vars(hex)
    expect(v['--accent']).toBe(hex)
    expect(contrast(v['--accent-vis'], STAGE_BG)).toBeGreaterThanOrEqual(3)
    expect(contrast(v['--accent-vis-text'], STAGE_BG)).toBeGreaterThanOrEqual(4.5)
  })

  it('near-grey accents become white; coloured ones keep their hue', () => {
    for (const hex of ['#1f1f22', '#000000', '#ffffff']) {
      expect(vars(hex)['--accent-vis']).toBe('#ffffff')
      expect(vars(hex)['--accent-vis-text']).toBe('#ffffff')
    }
    const blue = vars('#1f4e79')['--accent-vis']
    expect(blue).not.toBe('#ffffff')
    const [r, , b] = [1, 3, 5].map(i => parseInt(blue.slice(i, i + 2), 16))
    expect(b).toBeGreaterThan(r)
  })

  it('an accent already bright enough is left as it is', () => {
    expect(vars('#c80e2d')['--accent-vis']).toBe('#c80e2d')
  })
})
