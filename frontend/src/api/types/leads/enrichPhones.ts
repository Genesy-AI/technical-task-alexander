export type LeadsEnrichPhonesInput = {
  leadIds: number[]
}

export type LeadsEnrichPhonesOutput = {
  success: boolean
  startedCount: number
  /** Leads that already had a phone number. */
  skippedCount: number
  errors: Array<{ leadId: number; leadName: string; error: string }>
}
