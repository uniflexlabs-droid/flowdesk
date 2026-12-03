import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

const { createResendSender } = await import("@/lib/email/resend")

const email = {
  to: "asha@example.com",
  subject: "Hello",
  html: "<p>Hello</p>",
  text: "Hello",
  replyTo: "studio@example.com",
  idempotencyKey: "invoice:9f1c/issued",
}

const send = vi.fn()
const client = { emails: { send } } as never

afterEach(() => {
  send.mockReset()
  vi.restoreAllMocks()
})

describe("Resend adapter", () => {
  it("sends with the idempotency key and returns Resend's id", async () => {
    send.mockResolvedValue({ data: { id: "re_123" }, error: null })
    const sender = createResendSender({ apiKey: "re_key", from: "FlowDesk <notify@example.com>" }, client)
    const result = await sender.send(email)
    expect(result).toEqual({ ok: true, data: { id: "re_123" } })
    expect(send).toHaveBeenCalledWith(
      {
        from: "FlowDesk <notify@example.com>",
        to: "asha@example.com",
        subject: "Hello",
        html: "<p>Hello</p>",
        text: "Hello",
        replyTo: "studio@example.com",
      },
      { idempotencyKey: "invoice:9f1c/issued" },
    )
  })

  it("maps a Resend error to EXTERNAL and logs no address", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {})
    send.mockResolvedValue({ data: null, error: { name: "rate_limit_exceeded", message: "slow down" } })
    const result = await createResendSender({ apiKey: "re_key", from: "a <n@example.com>" }, client).send(email, {
      requestId: "run_1",
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe("EXTERNAL")
    const logged = log.mock.calls.flat().join(" ")
    expect(logged).toContain("rate_limit_exceeded")
    expect(logged).not.toContain("asha@example.com")
  })

  it("refuses to send without a key or sender, as EXTERNAL", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const result = await createResendSender({ apiKey: undefined, from: undefined }, client).send(email)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe("EXTERNAL")
    expect(send).not.toHaveBeenCalled()
  })
})
