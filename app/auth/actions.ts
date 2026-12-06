"use server"

import { redirect } from "next/navigation"
import { fromMapped, fromZod, type ActionResult } from "@/lib/auth/action-result"
import { AUTH_COPY, mapAuthError } from "@/lib/auth/errors"
import { logAuthIssue } from "@/lib/auth/log"
import { allowAuthRequest, type AuthLimitKind } from "@/lib/auth/rate-limits"
import { safeNext } from "@/lib/auth/redirect"
import { trackSignIn } from "@/lib/auth/signed-in"
import {
  emailLinkSchema,
  emailOnlySchema,
  resendSchema,
  signInSchema,
  signUpSchema,
  updatePasswordSchema,
  verifyCodeSchema,
} from "@/lib/auth/schemas"
import { siteUrl } from "@/lib/auth/site-url"
import { getRequestId } from "@/lib/request-id.server"
import { createClient } from "@/lib/server"
import { resolvePostAuthPath } from "@/modules/identity/server"

// Auth server actions. Every input is re-parsed with the shared Zod schemas.
// Expected failures come back as ActionResult; actions redirect only on success.
// Pre-session actions (sign in, sign up, OTP, reset, resend) have no session to
// check. updatePassword and signOut check the session first. No service-role key
// here; the rate limiter (lib/rate-limit.ts) is the one named trusted flow.

/** Codes that are safe to show on flows that must not reveal whether an account exists. */
const NON_REVEALING = new Set(["over_email_send_rate_limit", "over_request_rate_limit", "validation_failed"])

function isNonRevealing(error: { code?: string; status?: number }) {
  return (error.code !== undefined && NON_REVEALING.has(error.code)) || error.status === 429
}

const RATE_LIMITED: ActionResult = { ok: false, formError: AUTH_COPY.emailRateLimit }
const CODE_LIMITED: ActionResult = { ok: false, formError: AUTH_COPY.tooManyAttempts }
const SIGN_IN_LIMITED: ActionResult = { ok: false, formError: AUTH_COPY.signInLimited }

/** Rate limit check for pre-session requests (PG-01 §9). Logs the hit, never the email. */
async function limited(kind: AuthLimitKind, action: string, email: string): Promise<boolean> {
  if (await allowAuthRequest(kind, email)) return false
  logAuthIssue(`${action}:rate-limited`, { code: "app_rate_limited" }, email)
  return true
}

function confirmUrl(next?: string) {
  const safe = next ? safeNext(next) : undefined
  return siteUrl("/auth/confirm", { next: safe })
}

function checkEmailPath(email: string, reason: "signup" | "link" | "reset", next?: string) {
  const params = new URLSearchParams({ email, reason })
  if (next) params.set("next", safeNext(next))
  return `/auth/check-email?${params}`
}

// ---------------------------------------------------------------------------

export async function signInWithPassword(input: unknown): Promise<ActionResult> {
  const parsed = signInSchema.safeParse(input)
  if (!parsed.success) return fromZod(parsed.error)
  const { email, password, next } = parsed.data
  if (await limited("signin", "signIn", email)) return SIGN_IN_LIMITED

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) {
    logAuthIssue("signIn", error, email)
    // Supabase's own limit gets the same words as ours (PG-02 §8).
    if (error.status === 429 || error.code === "over_request_rate_limit") return SIGN_IN_LIMITED
    return fromMapped(mapAuthError(error))
  }

  await trackSignIn(supabase, "password")
  redirect(await resolvePostAuthPath(supabase, next, { requestId: await getRequestId() }))
}

export async function signUp(input: unknown): Promise<ActionResult> {
  const parsed = signUpSchema.safeParse(input)
  if (!parsed.success) return fromZod(parsed.error)
  const { email, password, next, captchaToken } = parsed.data
  if (await limited("send", "signUp", email)) return RATE_LIMITED

  // Name and workspace are asked on /onboarding (PG-01 §5). The only metadata
  // is the method, for account_created (lib/auth/account-created.ts).
  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: confirmUrl(next), captchaToken, data: { signup_method: "password" } },
  })

  if (error) {
    // An existing account is treated exactly like success, so the form never
    // reveals which emails have accounts.
    if (error.code !== "user_already_exists" && error.code !== "email_exists") {
      logAuthIssue("signUp", error, email)
      return fromMapped(mapAuthError(error))
    }
  }
  // With confirmation on, an existing email returns a user with no identities.
  if (data?.user && data.user.identities?.length === 0) {
    logAuthIssue("signUp:existing", { code: "existing_email_masked" }, email)
  }

  redirect(checkEmailPath(email, "signup", next))
}

