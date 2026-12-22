// Imported by workflow code, so keep this free of Node and database imports.

/** Providers in the order they are tried. */
export const PROVIDER_ORDER = ['orion', 'nimbus', 'astra'] as const

export type ProviderId = (typeof PROVIDER_ORDER)[number]

export const PROVIDER_NAMES: Record<ProviderId, string> = {
  orion: 'Orion Connect',
  nimbus: 'Nimbus Lookup',
  astra: 'Astra Dialer',
}

export const providerTaskQueue = (id: ProviderId) => `phone-${id}`

export interface EnrichmentLead {
  id: number
  firstName: string
  lastName: string
  email: string
  jobTitle: string | null
  companyWebsite: string | null
}

export type LookupResult =
  | { status: 'found'; phone: string }
  | { status: 'none' }
  | { status: 'skipped'; reason: string }
