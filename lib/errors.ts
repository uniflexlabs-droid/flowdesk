// The one error shape every use case and server action returns (mvp-plan §2.9).
// `message` is always safe to show the user; details go to the log, keyed by
// the request ID.

export const ERROR_CODES = [
  "VALIDATION",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "LIMIT_REACHED",
  "RATE_LIMITED",
  "EXTERNAL",
  "INTERNAL",
] as const

export type ErrorCode = (typeof ERROR_CODES)[number]

export type AppError = {
  code: ErrorCode
  /** Safe to show the user. */
  message: string
  fieldErrors?: Record<string, string[]>
  requestId: string
}

/** Default copy per code (§2.9, UI column). Use cases may pass a more specific message. */
export const DEFAULT_MESSAGES: Record<ErrorCode, string> = {
  VALIDATION: "Some details aren't valid. Check them and try again.",
  UNAUTHENTICATED: "Your session ended. Sign in again to continue.",
  FORBIDDEN: "You don't have access to do that.",
  // Same copy whether the record is missing or hidden: never reveal that it exists.
  NOT_FOUND: "We couldn't find that.",
  CONFLICT: "This changed since you opened it. Reload and try again.",
  LIMIT_REACHED: "You've reached your plan's limit.",
  RATE_LIMITED: "Try again in a minute.",
  EXTERNAL: "Saved, but we couldn't send it. Try again.",
  INTERNAL: "Something went wrong on our side. Try again.",
}

export function appError(
  code: ErrorCode,
  requestId: string,
  options: { message?: string; fieldErrors?: Record<string, string[]> } = {},
): AppError {
  const error: AppError = { code, message: options.message ?? DEFAULT_MESSAGES[code], requestId }
  if (options.fieldErrors) error.fieldErrors = options.fieldErrors
  return error
}

export function isAppError(value: unknown): value is AppError {
  if (!value || typeof value !== "object") return false
  const candidate = value as Partial<AppError>
  return (
    typeof candidate.code === "string" &&
    (ERROR_CODES as readonly string[]).includes(candidate.code) &&
    typeof candidate.message === "string" &&
    typeof candidate.requestId === "string"
  )
}
