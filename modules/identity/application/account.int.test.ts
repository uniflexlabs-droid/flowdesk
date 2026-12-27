import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import {
  addMember,
  adminClient,
  anonymousClient,
  cleanup,
  createTestAccount,
  createTestUser,
  createTestWorkspace,
  signInWithRetry,
  type TestClient,
  type TestUser,
} from "@/tests/fixtures/factories"

// U12e use cases against DEV (docs/specs/U12e-account.md): profile, photo
// (replacing deletes the old file), changing the password with the current
// one (a wrong one refused; other sessions end), signing out other devices,
// and the refusals that need no email. DEV has no custom SMTP, so starting an
// email change or a reset link isn't run here (the e2e test confirms a change
// through generateLink).

vi.mock("server-only", () => ({}))

const track = vi.fn(async () => {})
vi.mock("@/lib/analytics", () => ({ track: (...args: unknown[]) => track(...(args as [])) }))
// The auth send limit reads request headers; nothing is sent in these tests.
vi.mock("@/lib/auth/rate-limits", () => ({ allowAuthRequest: async () => true }))

const identity = await import("../server")
const { changePasswordSchema } = await import("../schemas")

let owner: TestUser
let member: TestUser
let workspaceId: string
const limitKeys: string[] = []
const uploaded: string[] = []

const ctx = (user: { client: TestClient; userId: string }) => ({
  supabase: user.client,
  userId: user.userId,
  workspaceId,
  requestId: "req-u12e-int",
})

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

/** A member with a known password and two sessions: this one and "another device". */
async function memberWithTwoSessions(label: string) {
  const account = await createTestAccount(label)
  await addMember(workspaceId, account, "member")
  const here = anonymousClient()
  const there = anonymousClient()
  for (const client of [here, there]) {
    const signedIn = await signInWithRetry(client, { email: account.email, password: account.password })
    if (signedIn.error) throw new Error(`${label} could not sign in: ${signedIn.error.code}`)
  }
  const { createHash } = await import("node:crypto")
  limitKeys.push(createHash("sha256").update(`verify_password:${account.userId}`).digest("hex"))
  return { ...account, client: here, there }
}

/**
 * Whether a session still exists. Signing out other devices deletes their
 * sessions; Auth's /user checks the token's session (session_not_found), so
 * this needs no refresh, which Auth limits per IP across the whole suite.
 */
async function stillSignedIn(client: TestClient): Promise<boolean> {
  const { data } = await client.auth.getSession()
  const token = data.session?.access_token
  if (!token) return false
  const { error } = await client.auth.getUser(token)
  return !error
}

beforeAll(async () => {
  ;[owner, member] = await Promise.all([createTestUser("acct-owner"), createTestUser("acct-member")])
  workspaceId = await createTestWorkspace(owner)
  await addMember(workspaceId, member, "member")
}, 90_000)

beforeEach(() => {
  track.mockClear()
})

afterAll(async () => {
  const admin = adminClient()
  if (uploaded.length > 0) await admin.storage.from("avatars").remove(uploaded)
  if (limitKeys.length > 0) await admin.from("rate_limits").delete().in("key", limitKeys)
  await cleanup()
}, 60_000)

describe("loadAccount and updateProfile", () => {
  it("saves your name and reads it back with your email", async () => {
    const saved = await identity.updateProfile(ctx(member), { fullName: "Asha Rao" })
    expect(saved.ok).toBe(true)
    expect(track).toHaveBeenCalledWith("settings_updated", expect.objectContaining({ section: "account", field: "name" }))

    const account = await identity.loadAccount(ctx(member))
    expect(account.ok && account.data.fullName).toBe("Asha Rao")
    expect(account.ok && account.data.email).toBe(member.email)
    expect(account.ok && account.data.methods.googleEmail).toBeNull()
  })
})

describe("profile photo", () => {
  async function uploadPhoto(user: TestUser) {
    const created = await identity.createAvatarUpload(ctx(user), { contentType: "image/png", size: PNG.length })
    if (!created.ok) throw new Error(`createAvatarUpload failed: ${created.error.code}`)
    uploaded.push(created.data.path)
    const sent = await user.client.storage
      .from("avatars")
      .uploadToSignedUrl(created.data.path, created.data.token, PNG, { contentType: "image/png" })
    expect(sent.error).toBeNull()
    return created.data.path
  }

  it("saves a photo, deletes the one it replaces, and removes it", async () => {
    const first = await uploadPhoto(member)
    expect((await identity.saveAvatar(ctx(member), { path: first })).ok).toBe(true)
    const second = await uploadPhoto(member)
    expect((await identity.saveAvatar(ctx(member), { path: second })).ok).toBe(true)

    const bucket = adminClient().storage.from("avatars")
    expect((await bucket.exists(first)).data).toBe(false)
    const account = await identity.loadAccount(ctx(member))
    expect(account.ok && account.data.avatarUrl).toContain(second)

    expect((await identity.removeAvatar(ctx(member))).ok).toBe(true)
    expect((await bucket.exists(second)).data).toBe(false)
    const after = await identity.loadAccount(ctx(member))
    expect(after.ok && after.data.avatarUrl).toBeNull()
  })

  it("refuses another person's path and a file that was never uploaded", async () => {
    const theirs = await identity.saveAvatar(ctx(member), { path: `${owner.userId}/x.png` })
    expect(!theirs.ok && theirs.error.code).toBe("VALIDATION")
    const missing = await identity.saveAvatar(ctx(member), { path: `${member.userId}/never-uploaded.png` })
    expect(!missing.ok && missing.error.message).toBe(identity.ACCOUNT_ERRORS.avatarMissing)
  })
})

describe("changePassword", () => {
  it("refuses a wrong current password, then changes it and signs out other devices", async () => {
    const person = await memberWithTwoSessions("acct-pw")
    const next = `New-${Date.now()}-pass1`

    const wrong = await identity.changePassword(
      ctx(person),
      changePasswordSchema.parse({ currentPassword: "not-it-1", newPassword: next }),
    )
    expect(!wrong.ok && wrong.error.fieldErrors?.currentPassword).toEqual([identity.ACCOUNT_ERRORS.wrongPassword])

    const changed = await identity.changePassword(
      ctx(person),
      changePasswordSchema.parse({ currentPassword: person.password, newPassword: next }),
    )
    expect(changed.ok).toBe(true)
    expect(await stillSignedIn(person.there)).toBe(false)
    expect(await stillSignedIn(person.client)).toBe(true)

    const withNew = await signInWithRetry(anonymousClient(), { email: person.email, password: next })
    expect(withNew.error).toBeNull()
  }, 60_000)
})

describe("signOutOtherDevices", () => {
  it("ends the other session and keeps this one", async () => {
    const person = await memberWithTwoSessions("acct-devices")
    expect((await identity.signOutOtherDevices(ctx(person))).ok).toBe(true)
    expect(await stillSignedIn(person.there)).toBe(false)
    expect(await stillSignedIn(person.client)).toBe(true)
    expect(track).toHaveBeenCalledWith("settings_updated", expect.objectContaining({ field: "sessions" }))
  }, 60_000)
})

describe("refusals that send nothing", () => {
  it("won't change to the email you already have", async () => {
    const same = await identity.changeEmail(ctx(member), { email: member.email }, { returnTo: "/x" })
    expect(!same.ok && same.error.code).toBe("VALIDATION")
  })

  it("won't unlink Google when it isn't linked", async () => {
    const result = await identity.unlinkGoogle(ctx(member))
    expect(!result.ok && result.error.code).toBe("NOT_FOUND")
  })
})
