import type { SupabaseClient } from "@supabase/supabase-js"
import { describe, expect, it, vi } from "vitest"

import type { Database } from "@/lib/database.types"

import { SETUP_ITEMS, type SetupItem } from "../domain/setup-checklist"
import { businessDetailsDone, paymentDetailsDone } from "@/modules/settings/server"

import { SETUP_CHECKS, loadSetupChecklist, type SetupCheck } from "./load-setup-checklist"

vi.mock("server-only", () => ({}))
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

  it("checks Add business details through the settings module (U12b)", () => {
    expect(SETUP_CHECKS["business-details"]).toBe(businessDetailsDone)
  })

  it("checks Add payment details through the settings module (U12c)", () => {
    expect(SETUP_CHECKS["payment-details"]).toBe(paymentDetailsDone)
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

  it("shows a Freelancer workspace business and payment details today, done when the checks say so (U12b, U12c)", async () => {
    const businessCheck = vi.fn<SetupCheck>(async () => false)
    const paymentCheck = vi.fn<SetupCheck>(async () => true)
    const result = await loadSetupChecklist({
      ...base,
      role: "owner",
      kind: "freelancer",
      checks: { "business-details": businessCheck, "payment-details": paymentCheck },
    })
    expect(businessCheck).toHaveBeenCalledWith({ supabase, workspaceId: "ws-1" })
    expect(paymentCheck).toHaveBeenCalledWith({ supabase, workspaceId: "ws-1" })
    expect(result.ok && result.data).toMatchObject({ total: 2, doneCount: 1, complete: false })
    expect(result.ok && result.data.items.map((item) => item.id)).toEqual(["business-details", "payment-details"])
  })

  it("marks Invite your team done once someone else is on the team or invited (U11b)", async () => {
    const counts = (otherStaff: number, openInvites: number) => {
      const head = (count: number) => {
        const query = {
          select: () => query,
          eq: () => query,
          in: () => query,
          then: (resolve: (value: { count: number; error: null }) => unknown) => resolve({ count, error: null }),
        }
        return query
      }
      return {
        from: (table: string) => head(table === "workspace_members" ? otherStaff : openInvites),
      } as unknown as SupabaseClient<Database>
    }
    const check = SETUP_CHECKS["invite-team"]!
    await expect(check({ supabase: counts(0, 0), workspaceId: "ws-1" })).resolves.toBe(false)
    await expect(check({ supabase: counts(0, 1), workspaceId: "ws-1" })).resolves.toBe(true)
    await expect(check({ supabase: counts(2, 0), workspaceId: "ws-1" })).resolves.toBe(true)
  })
})
