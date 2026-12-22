/** Mailbox providers whose domain says nothing about where someone works. */
const PERSONAL_DOMAIN =
  /^((gmail|googlemail|icloud|aol|msn|protonmail|mail)\.com|(me|mac)\.com|(proton|pm)\.me|(yahoo|hotmail|outlook|live|gmx|yandex)\.[a-z]{2,3}(\.[a-z]{2})?)$/

/**
 * The website to search by: the lead's own if set, otherwise the domain of a business email.
 * Assumes that in real data the email is usually a work address.
 */
export function companyWebsiteFor(lead: { email: string; companyWebsite: string | null }): string | null {
  if (lead.companyWebsite) return lead.companyWebsite

  const domain = lead.email.split('@')[1]?.trim().toLowerCase()
  return domain && !PERSONAL_DOMAIN.test(domain) ? domain : null
}
