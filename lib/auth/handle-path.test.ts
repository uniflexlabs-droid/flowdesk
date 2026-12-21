import { describe, expect, it } from "vitest"

import { movedHandlePath } from "./handle-path"

describe("movedHandlePath (U12-AC-02)", () => {
  it("keeps the page and the query under the new handle", () => {
    expect(movedHandlePath("/w/old-name/settings/team?invite=1", "old-name", "new-name")).toBe(
      "/w/new-name/settings/team?invite=1",
    )
    expect(movedHandlePath("/w/old-name", "old-name", "new-name")).toBe("/w/new-name")
    expect(movedHandlePath("/w/old-name?x=1", "old-name", "new-name")).toBe("/w/new-name?x=1")
  })

  it("matches the old handle in any case or encoding", () => {
    expect(movedHandlePath("/w/Old-Name/dashboard", "old-name", "new-name")).toBe("/w/new-name/dashboard")
    expect(movedHandlePath("/w/old%2Dname/dashboard", "old-name", "new-name")).toBe("/w/new-name/dashboard")
  })

  it("falls back to the workspace root for anything else", () => {
    expect(movedHandlePath(null, "old-name", "new-name")).toBe("/w/new-name")
    expect(movedHandlePath("/w/other/dashboard", "old-name", "new-name")).toBe("/w/new-name")
    expect(movedHandlePath("/settings", "old-name", "new-name")).toBe("/w/new-name")
    expect(movedHandlePath("https://evil.example/w/old-name", "old-name", "new-name")).toBe("/w/new-name")
    expect(movedHandlePath("/w/%E0%A4%A/x", "old-name", "new-name")).toBe("/w/new-name")
  })

  it("never leaves the new workspace's path", () => {
    expect(movedHandlePath("/w/old-name//evil.example", "old-name", "new-name")).toBe("/w/new-name//evil.example")
    expect(movedHandlePath("/w/old-name/x#frag", "old-name", "new-name")).toBe("/w/new-name/x")
  })
})
