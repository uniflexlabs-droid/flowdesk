import { InngestTestEngine } from "@inngest/test"
import { afterAll, describe, expect, it, vi } from "vitest"

import { adminClient, cleanup, createTestUser, createTestWorkspace, forgetWorkspace } from "@/tests/fixtures/factories"

// U12-AC-05 against DEV: the daily job purges a workspace whose 30 days are
// up, with its branding files, and leaves one that isn't due.

vi.mock("server-only", () => ({}))

const { purgeWorkspacesJob, removeWorkspaceFiles } = await import("./purge-workspaces")

const DAY_MS = 24 * 60 * 60 * 1000
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

afterAll(async () => {
  await cleanup()
}, 60_000)

async function deleteAsOwner(label: string) {
  const owner = await createTestUser(label)
  const ws = await createTestWorkspace(owner)
  const name = (await adminClient().from("workspaces").select("name").eq("id", ws).single()).data!.name
  const { error } = await owner.client.rpc("delete_workspace", { p_workspace_id: ws, p_confirm_name: name })
  if (error) throw new Error(`delete_workspace failed: ${error.code}`)
  return ws
}

const files = async (ws: string) => {
  const { data, error } = await adminClient().storage.from("branding").list(`${ws}/branding`)
  if (error) throw new Error(error.message)
  return data.map((item) => item.name)
}

describe("workspaces-purge job", () => {
  it("purges a due workspace and its files; leaves one deleted today", async () => {
    const due = await deleteAsOwner("purge-due")
    const later = await deleteAsOwner("purge-later")

    const upload = await adminClient()
      .storage.from("branding")
      .upload(`${due}/branding/logo.png`, PNG, { contentType: "image/png" })
    expect(upload.error).toBeNull()
    expect(await files(due)).toEqual(["logo.png"])

    // Backdated, so only this one is due without touching other runs' deletes.
    await adminClient()
      .from("workspaces")
      .update({ deleted_at: new Date(Date.now() - 31 * DAY_MS).toISOString(), purge_after: new Date(Date.now() - DAY_MS).toISOString() })
      .eq("id", due)

    const run = await new InngestTestEngine({ function: purgeWorkspacesJob }).execute()
    expect(run.error).toBeUndefined()
    expect((run.result as { purged: number }).purged).toBeGreaterThanOrEqual(1)
    forgetWorkspace(due)

    const rows = await adminClient().from("workspaces").select("id").in("id", [due, later])
    expect(rows.data?.map((row) => row.id)).toEqual([later])
    expect(await files(due)).toEqual([])
  }, 90_000)

  it("treats a workspace without files as done", async () => {
    expect(await removeWorkspaceFiles(crypto.randomUUID())).toBe(0)
  })
})
