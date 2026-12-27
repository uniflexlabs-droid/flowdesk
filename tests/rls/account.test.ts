import { createHash, randomUUID } from "node:crypto"

import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { adminClient, anonymousClient, cleanup, createTestUser, runId, type TestClient } from "../fixtures/factories"
import { actors, type Actors } from "./helpers"

// U12e (docs/specs/U12e-account.md), migration u12_account: the `avatars`
// bucket, profiles.avatar_path, my_sign_in_methods and verify_my_password.
// ST-01: account settings are the user's own.

const DENIED = "42501"
const CHECK = "23514"
const BAD_INPUT = "22023"
const TOO_MANY = "P0429"

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

let a: Actors
const uploaded: string[] = []
const limitKeys: string[] = []
const extraUsers: string[] = []

beforeAll(async () => {
  a = await actors()
}, 60_000)

afterAll(async () => {
  const admin = adminClient()
  if (uploaded.length > 0) await admin.storage.from("avatars").remove(uploaded)
  if (limitKeys.length > 0) await admin.from("rate_limits").delete().in("key", limitKeys)
  for (const id of extraUsers) await admin.auth.admin.deleteUser(id)
  await cleanup()
}, 60_000)

const avatarPath = (userId: string, ext = "png") => `${userId}/rls-${runId}-${randomUUID().slice(0, 8)}.${ext}`

async function upload(client: TestClient, path: string, contentType = "image/png") {
  const result = await client.storage.from("avatars").upload(path, PNG, { contentType })
  if (!result.error) uploaded.push(path)
  return result
}

describe("avatars bucket", () => {
  it("lets each person upload, replace and delete in their own folder", async () => {
    const path = avatarPath(a.member.userId)
    expect((await upload(a.member.client, path)).error).toBeNull()
    const replaced = await a.member.client.storage.from("avatars").upload(path, PNG, { contentType: "image/png", upsert: true })
    expect(replaced.error).toBeNull()
    const removed = await a.member.client.storage.from("avatars").remove([path])
    expect(removed.error).toBeNull()
    expect(removed.data).toHaveLength(1)
  })

  it("refuses another person's folder, anon, a nested path and SVG", async () => {
    for (const name of ["owner", "admin", "client", "outsider"] as const) {
      expect((await upload(a[name].client, avatarPath(a.member.userId))).error, name).not.toBeNull()
    }
    expect((await upload(a.anon, avatarPath(a.member.userId))).error).not.toBeNull()
    expect((await upload(a.member.client, `${a.member.userId}/x/rls-${runId}.png`)).error).not.toBeNull()
    expect((await upload(a.member.client, avatarPath(a.member.userId, "svg"), "image/svg+xml")).error).not.toBeNull()
  })

  it("doesn't let anyone else delete a person's photo", async () => {
    const path = avatarPath(a.owner.userId)
    expect((await upload(a.owner.client, path)).error).toBeNull()
    for (const name of ["admin", "member", "client", "outsider"] as const) {
      const attempt = await a[name].client.storage.from("avatars").remove([path])
      expect(attempt.data ?? [], name).toHaveLength(0)
    }
    expect((await adminClient().storage.from("avatars").exists(path)).data).toBe(true)
  })
})

