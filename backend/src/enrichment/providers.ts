import { companyWebsiteFor } from './companyWebsite'
import { EnrichmentLead, ProviderId } from './types'

const BASE_URL = 'https://api.enginy.ai/api/tmp'

interface Provider {
  apiKeyVariable: string
  /** The lead field this provider needs and the lead lacks, or null. */
  missingInput: (lead: EnrichmentLead) => string | null
  request: (lead: EnrichmentLead, apiKey: string) => { url: string; headers?: Record<string, string>; body: object }
  /** The phone number in a response, or null when there is none. Throws on an unexpected shape. */
  parse: (response: Record<string, unknown>) => string | null
}

function readPhone(response: Record<string, unknown>, key: string): string | null {
  if (!(key in response)) throw new Error(`Response has no "${key}" field`)
  const value = response[key]
  return value === null || value === undefined || value === '' ? null : String(value)
}

export const PROVIDERS: Record<ProviderId, Provider> = {
  orion: {
    apiKeyVariable: 'ORION_API_KEY',
    missingInput: (lead) => (companyWebsiteFor(lead) ? null : 'company website or business email'),
    request: (lead, apiKey) => ({
      url: `${BASE_URL}/orionConnect`,
      headers: { 'x-auth-me': apiKey },
      body: { fullName: `${lead.firstName} ${lead.lastName}`.trim(), companyWebsite: companyWebsiteFor(lead) },
    }),
    parse: (response) => readPhone(response, 'phone'),
  },
  nimbus: {
    apiKeyVariable: 'NIMBUS_API_KEY',
    missingInput: (lead) => (lead.jobTitle ? null : 'job title'),
    request: (lead, apiKey) => ({
      // "numbusLookup" is how the provider spells it.
      url: `${BASE_URL}/numbusLookup?api=${encodeURIComponent(apiKey)}`,
      body: { email: lead.email, jobTitle: lead.jobTitle },
    }),
    parse: (response) => {
      // Documented as "number", but the live API returns "phoneNmbr".
      const key = 'number' in response ? 'number' : 'phoneNmbr'
      // A missing number field means "no number" only if the rest of the shape is there.
      if (!(key in response) && 'countryCode' in response) return null
      const phone = readPhone(response, key)
      // countryCode is a country ("ES"), not a dialling code, so show it alongside.
      return phone && response.countryCode ? `${phone} (${response.countryCode})` : phone
    },
  },
  astra: {
    apiKeyVariable: 'ASTRA_API_KEY',
    missingInput: (lead) => (lead.email ? null : 'email'),
    request: (lead, apiKey) => ({
      url: `${BASE_URL}/astraDialer`,
      headers: { apiKey },
      body: { email: lead.email },
    }),
    // The field may be null or left out altogether when there is no number.
    parse: (response) => (response.phoneNmbr ? String(response.phoneNmbr) : null),
  },
}
