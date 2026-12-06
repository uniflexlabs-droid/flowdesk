// Open-redirect guard for every `next` value.
// Accepts only same-origin relative paths: must start with a single "/", must
// not be protocol-relative ("//host") or a backslash trick ("/\host"), and must
// not point back into /auth (which would loop or re-run a token flow).

const PROBE_ORIGIN = "http://flowdesk.invalid"

export function safeNext(value: unknown, fallback?: string): string
export function safeNext(value: unknown, fallback: null): string | null
export function safeNext(value: unknown, fallback: string | null = "/dashboard"): string | null {
  if (typeof value !== "string") return fallback
  const raw = value.trim()

  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback
  // Backslashes and control characters are normalised differently by browsers.
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return fallback

  let url: URL
  try {
    url = new URL(raw, PROBE_ORIGIN)
  } catch {
    return fallback
  }
  // Catches anything the URL parser resolves to another host.
  if (url.origin !== PROBE_ORIGIN) return fallback

  const path = url.pathname
  if (path === "/auth" || path.startsWith("/auth/")) return fallback

  return `${path}${url.search}${url.hash}`
}
