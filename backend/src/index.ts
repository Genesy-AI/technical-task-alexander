import { PrismaClient } from '@prisma/client'
import express, { Request, Response } from 'express'
import { Connection, Client } from '@temporalio/client'
import { enrichPhoneWorkflow, verifyEmailWorkflow } from './workflows'
import { generateMessageFromTemplate } from './utils/messageGenerator'
import { runTemporalWorker } from './worker'
import { dedupeByEmail } from './utils/dedupeByEmail'
import { normalizeCountryCode } from './utils/countryCode'
import { normalizeLinkedinUrl, normalizeWebsite, normalizeYears } from './utils/contactFields'
try {
  process.loadEnvFile()
} catch {
  // No .env file: the environment variables may be set already.
}
const prisma = new PrismaClient()
const app = express()
app.use(express.json())

let temporalClient: Promise<Client> | undefined

function getTemporalClient(): Promise<Client> {
  temporalClient ??= Connection.connect({ address: 'localhost:7233' })
    .then((connection) => new Client({ connection, namespace: 'default' }))
    .catch((error) => {
      temporalClient = undefined
      throw error
    })
  return temporalClient
}

app.use(function (req, res, next) {
  res.header('Access-Control-Allow-Origin', '*')
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept')
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')

  if (req.method === 'OPTIONS') {
    res.sendStatus(200)
    return
  }

  next()
})

app.post('/leads', async (req: Request, res: Response) => {
  const { name, lastName, email } = req.body

  if (!name || !lastName || !email) {
    return res.status(400).json({ error: 'firstName, lastName, and email are required' })
  }

  const lead = await prisma.lead.create({
    data: {
      firstName: String(name),
      lastName: String(lastName),
      email: String(email),
    },
  })
  res.json(lead)
})

app.get('/leads/:id', async (req: Request, res: Response) => {
  const { id } = req.params
  const lead = await prisma.lead.findUnique({
    where: {
      id: Number(id),
    },
  })
  res.json(lead)
})

app.get('/leads', async (req: Request, res: Response) => {
  const leads = await prisma.lead.findMany()

  res.json(leads)
})

app.patch('/leads/:id', async (req: Request, res: Response) => {
  const { id } = req.params
  const { name, email } = req.body
  const lead = await prisma.lead.update({
    where: {
      id: Number(id),
    },
    data: {
      firstName: String(name),
      email: String(email),
    },
  })
  res.json(lead)
})

app.delete('/leads/:id', async (req: Request, res: Response) => {
  const { id } = req.params
  await prisma.lead.delete({
    where: {
      id: Number(id),
    },
  })
  res.json()
})

app.delete('/leads', async (req: Request, res: Response) => {
  if (!req.body || typeof req.body !== 'object') {
    return res.status(400).json({ error: 'Request body is required and must be valid JSON' })
  }

  const { ids } = req.body

  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'ids must be a non-empty array' })
  }

  try {
    const result = await prisma.lead.deleteMany({
      where: {
        id: {
          in: ids.map((id) => Number(id)),
        },
      },
    })

    res.json({ deletedCount: result.count })
  } catch (error) {
    console.error('Error deleting leads:', error)
    res.status(500).json({ error: 'Failed to delete leads' })
  }
})

