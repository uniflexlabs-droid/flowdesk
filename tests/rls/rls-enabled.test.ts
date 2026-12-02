import { describe, expect, it } from "vitest"

import { adminClient, anonymousClient } from "../fixtures/factories"
import { signInTestUser } from "./helpers"

// U04-AC-01: every table in public has row-level security on. A new table
// without it (or one where it was switched off) makes this file, and so
// db:test, fail. Supabase's ensure_rls event trigger also switches RLS on for
// new tables in DEV; this check doesn't rely on it.

describe("row-level security", () => {
  it("is enabled on every table in public", async () => {
    const { data, error } = await adminClient().rpc("tables_without_rls")
    expect(error).toBeNull()
    expect(data, "tables in public with row-level security off").toEqual([])
  })

  it("the check can't be called anonymously", async () => {
    const { data, error } = await anonymousClient().rpc("tables_without_rls")
    expect(data).toBeNull()
    expect(error?.code).toBe("42501")
  })

  it("the check can't be called by a signed-in user", async () => {
    const user = await signInTestUser("A")
    const { data, error } = await user.client.rpc("tables_without_rls")
    expect(data).toBeNull()
    expect(error?.code).toBe("42501")
  })
})
