import { describe, expect, it } from "vitest"

import {
  MESSAGES,
  code,
  email,
  fieldErrorsFrom,
  fullName,
  newPassword,
  signUpSchema,
  updatePasswordSchema,
  workspaceKind,
  workspaceName,
} from "./schemas"

const firstMessage = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues[0]?.message

describe("email", () => {
  it("trims and lowercases", () => {
    expect(email.parse("  Priya@Studio.IN ")).toBe("priya@studio.in")
  })
  it.each([
    [undefined, MESSAGES.emailRequired],
    ["", MESSAGES.emailRequired],
    ["   ", MESSAGES.emailRequired],
    ["priya", MESSAGES.emailInvalid],
    ["priya@", MESSAGES.emailInvalid],
    [`${"a".repeat(250)}@x.in`, MESSAGES.emailTooLong],
  ])("rejects %j", (value, message) => {
    expect(firstMessage(email.safeParse(value))).toBe(message)
  })
})

describe("newPassword", () => {
  it.each(["abcdefg1", "पासवर्ड1234", `a1${"x".repeat(70)}`])("accepts %j", (value) => {
    expect(newPassword.safeParse(value).success).toBe(true)
  })
  it.each([
    ["", MESSAGES.passwordRequired],
    ["abc1", MESSAGES.passwordWeak],
    ["abcdefgh", MESSAGES.passwordWeak],
    ["12345678", MESSAGES.passwordWeak],
    [`a1${"x".repeat(71)}`, MESSAGES.passwordTooLong],
  ])("rejects %j", (value, message) => {
    expect(firstMessage(newPassword.safeParse(value))).toBe(message)
  })
})

describe("names and kind", () => {
  it("trims the full name and enforces 2 to 80 characters", () => {
    expect(fullName.parse("  Ira Mehta ")).toBe("Ira Mehta")
    expect(firstMessage(fullName.safeParse(" "))).toBe(MESSAGES.nameRequired)
    expect(firstMessage(fullName.safeParse("I"))).toBe(MESSAGES.nameLength)
    expect(fullName.safeParse("x".repeat(81)).success).toBe(false)
  })
  it("enforces 2 to 80 characters for the workspace", () => {
    expect(workspaceName.parse(" Meraki Studio ")).toBe("Meraki Studio")
    expect(workspaceName.safeParse("M").success).toBe(false)
    expect(workspaceName.safeParse("x".repeat(81)).success).toBe(false)
  })
  it("allows only business or freelancer", () => {
    expect(workspaceKind.safeParse("business").success).toBe(true)
    expect(workspaceKind.safeParse("freelancer").success).toBe(true)
    expect(firstMessage(workspaceKind.safeParse("client"))).toBe(MESSAGES.kindRequired)
  })
})

describe("code", () => {
  it.each(["123456", " 004521 "])("accepts %j", (value) => {
    expect(code.safeParse(value).success).toBe(true)
  })
  it.each(["12345", "1234567", "12a456", ""])("rejects %j", (value) => {
    expect(firstMessage(code.safeParse(value))).toBe(MESSAGES.codeInvalid)
  })
})

describe("form schemas", () => {
  it("reports mismatched passwords on confirmPassword", () => {
    const result = updatePasswordSchema.safeParse({
      password: "abcdefg1",
      confirmPassword: "abcdefg2",
    })
    expect(result.success).toBe(false)
    expect(fieldErrorsFrom(result.error!)).toEqual({ confirmPassword: MESSAGES.passwordsDiffer })
  })

  it("collects the first error per field for sign-up", () => {
    const result = signUpSchema.safeParse({ email: "nope", password: "short" })
    expect(result.success).toBe(false)
    expect(fieldErrorsFrom(result.error!)).toEqual({
      email: MESSAGES.emailInvalid,
      password: MESSAGES.passwordWeak,
    })
  })

  it("takes email and password only at sign-up and drops anything else", () => {
    const result = signUpSchema.safeParse({
      email: " Priya@Meraki.in ",
      password: "abcdefg1",
      kind: "business",
      fullName: "Priya",
      workspaceName: "Meraki Studio",
      role: "owner",
    })
    expect(result.success).toBe(true)
    expect(result.data).toEqual({ email: "priya@meraki.in", password: "abcdefg1" })
  })
})
