import { z } from "zod"

// Every environment variable the app reads, validated once (mvp-plan §2.2).
// next.config.ts and instrumentation.ts call assertEnv() so `next dev`,
// `next build` and `next start` refuse to run with a variable missing.
// Errors name the variable, never its value.

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (typeof value === "string" && value.trim() === "" ? undefined : value), schema.optional())

const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().trim().min(1),
  // Required in production; lib/auth/site-url.ts falls back to localhost in development.
  NEXT_PUBLIC_SITE_URL: optional(z.url()),
  NEXT_PUBLIC_GOOGLE_AUTH_ENABLED: optional(z.enum(["true", "false"])).transform((value) => value === "true"),
  // Sentry stays off without a DSN.
  NEXT_PUBLIC_SENTRY_DSN: optional(z.url()),
  // Cloudflare Turnstile on sign-up and sign-in-link requests. Off without a key
  // (DEV, CI, tests); set it only where Supabase Auth CAPTCHA is on (beta gate).
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: optional(z.string().trim().min(1).max(100)),
})

const serverSchema = z.object({
  SENTRY_DSN: optional(z.url()),
  // "true" opens /styleguide in a production build (end-to-end tests only; see lib/styleguide.ts).
  STYLEGUIDE_ENABLED: optional(z.enum(["true", "false"])).transform((value) => value === "true"),
  // Secret key for lib/admin.ts (jobs, webhooks, test setup). Optional until a unit needs it;
  // createAdminClient() throws without it.
  SUPABASE_SECRET_KEY: optional(z.string().trim().min(1)),
  // PostHog server-side events. Analytics stays off without a key.
  POSTHOG_KEY: optional(z.string().trim().min(1)),
  POSTHOG_HOST: optional(z.url()),
  // Inngest (U05). Both optional: the local dev server needs neither. Inngest Cloud needs both.
  INNGEST_EVENT_KEY: optional(z.string().trim().min(1)),
  INNGEST_SIGNING_KEY: optional(z.string().trim().min(1)),
  // App email (mvp-plan §2.12). "capture" writes to tests/.outbox/, "resend" sends.
  // Unset: capture outside production, resend in production (lib/email/index.ts).
  EMAIL_TRANSPORT: optional(z.enum(["capture", "resend"])),
  // Needed only when EMAIL_TRANSPORT resolves to resend; a send without it fails as EXTERNAL.
  RESEND_API_KEY: optional(z.string().trim().min(1)),
  // Sender, e.g. "FlowDesk <notify@example.com>". Required by the Resend adapter.
  EMAIL_FROM: optional(z.string().trim().min(3)),
})

export type PublicEnv = z.output<typeof publicSchema>
export type ServerEnv = z.output<typeof serverSchema>

type Source = Record<string, string | undefined>

export class EnvError extends Error {
  constructor(readonly variables: string[], details: string[]) {
    super(`Missing or invalid environment variables:\n${details.map((line) => `  - ${line}`).join("\n")}`)
    this.name = "EnvError"
  }
}

function parse<T extends z.ZodType>(schema: T, source: Source, extra: string[] = []): z.output<T> {
  const result = schema.safeParse(source)
  const issues = result.success ? [] : result.error.issues
  const details = issues.map((issue) => {
    const name = String(issue.path[0])
    return `${name} is ${source[name] === undefined || source[name]?.trim() === "" ? "missing" : "invalid"}`
  })
  const all = [...details, ...extra]
  if (all.length > 0) {
    throw new EnvError([...issues.map((issue) => String(issue.path[0])), ...extra.map((line) => line.split(" ")[0]!)], all)
  }
  return (result as { data: z.output<T> }).data
}

export function parsePublicEnv(source: Source, nodeEnv = source.NODE_ENV): PublicEnv {
  const extra =
    nodeEnv === "production" && !source.NEXT_PUBLIC_SITE_URL?.trim()
      ? ["NEXT_PUBLIC_SITE_URL is missing (required in production)"]
      : []
  return parse(publicSchema, source, extra)
}

export function parseServerEnv(source: Source): ServerEnv {
  return parse(serverSchema, source)
}

// Literal process.env.NEXT_PUBLIC_* reads so Next inlines them into the browser bundle.
function publicSource(): Source {
  return {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_GOOGLE_AUTH_ENABLED: process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED,
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
  }
}

let cachedPublic: PublicEnv | undefined
let cachedServer: ServerEnv | undefined

/** Public variables, safe in server and browser code. */
export function publicEnv(): PublicEnv {
  cachedPublic ??= parsePublicEnv(publicSource(), process.env.NODE_ENV)
  return cachedPublic
}

/** Server-only variables. Undefined in the browser by design. */
export function serverEnv(): ServerEnv {
  cachedServer ??= parseServerEnv({
    SENTRY_DSN: process.env.SENTRY_DSN,
    STYLEGUIDE_ENABLED: process.env.STYLEGUIDE_ENABLED,
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
    POSTHOG_KEY: process.env.POSTHOG_KEY,
    POSTHOG_HOST: process.env.POSTHOG_HOST,
    INNGEST_EVENT_KEY: process.env.INNGEST_EVENT_KEY,
    INNGEST_SIGNING_KEY: process.env.INNGEST_SIGNING_KEY,
    EMAIL_TRANSPORT: process.env.EMAIL_TRANSPORT,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM,
  })
  return cachedServer
}

/** Validates everything at startup; throws one EnvError listing every problem. */
export function assertEnv(): void {
  const errors: EnvError[] = []
  for (const check of [publicEnv, serverEnv]) {
    try {
      check()
    } catch (error) {
      if (error instanceof EnvError) errors.push(error)
      else throw error
    }
  }
  if (errors.length > 0) {
    const lines = errors.flatMap((error) => error.message.split("\n").slice(1).map((line) => line.replace(/^\s+- /, "")))
    throw new EnvError(errors.flatMap((error) => error.variables), lines)
  }
}
