// Removes personal and financial data before anything leaves for Sentry
// (mvp-plan §2.10): emails, phone numbers, GSTINs, PANs and rupee amounts.
// IDs (UUIDs, request IDs) are kept, because they are what we debug with.
// Pure, so it is unit-tested without Sentry.

const REDACTED = "[redacted]"

// Not touching letters, digits or hyphens on either side, so UUIDs stay whole.
const edge = (pattern: string) => new RegExp(`(?<![\\w-])${pattern}(?![\\w-])`, "gi")

const PATTERNS: RegExp[] = [
  /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gi, // email
  edge("\\d{2}[a-z]{5}\\d{4}[a-z][a-z\\d]z[a-z\\d]"), // GSTIN, before PAN (a GSTIN contains one)
  edge("[a-z]{5}\\d{4}[a-z]"), // PAN
  /(?:₹|\bRs\.?|\bINR)\s?\d[\d,]*(?:\.\d+)?/gi, // rupee amount
  edge("(?:\\+?91[\\s-]?)?[6-9]\\d{4}[\\s-]?\\d{5}"), // Indian mobile
]

export function scrubText(text: string): string {
  return PATTERNS.reduce((value, pattern) => value.replace(pattern, REDACTED), text)
}

// Keys whose values are dropped outright, whatever they contain.
const DROP_KEYS = new Set(["data", "cookies", "cookie", "authorization", "body", "email", "name", "phone", "ip_address"])

function scrubValue(value: unknown, depth: number): unknown {
  if (typeof value === "string") return scrubText(value)
  if (depth > 8 || value === null || typeof value !== "object") return value
  if (Array.isArray(value)) return value.map((item) => scrubValue(item, depth + 1))
  const out: Record<string, unknown> = {}
  for (const [key, inner] of Object.entries(value)) {
    out[key] = DROP_KEYS.has(key.toLowerCase()) ? REDACTED : scrubValue(inner, depth + 1)
  }
  return out
}

type WithUser = { user?: { id?: unknown } & Record<string, unknown> }

/** Scrubs a Sentry event or breadcrumb. The user keeps only their ID. */
export function scrubEvent<T extends object>(event: T): T {
  const scrubbed = scrubValue(event, 0) as T & WithUser
  const user = (event as T & WithUser).user
  if (user) scrubbed.user = user.id === undefined ? {} : { id: user.id }
  return scrubbed
}
