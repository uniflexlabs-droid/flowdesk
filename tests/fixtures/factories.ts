import { createHash, randomBytes, randomUUID } from "node:crypto"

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
const labelUses = new Map<string, number>()

export type TestAccount = Omit<TestUser, "client">

/**
 * A confirmed user that is never signed in. Use it when a test only needs the
 * user ID (memberships made with the secret key, constraint checks): DEV
 * limits sign-ins per IP, so only actors that query get a session.
 */
export async function createTestAccount(label: string): Promise<TestAccount & { password: string }> {
  if (!/^[a-z][a-z0-9-]*$/.test(label)) throw new Error(`Test user label "${label}" must be lower-case`)
  // A label used again in the same file gets -2, -3 … so emails stay unique.
  const uses = (labelUses.get(label) ?? 0) + 1
  labelUses.set(label, uses)
  const email = `rls+${runId}-${label}${uses > 1 ? `-${uses}` : ""}@example.com`
  // Random, plus one of each character class so any DEV password policy accepts it.
  const password = `${randomBytes(24).toString("base64url")}aA1!`

  const made = await adminClient().auth.admin.createUser({ email, password, email_confirm: true })
  if (made.error || !made.data.user) {
    throw new Error(`Could not create test user ${label}: ${made.error?.code ?? "no user returned"}`)
  }
  created.users.push(made.data.user.id)
  return { label, email, userId: made.data.user.id, password }
}

/**
 * Password sign-in that waits out Supabase Auth's per-IP limiter. Besides the
 * per-5-minute limit, Auth smooths sign-ins to about limit/300 per second with
 * a burst of ~10 (measured on DEV, 2026-12-05), and db:test starts every file
 * at once. A 429 is retried with exponential backoff and jitter (refused tries
 * count against the limit too, so they must stay sparse); any other error returns.
 */
export async function signInWithRetry(client: TestClient, credentials: { email: string; password: string }) {
  for (let attempt = 1; ; attempt++) {
    const result = await client.auth.signInWithPassword(credentials)
    if (result.error?.status !== 429 || attempt >= 8) return result
    const backoff = Math.min(8_000, 1_000 * 2 ** (attempt - 1))
    await new Promise((resolve) => setTimeout(resolve, backoff / 2 + Math.random() * backoff))
  }
}

/** A confirmed user, signed in with the publishable key, like the app. */
export async function createTestUser(label: string): Promise<TestUser> {
  const { password, ...account } = await createTestAccount(label)
  const client = anonymousClient()
  const signedIn = await signInWithRetry(client, { email: account.email, password })
  if (signedIn.error || !signedIn.data.user) {
    throw new Error(`Test user ${label} could not sign in: ${signedIn.error?.code ?? "no user returned"}`)
  }
  return { ...account, client }
}

/**
 * The workspace owned by `owner`, made through create_workspace as that user.
 * One owned workspace per account (SU-BR-08): a second call returns the same one.
 */
export async function createTestWorkspace(owner: TestUser, kind: "business" | "freelancer" = "business") {
  const { data, error } = await owner.client.rpc("create_workspace", {
    p_name: `RLS ${runId} ${owner.label}`,
    p_kind: kind,
  })
  if (error) throw new Error(`create_workspace failed for ${owner.label}: ${error.code} ${error.message}`)
  if (!created.workspaces.includes(data)) created.workspaces.push(data)
  return data
}

/**
 * Adds `user` to the workspace with `role`. Setup only: real members join through
 * accept_invitation. A client membership needs a client ID; until clients exist
 * (U13) a random one stands in.
 */
export async function addMember(
  workspaceId: string,
  user: TestAccount,
  role: Role,
  { clientId, jobTitle }: { clientId?: string; jobTitle?: string } = {},
): Promise<void> {
  const { error } = await adminClient()
    .from("workspace_members")
    .insert({
      workspace_id: workspaceId,
      user_id: user.userId,
      role,
      client_id: role === "client" ? (clientId ?? randomUUID()) : null,
      job_title: jobTitle ?? null,
    })
  if (error) throw new Error(`Could not add ${user.label} as ${role}: ${error.code} ${error.message}`)
}

