import "server-only"

import { cron } from "inngest"

import { createAdminClient } from "@/lib/admin"
import { track } from "@/lib/analytics"
import { siteUrl } from "@/lib/auth/site-url"
import { sendEmail } from "@/lib/email"
import { logger } from "@/lib/logger"

import { inngest } from "./client"

// EN-02 (mvp-plan U10, U10-AC-03): every day, trials that have ended without a
// paid subscription move to the fallback plan (Free), and each Owner is told.
// The move happens in one database call (lapse_expired_trials: atomic, skips
// rows another run holds, never moves a workspace twice). Each Owner is then
// told in its own step, so a failed email retries without re-running the move.
// The secret-key client is allowed in jobs (mvp-plan §2.6).

export type LapsedTrial = {
  workspaceId: string
  ownerUserId: string | null
  movedToPlanKey: string
  planName: string
}

export async function lapseExpiredTrials(now: Date = new Date()): Promise<LapsedTrial[]> {
  const { data, error } = await createAdminClient().rpc("lapse_expired_trials", { p_now: now.toISOString() })
  if (error) throw new Error(`lapse_expired_trials failed: ${error.code ?? error.message}`)
  return data.map((row) => ({
    workspaceId: row.workspace_id,
    ownerUserId: row.owner_user_id,
    movedToPlanKey: row.moved_to_plan_key,
    planName: row.plan_name,
  }))
}

/** Emails the Owner and records trial_ended. Idempotent per workspace through the email key. */
export async function notifyTrialEnded(lapsed: LapsedTrial): Promise<void> {
  const admin = createAdminClient()
  const workspace = await admin
    .from("workspaces")
    .select("name, handle")
    .eq("id", lapsed.workspaceId)
    .maybeSingle()
  if (workspace.error) throw new Error(`Could not read workspace: ${workspace.error.code}`)
  if (!workspace.data) return // Deleted since the move; nobody to tell.

  if (lapsed.ownerUserId) {
    const owner = await admin.auth.admin.getUserById(lapsed.ownerUserId)
    if (owner.error) throw new Error(`Could not read the Owner: ${owner.error.code ?? owner.error.message}`)
    const to = owner.data.user.email
    if (to) {
      await sendEmail({
        template: "trial-ended",
        props: {
          workspaceName: workspace.data.name,
          planName: lapsed.planName,
          workspaceUrl: siteUrl(`/w/${workspace.data.handle}`),
        },
        to,
        idempotencyKey: `trial-ended:${lapsed.workspaceId}`,
      })
    } else {
      logger.warn("trials.owner_without_email", { workspaceId: lapsed.workspaceId })
    }
  } else {
    logger.warn("trials.workspace_without_owner", { workspaceId: lapsed.workspaceId })
  }

  await track("trial_ended", { workspaceId: lapsed.workspaceId, moved_to: lapsed.movedToPlanKey })
}

export const lapseTrialsJob = inngest.createFunction(
  { id: "trials-lapse", triggers: [cron("TZ=Asia/Kolkata 0 2 * * *")] },
  async ({ step }) => {
    const lapsed = await step.run("lapse", () => lapseExpiredTrials())
    for (const row of lapsed) {
      await step.run(`notify-${row.workspaceId}`, () => notifyTrialEnded(row))
    }
    logger.info("trials.lapsed", { count: lapsed.length })
    return { lapsed: lapsed.length }
  },
)
