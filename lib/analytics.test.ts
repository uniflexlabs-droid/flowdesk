import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

const { AnalyticsPropertyError, checkEvent, createTracker } = await import("@/lib/analytics")

const IDS = { workspaceId: "ws-1", userId: "user-1" }

function fakeClient() {
  return { captureImmediate: vi.fn(async () => {}), flush: vi.fn(async () => {}) }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("checkEvent", () => {
  it.each(["invoice_issued", "payment_recorded", "task_time_logged", "u03_checked"])("accepts the name %s", (name) => {
    expect(checkEvent(name, {})).toBeNull()
  })

  it.each(["InvoiceIssued", "invoice", "invoice-issued", "invoice issued", "_issued", "invoice_"])(
    "rejects the name %s",
    (name) => {
      expect(checkEvent(name, {})).toMatch(/object_action/)
    },
  )

  it.each([
    [{ clientEmail: "x" }],
    [{ phone: "x" }],
    [{ mobile: "x" }],
    [{ name: "x" }],
    [{ gstin: "x" }],
    [{ note: "owner@studio.in" }],
    [{ note: "+91 98765 43210" }],
    [{ note: "call 9876543210" }],
  ])("rejects personal data %o", (props) => {
    expect(checkEvent("invoice_issued", props)).toMatch(/personal data|email or phone/)
  })

  it("allows IDs, counts and amounts", () => {
    expect(
      checkEvent("invoice_issued", {
        invoiceId: "8d6c1c1e-3b0a-4b8e-9d55-1f2a3b4c5d6e",
        lineCount: 3,
        totalPaise: 12345650,
        hasGst: true,
      }),
    ).toBeNull()
  })
})

describe("createTracker", () => {
  it("sends IDs only, with the workspace as a group", async () => {
    const client = fakeClient()
    const { track } = createTracker({ client, strict: true })
    await track("invoice_issued", { ...IDS, requestId: "req-1", invoiceId: "inv-1", lineCount: 2 })

    expect(client.captureImmediate).toHaveBeenCalledWith({
      distinctId: "user-1",
      event: "invoice_issued",
      groups: { workspace: "ws-1" },
      properties: { invoiceId: "inv-1", lineCount: 2, workspace_id: "ws-1", $process_person_profile: true },
    })
  })

  it("uses the workspace as the actor when no user acted (jobs)", async () => {
    const client = fakeClient()
    await createTracker({ client, strict: true }).track("reminder_sent", { workspaceId: "ws-1" })
    expect(client.captureImmediate).toHaveBeenCalledWith(
      expect.objectContaining({
        distinctId: "workspace:ws-1",
        properties: expect.objectContaining({ $process_person_profile: false }),
      }),
    )
  })

  it("sends account events with the user only, no workspace group", async () => {
    const client = fakeClient()
    await createTracker({ client, strict: true }).track("account_created", { userId: "user-1", method: "password" })
    expect(client.captureImmediate).toHaveBeenCalledWith({
      distinctId: "user-1",
      event: "account_created",
      properties: { method: "password", $process_person_profile: true },
    })
  })

  it("is a no-op without a client (no POSTHOG_KEY)", async () => {
    await expect(createTracker({ client: null, strict: true }).track("invoice_issued", IDS)).resolves.toBeUndefined()
  })

  it("throws in development and tests on personal data, even without a client", async () => {
    const client = fakeClient()
    await expect(createTracker({ client, strict: true }).track("invoice_issued", { ...IDS, to: "a@b.in" })).rejects.toThrow(
      AnalyticsPropertyError,
    )
    await expect(createTracker({ client: null, strict: true }).track("InvoiceIssued", IDS)).rejects.toThrow(
      AnalyticsPropertyError,
    )
    expect(client.captureImmediate).not.toHaveBeenCalled()
  })

  it("drops and logs the event in production instead of throwing", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    const client = fakeClient()
    await createTracker({ client, strict: false }).track("invoice_issued", { ...IDS, to: "a@b.in" })
    expect(client.captureImmediate).not.toHaveBeenCalled()
    expect(JSON.parse(String(warn.mock.calls[0]?.[0])).event).toBe("analytics_event_dropped")
  })

  it("never fails the business action when sending fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    const client = fakeClient()
    client.captureImmediate.mockRejectedValueOnce(new Error("network"))
    await expect(createTracker({ client, strict: true }).track("invoice_issued", IDS)).resolves.toBeUndefined()
    expect(JSON.parse(String(warn.mock.calls[0]?.[0])).event).toBe("analytics_send_failed")
  })

  it("flushes", async () => {
    const client = fakeClient()
    await createTracker({ client, strict: true }).flush()
    expect(client.flush).toHaveBeenCalled()
  })
})
