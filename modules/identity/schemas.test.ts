import { describe, expect, it } from "vitest"

import {
  ACCOUNT_MESSAGES,
  avatarUploadSchema,
  changeEmailSchema,
  changePasswordSchema,
  profileSchema,
  SETUP_MESSAGES,
  TEAM_MESSAGES,
  acceptInviteSchema,
  inviteMemberSchema,
  inviteTokenSchema,
  resendInviteSchema,
  updateMemberSchema,
  workspaceSetupSchema,
} from "./schemas"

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

// Invite a member (PG-02 §5.1, SI-AC-11).
describe("inviteMemberSchema", () => {
  const invite = { name: "Asha Rao", email: "Asha@Meraki.in", jobTitle: "Designer", role: "admin" } as const

  it("trims, lowercases the email and defaults access to Member", () => {
    expect(inviteMemberSchema.parse({ ...invite, name: " Asha Rao ", role: undefined })).toEqual({
      name: "Asha Rao",
      email: "asha@meraki.in",
      jobTitle: "Designer",
      role: "member",
    })
  })

  it("turns an empty job title into null", () => {
    expect(inviteMemberSchema.parse({ ...invite, jobTitle: "  " }).jobTitle).toBeNull()
    expect(inviteMemberSchema.parse({ ...invite, jobTitle: undefined }).jobTitle).toBeNull()
  })

  it("refuses a missing or long name, a bad email, a long job title and any other access", () => {
    const issues = (input: unknown) => {
      const result = inviteMemberSchema.safeParse(input)
      return result.success ? [] : result.error.issues.map((issue) => issue.message)
    }
    expect(issues({ ...invite, name: " " })).toEqual([TEAM_MESSAGES.nameRequired])
    expect(issues({ ...invite, name: "x".repeat(81) })).toEqual([TEAM_MESSAGES.nameLength])
    expect(issues({ ...invite, email: "asha@" })).toEqual([TEAM_MESSAGES.emailInvalid])
    expect(issues({ ...invite, jobTitle: "x".repeat(81) })).toEqual([TEAM_MESSAGES.jobTitleLength])
    expect(issues({ ...invite, role: "owner" })).toEqual([TEAM_MESSAGES.accessInvalid])
  })

  it("drops keys the form doesn't own", () => {
    const parsed = inviteMemberSchema.parse({ ...invite, workspaceId: "x", invitedBy: "y" })
    expect(Object.keys(parsed).sort()).toEqual(["email", "jobTitle", "name", "role"])
  })
})

describe("team action schemas", () => {
  const id = "4b1e3c1a-6a8f-4f2b-9d3e-2c1b0a9f8e7d"

  it("resend defaults to email and accepts a copied link", () => {
    expect(resendInviteSchema.parse({ invitationId: id })).toEqual({ invitationId: id, channel: "email" })
    expect(resendInviteSchema.parse({ invitationId: id, channel: "copied_link" }).channel).toBe("copied_link")
    expect(resendInviteSchema.safeParse({ invitationId: "nope" }).success).toBe(false)
  })

  it("member updates take only Member or Admin", () => {
    expect(updateMemberSchema.safeParse({ userId: id, role: "owner" }).success).toBe(false)
    expect(updateMemberSchema.parse({ userId: id, role: "member", jobTitle: "" })).toEqual({ userId: id, role: "member", jobTitle: null })
  })

  it("invite tokens are base64url of a sane length", () => {
    expect(inviteTokenSchema.safeParse({ token: "a".repeat(43) }).success).toBe(true)
    expect(inviteTokenSchema.safeParse({ token: "short" }).success).toBe(false)
    expect(inviteTokenSchema.safeParse({ token: `${"a".repeat(40)}/..` }).success).toBe(false)
  })

  it("accepting takes the token and an optional trimmed name, and drops a role (SI-AC-11)", () => {
    const token = "a".repeat(43)
    expect(acceptInviteSchema.parse({ token, role: "admin", workspaceId: "x" })).toEqual({ token })
    expect(acceptInviteSchema.parse({ token, fullName: "  Asha Rao " })).toEqual({ token, fullName: "Asha Rao" })
    expect(acceptInviteSchema.safeParse({ token, fullName: "" }).success).toBe(false)
    expect(acceptInviteSchema.safeParse({ token, fullName: "a".repeat(81) }).success).toBe(false)
  })
})

describe("account schemas (U12e)", () => {
  it("profile takes a trimmed name of 1 to 80 characters", () => {
    expect(profileSchema.parse({ fullName: "  Asha Rao " })).toEqual({ fullName: "Asha Rao" })
    expect(profileSchema.safeParse({ fullName: "  " }).success).toBe(false)
    expect(profileSchema.safeParse({ fullName: "a".repeat(81) }).success).toBe(false)
  })

  it("a new email is trimmed, lowercased and valid", () => {
    expect(changeEmailSchema.parse({ email: " Asha@Studio.IN " })).toEqual({ email: "asha@studio.in" })
    expect(changeEmailSchema.safeParse({ email: "asha" }).success).toBe(false)
  })

  it("a change needs the current password, and the new one follows the sign-up rules", () => {
    const current = "old-pass1"
    expect(changePasswordSchema.safeParse({ newPassword: "longenough1" }).success).toBe(false)
    expect(changePasswordSchema.safeParse({ currentPassword: current, newPassword: "short1" }).success).toBe(false)
    expect(changePasswordSchema.safeParse({ currentPassword: current, newPassword: "longenough" }).success).toBe(false)
    expect(changePasswordSchema.parse({ currentPassword: current, newPassword: "longenough1" })).toEqual({
      currentPassword: current,
      newPassword: "longenough1",
    })
  })

  it("a change can't reuse the current password", () => {
    const same = changePasswordSchema.safeParse({ currentPassword: "longenough1", newPassword: "longenough1" })
    expect(same.success).toBe(false)
    expect(same.error?.issues[0]?.message).toBe(ACCOUNT_MESSAGES.newPasswordSame)
    expect(changePasswordSchema.safeParse({ currentPassword: "old-pass1", newPassword: "longenough1" }).success).toBe(true)
  })

  it("a photo is PNG, JPEG or WebP up to 1 MB", () => {
    expect(avatarUploadSchema.safeParse({ contentType: "image/png", size: 1024 }).success).toBe(true)
    expect(avatarUploadSchema.safeParse({ contentType: "image/svg+xml", size: 1024 }).success).toBe(false)
    expect(avatarUploadSchema.safeParse({ contentType: "image/jpeg", size: 1024 * 1024 + 1 }).success).toBe(false)
    expect(avatarUploadSchema.safeParse({ contentType: "image/webp", size: 0 }).success).toBe(false)
  })
})
