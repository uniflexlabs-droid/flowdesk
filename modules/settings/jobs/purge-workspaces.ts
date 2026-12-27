import "server-only"

import { cron } from "inngest"

import { createAdminClient } from "@/lib/admin"
import { inngest } from "@/lib/jobs/client"
import { logger } from "@/lib/logger"

import { BRANDING_BUCKET } from "../domain/branding"

// U12-AC-05: every day, workspaces deleted more than 30 days ago are purged.
// The database call deletes the rows (every workspace_id row cascades) and
// reserves the handles, in one transaction per run (purge_deleted_workspaces).
// Each workspace's files are then removed in their own step, so a failed
// Storage call retries without re-running the purge. Later units that add a
// bucket add it to WORKSPACE_FOLDERS. The secret-key client is allowed in
// jobs (mvp-plan §2.6); every call names the workspace.

/** Folders each workspace owns, by bucket: `<workspace_id>/<folder>/<file>`. */
const WORKSPACE_FOLDERS: readonly { bucket: string; folder: string }[] = [
  { bucket: BRANDING_BUCKET, folder: "branding" },
]

const PAGE = 100

export async function purgeDeletedWorkspaces(now: Date = new Date()): Promise<string[]> {
  const { data, error } = await createAdminClient().rpc("purge_deleted_workspaces", { p_now: now.toISOString() })
  if (error) throw new Error(`purge_deleted_workspaces failed: ${error.code ?? error.message}`)
  return data.map((row) => row.workspace_id)
}

/** Removes a purged workspace's files. A missing folder is fine. Returns how many went. */
export async function removeWorkspaceFiles(workspaceId: string): Promise<number> {
  const storage = createAdminClient().storage
  let removed = 0
  for (const { bucket, folder } of WORKSPACE_FOLDERS) {
    const prefix = `${workspaceId}/${folder}`
    for (;;) {
      const listed = await storage.from(bucket).list(prefix, { limit: PAGE })
      if (listed.error) throw new Error(`Could not list ${bucket}/${prefix}: ${listed.error.message}`)
      const paths = listed.data.filter((item) => item.id !== null).map((item) => `${prefix}/${item.name}`)
      if (paths.length === 0) break
      const gone = await storage.from(bucket).remove(paths)
      if (gone.error) throw new Error(`Could not remove files in ${bucket}/${prefix}: ${gone.error.message}`)
      removed += paths.length
      if (paths.length < PAGE) break
    }
  }
  return removed
}

export const purgeWorkspacesJob = inngest.createFunction(
  { id: "workspaces-purge", triggers: [cron("TZ=Asia/Kolkata 30 3 * * *")] },
  async ({ step }) => {
    const purged = await step.run("purge", () => purgeDeletedWorkspaces())
    let files = 0
    for (const workspaceId of purged) {
      files += await step.run(`files-${workspaceId}`, () => removeWorkspaceFiles(workspaceId))
    }
    logger.info("workspaces.purged", { count: purged.length, files })
    return { purged: purged.length, files }
  },
)
