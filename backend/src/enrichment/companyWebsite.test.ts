import { describe, it, expect } from 'vitest'
import { companyWebsiteFor } from './companyWebsite'

const from = (email: string, companyWebsite: string | null = null) => companyWebsiteFor({ email, companyWebsite })

describe('companyWebsiteFor', () => {
  it('uses a business email domain', () => {
    expect(from('ada@Acme.io')).toBe('acme.io')
    expect(from('ada@livestorm.co')).toBe('livestorm.co')
  })

  it('ignores personal mailboxes', () => {
    for (const domain of ['gmail.com', 'yahoo.co.uk', 'hotmail.es', 'outlook.com', 'icloud.com', 'proton.me']) {
      expect(from(`ada@${domain}`)).toBeNull()
    }
  })

  it('prefers the website on the lead', () => {
    expect(from('ada@gmail.com', 'acme.io')).toBe('acme.io')
  })
})