describe("profiles.avatar_path", () => {
  const setPath = (client: TestClient, userId: string, path: string | null) =>
    client.from("profiles").update({ avatar_path: path }).eq("id", userId).select("id")

  it("takes only a path in the person's own avatars folder", async () => {
    const { userId, client } = a.admin
    expect((await setPath(client, userId, `${a.member.userId}/a.png`)).error?.code).toBe(CHECK)
    expect((await setPath(client, userId, `${userId}/a.svg`)).error?.code).toBe(CHECK)
    expect((await setPath(client, userId, `https://example.com/a.png`)).error?.code).toBe(CHECK)
    const own = await setPath(client, userId, `${userId}/a.png`)
    expect(own.error).toBeNull()
    expect(own.data).toHaveLength(1)
    expect((await setPath(client, userId, null)).error).toBeNull()
  })

  it("changes only your own row (ST-01)", async () => {
    for (const name of ["owner", "admin", "client", "outsider"] as const) {
      const attempt = await a[name].client
        .from("profiles")
        .update({ full_name: "Changed by someone else" })
        .eq("id", a.member.userId)
        .select("id")
      expect(attempt.data ?? [], name).toHaveLength(0)
    }
    const anon = await a.anon.from("profiles").update({ full_name: "Anon" }).eq("id", a.member.userId).select("id")
    expect(anon.data ?? []).toHaveLength(0)
    const { data } = await adminClient().from("profiles").select("full_name").eq("id", a.member.userId).single()
    expect(data?.full_name).not.toBe("Changed by someone else")
  })

  it("keeps the other profile columns out of reach", async () => {
    const attempt = await a.member.client
      .from("profiles")
      .update({ last_workspace_id: a.otherWorkspaceId })
      .eq("id", a.member.userId)
    expect(attempt.error?.code).toBe(DENIED)
  })
})

describe("verify_my_password: an account made with an email link", () => {
  // Auth stores a random password for it, so no typed password matches: the
  // Account page offers the reset link instead (U12e).
  it("matches nothing the person could type", async () => {
    const email = `rls+${runId}-linkonly@example.com`
    const admin = adminClient()
    const link = await admin.auth.admin.generateLink({ type: "magiclink", email })
    if (link.error || !link.data.properties?.hashed_token || !link.data.user) {
      throw new Error(`generateLink failed: ${link.error?.code}`)
    }
    extraUsers.push(link.data.user.id)
    limitKeys.push(createHash("sha256").update(`verify_password:${link.data.user.id}`).digest("hex"))
    const client = anonymousClient()
    const verified = await client.auth.verifyOtp({ type: "signup", token_hash: link.data.properties.hashed_token })
    expect(verified.error).toBeNull()
    expect((await client.rpc("verify_my_password", { p_password: "anything1" })).data).toBe(false)
  })
})

describe("verify_my_password", () => {
  it("checks the caller's own password, then stops after 10 tries in 15 minutes", async () => {
    const user = await createTestUser("verify")
    limitKeys.push(createHash("sha256").update(`verify_password:${user.userId}`).digest("hex"))
    const { data: account } = await adminClient().auth.admin.getUserById(user.userId)
    expect(account.user?.email).toBe(user.email)

    // A wrong one is false; refused input is an error, not a try.
    expect((await user.client.rpc("verify_my_password", { p_password: "wrong-pass1" })).data).toBe(false)
    expect((await user.client.rpc("verify_my_password", { p_password: "" })).error?.code).toBe(BAD_INPUT)

    for (let i = 0; i < 9; i++) await user.client.rpc("verify_my_password", { p_password: "wrong-pass1" })
    const limited = await user.client.rpc("verify_my_password", { p_password: "wrong-pass1" })
    expect(limited.error?.code).toBe(TOO_MANY)
  }, 60_000)

  it("is true for the right password", async () => {
    const { client, userId } = a.outsider
    limitKeys.push(createHash("sha256").update(`verify_password:${userId}`).digest("hex"))
    // The fixtures don't keep passwords for actors: set a known one with the secret key.
    const known = `Known-${randomUUID()}-a1`
    const set = await adminClient().auth.admin.updateUserById(userId, { password: known })
    expect(set.error).toBeNull()
    expect((await client.rpc("verify_my_password", { p_password: known })).data).toBe(true)
    expect((await client.rpc("verify_my_password", { p_password: `${known}x` })).data).toBe(false)
  })

  it("refuses anon", async () => {
    const { error } = await a.anon.rpc("verify_my_password", { p_password: "anything1" })
    expect(error).not.toBeNull()
  })
})
