import { createHash, randomUUID } from "node:crypto"

import { config as loadEnv } from "dotenv"

import * as fixtures from "../../fixtures/factories"

// Auth setup for end-to-end tests (mvp-plan §5.5, A-16): links and codes come
// from Supabase's admin generateLink, so no inbox is needed. DEV only: the
// fixtures refuse to run unless the app's Supabase URL is TEST_SUPABASE_URL.
// Never print passwords, links or keys. The fixtures read the environment when
// called, so loading it here, after the imports, is in time.
loadEnv({ path: [".env.local", ".env.test.local"], quiet: true })

export const {
  addMember,
  adminClient,
  anonymousClient,
  cleanup,
  createTestAccount,
  createTestWorkspace,
  runId,
  setTestPlan,
  signInWithRetry,
} = fixtures

/**
 * A confirmed account that owns a workspace, with its password for signing in
 * through the UI, and that workspace's ID and handle.
 */
export async function createOwnerAccount(label: string) {
  const account = await createTestAccount(label)
  const client = anonymousClient()
  const signedIn = await signInWithRetry(client, { email: account.email, password: account.password })
  if (signedIn.error) throw new Error(`Owner ${label} could not sign in: ${signedIn.error.code}`)
  const workspaceId = await createTestWorkspace({ ...account, client })
  const { data, error } = await adminClient().from("workspaces").select("handle").eq("id", workspaceId).single()
  if (error) throw new Error(`Could not read the handle for ${label}: ${error.code}`)
  return { ...account, workspaceId, handle: data.handle }
}

/** A confirmed account with one membership (`member`, `admin` or `client`) in a workspace. */
export async function createAccountIn(label: string, workspaceId: string, role: fixtures.Role) {
  const account = await createTestAccount(label)
  await addMember(workspaceId, account, role)
  return account
}

/** Removes a membership, as the studio removing a member or turning off portal access would. */
export async function removeMembership(workspaceId: string, userId: string): Promise<void> {
  const { error } = await adminClient()
    .from("workspace_members")
    .delete()
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
  if (error) throw new Error(`Could not remove the membership: ${error.code}`)
}

// Users made through the UI or generateLink, not by the fixtures (which delete
// their own). Addresses are kept too: a sign-up may create the user even when
// the test stops before reading its ID.
const madeHere: string[] = []
const uiEmails: string[] = []

/** A fresh address for a sign-up made through the UI. */
export function newSignUpEmail(label: string): string {
  const email = `e2e+${runId}-${label}-${randomUUID().slice(0, 8)}@example.com`
  uiEmails.push(email)
  return email
}

/** A random password that meets the sign-up rules. */
export function newPassword(): string {
  return `E2e-${randomUUID()}-a1`
}

/** A random client IP, so the app's per-IP auth limits don't carry across tests. */
export function testIp(): string {
  const byte = () => Math.floor(Math.random() * 254) + 1
  return `10.${byte()}.${byte()}.${byte()}`
}

type LinkType = "signup" | "magiclink"

/**
 * The /auth/confirm path the emailed link would open, made with generateLink.
 * `signup` needs the password the user signed up with. A `magiclink` for an
 * address with no confirmed account comes as the "confirm sign-up" email
 * (supabase/templates/confirmation.html), so its link says type=signup.
 */
export async function confirmPath(type: LinkType, email: string, password?: string): Promise<string> {
  const admin = adminClient()
  const { data, error } =
    type === "signup"
      ? await admin.auth.admin.generateLink({ type, email, password: password ?? "" })
      : await admin.auth.admin.generateLink({ type, email })
  if (error || !data.properties?.hashed_token || !data.user) {
    throw new Error(`generateLink(${type}) failed: ${error?.code ?? "no token returned"}`)
  }
  if (!madeHere.includes(data.user.id)) madeHere.push(data.user.id)
  const linkType = type === "magiclink" && data.user.email_confirmed_at == null ? "signup" : type
  return `/auth/confirm?${new URLSearchParams({ token_hash: data.properties.hashed_token, type: linkType })}`
}

/**
 * The /auth/confirm path of a sign-in link or a password reset link for an
 * account the fixtures made (and will delete), from generateLink. Sends nothing.
 */
export async function accountLinkPath(type: "magiclink" | "recovery", email: string): Promise<string> {
  const { data, error } = await adminClient().auth.admin.generateLink({ type, email })
  if (error || !data.properties?.hashed_token) {
    throw new Error(`generateLink(${type}) failed: ${error?.code ?? "no token returned"}`)
  }
  return `/auth/confirm?${new URLSearchParams({ token_hash: data.properties.hashed_token, type })}`
}

// lib/auth/rate-limits.ts AUTH_LIMITS.signin.email and lib/rate-limit.ts
// rateLimitKey, copied because those modules are server-only.
const SIGN_IN_EMAIL_LIMIT = { name: "auth_signin_email", windowSeconds: 900, maxHits: 10 }
const limitKeys: string[] = []

/**
 * Uses up the app's sign-in limit for an address, as ten attempts would,
 * without calling Supabase Auth ten times (its own per-IP limit would then
 * answer other tests with 429). lib/auth/rate-limits.int.test.ts checks the count.
 */
export async function fillSignInLimit(email: string): Promise<void> {
  const { name, windowSeconds, maxHits } = SIGN_IN_EMAIL_LIMIT
  const key = createHash("sha256").update(`${name}:${email}`).digest("hex")
  limitKeys.push(key)
  for (let i = 0; i < maxHits; i++) {
    const { error } = await adminClient().rpc("rate_limit_hit", {
      p_key: key,
      p_window_seconds: windowSeconds,
      p_max_hits: maxHits,
    })
    if (error) throw new Error(`rate_limit_hit failed: ${error.code}`)
  }
}

/** The auth user for an address made through the UI, or null. */
export async function findUser(email: string) {
  const admin = adminClient()
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 })
    if (error) throw new Error(`listUsers failed: ${error.code}`)
    const user = data.users.find((u) => u.email === email)
    if (user) return user
    if (data.users.length < 200) return null
  }
  return null
}

/** Deletes users made through the UI (and their workspaces), then the fixtures' own. */
export async function cleanupAll(): Promise<void> {
  const admin = adminClient()
  for (const email of uiEmails.splice(0)) {
    const user = await findUser(email)
    if (user && !madeHere.includes(user.id)) madeHere.push(user.id)
  }
  if (madeHere.length > 0) {
    await admin.from("workspaces").delete().in("created_by", madeHere)
    for (const id of madeHere.splice(0)) await admin.auth.admin.deleteUser(id)
  }
  if (limitKeys.length > 0) await admin.from("rate_limits").delete().in("key", limitKeys.splice(0))
  await cleanup()
}
