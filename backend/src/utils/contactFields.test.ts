import { describe, it, expect } from 'vitest'
import { normalizeLinkedinUrl, normalizeYears } from './contactFields'

describe('normalizeYears', () => {
  it('accepts whole years and rejects everything else', () => {
    expect(normalizeYears(' 10 ')).toBe(10)
    expect(normalizeYears('0')).toBe(0)
    for (const value of ['', '-1', '2.5', 'ten', '200']) {
      expect(normalizeYears(value)).toBeUndefined()
    }
  })
})

describe('normalizeLinkedinUrl', () => {
  it('returns an https LinkedIn URL', () => {
    expect(normalizeLinkedinUrl('linkedin.com/in/ada')).toBe('https://linkedin.com/in/ada')
    expect(normalizeLinkedinUrl('http://www.linkedin.com/in/ada')).toBe('https://www.linkedin.com/in/ada')
  })

  it('rejects other sites, unsafe schemes and bare domains', () => {
    for (const value of ['evil.com/in/ada', 'linkedin.com.evil.com/x', 'javascript:alert(1)', 'linkedin.com', '']) {
      expect(normalizeLinkedinUrl(value)).toBeUndefined()
    }
  })
})
