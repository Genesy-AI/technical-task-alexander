/**
 * Fields that can be used in message templates. Add new lead fields here;
 * the backend list is in backend/src/utils/messageGenerator.ts.
 */
export const LEAD_FIELDS = [
  { key: 'firstName', label: 'First name', group: 'Person' },
  { key: 'lastName', label: 'Last name', group: 'Person' },
  { key: 'jobTitle', label: 'Job title', group: 'Person' },
  { key: 'countryCode', label: 'Country', group: 'Person' },
  { key: 'companyName', label: 'Company', group: 'Company' },
  { key: 'companyWebsite', label: 'Company website', group: 'Company' },
  { key: 'yearsAtCompany', label: 'Years at company', group: 'Company' },
  { key: 'email', label: 'Email', group: 'Contact' },
  { key: 'phoneNumber', label: 'Phone number', group: 'Contact' },
  { key: 'linkedinUrl', label: 'LinkedIn URL', group: 'Contact' },
] as const
