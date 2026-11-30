import { appError, type AppError, type ErrorCode } from "@/lib/errors"
import { logger } from "@/lib/logger"

// Every use case and server action returns a Result (mvp-plan §2.9).
// Expected failures are returned with err(); unexpected ones are thrown, caught
// at the boundary and turned into INTERNAL with toInternal(). Never swallow.

export type Result<T> = { ok: true; data: T } | { ok: false; error: AppError }

export function ok<T>(data: T): Result<T>
export function ok(): Result<void>
export function ok<T>(data?: T): Result<T | undefined> {
  return { ok: true, data }
}

export function err(error: AppError): { ok: false; error: AppError }
export function err(
  code: ErrorCode,
  requestId: string,
  options?: { message?: string; fieldErrors?: Record<string, string[]> },
): { ok: false; error: AppError }
export function err(
  errorOrCode: AppError | ErrorCode,
  requestId?: string,
  options?: { message?: string; fieldErrors?: Record<string, string[]> },
): { ok: false; error: AppError } {
  if (typeof errorOrCode === "string") {
    return { ok: false, error: appError(errorOrCode, requestId ?? "", options) }
  }
  return { ok: false, error: errorOrCode }
}

/**
 * Logs an unexpected error with its request ID and returns INTERNAL.
 * `context` names where it happened (e.g. "invoices.issue").
 */
export function toInternal(error: unknown, requestId: string, context: string): { ok: false; error: AppError } {
  const e = error instanceof Error ? error : undefined
  logger.error("unexpected_error", {
    requestId,
    context,
    errorName: e?.name ?? typeof error,
    errorMessage: e?.message ?? String(error),
    stack: e?.stack,
  })
  return err("INTERNAL", requestId)
}
