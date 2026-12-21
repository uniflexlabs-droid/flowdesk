import type { SupabaseClient } from "@supabase/supabase-js"
import { describe, expect, it, vi } from "vitest"

import type { Database } from "@/lib/database.types"

vi.mock("server-only", () => ({}))

const readSettingsRow = vi.fn()
vi.mock("../data/settings", () => ({ readSettingsRow: (...args: unknown[]) => readSettingsRow(...args) }))

const { businessDetailsDone } = await import("./business-details-done")

const supabase = {} as SupabaseClient<Database>
const ctx = { supabase, workspaceId: "ws-1" }

const row = {
  legal_name: "Acme Studio LLP",
  address_line1: "12 MG Road",
  city: "Bengaluru",
  state_code: "29",
  pin_code: "560001",
  gst_registered: false,
  gstin: null,
}

describe("businessDetailsDone (Add business details, U12b)", () => {
  it("is done when the details are complete", async () => {
    readSettingsRow.mockResolvedValueOnce({ data: row, error: null })
    await expect(businessDetailsDone(ctx)).resolves.toBe(true)
    expect(readSettingsRow).toHaveBeenCalledWith(supabase, "ws-1")
  })

  it("isn't done while something is missing, or registered without a GSTIN", async () => {
    readSettingsRow.mockResolvedValueOnce({ data: { ...row, city: null }, error: null })
    await expect(businessDetailsDone(ctx)).resolves.toBe(false)
    readSettingsRow.mockResolvedValueOnce({ data: { ...row, gst_registered: true }, error: null })
    await expect(businessDetailsDone(ctx)).resolves.toBe(false)
  })

  it("isn't done without a row, and throws on a read error", async () => {
    readSettingsRow.mockResolvedValueOnce({ data: null, error: null })
    await expect(businessDetailsDone(ctx)).resolves.toBe(false)
    readSettingsRow.mockResolvedValueOnce({ data: null, error: { code: "XX000" } })
    await expect(businessDetailsDone(ctx)).rejects.toThrow("Settings read failed")
  })
})
