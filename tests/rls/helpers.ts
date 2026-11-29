import { createClient, type SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"

// Cross-tenant tests run against the hosted DEV project with the publishable key,
// exactly as the app queries. The secret (service-role) key is never used here.
// vitest.config.ts loads .env.local and .env.test.local.

export type TestClient = SupabaseClient<Database>

const REQUIRED = {
  ".env.local": ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"],
  ".env.test.local": [
    "TEST_USER_A_EMAIL",
    "TEST_USER_A_PASSWORD",
    "TEST_USER_B_EMAIL",
    "TEST_USER_B_PASSWORD",
  ],
} as const

function readEnv() {
  const missing = Object.entries(REQUIRED).flatMap(([file, names]) =>
    names.filter((name) => !process.env[name]).map((name) => `${name} (in ${file})`)
  )
  if (missing.length > 0) {
    throw new Error(
      `Cross-tenant tests need these variables, which are missing:\n  - ${missing.join("\n  - ")}\n` +
        "Copy .env.test.example to .env.test.local and fill in two confirmed DEV users."
    )
  }
  const env = (name: string) => process.env[name] as string
  return {
    url: env("NEXT_PUBLIC_SUPABASE_URL"),
    key: env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
    users: {
      A: { email: env("TEST_USER_A_EMAIL"), password: env("TEST_USER_A_PASSWORD") },
      B: { email: env("TEST_USER_B_EMAIL"), password: env("TEST_USER_B_PASSWORD") },
    },
  }
}

/** A fresh client with no shared session storage, so each user is isolated. */
export function newClient(): TestClient {
  const { url, key } = readEnv()
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

export const anonClient = newClient

export type SignedInUser = { client: TestClient; userId: string }

export async function signInTestUser(which: "A" | "B"): Promise<SignedInUser> {
  const { users } = readEnv()
  const client = newClient()
  const { data, error } = await client.auth.signInWithPassword(users[which])
  if (error || !data.user) {
    // Never print the credentials; the error code is enough to debug.
    throw new Error(`Test user ${which} could not sign in: ${error?.code ?? "no user returned"}`)
  }
  return { client, userId: data.user.id }
}

/**
 * Returns a workspace the user owns, creating one through create_workspace the
 * first time, so the suite can run repeatedly without piling up workspaces.
 */
export async function ensureOwnedWorkspace(user: SignedInUser, name: string): Promise<string> {
  const { data, error } = await user.client
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", user.userId)
    .eq("role", "owner")
    .order("created_at")
    .limit(1)
  if (error) throw new Error(`Could not read memberships: ${error.code} ${error.message}`)

  const existing = data[0]?.workspace_id
  if (existing) return existing

  const created = await user.client.rpc("create_workspace", { p_name: name, p_kind: "business" })
  if (created.error) {
    throw new Error(`create_workspace failed: ${created.error.code} ${created.error.message}`)
  }
  return created.data
}
