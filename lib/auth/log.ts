import "server-only"

import { createHash } from "node:crypto"

import { logger } from "@/lib/logger"

// Server-side auth logging. Logs the error code, status and a short hash of the
// email only. Never pass passwords, codes, tokens or raw emails in `extra`.

type Loggable = { code?: unknown; status?: unknown; name?: unknown } | null | undefined

export function hashEmail(email: string | undefined | null): string | undefined {
  if (!email) return undefined
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex").slice(0, 12)
}

export function logAuthIssue(context: string, error: unknown, email?: string | null) {
  const e = (error && typeof error === "object" ? error : undefined) as Loggable
  logger.warn("auth_issue", {
    context,
    code: e?.code ?? null,
    status: e?.status ?? null,
    errorName: e?.name ?? (error === undefined ? null : typeof error),
    emailHash: hashEmail(email) ?? null,
  })
}
