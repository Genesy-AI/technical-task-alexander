import { describe, it, expect } from 'vitest'
import { generateMessageFromTemplate } from '../../../backend/src/utils/messageGenerator'
import { LEAD_FIELDS } from './leadFields'
import { renderTemplate, summarizeTemplate } from './messageTemplate'

const full = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.com',
  jobTitle: 'CTO',
  countryCode: 'GB',
  companyName: 'Acme $&',
  companyWebsite: 'acme.io',
  yearsAtCompany: 0,
  phoneNumber: '+1 555',
  linkedinUrl: 'https://linkedin.com/in/ada',
}

describe('renderTemplate', () => {
  it('matches the backend for every field offered in the picker', () => {
    const template = LEAD_FIELDS.map((field) => `{${field.key}}`).join(' | ') + ' {firstName} {not a field}'

    expect(renderTemplate(template, full).message).toBe(generateMessageFromTemplate(template, full))
  })

  it('reports the same leads as failing as the backend does', () => {
    for (const [template, lead] of [
      ['{phoneNumber}', { ...full, phoneNumber: null }],
      ['{nope}', full],
    ] as const) {
      const { missing, unknown } = renderTemplate(template, lead)
      expect(missing.length + unknown.length).toBeGreaterThan(0)
      expect(() => generateMessageFromTemplate(template, lead)).toThrow()
    }
  })
})

describe('summarizeTemplate', () => {
  it('counts skipped leads once, however many fields they lack', () => {
    const leads = [full, { ...full, phoneNumber: null, jobTitle: '' }, { ...full, phoneNumber: '' }]

    expect(summarizeTemplate('{jobTitle} {phoneNumber}', leads)).toEqual({
      unknown: [],
      skippedCount: 2,
      missingCounts: [
        ['jobTitle', 1],
        ['phoneNumber', 2],
      ],
    })
  })
})
