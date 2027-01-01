import type { Page } from "@playwright/test"

import { expect, test } from "../helpers/streaming"

import * as fixtures from "../../fixtures/factories"
import { expectNoSeriousA11yIssues } from "../helpers/axe"
import {
  adminClient,
  cleanupAll,
  confirmPath,
  createOwnerAccount,
  createTestAccount,
  newSignUpEmail,
  testIp,
} from "../helpers/auth-admin"
import { signInThroughUi } from "../helpers/sign-in"

// U11c against DEV (A-16): /invite/[token] in every PG-02 §5.3 state, the
// invited email locked on sign-in, and invite → accept end to end. Invites are
// made by the Owner through invite_member (or the fixture, for states it can't
// make), and each test opens /invite/<token> from the token it was given, not
// from NEXT_PUBLIC_SITE_URL (U11b follow-up).

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": testIp() })
})
test.afterAll(async () => {
  await fixtures.cleanup()
  await cleanupAll()
})
// UI sign-ins may wait out Supabase's per-IP burst limit (helpers/sign-in.ts).
test.describe.configure({ timeout: 180_000 })

const UNUSABLE = "This invite has expired or was cancelled"
const invitePath = (token: string) => `/invite/${token}`

type Studio = { owner: fixtures.TestUser; workspaceId: string; name: string; handle: string }

/** A Business workspace whose Owner has a signed-in client, to send real invites. */
async function studio(label: string): Promise<Studio> {
  const owner = await fixtures.createTestUser(label)
  await owner.client.from("profiles").update({ full_name: "Priya Sharma" }).eq("id", owner.userId)
  const workspaceId = await fixtures.createTestWorkspace(owner)
  const { data, error } = await adminClient().from("workspaces").select("name, handle").eq("id", workspaceId).single()
  if (error) throw new Error(`Could not read the workspace: ${error.code}`)
  return { owner, workspaceId, name: data.name, handle: data.handle }
}

/** invite_member as the Owner; returns the raw token (only its hash is stored). */
async function invite(s: Studio, email: string, role: "member" | "admin" = "member") {
  const { data, error } = await s.owner.client
    .rpc("invite_member", { p_workspace_id: s.workspaceId, p_email: email, p_name: "Invitee", p_job_title: "", p_role: role })
    .single()
  if (error) throw new Error(`Could not invite: ${error.code} ${error.message}`)
  return { id: data.invitation_id, token: data.token }
}

async function memberships(workspaceId: string, userId: string): Promise<number> {
  const { count, error } = await adminClient()
    .from("workspace_members")
    .select("user_id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
  if (error) throw new Error(`Could not count memberships: ${error.code}`)
  return count ?? 0
}

/** Every path the browser opened, to prove a step never happened. */
function visitedPaths(page: Page): string[] {
  const paths: string[] = []
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) paths.push(new URL(frame.url()).pathname)
  })
  return paths
}

test("a new invitee joins through the email link, names themselves and never sees workspace setup", async ({ page }) => {
  const s = await studio("inv-new-owner")
  const email = newSignUpEmail("inv-new")
  const { token } = await invite(s, email)
  const paths = visitedPaths(page)

  // Signed out: Proxy lets the page through, which shows the invite and the locked email.
  await page.goto(invitePath(token))
  await expect(page.getByRole("heading", { level: 1, name: `Join ${s.name}` })).toBeVisible()
  await expect(page.getByText("Priya Sharma invited you as Member.")).toBeVisible()
  const field = page.getByLabel("Email")
  await expect(field).toHaveValue(email)
  await expect(field).toHaveAttribute("readonly", "")
  await expect(page.getByRole("button", { name: "Email me a sign-in link" })).toBeVisible()
  await expect(page).toHaveTitle(/Invite/)
  await expectNoSeriousA11yIssues(page)

  // The emailed link (DEV has no SMTP: generateLink makes the same one) comes back here.
  await page.goto(`${await confirmPath("magiclink", email)}&next=${encodeURIComponent(invitePath(token))}`)
  await expect(page).toHaveURL(new RegExp(`/invite/${token}$`))
  await expect(page.getByRole("button", { name: `Join ${s.name}` })).toBeVisible()
  await expectNoSeriousA11yIssues(page)

  await page.getByRole("button", { name: `Join ${s.name}` }).click()
  await expect(page.getByText("Enter your name")).toBeVisible()
  await page.getByLabel("Your name").fill("Asha Rao")
  await page.getByRole("button", { name: `Join ${s.name}` }).click()

  // PG-02 §4: a Member lands on Dashboard until My work exists (U18).
  await expect(page).toHaveURL(new RegExp(`/w/${s.handle}/dashboard$`))
  expect(paths).not.toContain("/onboarding")

  const user = (await adminClient().from("invitations").select("accepted_by, status").eq("workspace_id", s.workspaceId).single()).data
  expect(user?.status).toBe("accepted")
  const profile = await adminClient().from("profiles").select("full_name").eq("id", user?.accepted_by ?? "").single()
  expect(profile.data?.full_name).toBe("Asha Rao")
  expect(await memberships(s.workspaceId, user?.accepted_by ?? "")).toBe(1)

  // SI-BR-05: the used link now goes to the landing page.
  await page.goto(invitePath(token))
  await expect(page).toHaveURL(new RegExp(`/w/${s.handle}/dashboard$`))
})

