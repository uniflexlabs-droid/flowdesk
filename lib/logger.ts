import { scrubEvent } from "@/lib/observability/scrub"

// Structured JSON logs (mvp-plan §2.10): one line per event, with the request
// ID. Log IDs, not personal data; every value still passes through the same
// scrubber as Sentry, so a stray email, phone, GSTIN or amount never lands.

export type LogLevel = "debug" | "info" | "warn" | "error"

export type LogFields = { requestId?: string } & Record<string, unknown>

const WRITERS: Record<LogLevel, (line: string) => void> = {
  debug: (line) => console.debug(line),
  info: (line) => console.info(line),
  warn: (line) => console.warn(line),
  error: (line) => console.error(line),
}

/** Builds the JSON line. Exported for tests. */
export function formatLogLine(level: LogLevel, event: string, fields: LogFields = {}, now = new Date()): string {
  // ts, level and event are the line's own; a field can't overwrite them.
  const { requestId, ...rest } = fields
  for (const key of ["ts", "level", "event"]) delete rest[key]
  const scrubbed = scrubEvent(rest)
  return JSON.stringify({ ts: now.toISOString(), level, event, requestId: requestId ?? null, ...scrubbed }, (_key, value) =>
    typeof value === "bigint" ? value.toString() : value,
  )
}

function write(level: LogLevel, event: string, fields?: LogFields) {
  if (level === "debug" && process.env.NODE_ENV === "production") return
  WRITERS[level](formatLogLine(level, event, fields))
}

export const logger = {
  debug: (event: string, fields?: LogFields) => write("debug", event, fields),
  info: (event: string, fields?: LogFields) => write("info", event, fields),
  warn: (event: string, fields?: LogFields) => write("warn", event, fields),
  error: (event: string, fields?: LogFields) => write("error", event, fields),
}
