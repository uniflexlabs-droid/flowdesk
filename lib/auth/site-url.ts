// Absolute URLs for links that leave the app (email redirects, OAuth).
// NEXT_PUBLIC_SITE_URL must be set in production; in development it falls back
// to localhost so a fresh checkout works. lib/env.ts enforces the production rule.

import { publicEnv } from "@/lib/env"

export function getSiteUrl(): string {
  const fromEnv = publicEnv().NEXT_PUBLIC_SITE_URL?.trim()
  if (fromEnv) return fromEnv.replace(/\/+$/, "")
  if (process.env.NODE_ENV !== "production") return "http://localhost:3000"
  throw new Error("NEXT_PUBLIC_SITE_URL is not set")
}

/** Absolute URL on this site, e.g. siteUrl("/auth/confirm", { next: "/dashboard" }). */
export function siteUrl(path: string, params?: Record<string, string | undefined>): string {
  const url = new URL(path, `${getSiteUrl()}/`)
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value) url.searchParams.set(key, value)
  }
  return url.toString()
}
