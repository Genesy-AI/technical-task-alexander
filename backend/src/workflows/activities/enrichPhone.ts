import { PrismaClient } from '@prisma/client'
import { ApplicationFailure } from '@temporalio/activity'
import { PROVIDERS } from '../../enrichment/providers'
import { EnrichmentLead, LookupResult, ProviderId } from '../../enrichment/types'

const prisma = new PrismaClient()

// Error messages must not include the URL: one provider takes its key as a query parameter.
export async function lookupPhone(providerId: ProviderId, lead: EnrichmentLead): Promise<LookupResult> {
  const provider = PROVIDERS[providerId]

  const missing = provider.missingInput(lead)
  if (missing) return { status: 'skipped', reason: `no ${missing}` }

  const apiKey = process.env[provider.apiKeyVariable]
  if (!apiKey) {
    throw ApplicationFailure.nonRetryable(`${provider.apiKeyVariable} is not set`)
  }

  const { url, headers, body } = provider.request(lead, apiKey)
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(providerId === 'orion' ? 14_000 : 9_000),
  })

  if (!response.ok) {
    const retryAfter = Number(response.headers.get('retry-after'))
    const isTransient = response.status === 429 || response.status === 408 || response.status >= 500
    throw ApplicationFailure.create({
      message: `${providerId} responded with HTTP ${response.status}`,
      nonRetryable: !isTransient,
      // Wait as long as a rate limited provider asks.
      nextRetryDelay: retryAfter > 0 ? retryAfter * 1000 : undefined,
    })
  }

  const phone = provider.parse((await response.json()) as Record<string, unknown>)
  return phone ? { status: 'found', phone } : { status: 'none' }
}

export async function saveEnrichmentProgress(leadId: number, step: ProviderId): Promise<void> {
  await prisma.lead.updateMany({ where: { id: leadId }, data: { phoneEnrichmentStep: step } })
}

export async function saveEnrichmentResult(
  leadId: number,
  result: { status: 'found' | 'not_found' | 'failed'; phone?: string; provider?: ProviderId; note: string | null }
): Promise<void> {
  const data = { phoneEnrichmentStatus: result.status, phoneEnrichmentStep: null, phoneEnrichmentNote: result.note }

  // updateMany so a lead deleted mid-run is not an error.
  if (result.status !== 'found') {
    await prisma.lead.updateMany({ where: { id: leadId }, data })
    return
  }

  // Never overwrite a number that arrived while we were searching.
  const saved = await prisma.lead.updateMany({
    where: { id: leadId, phoneNumber: null },
    data: { ...data, phoneNumber: result.phone, phoneProvider: result.provider },
  })
  if (saved.count === 0) {
    await prisma.lead.updateMany({ where: { id: leadId }, data: { ...data, phoneEnrichmentStatus: null } })
  }
}
