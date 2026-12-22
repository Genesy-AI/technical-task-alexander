import { describe, it, expect } from 'vitest'
import { normalizeCountryCode } from './countryCode'

describe('normalizeCountryCode', () => {
  it('accepts ISO codes, ignoring case and whitespace', () => {
    expect(normalizeCountryCode(' es ')).toBe('ES')
    expect(normalizeCountryCode('GB')).toBe('GB')
  })

  it('converts UK to GB', () => {
    expect(normalizeCountryCode('uk')).toBe('GB')
  })

  it('rejects unknown codes', () => {
    for (const value of ['XXX', '12', 'ZZ', '']) {
      expect(normalizeCountryCode(value)).toBeUndefined()
    }
  })
})
