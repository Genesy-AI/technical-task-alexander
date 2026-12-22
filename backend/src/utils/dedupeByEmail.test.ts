import { describe, it, expect } from 'vitest'
import { dedupeByEmail } from './dedupeByEmail'

describe('dedupeByEmail', () => {
  it('keeps the first of repeated emails, ignoring case and spaces', () => {
    const leads = [
      { email: 'a@x.com', n: 1 },
      { email: ' A@X.com ', n: 2 },
    ]
    expect(dedupeByEmail(leads, []).map((lead) => lead.n)).toEqual([1])
  })

  it('drops emails that are already saved', () => {
    expect(dedupeByEmail([{ email: 'a@x.com' }], ['A@x.com'])).toEqual([])
  })

  it('keeps different people who share a name', () => {
    const leads = [
      { email: 'john@a.com', name: 'John Smith' },
      { email: 'john@b.com', name: 'John Smith' },
    ]
    expect(dedupeByEmail(leads, [])).toHaveLength(2)
  })
})