app.post('/leads/generate-messages', async (req: Request, res: Response) => {
  if (!req.body || typeof req.body !== 'object') {
    return res.status(400).json({ error: 'Request body is required and must be valid JSON' })
  }

  const { leadIds, template } = req.body

  if (!Array.isArray(leadIds) || leadIds.length === 0) {
    return res.status(400).json({ error: 'leadIds must be a non-empty array' })
  }

  if (!template || typeof template !== 'string') {
    return res.status(400).json({ error: 'template must be a non-empty string' })
  }

  try {
    const leads = await prisma.lead.findMany({
      where: {
        id: {
          in: leadIds.map((id) => Number(id)),
        },
      },
    })

    if (leads.length === 0) {
      return res.status(404).json({ error: 'No leads found with the provided IDs' })
    }

    let generatedCount = 0
    const errors: Array<{ leadId: number; leadName: string; error: string }> = []

    for (const lead of leads) {
      try {
        const message = generateMessageFromTemplate(template, lead)

        await prisma.lead.update({
          where: { id: lead.id },
          data: { message },
        })

        generatedCount++
      } catch (error) {
        errors.push({
          leadId: lead.id,
          leadName: `${lead.firstName} ${lead.lastName}`.trim(),
          error: error instanceof Error ? error.message : 'Unknown error',
        })
      }
    }

    res.json({
      success: true,
      generatedCount,
      errors,
    })
  } catch (error) {
    console.error('Error generating messages:', error)
    res.status(500).json({ error: 'Failed to generate messages' })
  }
})

app.post('/leads/bulk', async (req: Request, res: Response) => {
  if (!req.body || typeof req.body !== 'object') {
    return res.status(400).json({ error: 'Request body is required and must be valid JSON' })
  }

  const { leads } = req.body

  if (!Array.isArray(leads) || leads.length === 0) {
    return res.status(400).json({ error: 'leads must be a non-empty array' })
  }

  try {
    const validLeads = leads.filter((lead) => {
      return (
        lead.firstName &&
        lead.lastName &&
        lead.email &&
        typeof lead.firstName === 'string' &&
        lead.firstName.trim() &&
        typeof lead.lastName === 'string' &&
        lead.lastName.trim() &&
        typeof lead.email === 'string' &&
        lead.email.trim()
      )
    })

    if (validLeads.length === 0) {
      return res
        .status(400)
        .json({ error: 'No valid leads found. firstName, lastName, and email are required.' })
    }

    // SQLite cannot match case-insensitively through Prisma, so compare in code.
    const existingLeads = await prisma.lead.findMany({ select: { email: true } })
    const uniqueLeads = dedupeByEmail(
      validLeads,
      existingLeads.map((lead) => lead.email)
    )

    let importedCount = 0
    const errors: Array<{ lead: any; error: string }> = []

    for (const lead of uniqueLeads) {
      try {
        await prisma.lead.create({
          data: {
            firstName: lead.firstName.trim(),
            lastName: lead.lastName.trim(),
            email: lead.email.trim(),
            jobTitle: lead.jobTitle ? lead.jobTitle.trim() : null,
            countryCode: lead.countryCode ? (normalizeCountryCode(String(lead.countryCode)) ?? null) : null,
            companyName: lead.companyName ? lead.companyName.trim() : null,
            phoneNumber: lead.phoneNumber ? String(lead.phoneNumber).trim() : null,
            yearsAtCompany: normalizeYears(String(lead.yearsAtCompany ?? '')) ?? null,
            linkedinUrl: normalizeLinkedinUrl(String(lead.linkedinUrl ?? '')) ?? null,
            companyWebsite: normalizeWebsite(String(lead.companyWebsite ?? '')) ?? null,
          },
        })
        importedCount++
      } catch (error) {
        errors.push({
          lead: lead,
          error: error instanceof Error ? error.message : 'Unknown error',
        })
      }
    }

    res.json({
      success: true,
      importedCount,
      duplicatesSkipped: validLeads.length - uniqueLeads.length,
      invalidLeads: leads.length - validLeads.length,
      errors,
    })
  } catch (error) {
    console.error('Error importing leads:', error)
    res.status(500).json({ error: 'Failed to import leads' })
  }
})

