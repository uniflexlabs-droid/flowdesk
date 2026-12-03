import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

const env = vi.hoisted(() => ({ value: {} as Record<string, unknown> }))
vi.mock("@/lib/env", () => ({ serverEnv: () => env.value }))

const { getEmailSender, resolveTransport, senderWithName } = await import("@/lib/email")

describe("resolveTransport", () => {
  it("captures outside production and sends through Resend in production", () => {
    expect(resolveTransport(undefined, "development")).toBe("capture")
    expect(resolveTransport(undefined, "test")).toBe("capture")
    expect(resolveTransport(undefined, "production")).toBe("resend")
  })

  it("follows EMAIL_TRANSPORT when set", () => {
    expect(resolveTransport("capture", "production")).toBe("capture")
    expect(resolveTransport("resend", "development")).toBe("resend")
  })
})

describe("getEmailSender", () => {
  it("picks the adapter from the environment", () => {
    env.value = {}
    expect(getEmailSender().transport).toBe("capture")
    env.value = { EMAIL_TRANSPORT: "resend", RESEND_API_KEY: "re_key", EMAIL_FROM: "FlowDesk <n@example.com>" }
    expect(getEmailSender().transport).toBe("resend")
  })
})

describe("senderWithName", () => {
  it("puts the studio's name on the configured address", () => {
    expect(senderWithName("FlowDesk <notify@example.com>", "Meraki Studio")).toBe('"Meraki Studio" <notify@example.com>')
    expect(senderWithName("notify@example.com", "Meraki")).toBe('"Meraki" <notify@example.com>')
  })

  it("strips characters that could break the header", () => {
    expect(senderWithName("a <n@example.com>", 'Evil"\r\nBcc: x<y>')).toBe('"EvilBcc: xy" <n@example.com>')
  })

  it("keeps the default without a name or sender", () => {
    expect(senderWithName("a <n@example.com>", undefined)).toBe("a <n@example.com>")
    expect(senderWithName(undefined, "Meraki")).toBeUndefined()
  })
})
