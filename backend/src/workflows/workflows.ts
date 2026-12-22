import { proxyActivities } from '@temporalio/workflow'
import type * as activities from './activities'

export { enrichPhoneWorkflow } from './enrichPhone'

const { verifyEmail } = proxyActivities<typeof activities>({
  // Per attempt. The provider can take around 20s to answer.
  startToCloseTimeout: '30 seconds',
  // Temporal retries forever by default, which left callers waiting with no outcome.
  retry: {
    initialInterval: '1 second',
    backoffCoefficient: 2,
    maximumAttempts: 3,
  },
})

export async function verifyEmailWorkflow(email: string): Promise<boolean> {
  return await verifyEmail(email)
}
