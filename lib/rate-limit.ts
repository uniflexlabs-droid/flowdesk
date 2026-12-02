import "server-only"

import { createHash } from "node:crypto"

import { createAdminClient } from "@/lib/admin"
import { err, ok, type Result } from "@/lib/result"

// Postgres-backed fixed-window rate limiter (mvp-plan §2.10, U04). A trusted
// flow named by U04, so it uses the secret-key client: limits apply before
// anyone is signed in. The table has no workspace_id (recorded exception), and
// no raw email or IP reaches the database: the key is a SHA-256 of
// "<name>:<subject>".

export type RateLimitOptions = {
  /** Window length, 1 to 86400 seconds. */
  windowSeconds: number
  /** Hits allowed per window, at least 1. */
  maxHits: number
}

// Limit names are code constants such as "auth_reset" or "invite_send".
const NAME_RE = /^[a-z][a-z0-9_]*$/

export function rateLimitKey(name: string, subject: string): string {
  return createHash("sha256").update(`${name}:${subject}`).digest("hex")
}

/**
 * Records one hit for `subject` (an email, IP or token, normalised by the
 * caller) under the limit `name`. Returns RATE_LIMITED once the window is full.
 * Throws on a database failure; the caller's boundary turns it into INTERNAL.
 */
export async function rateLimit(
  name: string,
  subject: string,
  { windowSeconds, maxHits }: RateLimitOptions,
  requestId: string,
): Promise<Result<void>> {
  if (!NAME_RE.test(name)) throw new Error(`Rate limit name "${name}" must be snake_case`)
  if (!Number.isInteger(windowSeconds) || windowSeconds < 1 || windowSeconds > 86_400) {
    throw new Error(`Rate limit "${name}": windowSeconds must be an integer from 1 to 86400`)
  }
  if (!Number.isInteger(maxHits) || maxHits < 1) {
    throw new Error(`Rate limit "${name}": maxHits must be an integer of at least 1`)
  }

  const { data, error } = await createAdminClient().rpc("rate_limit_hit", {
    p_key: rateLimitKey(name, subject),
    p_window_seconds: windowSeconds,
    p_max_hits: maxHits,
  })
  if (error) throw new Error(`rate_limit_hit failed for "${name}": ${error.code} ${error.message}`)

  return data === true ? ok() : err("RATE_LIMITED", requestId)
}
