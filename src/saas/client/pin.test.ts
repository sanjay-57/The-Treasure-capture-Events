import { describe, expect, it } from 'vitest'
import { pinCopy, pinMessage } from './copy'

const en = Object.fromEntries(Object.entries(pinCopy).map(([k, v]) => [k, v.en])) as { [K in keyof typeof pinCopy]: string }

describe('L2: PIN messages', () => {
  it('only a wrong PIN says the PIN does not match', () => {
    expect(pinMessage({ ok: false, why: 'wrong' }, en)).toMatch(/doesn’t match/)
    for (const why of ['offline', 'busy', 'paused', 'error'] as const) expect(pinMessage({ ok: false, why }, en)).not.toMatch(/match/)
    expect(pinMessage({ ok: true }, en)).toBe('')
  })
  it('a lock-out says how long', () => {
    expect(pinMessage({ ok: false, why: 'locked', minutes: 12 }, en)).toContain('12 min')
    expect(pinMessage({ ok: false, why: 'locked', minutes: 600 }, en)).toContain('about 10 hours')
  })
})
