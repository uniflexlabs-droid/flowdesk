import "server-only"

import { headers } from "next/headers"

import { rateLimit, type RateLimitOptions } from "@/lib/rate-limit"
import { getRequestId } from "@/lib/request-id.server"

// Rate limits on the pre-session auth requests (PG-01 §9, mvp-plan §2.10).
// "send" covers everything that emails someone (sign-up, sign-in link, resend,
// password reset); "code" covers 6-digit code attempts; "signin" covers
// password sign-in attempts (PG-02 §9). The limiter has no "peek", so signin
// counts every attempt, not only failed ones (U08a). Keys are an email (normalised by the
// Zod schemas) and the client IP; lib/rate-limit.ts hashes them.

const WINDOW = 15 * 60

export const AUTH_LIMITS = {
  send: {
    email: { name: "auth_send_email", windowSeconds: WINDOW, maxHits: 5 },
    ip: { name: "auth_send_ip", windowSeconds: WINDOW, maxHits: 20 },
  },
  code: {
    email: { name: "auth_code_email", windowSeconds: WINDOW, maxHits: 10 },
    ip: { name: "auth_code_ip", windowSeconds: WINDOW, maxHits: 30 },
  },
  signin: {
    email: { name: "auth_signin_email", windowSeconds: WINDOW, maxHits: 10 },
    ip: { name: "auth_signin_ip", windowSeconds: WINDOW, maxHits: 30 },
  },
} as const satisfies Record<string, Record<"email" | "ip", RateLimitOptions & { name: string }>>

export type AuthLimitKind = keyof typeof AUTH_LIMITS

/**
 * The first address in x-forwarded-for (set by Vercel, which overwrites what
 * the client sends), else x-real-ip. Null when neither is present.
 */
export function clientIp(forwardedFor: string | null, realIp: string | null): string | null {
  const first = forwardedFor?.split(",")[0]?.trim()
  if (first) return first
  return realIp?.trim() || null
}

/**
 * Records one hit for the email and one for the IP. Returns false when either
 * window is full. Both are recorded, so a blocked IP can't spray emails.
 */
export async function hitAuthLimits(
  kind: AuthLimitKind,
  subjects: { email: string; ip: string | null },
  requestId: string,
): Promise<boolean> {
  const limits = AUTH_LIMITS[kind]
  const byEmail = await rateLimit(limits.email.name, subjects.email, limits.email, requestId)
  const byIp = subjects.ip ? await rateLimit(limits.ip.name, subjects.ip, limits.ip, requestId) : { ok: true }
  return byEmail.ok && byIp.ok
}

/** The current request's client IP, or "unknown" (one shared bucket) when no header has it. */
export async function requestIp(): Promise<string> {
  const all = await headers()
  return clientIp(all.get("x-forwarded-for"), all.get("x-real-ip")) ?? "unknown"
}

/** hitAuthLimits for the current request (server actions only). */
export async function allowAuthRequest(kind: AuthLimitKind, email: string): Promise<boolean> {
  const all = await headers()
  const ip = clientIp(all.get("x-forwarded-for"), all.get("x-real-ip"))
  return hitAuthLimits(kind, { email, ip }, await getRequestId())
}
