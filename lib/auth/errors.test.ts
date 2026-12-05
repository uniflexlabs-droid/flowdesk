import { describe, expect, it } from "vitest"

import { AUTH_COPY, mapAuthError } from "./errors"

const err = (code: string, status = 400, extra: object = {}) =>
  Object.assign(new Error("raw supabase text"), { code, status, name: "AuthApiError", ...extra })

describe("mapAuthError", () => {
  it.each([
    ["invalid_credentials", "form", AUTH_COPY.invalidCredentials],
    ["email_not_confirmed", "form", AUTH_COPY.emailNotConfirmed],
    ["user_already_exists", "email", AUTH_COPY.userExists],
    ["weak_password", "password", AUTH_COPY.weakPassword],
    ["over_email_send_rate_limit", "form", AUTH_COPY.emailRateLimit],
    ["over_request_rate_limit", "form", AUTH_COPY.tooManyAttempts],
    ["otp_expired", "code", AUTH_COPY.codeFailed],
    ["email_address_invalid", "email", AUTH_COPY.emailInvalid],
    ["same_password", "password", AUTH_COPY.samePassword],
    ["session_not_found", "form", AUTH_COPY.sessionEnded],
    ["validation_failed", "form", AUTH_COPY.validationFailed],
    ["signup_disabled", "form", AUTH_COPY.signupDisabled],
    ["current_password_required", "form", AUTH_COPY.reauthRequired],
    ["reauthentication_needed", "form", AUTH_COPY.reauthRequired],
  ])("%s -> %s", (code, target, message) => {
    expect(mapAuthError(err(code))).toMatchObject({ target, message })
  })

  it("offers a resend action for unconfirmed email", () => {
    expect(mapAuthError(err("email_not_confirmed")).action).toBe("resend-confirmation")
  })

  it("uses PG-02's sign-in copy, the same for any wrong email or password (SG-02)", () => {
    expect(AUTH_COPY.invalidCredentials).toBe("Email or password is incorrect.")
    expect(AUTH_COPY.signInLimited).toBe(
      "Too many attempts. Try again in a few minutes, or use an email sign-in link.",
    )
    expect(AUTH_COPY.oauthSignInFailed).toBe("Google sign-in didn't complete.")
  })

  it("maps any 429 without a known code to too many attempts", () => {
    expect(mapAuthError(err("something_new", 429)).message).toBe(AUTH_COPY.tooManyAttempts)
  })

  it("explains a breached password", () => {
    const mapped = mapAuthError(err("weak_password", 422, { reasons: ["pwned"] }))
    expect(mapped).toEqual({ target: "password", message: AUTH_COPY.leakedPassword })
  })

  it("maps a browser fetch failure to the offline banner", () => {
    expect(mapAuthError(new TypeError("Failed to fetch"))).toMatchObject({
      target: "form",
      tone: "info",
      message: AUTH_COPY.offline,
    })
  })

  it.each([undefined, null, "boom", new Error("db exploded"), err("brand_new_code", 500)])(
    "falls back to the generic message for %j and never leaks raw text",
    (input) => {
      const mapped = mapAuthError(input)
      expect(mapped).toEqual({ target: "form", message: AUTH_COPY.unknown })
    }
  )
})
