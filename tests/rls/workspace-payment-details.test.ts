import { afterAll, beforeAll, describe, expect, it } from "vitest"

import type { Database } from "@/lib/database.types"

import { adminClient, cleanup, createTestUser, createTestWorkspace, type TestClient } from "../fixtures/factories"
import { ACTOR_NAMES, actors, clientOf, expectRead, expectWriteDenied, type Actors } from "./helpers"

// U12c (docs/specs/U12c-payments-documents-portal.md): workspace_payment_details
// is Owner and Admin only (Q-10, ST-01, U12-AC-03 database half). Every change
// is audited by field name, never by value.

const CHECK = "23514"

let a: Actors

beforeAll(async () => {
  a = await actors()
}, 60_000)

afterAll(async () => {
  await cleanup()
}, 60_000)

type PaymentUpdate = Database["public"]["Tables"]["workspace_payment_details"]["Update"]

const update = (client: TestClient, set: PaymentUpdate, workspaceId = a.workspaceId) =>
  client.from("workspace_payment_details").update(set).eq("workspace_id", workspaceId).select("workspace_id")

async function paymentRow(workspaceId: string) {
  const { data, error } = await adminClient()
    .from("workspace_payment_details")
    .select("*")
    .eq("workspace_id", workspaceId)
    .single()
  if (error) throw new Error(`Could not read payment details: ${error.code}`)
  return data
}

async function paymentAudits(workspaceId: string) {
  const { data, error } = await adminClient()
    .from("audit_log")
    .select("actor_id, entity_type, entity_id, summary")
    .eq("workspace_id", workspaceId)
    .eq("action", "payment_details_updated")
    .order("created_at")
  if (error) throw new Error(`Could not read the audit log: ${error.code}`)
  return data
}

const BANK = {
  bank_account_name: "Pixel Works LLP",
  bank_account_number: "50100123456789",
  bank_ifsc: "HDFC0001234",
  bank_name: "HDFC Bank",
}

describe("workspace_payment_details rows and policies", () => {
  it("is made with every new workspace, empty, showing both on invoices", async () => {
    const owner = await createTestUser("pay-new")
    const workspaceId = await createTestWorkspace(owner)
    expect(await paymentRow(workspaceId)).toMatchObject({
      upi_id: null,
      bank_account_number: null,
      show_upi_on_invoices: true,
      show_bank_on_invoices: true,
    })
  })

  it("lets only the Owner and Admins read it (Q-10)", async () => {
    const expected = { anon: "denied", outsider: 0, owner: 1, admin: 1, member: 0, client: 0 } as const
    for (const name of ACTOR_NAMES) {
      await expectRead(clientOf(a, name), "workspace_payment_details", { workspace_id: a.workspaceId }, expected[name])
    }
  })

  it("lets Owner and Admin update it; a Member, a client, an outsider and anon change nothing", async () => {
    for (const client of [a.owner.client, a.admin.client]) {
      const { data, error } = await update(client, { upi_id: "pixel@okaxis", upi_payee_name: "Pixel Works" })
      expect(error).toBeNull()
      expect(data).toHaveLength(1)
    }
    for (const name of ["member", "client", "outsider", "anon"] as const) {
      await expectWriteDenied(clientOf(a, name), "workspace_payment_details", {
        op: "update",
        set: { upi_id: "thief@okaxis", upi_payee_name: "Thief" },
        match: { workspace_id: a.workspaceId },
      })
    }
    expect((await paymentRow(a.workspaceId)).upi_id).toBe("pixel@okaxis")
  })

  it("can't be inserted, deleted, moved, or read in another workspace", async () => {
    await expectWriteDenied(a.owner.client, "workspace_payment_details", {
      op: "insert",
      row: { workspace_id: a.otherWorkspaceId },
    })
    await expectWriteDenied(a.owner.client, "workspace_payment_details", {
      op: "delete",
      match: { workspace_id: a.workspaceId },
    })
    await expectWriteDenied(a.owner.client, "workspace_payment_details", {
      op: "update",
      set: { workspace_id: a.otherWorkspaceId },
      match: { workspace_id: a.workspaceId },
    })
    await expectRead(a.owner.client, "workspace_payment_details", { workspace_id: a.otherWorkspaceId }, 0)
    expect(await paymentRow(a.workspaceId)).toBeTruthy()
  })
})

describe("payment details checks", () => {
  it("takes a full bank account and refuses half of one", async () => {
    expect((await update(a.owner.client, BANK)).error).toBeNull()
    expect((await update(a.owner.client, { bank_branch: "Andheri East" })).error).toBeNull()
    expect((await update(a.owner.client, { bank_ifsc: null })).error?.code).toBe(CHECK)
    expect(
      (await update(a.owner.client, {
        bank_account_name: null,
        bank_account_number: null,
        bank_ifsc: null,
        bank_name: null,
        bank_branch: null,
      })).error,
    ).toBeNull()
  })

  it("refuses a bad account number, IFSC or UPI ID, and a UPI ID without a payee", async () => {
    expect((await update(a.owner.client, { ...BANK, bank_account_number: "12345" })).error?.code).toBe(CHECK)
    expect((await update(a.owner.client, { ...BANK, bank_account_number: "5010012345678A" })).error?.code).toBe(CHECK)
    expect((await update(a.owner.client, { ...BANK, bank_ifsc: "HDFC1001234" })).error?.code).toBe(CHECK)
    expect((await update(a.owner.client, { upi_id: "Pixel@OKAXIS", upi_payee_name: "Pixel" })).error?.code).toBe(CHECK)
    expect((await update(a.owner.client, { upi_id: "pixel@okaxis", upi_payee_name: null })).error?.code).toBe(CHECK)
  })
})

describe("payment details audit", () => {
  it("records which fields changed and who changed them, never the values", async () => {
    const before = (await paymentAudits(a.workspaceId)).length
    expect((await update(a.admin.client, { ...BANK, show_bank_on_invoices: false })).error).toBeNull()

    const audits = await paymentAudits(a.workspaceId)
    expect(audits).toHaveLength(before + 1)
    const entry = audits.at(-1)
    expect(entry).toMatchObject({
      actor_id: a.admin.userId,
      entity_type: "workspace",
      entity_id: a.workspaceId,
      summary: {
        fields: expect.arrayContaining(["bank_account_number", "bank_ifsc", "show_bank_on_invoices"]),
      },
    })
    expect(JSON.stringify(entry)).not.toContain(BANK.bank_account_number)
    expect(JSON.stringify(entry)).not.toContain(BANK.bank_ifsc)
  })

  it("records nothing when nothing changed", async () => {
    const before = (await paymentAudits(a.workspaceId)).length
    expect((await update(a.owner.client, { show_bank_on_invoices: false })).error).toBeNull()
    expect(await paymentAudits(a.workspaceId)).toHaveLength(before)
  })
})
