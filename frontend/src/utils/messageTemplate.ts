import { LEAD_FIELDS } from './leadFields'

// Mirrors backend/src/utils/messageGenerator.ts so the preview matches what gets generated.

export type TemplateLead = Partial<Record<(typeof LEAD_FIELDS)[number]['key'], string | number | null>>

const FIELD_KEYS: string[] = LEAD_FIELDS.map((field) => field.key)

export const hasValue = (lead: TemplateLead, key: string) => {
  const value = lead[key as keyof TemplateLead]
  return value !== null && value !== undefined && value !== ''
}

export const fieldLabel = (key: string) => LEAD_FIELDS.find((field) => field.key === key)?.label ?? key

export function renderTemplate(template: string, lead: TemplateLead) {
  const used = [...new Set([...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1]))]
  const unknown = used.filter((key) => !FIELD_KEYS.includes(key))
  const missing = used.filter((key) => FIELD_KEYS.includes(key) && !hasValue(lead, key))
  const message = template.replace(/\{(\w+)\}/g, (placeholder, key) =>
    FIELD_KEYS.includes(key) && hasValue(lead, key) ? String(lead[key as keyof TemplateLead]) : placeholder
  )

  return { message, unknown, missing }
}

/** What generating would do across the selected leads. */
export function summarizeTemplate(template: string, leads: TemplateLead[]) {
  const results = leads.map((lead) => renderTemplate(template, lead))
  const missingCounts = new Map<string, number>()
  results.forEach((result) =>
    result.missing.forEach((key) => missingCounts.set(key, (missingCounts.get(key) ?? 0) + 1))
  )

  return {
    unknown: renderTemplate(template, {}).unknown,
    skippedCount: results.filter((result) => result.missing.length > 0 || result.unknown.length > 0).length,
    missingCounts: [...missingCounts],
  }
}
