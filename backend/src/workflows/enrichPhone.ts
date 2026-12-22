import { log, proxyActivities, RetryPolicy } from '@temporalio/workflow'
import type * as activities from './activities'
import { EnrichmentLead, PROVIDER_NAMES, PROVIDER_ORDER, ProviderId, providerTaskQueue } from '../enrichment/types'

const retry: RetryPolicy = { initialInterval: '1 second', backoffCoefficient: 2, maximumAttempts: 3 }

/** Each provider has its own task queue, so it can be rate limited on its own. */
const lookupFor = (id: ProviderId) =>
  proxyActivities<typeof activities>({
    taskQueue: providerTaskQueue(id),
    startToCloseTimeout: id === 'orion' ? '15 seconds' : '10 seconds',
    retry,
  }).lookupPhone

const { saveEnrichmentProgress, saveEnrichmentResult } = proxyActivities<typeof activities>({
  startToCloseTimeout: '10 seconds',
  retry: { ...retry, maximumAttempts: 5 },
})

export async function enrichPhoneWorkflow(lead: EnrichmentLead): Promise<'found' | 'not_found' | 'failed'> {
  const notes: string[] = []
  let hasError = false

  for (const id of PROVIDER_ORDER) {
    await saveEnrichmentProgress(lead.id, id)

    try {
      const result = await lookupFor(id)(id, lead)

      if (result.status === 'found') {
        await saveEnrichmentResult(lead.id, {
          status: 'found',
          phone: result.phone,
          provider: id,
          note: notes.join('. ') || null,
        })
        return 'found'
      }
      if (result.status === 'skipped') notes.push(`${PROVIDER_NAMES[id]} skipped: ${result.reason}`)
    } catch (error) {
      log.warn('Phone provider failed', { provider: id, leadId: lead.id, error })
      notes.push(`${PROVIDER_NAMES[id]} did not respond`)
      hasError = true
    }
  }

  // If a provider errored, a number may still exist, so do not claim there is no data.
  const status = hasError ? 'failed' : 'not_found'
  await saveEnrichmentResult(lead.id, { status, note: notes.join('. ') || null })
  return status
}
