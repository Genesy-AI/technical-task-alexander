// Keep in sync with the copy in the other package.

/** Whole number of years from 0 to 80, or undefined. */
export const normalizeYears = (value: string): number | undefined => {
  const trimmed = value.trim()
  if (!/^\d+$/.test(trimmed)) return undefined
  const years = Number(trimmed)
  return years <= 80 ? years : undefined
}

/** Full https URL on linkedin.com, or undefined. */
export const normalizeLinkedinUrl = (value: string): string | undefined => {
  const trimmed = value.trim()
  if (!trimmed) return undefined
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
    const isLinkedin = url.hostname === 'linkedin.com' || url.hostname.endsWith('.linkedin.com')
    if (!isLinkedin || url.pathname === '/') return undefined
    url.protocol = 'https:'
    return url.toString()
  } catch {
    return undefined
  }
}

/** Bare domain such as "example.com", or undefined. */
export const normalizeWebsite = (value: string): string | undefined => {
  const trimmed = value.trim()
  if (!trimmed || /\s/.test(trimmed)) return undefined
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
    if (url.username || !/\.[a-z]{2,}$/i.test(url.hostname)) return undefined
    return url.hostname.replace(/^www\./, '')
  } catch {
    return undefined
  }
}