/** "Email me a sign-in link": one email with both a magic link and a 6-digit code. */
export async function requestEmailLink(input: unknown): Promise<ActionResult> {
  const parsed = emailLinkSchema.safeParse(input)
  if (!parsed.success) return fromZod(parsed.error)
  const { email, next, createUser, captchaToken } = parsed.data
  if (await limited("send", "emailLink", email)) return RATE_LIMITED

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithOtp({
    email,
    // Only the sign-up page may create an account this way (public sign-up is
    // open to businesses and freelancers anyway); login never does.
    options: {
      shouldCreateUser: createUser === true,
      emailRedirectTo: confirmUrl(next),
      captchaToken,
      // Applied only when this request creates the account.
      ...(createUser === true ? { data: { signup_method: "link" } } : {}),
    },
  })

  if (error) {
    logAuthIssue("emailLink", error, email)
    // Rate limits say nothing about the account. Anything else (including "no
    // such user") shows the same check-email screen.
    if (isNonRevealing(error)) return fromMapped(mapAuthError(error))
  }

  redirect(checkEmailPath(email, "link", next))
}

export async function verifyEmailCode(input: unknown): Promise<ActionResult> {
  const parsed = verifyCodeSchema.safeParse(input)
  if (!parsed.success) return fromZod(parsed.error)
  const { email, code, next } = parsed.data
  if (await limited("code", "verifyCode", email)) return CODE_LIMITED

  const supabase = await createClient()
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type: "email" })
  if (error) {
    logAuthIssue("verifyCode", error, email)
    const mapped = mapAuthError(error)
    // A wrong code comes back as otp_expired or a 4xx without a code.
    if (mapped.target === "form" && mapped.message === AUTH_COPY.unknown && error.status === 403) {
      return { ok: false, fieldErrors: { code: AUTH_COPY.codeFailed } }
    }
    return fromMapped(mapped)
  }

  await trackSignIn(supabase, "link")
  redirect(await resolvePostAuthPath(supabase, next, { notice: "signed-in", requestId: await getRequestId() }))
}

export async function requestPasswordReset(
  input: unknown
): Promise<ActionResult<{ email: string }>> {
  const parsed = emailOnlySchema.safeParse(input)
  if (!parsed.success) return fromZod(parsed.error)
  const { email } = parsed.data
  if (await limited("send", "resetPassword", email)) {
    return { ok: false, formError: AUTH_COPY.emailRateLimit }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: siteUrl("/auth/confirm", { next: "/auth/update-password" }),
  })
  if (error) {
    logAuthIssue("resetPassword", error, email)
    if (isNonRevealing(error)) return fromMapped(mapAuthError(error))
  }
  return { ok: true, email }
}

export async function updatePassword(input: unknown): Promise<ActionResult> {
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims) {
    return { ok: false, formError: AUTH_COPY.sessionEnded, formTone: "info" }
  }

  const parsed = updatePasswordSchema.safeParse(input)
  if (!parsed.success) return fromZod(parsed.error)

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password })
  if (error) {
    logAuthIssue("updatePassword", error)
    return fromMapped(mapAuthError(error))
  }

  const others = await supabase.auth.signOut({ scope: "others" })
  if (others.error) logAuthIssue("updatePassword:signOutOthers", others.error)

  redirect(await resolvePostAuthPath(supabase, null, { notice: "password-updated", requestId: await getRequestId() }))
}

export async function resendEmail(input: unknown): Promise<ActionResult> {
  const parsed = resendSchema.safeParse(input)
  if (!parsed.success) return fromZod(parsed.error)
  const { email, reason, next } = parsed.data
  if (await limited("send", `resend:${reason}`, email)) return RATE_LIMITED

  const supabase = await createClient()
  const { error } =
    reason === "signup"
      ? await supabase.auth.resend({
          type: "signup",
          email,
          options: { emailRedirectTo: confirmUrl(next) },
        })
      : reason === "link"
        ? await supabase.auth.signInWithOtp({
            email,
            options: { shouldCreateUser: false, emailRedirectTo: confirmUrl(next) },
          })
        : await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: siteUrl("/auth/confirm", { next: "/auth/update-password" }),
          })

  if (error) {
    logAuthIssue(`resend:${reason}`, error, email)
    if (isNonRevealing(error)) return fromMapped(mapAuthError(error))
  }
  return { ok: true }
}

export async function signOut(): Promise<void> {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (data?.claims) {
    const { error } = await supabase.auth.signOut({ scope: "local" })
    if (error) logAuthIssue("signOut", error)
  }
  redirect("/auth/login?notice=signed-out")
}
