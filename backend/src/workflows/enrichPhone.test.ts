import { ApplicationFailure } from '@temporalio/activity'
import { TestWorkflowEnvironment } from '@temporalio/testing'
import { Worker } from '@temporalio/worker'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { LookupResult, PROVIDER_ORDER, ProviderId, providerTaskQueue } from '../enrichment/types'

const lead = { id: 1, firstName: 'Ada', lastName: 'L', email: 'a@example.com', jobTitle: 'CTO', companyWebsite: 'x.com' }

let env: TestWorkflowEnvironment

beforeAll(async () => {
  env = await TestWorkflowEnvironment.createTimeSkipping()
}, 120_000)

afterAll(async () => {
  await env?.teardown()
})

/** Runs the workflow with fake providers and returns what was called and saved. */
async function run(answer: (id: ProviderId) => LookupResult) {
  const calls: ProviderId[] = []
  let saved: unknown
  const activities = {
    lookupPhone: async (id: ProviderId) => {
      calls.push(id)
      return answer(id)
    },
    saveEnrichmentProgress: async () => {},
    saveEnrichmentResult: async (_leadId: number, result: unknown) => {
      saved = result
    },
  }

  const connection = env.nativeConnection
  const main = await Worker.create({
    connection,
    taskQueue: 'test',
    workflowsPath: require.resolve('./workflows.ts'),
    activities,
  })
  const providers = await Promise.all(
    PROVIDER_ORDER.map((id) => Worker.create({ connection, taskQueue: providerTaskQueue(id), activities }))
  )

  const execute = () =>
    env.client.workflow.execute('enrichPhoneWorkflow', { taskQueue: 'test', workflowId: 'test', args: [lead] })
  const all = providers.reduce((inner, worker) => () => worker.runUntil(inner), execute)
  const status = await main.runUntil(all)

  return { status, calls, saved }
}

const fail = (): LookupResult => {
  throw ApplicationFailure.create({ message: 'boom' })
}

describe('enrichPhoneWorkflow', () => {
  it('stops at the first provider with a number', async () => {
    const { status, calls, saved } = await run((id) =>
      id === 'nimbus' ? { status: 'found', phone: '123' } : { status: 'none' }
    )

    expect(status).toBe('found')
    expect(calls).toEqual(['orion', 'nimbus'])
    expect(saved).toMatchObject({ phone: '123', provider: 'nimbus' })
  }, 60_000)

  it('reports no data when every provider answers without a number', async () => {
    const { status, calls } = await run(() => ({ status: 'none' }))

    expect(status).toBe('not_found')
    expect(calls).toEqual(['orion', 'nimbus', 'astra'])
  }, 60_000)

  it('retries a failing provider three times, moves on, and reports failure', async () => {
    const { status, calls, saved } = await run((id) => (id === 'orion' ? fail() : { status: 'none' }))

    expect(status).toBe('failed')
    expect(calls).toEqual(['orion', 'orion', 'orion', 'nimbus', 'astra'])
    expect(saved).toMatchObject({ note: 'Orion Connect did not respond' })
  }, 60_000)
})
