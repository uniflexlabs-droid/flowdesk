import { scrubEvent } from "./scrub"

// Shared Sentry options for the server, edge and browser runtimes (mvp-plan §2.10).
// No DSN means Sentry is off. No personal data, no tracing, no replay yet.
export function sentryOptions(dsn: string | undefined) {
  return {
    dsn,
    enabled: Boolean(dsn),
    environment: process.env.NODE_ENV,
    sendDefaultPii: false,
    beforeSend: <T extends object>(event: T) => scrubEvent(event),
    beforeBreadcrumb: <T extends object>(breadcrumb: T) => scrubEvent(breadcrumb),
  }
}
