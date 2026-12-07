import type { SupabaseClient } from "@supabase/supabase-js"
import { describe, expect, it, vi } from "vitest"

import type { Database } from "@/lib/database.types"

import { SETUP_ITEMS, type SetupItem } from "../domain/setup-checklist"
import { SETUP_CHECKS, loadSetupChecklist, type SetupCheck } from "./load-setup-checklist"

vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() } }))

const supabase = {} as SupabaseClient<Database>
const built: SetupItem[] = SETUP_ITEMS.map((item) => ({ ...item, available: true }))
const base = { supabase, workspaceId: "ws-1", requestId: "req-1" }

describe("loadSetupChecklist", () => {
  it("has a done check for every available item", () => {
    for (const item of SETUP_ITEMS.filter((i) => i.available)) {
      expect(SETUP_CHECKS[item.id], item.id).toBeTypeOf("function")
    }
  })

  it("runs only the visible items' checks, with the workspace, and marks done what exists", async () => {
    const clientCheck = vi.fn<SetupCheck>(async () => true)
    const inviteCheck = vi.fn<SetupCheck>(async () => true)
    const result = await loadSetupChecklist({
      ...base,
      role: "owner",
      kind: "freelancer",
      items: built.filter((item) => item.id === "first-client" || item.id === "invite-team"),
      checks: { "first-client": clientCheck, "invite-team": inviteCheck },
    })
    expect(result.ok && result.data).toMatchObject({ total: 1, doneCount: 1, complete: true })
    expect(clientCheck).toHaveBeenCalledWith({ supabase, workspaceId: "ws-1" })
    expect(inviteCheck).not.toHaveBeenCalled()
  })

  it("runs no checks for a Member", async () => {
    const check = vi.fn<SetupCheck>(async () => true)
    const result = await loadSetupChecklist({
      ...base,
      role: "member",
      kind: "business",
      items: built,
      checks: { "first-client": check },
    })
    expect(result.ok && result.data.total).toBe(0)
    expect(check).not.toHaveBeenCalled()
  })

  it("returns an internal error when a check fails or is missing", async () => {
    const failing = await loadSetupChecklist({
      ...base,
      role: "owner",
      kind: "business",
      items: built.filter((item) => item.id === "first-client"),
      checks: { "first-client": async () => Promise.reject(new Error("boom")) },
    })
    expect(failing).toMatchObject({ ok: false, error: { code: "INTERNAL", requestId: "req-1" } })

    const missing = await loadSetupChecklist({
      ...base,
      role: "owner",
      kind: "business",
      items: built.filter((item) => item.id === "first-client"),
      checks: {},
    })
    expect(missing.ok).toBe(false)
  })

  it("is empty today for a new workspace (U09b decision 1)", async () => {
    const result = await loadSetupChecklist({ ...base, role: "owner", kind: "business" })
    expect(result.ok && result.data).toMatchObject({ total: 0, items: [] })
  })
})
