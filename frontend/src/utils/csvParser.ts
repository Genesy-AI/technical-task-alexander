import Papa from 'papaparse'
import { normalizeLinkedinUrl, normalizeWebsite, normalizeYears } from './contactFields'
import { normalizeCountryCode } from './countryCode'

export interface CsvLead {
  firstName: string
  lastName: string
  email: string
  jobTitle?: string
  countryCode?: string
  /** Raw value from the file when it was not a known code; the lead is imported without a country. */
  invalidCountryCode?: string
  companyName?: string
  phoneNumber?: string
  yearsAtCompany?: number
  linkedinUrl?: string
  companyWebsite?: string
  invalidWebsite?: string
  /** True when yearsAtCompany was filled from a yearsInRole column. */
  yearsFromRole?: boolean
  invalidYears?: string
  invalidLinkedinUrl?: string
  isValid: boolean
  /** Row of an earlier lead with the same email; this one will not be imported. */
  duplicateOfRow?: number
  errors: string[]
  rowIndex: number
}

export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

export const parseCsv = (content: string): CsvLead[] => {
  if (!content?.trim()) {
    throw new Error('CSV content cannot be empty')
  }

  const parseResult = Papa.parse<Record<string, string>>(content, {
    header: true,
    skipEmptyLines: true,
    transform: (value) => value.trim(),
    transformHeader: (header) => header.trim().toLowerCase(),
    quoteChar: '"',
  })

  if (parseResult.errors.length > 0) {
    const criticalErrors = parseResult.errors.filter(
      (error) => error.type === 'Delimiter' || error.type === 'Quotes' || error.type === 'FieldMismatch'
    )
    if (criticalErrors.length > 0) {
      throw new Error(`CSV parsing failed: ${criticalErrors[0].message}`)
    }
  }

  if (!parseResult.data || parseResult.data.length === 0) {
    throw new Error('CSV file appears to be empty or contains no valid data')
  }

  const data: CsvLead[] = []

  parseResult.data.forEach((row, index) => {
    if (Object.values(row).every((value) => !value)) return

    const lead: Partial<CsvLead> = { rowIndex: index + 2 }
    let yearsAtCompany = ''
    let yearsInRole = ''

    Object.entries(row).forEach(([header, value]) => {
      const normalizedHeader = header.toLowerCase().replace(/[^a-z]/g, '')
      const trimmedValue = value?.trim() || ''

      switch (normalizedHeader) {
        case 'firstname':
          lead.firstName = trimmedValue
          break
        case 'lastname':
          lead.lastName = trimmedValue
          break
        case 'email':
          lead.email = trimmedValue
          break
        case 'jobtitle':
          lead.jobTitle = trimmedValue || undefined
          break
        case 'countrycode':
          lead.countryCode = normalizeCountryCode(trimmedValue)
          lead.invalidCountryCode = trimmedValue && !lead.countryCode ? trimmedValue : undefined
          break
        case 'companyname':
          lead.companyName = trimmedValue || undefined
          break
        case 'companywebsite':
        case 'website':
          lead.companyWebsite = normalizeWebsite(trimmedValue)
          lead.invalidWebsite = trimmedValue && !lead.companyWebsite ? trimmedValue : undefined
          break
        case 'phonenumber':
        case 'phone':
          lead.phoneNumber = trimmedValue || undefined
          break
        case 'yearsatcompany':
          yearsAtCompany = trimmedValue
          break
        case 'yearsinrole':
          yearsInRole = trimmedValue
          break
        case 'linkedin':
        case 'linkedinurl':
        case 'linkedinprofileurl':
          lead.linkedinUrl = normalizeLinkedinUrl(trimmedValue)
          lead.invalidLinkedinUrl = trimmedValue && !lead.linkedinUrl ? trimmedValue : undefined
          break
      }
    })

    const years = yearsAtCompany || yearsInRole
    if (years) {
      lead.yearsAtCompany = normalizeYears(years)
      if (lead.yearsAtCompany === undefined) lead.invalidYears = years
      else if (!yearsAtCompany) lead.yearsFromRole = true
    }

    const errors: string[] = []
    if (!lead.firstName?.trim()) {
      errors.push('First name is required')
    }
    if (!lead.lastName?.trim()) {
      errors.push('Last name is required')
    }
    if (!lead.email?.trim()) {
      errors.push('Email is required')
    } else if (!isValidEmail(lead.email)) {
      errors.push('Invalid email format')
    }

    data.push({
      ...lead,
      firstName: lead.firstName || '',
      lastName: lead.lastName || '',
      email: lead.email || '',
      isValid: errors.length === 0,
      errors,
    } as CsvLead)
  })

  const firstRowByEmail = new Map<string, number>()
  for (const lead of data) {
    if (!lead.isValid) continue
    const key = lead.email.toLowerCase()
    const firstRow = firstRowByEmail.get(key)
    if (firstRow === undefined) firstRowByEmail.set(key, lead.rowIndex)
    else lead.duplicateOfRow = firstRow
  }

  return data
}
