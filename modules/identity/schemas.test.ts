import { describe, expect, it } from "vitest"

import { SETUP_MESSAGES, workspaceSetupSchema } from "./schemas"

// Workspace setup fields (PG-01 §5 step 3, SU-AC-04, SU-AC-10, SU-AC-11).

const valid = { fullName: "Priya Sharma", kind: "business", workspaceName: "Meraki Studio" } as const

function errors(input: unknown) {
  const result = workspaceSetupSchema.safeParse(input)
  if (result.success) return {}
  // The first message per field, as the form shows it.
  const out: Record<string, string> = {}
  for (const issue of result.error.issues) out[issue.path.join(".")] ??= issue.message
  return out
}

describe("workspaceSetupSchema", () => {
  it("trims and returns the four fields, team size null when skipped", () => {
    expect(workspaceSetupSchema.parse({ ...valid, fullName: "  Priya Sharma ", workspaceName: " Meraki Studio " })).toEqual({
      fullName: "Priya Sharma",
      kind: "business",
      workspaceName: "Meraki Studio",
      teamSizeBand: null,
    })
  })

  it("needs your name, 1 to 80 characters", () => {
    expect(errors({ ...valid, fullName: "   " }).fullName).toBe(SETUP_MESSAGES.nameRequired)
    expect(errors({ ...valid, fullName: undefined }).fullName).toBe(SETUP_MESSAGES.nameRequired)
    expect(workspaceSetupSchema.safeParse({ ...valid, fullName: "A" }).success).toBe(true)
    expect(workspaceSetupSchema.safeParse({ ...valid, fullName: "x".repeat(80) }).success).toBe(true)
    expect(errors({ ...valid, fullName: "x".repeat(81) }).fullName).toBe(SETUP_MESSAGES.nameLength)
  })

  it.each([null, undefined, "", "client", "owner"])("needs a type: refuses %j", (kind) => {
    expect(errors({ ...valid, kind }).kind).toBe(SETUP_MESSAGES.kindRequired)
  })

  it("needs a workspace name of 2 to 60 characters, trimmed", () => {
    expect(errors({ ...valid, workspaceName: "  " }).workspaceName).toBe(SETUP_MESSAGES.workspaceNameRequired)
    expect(errors({ ...valid, workspaceName: "M" }).workspaceName).toBe(SETUP_MESSAGES.workspaceNameLength)
    expect(workspaceSetupSchema.safeParse({ ...valid, workspaceName: "Mx" }).success).toBe(true)
    expect(workspaceSetupSchema.safeParse({ ...valid, workspaceName: `  ${"x".repeat(60)}  ` }).success).toBe(true)
    expect(errors({ ...valid, workspaceName: "x".repeat(61) }).workspaceName).toBe(SETUP_MESSAGES.workspaceNameLength)
  })

  it.each(["2-5", "6-10", "11-20", "21-50", "50+"])("takes team size %s for a Business", (teamSizeBand) => {
    expect(workspaceSetupSchema.parse({ ...valid, teamSizeBand }).teamSizeBand).toBe(teamSizeBand)
  })

  it("refuses other team sizes, and any team size for a Freelancer", () => {
    expect(errors({ ...valid, teamSizeBand: "1" }).teamSizeBand).toBe(SETUP_MESSAGES.teamSizeInvalid)
    expect(errors({ ...valid, kind: "freelancer", teamSizeBand: "2-5" }).teamSizeBand).toBe(
      SETUP_MESSAGES.teamSizeBusinessOnly,
    )
    expect(workspaceSetupSchema.parse({ ...valid, kind: "freelancer", teamSizeBand: null }).teamSizeBand).toBeNull()
  })

  it("drops role, workspace and user IDs from the request (SU-AC-10)", () => {
    const parsed = workspaceSetupSchema.parse({
      ...valid,
      role: "owner",
      workspaceId: "00000000-0000-0000-0000-000000000001",
      userId: "00000000-0000-0000-0000-000000000002",
    })
    expect(Object.keys(parsed).sort()).toEqual(["fullName", "kind", "teamSizeBand", "workspaceName"])
  })
})
