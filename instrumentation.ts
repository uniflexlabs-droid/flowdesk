import * as Sentry from "@sentry/nextjs"

import { assertEnv, publicEnv, serverEnv } from "@/lib/env"
import { sentryOptions } from "@/lib/observability/sentry"

// Runs once per server instance, before any request (Next instrumentation).
export function register() {
  // Refuse to serve with a missing or invalid variable; the error names it.
  assertEnv()
  Sentry.init(sentryOptions(serverEnv().SENTRY_DSN ?? publicEnv().NEXT_PUBLIC_SENTRY_DSN))
}

export const onRequestError = Sentry.captureRequestError
