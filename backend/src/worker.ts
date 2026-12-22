import { NativeConnection, Worker } from '@temporalio/worker'
import * as activities from './workflows/activities'
import { PROVIDER_ORDER, providerTaskQueue } from './enrichment/types'

export async function runTemporalWorker() {
  const connection = await NativeConnection.connect({
    address: 'localhost:7233',
  })
  try {
    const mainWorker = await Worker.create({
      connection,
      namespace: 'default',
      taskQueue: 'myQueue',
      workflowsPath: require.resolve('./workflows'),
      activities,
    })

    // One worker per provider. Set e.g. ORION_MAX_RPS to cap calls across all workers.
    const providerWorkers = await Promise.all(
      PROVIDER_ORDER.map((id) =>
        Worker.create({
          connection,
          namespace: 'default',
          taskQueue: providerTaskQueue(id),
          activities: { lookupPhone: activities.lookupPhone },
          maxTaskQueueActivitiesPerSecond: Number(process.env[`${id.toUpperCase()}_MAX_RPS`]) || undefined,
        })
      )
    )

    await Promise.all([mainWorker, ...providerWorkers].map((worker) => worker.run()))
  } finally {
    await connection.close()
  }
}
