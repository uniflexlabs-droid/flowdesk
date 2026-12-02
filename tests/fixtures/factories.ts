import { randomBytes, randomUUID } from "node:crypto"

import { createClient, type SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"

// Test fixtures (mvp-plan §5.4). They create real users and workspaces in the
// hosted DEV project with the secret key, and delete them in cleanup().
// lib/admin.ts imports "server-only", so this file builds its own secret-key
// client. It refuses to run unless the app's Supabase URL is the DEV URL named
// in TEST_SUPABASE_URL, so it can never touch staging or production.
//
// Never print passwords or keys: errors carry codes only.
// Each test file gets its own module instance (Vitest isolation), so each file
// is one run with its own run ID.

export type Role = Database["public"]["Enums"]["workspace_role"]
export type TestClient = SupabaseClient<Database>
export type TestUser = { label: string; email: string; userId: string; client: TestClient }

const CLIENT_OPTIONS = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
} as const

function fixtureEnv() {
  const names = [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_SECRET_KEY",
    "TEST_SUPABASE_URL",
  ] as const
  const missing = names.filter((name) => !process.env[name]?.trim())
  if (missing.length > 0) {
    throw new Error(
      `Test fixtures need: ${missing.join(", ")}. The Supabase variables and the DEV secret key come from ` +
        ".env.local, TEST_SUPABASE_URL from .env.test.local (see .env.test.example).",
    )
  }
  const env = (name: (typeof names)[number]) => (process.env[name] as string).trim()
  const normalise = (url: string) => url.replace(/\/+$/, "")
  if (normalise(env("NEXT_PUBLIC_SUPABASE_URL")) !== normalise(env("TEST_SUPABASE_URL"))) {
    throw new Error(
      "Test fixtures refuse to run: NEXT_PUBLIC_SUPABASE_URL is not TEST_SUPABASE_URL. They only run against DEV.",
    )
  }
  return {
    url: env("NEXT_PUBLIC_SUPABASE_URL"),
    publishableKey: env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
    secretKey: env("SUPABASE_SECRET_KEY"),
  }
}

/** The secret-key client, for fixtures and for checks no user is allowed to make. */
export function adminClient(): TestClient {
  const { url, secretKey } = fixtureEnv()
  return createClient<Database>(url, secretKey, CLIENT_OPTIONS)
}

/** A client with the publishable key and no session: an anonymous visitor. */
export function anonymousClient(): TestClient {
  const { url, publishableKey } = fixtureEnv()
  return createClient<Database>(url, publishableKey, CLIENT_OPTIONS)
}

export const runId = `${Date.now().toString(36)}${randomUUID().slice(0, 6)}`

const created = { users: [] as string[], workspaces: [] as string[] }

/** A confirmed user, signed in with the publishable key, like the app. */
export async function createTestUser(label: string): Promise<TestUser> {
  if (!/^[a-z][a-z0-9-]*$/.test(label)) throw new Error(`Test user label "${label}" must be lower-case`)
  const email = `rls+${runId}-${label}@example.com`
  // Random, plus one of each character class so any DEV password policy accepts it.
  const password = `${randomBytes(24).toString("base64url")}aA1!`

  const made = await adminClient().auth.admin.createUser({ email, password, email_confirm: true })
  if (made.error || !made.data.user) {
    throw new Error(`Could not create test user ${label}: ${made.error?.code ?? "no user returned"}`)
  }
  created.users.push(made.data.user.id)

  const client = anonymousClient()
  const signedIn = await client.auth.signInWithPassword({ email, password })
  if (signedIn.error || !signedIn.data.user) {
    throw new Error(`Test user ${label} could not sign in: ${signedIn.error?.code ?? "no user returned"}`)
  }
  return { label, email, userId: made.data.user.id, client }
}

/** A workspace owned by `owner`, made through create_workspace as that user. */
export async function createTestWorkspace(owner: TestUser, kind: "business" | "freelancer" = "business") {
  const { data, error } = await owner.client.rpc("create_workspace", {
    p_name: `RLS ${runId} ${owner.label}`,
    p_kind: kind,
  })
  if (error) throw new Error(`create_workspace failed for ${owner.label}: ${error.code} ${error.message}`)
  created.workspaces.push(data)
  return data
}

/** Adds `user` to the workspace with `role`. Invitations arrive in U06; this is setup only. */
export async function addMember(workspaceId: string, user: TestUser, role: Role): Promise<void> {
  const { error } = await adminClient()
    .from("workspace_members")
    .insert({ workspace_id: workspaceId, user_id: user.userId, role })
  if (error) throw new Error(`Could not add ${user.label} as ${role}: ${error.code} ${error.message}`)
}

/** Deletes this run's workspaces (their rows cascade) and then its users. */
export async function cleanup(): Promise<void> {
  const admin = adminClient()
  const problems: string[] = []

  if (created.workspaces.length > 0) {
    const { error } = await admin.from("workspaces").delete().in("id", created.workspaces)
    if (error) problems.push(`workspaces: ${error.code}`)
    else created.workspaces.length = 0
  }
  for (const id of created.users.splice(0)) {
    const { error } = await admin.auth.admin.deleteUser(id)
    if (error) problems.push(`user: ${error.code ?? error.message}`)
  }
  if (problems.length > 0) throw new Error(`Test cleanup for run ${runId} failed: ${problems.join(", ")}`)
}

/** Marks a workspace deleted by a test itself, so cleanup() doesn't look for it. */
export function forgetWorkspace(workspaceId: string): void {
  const index = created.workspaces.indexOf(workspaceId)
  if (index >= 0) created.workspaces.splice(index, 1)
}
