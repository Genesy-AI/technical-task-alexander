const emailKey = (email: string) => email.trim().toLowerCase()

/** Drops leads whose email is already saved or appears earlier in the list, ignoring case. */
export function dedupeByEmail<T extends { email: string }>(leads: T[], existingEmails: string[]): T[] {
  const seen = new Set(existingEmails.map(emailKey))

  return leads.filter((lead) => {
    const key = emailKey(lead.email)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