// Starts one workflow per lead and returns; progress is saved on the lead.
app.post('/leads/enrich-phones', async (req: Request, res: Response) => {
  const { leadIds } = (req.body ?? {}) as { leadIds?: number[] }

  if (!Array.isArray(leadIds) || leadIds.length === 0) {
    return res.status(400).json({ error: 'leadIds must be a non-empty array' })
  }

  try {
    const leads = await prisma.lead.findMany({
      where: { id: { in: leadIds.map((id) => Number(id)) } },
    })

    if (leads.length === 0) {
      return res.status(404).json({ error: 'No leads found with the provided IDs' })
    }

    const client = await getTemporalClient()
    const withoutPhone = leads.filter((lead) => !lead.phoneNumber)
    let startedCount = 0
    const errors: Array<{ leadId: number; leadName: string; error: string }> = []

    for (const { id, firstName, lastName, email, jobTitle, companyWebsite } of withoutPhone) {
      try {
        // Written before starting so it cannot overwrite what the workflow saves.
        await prisma.lead.update({
          where: { id },
          data: { phoneEnrichmentStatus: 'running', phoneEnrichmentNote: null },
        })
        await client.workflow.start(enrichPhoneWorkflow, {
          taskQueue: 'myQueue',
          // One per lead: a repeat request joins the run already in progress.
          workflowId: `enrich-phone-${id}`,
          workflowIdConflictPolicy: 'USE_EXISTING',
          args: [{ id, firstName, lastName, email, jobTitle, companyWebsite }],
        })
        startedCount++
      } catch (error) {
        console.error(`Could not start phone enrichment for lead ${id}:`, error)
        await prisma.lead.updateMany({ where: { id }, data: { phoneEnrichmentStatus: 'failed' } })
        errors.push({ leadId: id, leadName: `${firstName} ${lastName}`.trim(), error: 'Could not start' })
      }
    }

    res.json({ success: true, startedCount, skippedCount: leads.length - withoutPhone.length, errors })
  } catch (error) {
    console.error('Error starting phone enrichment:', error)
    res.status(500).json({ error: 'Failed to start phone enrichment' })
  }
})

app.post('/leads/verify-emails', async (req: Request, res: Response) => {
  if (!req.body || typeof req.body !== 'object') {
    return res.status(400).json({ error: 'Request body is required and must be valid JSON' })
  }

  const { leadIds } = req.body as { leadIds?: number[] }

  if (!Array.isArray(leadIds) || leadIds.length === 0) {
    return res.status(400).json({ error: 'leadIds must be a non-empty array' })
  }

  try {
    const leads = await prisma.lead.findMany({
      where: { id: { in: leadIds.map((id) => Number(id)) } },
    })

    if (leads.length === 0) {
      return res.status(404).json({ error: 'No leads found with the provided IDs' })
    }

    const client = await getTemporalClient()

    const results: Array<{ leadId: number; emailVerified: boolean }> = []
    const errors: Array<{ leadId: number; leadName: string; error: string }> = []

    // In parallel, so one slow lead does not hold up the others.
    await Promise.all(
      leads.map(async (lead) => {
        try {
          const isVerified = await client.workflow.execute(verifyEmailWorkflow, {
            taskQueue: 'myQueue',
            // One running verification per lead: a repeat request waits on the same run.
            workflowId: `verify-email-${lead.id}`,
            workflowIdConflictPolicy: 'USE_EXISTING',
            // Upper bound even if no worker is picking up tasks.
            workflowExecutionTimeout: '2 minutes',
            args: [lead.email],
          })

          await prisma.lead.update({
            where: { id: lead.id },
            data: { emailVerified: isVerified },
          })

          results.push({ leadId: lead.id, emailVerified: isVerified })
        } catch (error) {
          console.error(`Email verification failed for lead ${lead.id}:`, error)
          errors.push({
            leadId: lead.id,
            leadName: `${lead.firstName} ${lead.lastName}`.trim(),
            error: 'Verification did not complete. Please try again.',
          })
        }
      })
    )

    const verifiedCount = results.length

    res.json({ success: true, verifiedCount, results, errors })
  } catch (error) {
    console.error('Error verifying emails:', error)
    res.status(500).json({ error: 'Failed to verify emails' })
  }
})

app.listen(4000, () => {
  console.log('Express server is running on port 4000')
})

runTemporalWorker().catch((err) => {
  console.error(err)
  process.exit(1)
})