test("an existing account signs in with the email locked and joins once, even on a double click", async ({ page }) => {
  const s = await studio("inv-pw-owner")
  const account = await createTestAccount("inv-pw")
  const { token } = await invite(s, account.email, "admin")

  await page.goto(invitePath(token))
  await page.getByRole("link", { name: "Sign in with a password" }).click()
  await expect(page).toHaveURL(/\/auth\/login\?next=/)
  const email = page.getByLabel("Email").filter({ visible: true })
  await expect(email).toHaveValue(account.email)
  await expect(email).toHaveAttribute("readonly", "")
  // The invite page may still be in the DOM, hidden, after a client navigation.
  await expect(page.getByText("This invite is for this email.").filter({ visible: true })).toBeVisible()

  // The helper skips the locked email and waits out Supabase's per-IP limit (Q-07).
  await signInThroughUi(page, account.email, account.password, invitePath(token))
  await expect(page).toHaveURL(new RegExp(`/invite/${token}$`))
  await expect(page.getByText("invited you as Admin.")).toBeVisible()

  await page.getByLabel("Your name").fill("Ravi Menon")
  const join = page.getByRole("button", { name: `Join ${s.name}` })
  await join.dblclick()
  await expect(page).toHaveURL(new RegExp(`/w/${s.handle}/dashboard$`))
  // SI-AC-08: one membership, with the invite's role (SI-BR-07).
  expect(await memberships(s.workspaceId, account.userId)).toBe(1)
  const { data } = await adminClient()
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", s.workspaceId)
    .eq("user_id", account.userId)
    .single()
  expect(data?.role).toBe("admin")
})

test("another account sees the masked email and can sign out and continue (SI-AC-06)", async ({ page }) => {
  const s = await studio("inv-wrong-owner")
  const intended = await createTestAccount("inv-intended")
  const { token } = await invite(s, intended.email)
  const other = await createOwnerAccount("inv-other")

  await signInThroughUi(page, other.email, other.password)
  await expect(page).toHaveURL(new RegExp(`/w/${other.handle}/dashboard$`))

  await page.goto(invitePath(token))
  await expect(page.getByRole("heading", { level: 1, name: "This invite is for another email" })).toBeVisible()
  const masked = `${intended.email.slice(0, 1)}•••${intended.email.slice(intended.email.lastIndexOf("@"))}`
  await expect(page.getByText(`This invite to ${s.name} is for ${masked}.`)).toBeVisible()
  await expect(page.getByText(intended.email)).toHaveCount(0)
  await expect(page.getByRole("button", { name: /Join/ })).toHaveCount(0)
  await expectNoSeriousA11yIssues(page)

  // Back from Google with the wrong account: the Google wording.
  await page.goto(`${invitePath(token)}?via=google`)
  await expect(page.getByText("This Google account uses a different email.", { exact: false })).toBeVisible()

  await page.getByRole("button", { name: "Sign out and continue" }).click()
  await expect(page).toHaveURL(/\/auth\/login\?next=/)
  await expect(page.getByLabel("Email").filter({ visible: true })).toHaveValue(intended.email)
  expect(await memberships(s.workspaceId, other.userId)).toBe(0)
})

test("expired, cancelled, resent-over and made-up links all show the same screen (SI-AC-07)", async ({ page }) => {
  const s = await studio("inv-dead-owner")
  const expired = await fixtures.createTestInvitation(s.workspaceId, {
    kind: "member",
    email: newSignUpEmail("inv-expired"),
    role: "member",
    invitedBy: s.owner.userId,
    expiresAt: new Date(Date.now() - 60_000),
  })
  const cancelled = await fixtures.createTestInvitation(s.workspaceId, {
    kind: "member",
    email: newSignUpEmail("inv-cancelled"),
    role: "member",
    status: "cancelled",
  })
  const resentEmail = newSignUpEmail("inv-resent")
  const first = await invite(s, resentEmail)
  const resent = await s.owner.client.rpc("resend_invitation", { p_invitation_id: first.id }).single()
  if (resent.error) throw new Error(`Could not resend: ${resent.error.code}`)

  const bodies: string[] = []
  for (const token of [expired.token, cancelled.token, first.token, "Z".repeat(43), "short"]) {
    await page.goto(invitePath(token))
    await expect(page.getByRole("heading", { level: 1, name: UNUSABLE })).toBeVisible()
    await expect(page.getByText("Ask the person who invited you to send a new one.")).toBeVisible()
    bodies.push(await page.locator("main").innerText())
  }
  // PG-02 §8: nothing on the page tells the three apart.
  expect(new Set(bodies).size).toBe(1)
  await expectNoSeriousA11yIssues(page)

  // The resent link works (SI-BR-03).
  await page.goto(invitePath(resent.data.token))
  await expect(page.getByRole("heading", { level: 1, name: `Join ${s.name}` })).toBeVisible()
})

test("with no seat free, accepting says so and joins no one (TM-03)", async ({ page }) => {
  const s = await studio("inv-seat-owner")
  const account = await createTestAccount("inv-seat")
  const { token } = await invite(s, account.email)
  // The Owner and this invite already fill two seats; one is allowed.
  await fixtures.addTestOverride(s.workspaceId, "seats.included", { limitValue: 1 })

  await signInThroughUi(page, account.email, account.password, invitePath(token))
  await expect(page).toHaveURL(new RegExp(`/invite/${token}$`))
  await page.getByLabel("Your name").fill("Nisha Iyer")
  await page.getByRole("button", { name: `Join ${s.name}` }).click()
  await expect(page.getByRole("alert").filter({ hasText: "This workspace has no free seats." })).toBeVisible()
  expect(await memberships(s.workspaceId, account.userId)).toBe(0)
})
