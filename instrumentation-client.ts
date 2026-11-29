import * as Sentry from "@sentry/nextjs"

import { publicEnv } from "@/lib/env"
import { sentryOptions } from "@/lib/observability/sentry"

Sentry.init(sentryOptions(publicEnv().NEXT_PUBLIC_SENTRY_DSN))

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart
