import { describe, expect, it } from "vitest"

import { googleEmailMatches, initials, isOwnAvatarPath, signInMethodsFrom } from "./account"

const USER = "0b8f4c5e-1d2a-4f3b-9c8d-7e6f5a4b3c2d"

describe("isOwnAvatarPath", () => {
  it("takes a photo in the person's own folder", () => {
    expect(isOwnAvatarPath(`${USER}/a1b2-c3.png`, USER)).toBe(true)
    expect(isOwnAvatarPath(`${USER}/photo.jpg`, USER)).toBe(true)
    expect(isOwnAvatarPath(`${USER}/photo.webp`, USER)).toBe(true)
  })

  it("refuses another folder, a nested path, another type and traversal", () => {
    expect(isOwnAvatarPath(`11111111-1111-4111-8111-111111111111/a.png`, USER)).toBe(false)
    expect(isOwnAvatarPath(`${USER}/x/a.png`, USER)).toBe(false)
    expect(isOwnAvatarPath(`${USER}/a.svg`, USER)).toBe(false)
    expect(isOwnAvatarPath(`${USER}/../a.png`, USER)).toBe(false)
  })
})

describe("signInMethodsFrom", () => {
  it("reads Google's email and identity, and the count", () => {
    const methods = signInMethodsFrom(
      [
        { provider: "email", identity_id: "e1", identity_data: { email: "asha@studio.in" } },
        { provider: "google", identity_id: "g1", identity_data: { email: "asha@studio.in" } },
      ],
    )
    expect(methods).toEqual({ googleEmail: "asha@studio.in", googleIdentityId: "g1", identityCount: 2 })
  })

  it("has no Google without a Google identity", () => {
    expect(signInMethodsFrom([{ provider: "email", identity_id: "e1" }])).toEqual({
      googleEmail: null,
      googleIdentityId: null,
      identityCount: 1,
    })
  })
})

describe("googleEmailMatches (PG-01 §3: one email, one account)", () => {
  it("matches the same address in any case", () => {
    expect(googleEmailMatches("asha@studio.in", "Asha@Studio.in")).toBe(true)
  })

  it("refuses another address or a missing one", () => {
    expect(googleEmailMatches("asha@studio.in", "asha@gmail.com")).toBe(false)
    expect(googleEmailMatches(null, "asha@studio.in")).toBe(false)
    expect(googleEmailMatches("asha@studio.in", null)).toBe(false)
  })
})

describe("initials", () => {
  it("uses the first and last names", () => {
    expect(initials("Asha Rao")).toBe("AR")
    expect(initials("asha  k  rao")).toBe("AR")
    expect(initials("Asha")).toBe("A")
  })

  it("falls back to the email, then a question mark", () => {
    expect(initials(null, "zoya@studio.in")).toBe("Z")
    expect(initials("  ", null)).toBe("?")
  })
})
