import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { addMember, adminClient, cleanup, createTestAccount, type TestAccount } from "../fixtures/factories"
import { ACTOR_NAMES, actors, clientOf, expectWriteDenied, type Actors, type ActorName } from "./helpers"

// §5.3 matrix for profiles (U06). Your own profile always; staff see every
// co-member; a client sees staff only, never another client of the studio.
// You edit only your own name and avatar; last_workspace_id changes only
// through set_last_workspace. Profiles are made by the sign-up trigger.

const PERMISSION_DENIED = "42501"

let a: Actors
let otherClient: TestAccount
let everyone: string[]

beforeAll(async () => {
  a = await actors()
  otherClient = await createTestAccount("other-client")
  await addMember(a.workspaceId, otherClient, "client")
  everyone = [a.owner, a.admin, a.member, a.client, otherClient].map((u) => u.userId)
}, 60_000)

afterAll(async () => {
  await cleanup()
}, 60_000)

async function visible(name: ActorName) {
  const { data, error } = await clientOf(a, name).from("profiles").select("id").in("id", [...everyone, a.outsider.userId])
  return { ids: (data ?? []).map((p) => p.id).sort(), code: error?.code ?? null }
}

describe("profiles: select", () => {
  it("anon is refused", async () => {
    expect(await visible("anon")).toEqual({ ids: [], code: PERMISSION_DENIED })
  })

  it("the outsider sees only themselves", async () => {
    expect((await visible("outsider")).ids).toEqual([a.outsider.userId])
  })

  it.each(["owner", "admin", "member"] as const)("the %s sees every co-member, clients included", async (name) => {
    expect((await visible(name)).ids).toEqual([...everyone].sort())
  })

  it("a client sees staff and themselves, not the other client", async () => {
    expect((await visible("client")).ids).toEqual([a.owner, a.admin, a.member, a.client].map((u) => u.userId).sort())
  })
})

describe("profiles: writes", () => {
  describe.each(ACTOR_NAMES)("%s", (name) => {
    it("can't insert", async () => {
      const code = await expectWriteDenied(clientOf(a, name), "profiles", {
        op: "insert",
        row: { id: a.owner.userId, full_name: "Forged" },
      })
      expect(code).toBe(PERMISSION_DENIED)
    })

    it("can't rename someone else", async () => {
      const target = name === "member" ? a.admin : a.member
      const before = await adminClient().from("profiles").select("full_name").eq("id", target.userId).single()
      await expectWriteDenied(clientOf(a, name), "profiles", {
        op: "update",
        set: { full_name: "Renamed by someone else" },
        match: { id: target.userId },
      })
      const after = await adminClient().from("profiles").select("full_name").eq("id", target.userId).single()
      expect(after.data?.full_name).toBe(before.data?.full_name)
    })

    it("can't delete a profile", async () => {
      const code = await expectWriteDenied(clientOf(a, name), "profiles", {
        op: "delete",
        match: { id: name === "anon" ? a.owner.userId : a[name].userId },
      })
      expect(code).toBe(PERMISSION_DENIED)
    })
  })

  it("you can rename yourself", async () => {
    const { data, error } = await a.member.client
      .from("profiles")
      .update({ full_name: "Member Renamed" })
      .eq("id", a.member.userId)
      .select("full_name")
    expect(error).toBeNull()
    expect(data).toEqual([{ full_name: "Member Renamed" }])
  })

  it("you can't set your last workspace directly", async () => {
    const code = await expectWriteDenied(a.member.client, "profiles", {
      op: "update",
      set: { last_workspace_id: a.otherWorkspaceId },
      match: { id: a.member.userId },
    })
    expect(code).toBe(PERMISSION_DENIED)
  })
})
