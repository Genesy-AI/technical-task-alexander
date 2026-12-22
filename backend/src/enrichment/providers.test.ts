import { describe, it, expect } from 'vitest'
import { PROVIDERS } from './providers'

const lead = {
  id: 1,
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.com',
  jobTitle: 'CTO',
  companyWebsite: 'example.com',
}

describe('phone providers', () => {
  it('names the input a lead is missing', () => {
    const personal = { ...lead, email: 'ada@gmail.com', companyWebsite: null }
    expect(PROVIDERS.orion.missingInput(personal)).toBe('company website or business email')
    expect(PROVIDERS.nimbus.missingInput({ ...lead, jobTitle: null })).toBe('job title')
    expect(PROVIDERS.astra.missingInput(lead)).toBeNull()
  })

  it('builds each request the way the provider expects', () => {
    expect(PROVIDERS.orion.request(lead, 'k')).toMatchObject({
      headers: { 'x-auth-me': 'k' },
      body: { fullName: 'Ada Lovelace', companyWebsite: 'example.com' },
    })
    expect(PROVIDERS.nimbus.request(lead, 'k').url).toContain('numbusLookup?api=k')
    expect(PROVIDERS.astra.request(lead, 'k').headers).toEqual({ apiKey: 'k' })
  })

  it('reads phone numbers and empty answers', () => {
    expect(PROVIDERS.orion.parse({ phone: '123' })).toBe('123')
    expect(PROVIDERS.orion.parse({ phone: null })).toBeNull()
    expect(PROVIDERS.nimbus.parse({ phoneNmbr: 123, countryCode: 'ES' })).toBe('123 (ES)')
    expect(PROVIDERS.nimbus.parse({ number: 123, countryCode: 'ES' })).toBe('123 (ES)')
    expect(PROVIDERS.astra.parse({ phoneNmbr: null })).toBeNull()
    expect(PROVIDERS.astra.parse({})).toBeNull()
  })

  it('treats an unexpected response as an error, not as no data', () => {
    expect(() => PROVIDERS.orion.parse({ message: 'oops' })).toThrow()
    expect(() => PROVIDERS.nimbus.parse({ message: 'oops' })).toThrow()
  })
})
