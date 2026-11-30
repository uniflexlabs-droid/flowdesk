// Request IDs (mvp-plan §2.10). proxy.ts sets one on every request it handles;
// server code reads it with getRequestId() from lib/request-id.server.ts.
// Pure, so it runs in the proxy, on the server and in tests.

export const REQUEST_ID_HEADER = "x-request-id"

// An incoming ID is kept only if it is short and harmless (from a load balancer
// or a retry); anything else is replaced, so it can't inject into log lines.
const SAFE_ID = /^[A-Za-z0-9_-]{8,64}$/

export function newRequestId(): string {
  return crypto.randomUUID()
}

export function isValidRequestId(value: string | null | undefined): value is string {
  return typeof value === "string" && SAFE_ID.test(value)
}

/** Keeps a valid incoming ID, otherwise creates one. */
export function resolveRequestId(incoming: string | null | undefined): string {
  return isValidRequestId(incoming) ? incoming : newRequestId()
}
