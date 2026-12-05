import { describe, expect, it } from "vitest"

import { EnvError, parsePublicEnv, parseServerEnv } from "./env"

const valid = {
  NEXT_PUBLIC_SUPABASE_URL: "https://abcd.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_secretish",
}

function errorOf(fn: () => unknown): EnvError {
  try {
    fn()
  } catch (error) {
    if (error instanceof EnvError) return error
    throw error
  }
  throw new Error("expected an EnvError")
}

describe("parsePublicEnv", () => {
  it("parses a valid environment with defaults", () => {
    expect(parsePublicEnv(valid, "development")).toEqual({
      ...valid,
      NEXT_PUBLIC_SITE_URL: undefined,
      NEXT_PUBLIC_GOOGLE_AUTH_ENABLED: false,
      NEXT_PUBLIC_SENTRY_DSN: undefined,
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: undefined,
    })
  })

  it("keeps Turnstile off when the site key is empty", () => {
    expect(parsePublicEnv({ ...valid, NEXT_PUBLIC_TURNSTILE_SITE_KEY: " " }, "development").NEXT_PUBLIC_TURNSTILE_SITE_KEY).toBeUndefined()
    expect(parsePublicEnv({ ...valid, NEXT_PUBLIC_TURNSTILE_SITE_KEY: "0x4AAA" }, "development").NEXT_PUBLIC_TURNSTILE_SITE_KEY).toBe("0x4AAA")
  })

  it("reads the Google flag", () => {
    expect(parsePublicEnv({ ...valid, NEXT_PUBLIC_GOOGLE_AUTH_ENABLED: "true" }, "development").NEXT_PUBLIC_GOOGLE_AUTH_ENABLED).toBe(true)
  })

  it.each(["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"] as const)("names %s when it is missing", (name) => {
    const source: Record<string, string | undefined> = { ...valid }
    delete source[name]
    const error = errorOf(() => parsePublicEnv(source, "development"))
    expect(error.variables).toEqual([name])
    expect(error.message).toContain(`${name} is missing`)
  })

  it("treats a blank value as missing", () => {
    const error = errorOf(() => parsePublicEnv({ ...valid, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "  " }, "development"))
    expect(error.message).toContain("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing")
  })

  it("lists every problem at once and never prints a value", () => {
    const error = errorOf(() =>
      parsePublicEnv({ NEXT_PUBLIC_SUPABASE_URL: "not a url", NEXT_PUBLIC_SENTRY_DSN: "also-bad" }, "development"),
    )
    expect(error.variables.sort()).toEqual(
      ["NEXT_PUBLIC_SENTRY_DSN", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "NEXT_PUBLIC_SUPABASE_URL"].sort(),
    )
    expect(error.message).toContain("NEXT_PUBLIC_SUPABASE_URL is invalid")
    expect(error.message).not.toContain("not a url")
    expect(error.message).not.toContain("also-bad")
  })

  it("requires the site URL in production", () => {
    const error = errorOf(() => parsePublicEnv(valid, "production"))
    expect(error.variables).toEqual(["NEXT_PUBLIC_SITE_URL"])
    expect(parsePublicEnv({ ...valid, NEXT_PUBLIC_SITE_URL: "https://app.flowdesk.in" }, "production").NEXT_PUBLIC_SITE_URL).toBe(
      "https://app.flowdesk.in",
    )
  })
})

describe("parseServerEnv", () => {
  it("accepts no Sentry DSN and rejects a bad one by name", () => {
    expect(parseServerEnv({})).toEqual({ SENTRY_DSN: undefined, STYLEGUIDE_ENABLED: false })
    const error = errorOf(() => parseServerEnv({ SENTRY_DSN: "nope" }))
    expect(error.message).toBe("Missing or invalid environment variables:\n  - SENTRY_DSN is invalid")
  })

  it("reads STYLEGUIDE_ENABLED as a boolean and rejects other values by name", () => {
    expect(parseServerEnv({ STYLEGUIDE_ENABLED: "true" }).STYLEGUIDE_ENABLED).toBe(true)
    expect(parseServerEnv({ STYLEGUIDE_ENABLED: "" }).STYLEGUIDE_ENABLED).toBe(false)
    const error = errorOf(() => parseServerEnv({ STYLEGUIDE_ENABLED: "yes" }))
    expect(error.message).toContain("STYLEGUIDE_ENABLED is invalid")
    expect(error.message).not.toContain("yes")
  })

  it("reads the U05 job and email variables, all optional", () => {
    const env = parseServerEnv({
      INNGEST_EVENT_KEY: "evt",
      INNGEST_SIGNING_KEY: "signkey-prod-x",
      EMAIL_TRANSPORT: "resend",
      RESEND_API_KEY: "re_x",
      EMAIL_FROM: "FlowDesk <notify@example.com>",
    })
    expect(env).toMatchObject({ EMAIL_TRANSPORT: "resend", EMAIL_FROM: "FlowDesk <notify@example.com>" })
    expect(parseServerEnv({ EMAIL_TRANSPORT: "" }).EMAIL_TRANSPORT).toBeUndefined()
    const error = errorOf(() => parseServerEnv({ EMAIL_TRANSPORT: "smtp" }))
    expect(error.message).toContain("EMAIL_TRANSPORT is invalid")
    expect(error.message).not.toContain("smtp")
  })
})