export type InvitationInput = {
  kind: "member" | "client"
  email: string
  role: Role
  clientId?: string
  jobTitle?: string
  invitedBy?: string
  expiresAt?: Date
  status?: "pending" | "accepted" | "cancelled"
}

/**
 * An invitation, inserted with the secret key, for states invite_member can't
 * make (expired, accepted, client invites until U14). Returns the row ID and the raw token; only its SHA-256 is stored.
 */
export async function createTestInvitation(
  workspaceId: string,
  input: InvitationInput,
): Promise<{ id: string; token: string }> {
  const token = randomBytes(32).toString("base64url")
  const { data, error } = await adminClient()
    .from("invitations")
    .insert({
      workspace_id: workspaceId,
      kind: input.kind,
      email: input.email,
      role: input.role,
      client_id: input.kind === "client" ? (input.clientId ?? randomUUID()) : null,
      job_title: input.jobTitle ?? null,
      invited_by: input.invitedBy ?? null,
      token_hash: createHash("sha256").update(token).digest("hex"),
      status: input.status ?? "pending",
      accepted_at: input.status === "accepted" ? new Date().toISOString() : null,
      ...(input.expiresAt ? { expires_at: input.expiresAt.toISOString() } : {}),
    })
    .select("id")
    .single()
  if (error) throw new Error(`Could not create the invitation: ${error.code} ${error.message}`)
  return { id: data.id, token }
}

/**
 * Puts a workspace on a plan by key through set_workspace_plan (secret key),
 * the way the beta admin script will (EN-04). Plan keys are seed data.
 */
export async function setTestPlan(
  workspaceId: string,
  planKey: "free" | "solo" | "studio" | "agency",
  { status = "active", trialEndsAt }: { status?: "trialing" | "active" | "past_due" | "free"; trialEndsAt?: Date } = {},
): Promise<string> {
  const { data, error } = await adminClient().rpc("set_workspace_plan", {
    p_workspace_id: workspaceId,
    p_plan_key: planKey,
    p_status: status,
    ...(trialEndsAt ? { p_trial_ends_at: trialEndsAt.toISOString() } : {}),
  })
  if (error) throw new Error(`Could not set the plan: ${error.code} ${error.message}`)
  return data
}

/** An add-on row (bought in U46; granted by hand before). */
export async function addTestAddon(
  workspaceId: string,
  featureKey: string,
  quantity: number,
  { startsAt, expiresAt }: { startsAt?: Date; expiresAt?: Date } = {},
): Promise<string> {
  const { data, error } = await adminClient()
    .from("addons")
    .insert({
      workspace_id: workspaceId,
      feature_key: featureKey,
      quantity,
      source: "grant",
      ...(startsAt ? { starts_at: startsAt.toISOString() } : {}),
      ...(expiresAt ? { expires_at: expiresAt.toISOString() } : {}),
    })
    .select("id")
    .single()
  if (error) throw new Error(`Could not add the add-on: ${error.code} ${error.message}`)
  return data.id
}

/** A support override for one feature; replaces any earlier one for that feature. */
export async function addTestOverride(
  workspaceId: string,
  featureKey: string,
  { enabled, limitValue, expiresAt, reason = "Test override" }: {
    enabled?: boolean
    limitValue?: number
    expiresAt?: Date
    reason?: string
  },
): Promise<string> {
  const { data, error } = await adminClient()
    .from("entitlement_overrides")
    .upsert(
      {
        workspace_id: workspaceId,
        feature_key: featureKey,
        enabled: enabled ?? null,
        limit_value: limitValue ?? null,
        expires_at: expiresAt?.toISOString() ?? null,
        reason,
      },
      { onConflict: "workspace_id,feature_key" },
    )
    .select("id")
    .single()
  if (error) throw new Error(`Could not add the override: ${error.code} ${error.message}`)
  return data.id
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
  // Workspaces a test made by calling create_workspace itself: their creator
  // can't be deleted while they exist (created_by restricts).
  if (created.users.length > 0) {
    const { error } = await admin.from("workspaces").delete().in("created_by", created.users)
    if (error) problems.push(`workspaces by run users: ${error.code}`)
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
