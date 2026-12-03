import "server-only"

import { cron } from "inngest"

import { createAdminClient } from "@/lib/admin"
import { logger } from "@/lib/logger"

import { inngest } from "./client"

// Daily sweep of expired rate-limit windows (follow-up F-01 from U04). The
// longest window rate_limit_hit accepts is 86400 seconds, so a row whose window
// started more than a day ago can never count again. The secret-key client is
// allowed in jobs (mvp-plan §2.6); rate_limits has no workspace_id (§3.1).

const MAX_WINDOW_MS = 86_400_000

export async function sweepRateLimits(now: Date = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - MAX_WINDOW_MS).toISOString()
  const { data, error } = await createAdminClient().from("rate_limits").delete().lt("window_start", cutoff).select("key")
  if (error) throw new Error(`rate_limits sweep failed: ${error.code ?? error.message}`)
  return data.length
}

export const sweepRateLimitsJob = inngest.createFunction(
  { id: "rate-limits-sweep", triggers: [cron("TZ=Asia/Kolkata 0 3 * * *")] },
  async ({ step }) => {
    const deleted = await step.run("delete-expired", () => sweepRateLimits())
    logger.info("rate_limits.swept", { deleted })
    return { deleted }
  },
)
