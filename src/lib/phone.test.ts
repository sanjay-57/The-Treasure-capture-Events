import { describe, expect, it } from 'vitest'
import { indianMobile, prettyMobile, waLink } from './phone'

describe('indianMobile', () => {
  it('takes 10 digits starting 6–9, with or without +91 or a leading 0', () => {
    expect(indianMobile('98765 43210')).toBe('9876543210')
    expect(indianMobile('+91 98765-43210')).toBe('9876543210')
    expect(indianMobile('09876543210')).toBe('9876543210')
  })
  it('refuses landlines, short numbers and long digit strings', () => {
    expect(indianMobile('0452 2345678')).toBeNull()
    expect(indianMobile('5876543210')).toBeNull()
    expect(indianMobile('987654321')).toBeNull()
    expect(indianMobile('98765432101234')).toBeNull()
    expect(indianMobile('')).toBeNull()
  })
  it('formats for display', () => {
    expect(prettyMobile('9876543210')).toBe('+91 98765 43210')
  })
})

describe('waLink', () => {
  it('prefills the text and adds 91 to a 10-digit number', () => {
    expect(waLink('98765 43210', 'Hello & hi')).toBe('https://wa.me/919876543210?text=Hello%20%26%20hi')
    expect(waLink('+91 98765 43210')).toBe('https://wa.me/919876543210')
  })
})
