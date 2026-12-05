import "server-only"

import { PostHog } from "posthog-node"

import { serverEnv } from "@/lib/env"
import { logger } from "@/lib/logger"

// Server-side business events (mvp-plan §2.10). IDs only: users and workspaces
// are identified by ID, never by email, name or phone. Event names are
// object_action in snake_case ("invoice_issued"). Off without POSTHOG_KEY, the
// same way Sentry is off without a DSN. Analytics never breaks a business
// action: send failures are logged, not thrown.
//
// In development and tests a bad event name or a property that looks like an
// email or phone number throws, so the mistake is caught before it ships. In
// production the event is dropped and logged instead.

export type TrackValue = string | number | boolean | null | undefined

/**
 * Workspace events carry workspaceId (and userId when someone acted). Account
 * events before any workspace exists, such as account_created, carry userId
 * only and have no workspace group.
 */
export type TrackProps = (
  | { workspaceId: string; userId?: string }
  | { workspaceId?: undefined; userId: string }
) & { requestId?: string } & Record<string, TrackValue>

export type CaptureClient = Pick<PostHog, "captureImmediate" | "flush">

const EVENT_NAME_RE = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/
const EMAIL_RE = /[^\s@]+@[^\s@]+\.[^\s@]+/
// 10 digits starting 6–9, with optional +91 / 0 and separators.
const PHONE_RE = /(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/
const PERSONAL_KEY_RE = /e-?mail|phone|mobile|^name$|full_?name|first_?name|last_?name|address|gstin|^pan$/i

export class AnalyticsPropertyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "AnalyticsPropertyError"
  }
}

/** Returns the reason the event may not be sent, or null if it is fine. */
export function checkEvent(event: string, props: Record<string, TrackValue>): string | null {
  if (!EVENT_NAME_RE.test(event)) return `Event "${event}" must be object_action in snake_case`
  for (const [key, value] of Object.entries(props)) {
    if (PERSONAL_KEY_RE.test(key)) return `Property "${key}" looks like personal data`
    if (typeof value === "string" && (EMAIL_RE.test(value) || PHONE_RE.test(value))) {
      return `Property "${key}" looks like an email or phone number`
    }
  }
  return null
}

export function createTracker(options: { client: CaptureClient | null; strict: boolean }) {
  const { client, strict } = options

  async function track(event: string, props: TrackProps): Promise<void> {
    const reason = checkEvent(event, props)
    if (reason) {
      if (strict) throw new AnalyticsPropertyError(reason)
      logger.warn("analytics_event_dropped", { requestId: props.requestId, analyticsEvent: event, reason })
      return
    }
    if (!client) return

    const { workspaceId, userId, requestId, ...rest } = props
    try {
      await client.captureImmediate({
        distinctId: userId ?? `workspace:${workspaceId}`,
        event,
        ...(workspaceId ? { groups: { workspace: workspaceId } } : {}),
        properties: {
          ...rest,
          ...(workspaceId ? { workspace_id: workspaceId } : {}),
          $process_person_profile: Boolean(userId),
        },
      })
    } catch (error) {
      logger.warn("analytics_send_failed", {
        requestId,
        analyticsEvent: event,
        errorName: error instanceof Error ? error.name : typeof error,
      })
    }
  }

  async function flush(): Promise<void> {
    await client?.flush()
  }

  return { track, flush }
}

let defaultTracker: ReturnType<typeof createTracker> | undefined

function tracker() {
  if (!defaultTracker) {
    const { POSTHOG_KEY, POSTHOG_HOST } = serverEnv()
    const client = POSTHOG_KEY ? new PostHog(POSTHOG_KEY, { host: POSTHOG_HOST, flushAt: 1 }) : null
    defaultTracker = createTracker({ client, strict: process.env.NODE_ENV !== "production" })
  }
  return defaultTracker
}

/** track("invoice_issued", { workspaceId, userId, invoiceId }) */
export function track(event: string, props: TrackProps): Promise<void> {
  return tracker().track(event, props)
}

/** Sends anything queued. Jobs call it before they finish. */
export function flush(): Promise<void> {
  return tracker().flush()
}
