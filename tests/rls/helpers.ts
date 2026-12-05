import { randomUUID } from "node:crypto"

import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { expect } from "vitest"

import type { Database } from "@/lib/database.types"

import {
  addMember,
  anonymousClient,
  createTestUser,
  createTestWorkspace,
  signInWithRetry,
  type TestUser,
} from "../fixtures/factories"

// Cross-tenant tests run against the hosted DEV project with the publishable key,
// exactly as the app queries. The secret key only creates fixtures
// (tests/fixtures/factories.ts) and checks results no user may see.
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
  const { data, error } = await signInWithRetry(client, users[which])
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

// ---------------------------------------------------------------------------
// Actors for the §5.3 matrix (U04). Fresh users per test file, made by
// tests/fixtures/factories.ts; call cleanup() from that file in afterAll.
// Later units add their actors here: member on and off a project (U17),
// client B (U13).
// ---------------------------------------------------------------------------

export type Actors = {
  /** The workspace under test, owned by `owner`. */
  workspaceId: string
  /** The outsider's own workspace. */
  otherWorkspaceId: string
  anon: TestClient
  outsider: TestUser
  owner: TestUser
  admin: TestUser
  member: TestUser
  /** A client-role member of the workspace, linked to `clientId`. Client B arrives in U13. */
  client: TestUser
  clientId: string
}

export type ActorName = "anon" | "outsider" | "owner" | "admin" | "member" | "client"
export const ACTOR_NAMES: readonly ActorName[] = ["anon", "outsider", "owner", "admin", "member", "client"]

export function clientOf(actors: Actors, name: ActorName): TestClient {
  return name === "anon" ? actors.anon : actors[name].client
}

export async function actors(): Promise<Actors> {
  // allSettled, so every user that was created is registered for cleanup()
  // before a failure is thrown.
  const settled = await Promise.allSettled(
    (["owner", "admin", "member", "client", "outsider"] as const).map((label) => createTestUser(label)),
  )
  const failed = settled.find((result) => result.status === "rejected")
  if (failed) throw failed.reason
  const [owner, admin, member, client, outsider] = settled.map(
    (result) => (result as PromiseFulfilledResult<TestUser>).value,
  )
  if (!owner || !admin || !member || !client || !outsider) throw new Error("Could not create the test actors")

  const [workspaceId, otherWorkspaceId] = await Promise.all([
    createTestWorkspace(owner),
    createTestWorkspace(outsider),
  ])
  const clientId = randomUUID()
  await Promise.all([
    addMember(workspaceId, admin, "admin"),
    addMember(workspaceId, member, "member"),
    addMember(workspaceId, client, "client", { clientId }),
  ])

  return { workspaceId, otherWorkspaceId, anon: anonymousClient(), outsider, owner, admin, member, client, clientId }
}

// Untyped view of a client so one helper works for every table. Tests still
// name tables from the generated types.
type TableName = keyof Database["public"]["Tables"]
type Row = Record<string, unknown>
const untyped = (client: TestClient) => client as unknown as SupabaseClient

/**
 * Asserts what `client` can read from `table` with `filter`:
 * a row count, or "denied" (Postgres 42501, no grant).
 */
export async function expectRead(
  client: TestClient,
  table: TableName,
  filter: Row,
  expected: number | "denied",
): Promise<void> {
  const { data, error } = await untyped(client).from(table).select("*").match(filter)
  if (expected === "denied") {
    expect(error?.code, `select on ${table} should be refused`).toBe("42501")
    expect(data ?? []).toEqual([])
  } else {
    expect(error, `select on ${table} failed`).toBeNull()
    expect(data, `select on ${table}`).toHaveLength(expected)
  }
}

export type WriteAttempt =
  | { op: "insert"; row: Row }
  | { op: "update"; set: Row; match: Row }
  | { op: "delete"; match: Row }

// Postgres "insufficient privilege": no grant, or a row that fails an RLS policy.
const PERMISSION_DENIED = "42501"

/**
 * Asserts that a write changes nothing because of security, not by accident:
 * either Postgres refuses it with 42501 (no grant, or the row fails a policy),
 * or, for update and delete, RLS filters every row out (no error, zero rows).
 * Any other error (a missing column, a bad uuid, a check violation) fails the
 * test, because it would hide whether the policy itself refused. Pass
 * `allowCodes` only when a different refusal is the expected outcome, for
 * example a trigger with its own code. Returns the error code, if any.
 * Check the rows with the admin client afterwards.
 */
export async function expectWriteDenied(
  client: TestClient,
  table: TableName,
  attempt: WriteAttempt,
  { allowCodes = [] }: { allowCodes?: string[] } = {},
): Promise<string | null> {
  const from = untyped(client).from(table)
  const query =
    attempt.op === "insert"
      ? from.insert(attempt.row)
      : attempt.op === "update"
        ? from.update(attempt.set).match(attempt.match)
        : from.delete().match(attempt.match)
  const { data, error } = await query.select()
  const refusals = [PERMISSION_DENIED, ...allowCodes]
  if (error) {
    expect(
      refusals,
      `${attempt.op} on ${table} failed with ${error.code} (${error.message}), not a security refusal`,
    ).toContain(error.code)
  } else if (attempt.op === "insert") {
    expect.fail(`insert into ${table} should be refused`)
  } else {
    expect(data, `${attempt.op} on ${table} should change no rows`).toEqual([])
  }
  return error?.code ?? null
}
