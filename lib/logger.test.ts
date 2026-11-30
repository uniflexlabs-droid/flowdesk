import { afterEach, describe, expect, it, vi } from "vitest"

import { formatLogLine, logger } from "@/lib/logger"

afterEach(() => {
  vi.restoreAllMocks()
})

describe("logger", () => {
  it("writes one JSON line with time, level, event and request ID", () => {
    const line = formatLogLine("info", "invoice_issued", { requestId: "req-1", invoiceId: "inv-9" }, new Date("2026-11-30T10:00:00Z"))
    expect(line).not.toContain("\n")
    expect(JSON.parse(line)).toEqual({
      ts: "2026-11-30T10:00:00.000Z",
      level: "info",
      event: "invoice_issued",
      requestId: "req-1",
      invoiceId: "inv-9",
    })
  })

  it("writes a null request ID when there is none", () => {
    expect(JSON.parse(formatLogLine("warn", "x")).requestId).toBeNull()
  })

  it("scrubs personal data from field values and drops personal keys", () => {
    const parsed = JSON.parse(
      formatLogLine("error", "send_failed", {
        requestId: "req-2",
        detail: "Could not reach owner@studio.in or +91 98765 43210 about 27AAPFU0939F1ZV",
        email: "owner@studio.in",
        workspaceId: "4b1f2a3e-1111-4222-8333-944455556666",
      }),
    )
    expect(parsed.detail).not.toMatch(/owner@studio\.in|98765|27AAPFU0939F1ZV/)
    expect(parsed.email).toBe("[redacted]")
    // IDs are kept: they are what we debug with.
    expect(parsed.workspaceId).toBe("4b1f2a3e-1111-4222-8333-944455556666")
  })

  it("never lets a field overwrite the line's own keys", () => {
    const parsed = JSON.parse(formatLogLine("warn", "real_event", { event: "fake", level: "info", ts: "then" }))
    expect(parsed).toMatchObject({ event: "real_event", level: "warn" })
    expect(parsed.ts).not.toBe("then")
  })

  it("serialises bigint paise", () => {
    expect(JSON.parse(formatLogLine("info", "payment_recorded", { invoiceCount: 3n })).invoiceCount).toBe("3")
  })

  it("routes each level to the matching console method", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {})
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    logger.info("a")
    logger.warn("b")
    logger.error("c")
    expect(JSON.parse(String(info.mock.calls[0]?.[0])).event).toBe("a")
    expect(JSON.parse(String(warn.mock.calls[0]?.[0])).event).toBe("b")
    expect(JSON.parse(String(error.mock.calls[0]?.[0])).event).toBe("c")
  })
})
