import { renderToStaticMarkup } from 'react-dom/server'
import { describe, it, expect } from 'vitest'
import { TemplatePreview } from './TemplatePreview'

const leads = [
  { id: 1, firstName: 'Ada', lastName: 'Lovelace', phoneNumber: null },
  { id: 2, firstName: 'Alan', lastName: 'Turing', phoneNumber: '123' },
]

describe('TemplatePreview', () => {
  it('shows the first lead and warns about the ones that will be skipped', () => {
    const html = renderToStaticMarkup(<TemplatePreview template="Call {phoneNumber}, {firstName}" leads={leads} />)

    expect(html).toContain('Call {phoneNumber}, Ada')
    expect(html).toContain('This lead will be skipped: no phone number')
    expect(html).toContain('1 of 2 leads will be skipped')
  })

  it('renders nothing before a template is typed', () => {
    expect(renderToStaticMarkup(<TemplatePreview template="  " leads={leads} />)).toBe('')
  })
})
