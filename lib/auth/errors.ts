// Supabase AuthError -> human copy. Shared by server actions and the browser
// (the browser uses it for the network case). Never show raw Supabase text.

export type AuthErrorTarget = "form" | "email" | "password" | "confirmPassword" | "code"

export type MappedAuthError = {
  target: AuthErrorTarget
  message: string
  /** Form banners only: error (default) or info. */
  tone?: "error" | "info"
  /** Extra UI the banner should offer. */
  action?: "resend-confirmation"
}

export const AUTH_COPY = {
  // Same words whether or not the email has an account (SG-02, PG-02 §8).
  invalidCredentials: "Email or password is incorrect.",
  emailNotConfirmed: "Confirm your email first. We can send the link again.",
  tooManyAttempts: "Too many attempts. Wait a minute and try again.",
  signInLimited: "Too many attempts. Try again in a few minutes, or use an email sign-in link.",
  emailRateLimit: "We've sent a few emails already. Try again in a few minutes.",
  codeFailed: "That code didn't work. Check it or send a new one.",
  samePassword: "Choose a password you haven't used here before",
  weakPassword: "Use at least 8 characters with a letter and a number",
  leakedPassword: "This password has appeared in a data breach. Choose a different one.",
  emailInvalid: "Enter a valid email, like name@company.in",
  userExists: "An account with this email already exists. Sign in instead.",
  sessionEnded: "Your session ended. Sign in again to continue.",
  validationFailed: "Some details aren't valid. Check them and try again.",
  signupDisabled: "New sign-ups are paused right now. Try again later.",
  reauthRequired:
    "For your security, this change needs a fresh sign-in. Request a new reset link and try again.",
  offline: "You're offline. Check your connection and try again.",
  captchaRequired: "Complete the security check, then try again.",
  oauthSignUpFailed: "Google sign-in didn't complete. Try again or use email.",
  oauthSignInFailed: "Google sign-in didn't complete.",
  unknown: "Something went wrong on our side. Try again.",
} as const

const BY_CODE: Record<string, MappedAuthError> = {
  invalid_credentials: { target: "form", message: AUTH_COPY.invalidCredentials },
  email_not_confirmed: {
    target: "form",
    message: AUTH_COPY.emailNotConfirmed,
    action: "resend-confirmation",
  },
  // Only reachable where revealing the account is acceptable; sign-up, magic
  // link and forgot password never surface it (see app/auth/actions.ts).
  user_already_exists: { target: "email", message: AUTH_COPY.userExists },
  email_exists: { target: "email", message: AUTH_COPY.userExists },
  weak_password: { target: "password", message: AUTH_COPY.weakPassword },
  over_email_send_rate_limit: { target: "form", message: AUTH_COPY.emailRateLimit },
  over_request_rate_limit: { target: "form", message: AUTH_COPY.tooManyAttempts },
  otp_expired: { target: "code", message: AUTH_COPY.codeFailed },
  email_address_invalid: { target: "email", message: AUTH_COPY.emailInvalid },
  same_password: { target: "password", message: AUTH_COPY.samePassword },
  session_not_found: { target: "form", message: AUTH_COPY.sessionEnded, tone: "info" },
  validation_failed: { target: "form", message: AUTH_COPY.validationFailed },
  signup_disabled: { target: "form", message: AUTH_COPY.signupDisabled },
  // Turnstile token missing, used or expired (Supabase Auth CAPTCHA).
  captcha_failed: { target: "form", message: AUTH_COPY.captchaRequired },
  // Password change blocked by the project's reauthentication / current-password rule.
  current_password_required: { target: "form", message: AUTH_COPY.reauthRequired },
  reauthentication_needed: { target: "form", message: AUTH_COPY.reauthRequired },
}

export const NETWORK_ERROR: MappedAuthError = {
  target: "form",
  message: AUTH_COPY.offline,
  tone: "info",
}

export const UNKNOWN_ERROR: MappedAuthError = { target: "form", message: AUTH_COPY.unknown }

type ErrorLike = {
  code?: unknown
  status?: unknown
  name?: unknown
  reasons?: unknown
}

/** Maps a Supabase AuthError (or anything thrown) to copy and a target. */
export function mapAuthError(error: unknown): MappedAuthError {
  if (!error || typeof error !== "object") return UNKNOWN_ERROR
  const e = error as ErrorLike

  const code = typeof e.code === "string" ? e.code : undefined
  if (code === "weak_password" && Array.isArray(e.reasons) && e.reasons.includes("pwned")) {
    return { target: "password", message: AUTH_COPY.leakedPassword }
  }
  if (code && BY_CODE[code]) return BY_CODE[code]

  if (e.status === 429) return { target: "form", message: AUTH_COPY.tooManyAttempts }

  // Browser fetch failures (the action call itself never reached the server).
  if (e.name === "TypeError" && error instanceof Error && /fetch|network/i.test(error.message)) {
    return NETWORK_ERROR
  }

  return UNKNOWN_ERROR
}
