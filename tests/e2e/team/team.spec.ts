import { randomUUID } from "node:crypto"
import { readdir, readFile, rm } from "node:fs/promises"
import path from "node:path"

import type { Page } from "@playwright/test"

import { expect, test } from "../helpers/streaming"

import * as fixtures from "../../fixtures/factories"
import { expectNoSeriousA11yIssues } from "../helpers/axe"
import {
  adminClient,
  anonymousClient,
  cleanupAll,
  createAccountIn,
  createOwnerAccount,
  createTestAccount,
  createTestWorkspace,
  runId,
  signInWithRetry,
  testIp,
} from "../helpers/auth-admin"
import { openAccountMenu } from "../helpers/shell"
import { signInThroughUi } from "../helpers/sign-in"

// U11b against DEV (A-16): Settings › Team for the Owner, an Admin, a Member
// and a Freelancer; invites, member changes, the seat limit (TM-03) and a
// removed member's next request (SI-AC-10). The invite page itself is U11c.

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": testIp() })
})
test.afterAll(cleanupAll)
// This run's captured invite emails.
test.afterAll(async () => {
  const dir = path.join(process.cwd(), "tests", ".outbox")
  for (const name of await readdir(dir).catch(() => [] as string[])) {
    const file = path.join(dir, name)
    const email = JSON.parse(await readFile(file, "utf8").catch(() => "{}")) as { to?: string }
    if (email.to?.startsWith(`e2e+${runId}-`)) await rm(file, { force: true })
  }
})
// UI sign-ins may wait out Supabase's per-IP burst limit (helpers/sign-in.ts).
test.describe.configure({ timeout: 180_000 })

const NOT_FOUND = "Page not found"

const teamPath = (handle: string) => `/w/${handle}/settings/team`
const inviteEmail = (label: string) => `e2e+${runId}-${label}-${randomUUID().slice(0, 8)}@example.com`

async function setFullName(userId: string, fullName: string) {
  const { error } = await adminClient().from("profiles").update({ full_name: fullName }).eq("id", userId)
  if (error) throw new Error(`Could not set the name: ${error.code}`)
}

async function sendInvite(page: Page, { name, email, admin = false }: { name: string; email: string; admin?: boolean }) {
  const sheet = page.getByRole("dialog", { name: "Invite a member" })
  if (!(await sheet.isVisible())) await page.getByRole("button", { name: "Invite member" }).click()
  await sheet.getByLabel("Name").fill(name)
  await sheet.getByLabel("Work email").fill(email)
  if (admin) await sheet.getByRole("radio", { name: /Admin/ }).click()
  await sheet.getByRole("button", { name: "Send invite" }).click()
  await expect(sheet).toBeHidden()
}

/**
 * Captured emails to one address (lib/email/capture.ts writes them under
 * tests/.outbox; the Inngest dev server runs the send job, playwright.config.ts).
 */
async function outboxFor(to: string): Promise<{ subject: string; text: string }[]> {
  const dir = path.join(process.cwd(), "tests", ".outbox")
  const names = await readdir(dir).catch(() => [] as string[])
  const emails = await Promise.all(
    names.filter((name) => name.endsWith(".json")).map(async (name) => JSON.parse(await readFile(path.join(dir, name), "utf8"))),
  )
  return emails.filter((email: { to: string }) => email.to === to)
}

function inviteRow(page: Page, text: string) {
  return page.getByTestId("pending-invite-row").filter({ hasText: text })
}

function memberRow(page: Page, text: string) {
  return page.getByTestId("team-member-row").filter({ hasText: text })
}

test("the Owner invites from the account menu, resends, copies a new link and cancels", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  const owner = await createOwnerAccount("team-owner")
  await signInThroughUi(page, owner.email, owner.password)
  await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))
  await expect(page.getByTestId("setup-checklist")).toContainText("Invite your team")

  // PG-02 §6: "Invite members" opens Settings › Team with the sheet open.
  const menu = await openAccountMenu(page)
  await menu.getByRole("menuitem", { name: "Invite members" }).click()
  await expect(page).toHaveURL(new RegExp(`${teamPath(owner.handle)}\\?invite=1$`))
  const sheet = page.getByRole("dialog", { name: "Invite a member" })
  await expect(sheet).toBeVisible()
  await expect(sheet.getByRole("radio")).toHaveCount(2)
  await expectNoSeriousA11yIssues(page)

  const email = inviteEmail("sana")
  await sendInvite(page, { name: "Sana Shaikh", email })
  await expect(page.getByText(`Invite sent to ${email}.`)).toBeVisible()
  await expect(inviteRow(page, email)).toContainText("Pending")
  await expect(page.getByRole("heading", { level: 1, name: "Team" })).toBeVisible()
  await expect(page.getByText("2 of 5 seats used.")).toBeVisible()
  // One invite email, with the link to /invite/<token>.
  await expect.poll(async () => (await outboxFor(email)).length, { timeout: 30_000 }).toBe(1)
  const [sent] = await outboxFor(email)
  expect(sent?.text).toMatch(/\/invite\/[A-Za-z0-9_-]{16,}/)

  // SI-BR-04: the same address again resends; still one row.
  await sendInvite(page, { name: "Sana Shaikh", email })
  await expect(page.getByText(`Invite sent again to ${email}.`)).toBeVisible()
  await expect(inviteRow(page, email)).toHaveCount(1)
  // A resend is a new send with a new link (SI-BR-03).
  await expect.poll(async () => (await outboxFor(email)).length, { timeout: 30_000 }).toBe(2)

  await inviteRow(page, email).getByTestId("invite-actions").click()
  await page.getByRole("menuitem", { name: "Copy new link" }).click()
  await expect(page.getByText("New link copied. The emailed link no longer works.")).toBeVisible()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toMatch(/\/invite\/[A-Za-z0-9_-]{16,}$/)

  await inviteRow(page, email).getByTestId("invite-actions").click()
  await page.getByRole("menuitem", { name: "Cancel invite" }).click()
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancel invite" }).click()
  await expect(inviteRow(page, email)).toHaveCount(0)
  await expect(page.getByText("No pending invites")).toBeVisible()
  await expect(page).toHaveTitle(/Team/)
  await expectNoSeriousA11yIssues(page)

  // An invite counts as inviting the team: the checklist item is done.
  await sendInvite(page, { name: "Ravi Menon", email: inviteEmail("ravi") })
  await page.goto(`/w/${owner.handle}/dashboard`)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await expect(
    page.getByTestId("setup-checklist").getByTestId("setup-item").filter({ hasText: "Invite your team" }),
  ).toHaveAttribute("data-done", "true")
})

test("the Owner changes access and hands over ownership with type-to-confirm", async ({ page }) => {
  const owner = await createOwnerAccount("team-transfer")
  const admin = await createAccountIn("team-transfer-admin", owner.workspaceId, "admin")
  const member = await createAccountIn("team-transfer-member", owner.workspaceId, "member")
  await setFullName(admin.userId, "Arjun Rao")
  await setFullName(member.userId, "Meera Nair")
  await signInThroughUi(page, owner.email, owner.password, teamPath(owner.handle))
  await expect(page).toHaveURL(new RegExp(`${teamPath(owner.handle)}$`))

  // Member → Admin (Owner only, TM-01).
  await memberRow(page, "Meera Nair").getByTestId("member-actions").click()
  await page.getByRole("menuitem", { name: "Make Admin" }).click()
  await expect(memberRow(page, "Meera Nair")).toContainText("Admin")

  // TM-02: ownership goes to an Admin after typing their name.
  await memberRow(page, "Arjun Rao").getByTestId("member-actions").click()
  await page.getByRole("menuitem", { name: "Make owner" }).click()
  const dialog = page.getByRole("alertdialog")
  await expect(dialog.getByRole("button", { name: "Make owner" })).toBeDisabled()
  await expectNoSeriousA11yIssues(page)
  await dialog.getByLabel(/to confirm/).fill("Arjun Rao")
  await dialog.getByRole("button", { name: "Make owner" }).click()
  await expect(dialog).toBeHidden()

  await expect(memberRow(page, "Arjun Rao")).toContainText("Owner")
  await expect(memberRow(page, "(you)")).toContainText("Admin")
  // Now an Admin: no actions on the new Owner or the other Admin, and no Admin invites.
  await expect(memberRow(page, "Arjun Rao").getByTestId("member-actions")).toHaveCount(0)
  await expect(memberRow(page, "Meera Nair").getByTestId("member-actions")).toHaveCount(0)
  await page.getByRole("button", { name: "Invite member" }).click()
  const sheet = page.getByRole("dialog", { name: "Invite a member" })
  await expect(sheet.getByRole("radio")).toHaveCount(0)
  await expect(sheet).toContainText("They join as a Member")
})

test("a removed member's next request is the 404 (SI-AC-10)", async ({ page, browser }) => {
  const owner = await createOwnerAccount("team-remove")
  const member = await createAccountIn("team-remove-member", owner.workspaceId, "member")
  await setFullName(member.userId, "Kabir Das")

  // The member is signed in and reading the team list, without actions (§3.5).
  const memberContext = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": testIp() } })
  const memberPage = await memberContext.newPage()
  await signInThroughUi(memberPage, member.email, member.password, teamPath(owner.handle))
  await expect(memberPage).toHaveURL(new RegExp(`${teamPath(owner.handle)}$`))
  await expect(memberPage.getByTestId("team-member-row")).toHaveCount(2)
  await expect(memberPage.getByTestId("member-actions")).toHaveCount(0)
  await expect(memberPage.getByRole("button", { name: "Invite member" })).toHaveCount(0)
  await expect(memberPage.getByText("Pending invites")).toHaveCount(0)

  await signInThroughUi(page, owner.email, owner.password, teamPath(owner.handle))
  await memberRow(page, "Kabir Das").getByTestId("member-actions").click()
  await page.getByRole("menuitem", { name: "Remove from team" }).click()
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click()
  await expect(memberRow(page, "Kabir Das")).toHaveCount(0)

  // Still signed in, but the next request finds nothing.
  await memberPage.reload()
  await expect(memberPage.getByText(NOT_FOUND)).toBeVisible()
  await memberContext.close()
})

test("with every seat used, Invite gives way to the seat note (TM-03)", async ({ page }) => {
  const owner = await createOwnerAccount("team-seats")
  await fixtures.addTestOverride(owner.workspaceId, "seats.included", { limitValue: 1 })
  await signInThroughUi(page, owner.email, owner.password, teamPath(owner.handle))
  await expect(page).toHaveURL(new RegExp(`${teamPath(owner.handle)}$`))

  await expect(page.getByText("1 of 1 seat used.")).toBeVisible()
  await expect(page.getByRole("button", { name: "Invite member" })).toHaveCount(0)
  const note = page.getByTestId("seat-note")
  await expect(note).toContainText("All 1 seat is in use.")
  await expect(note.getByRole("link", { name: "See your plan" })).toHaveAttribute("href", `/w/${owner.handle}/settings/plan`)
})

test("a Freelancer workspace has no team invites (TM-04, SI-AC-12)", async ({ page }) => {
  const account = await createTestAccount("team-freelancer")
  const client = anonymousClient()
  const signedIn = await signInWithRetry(client, { email: account.email, password: account.password })
  if (signedIn.error) throw new Error(`Freelancer could not sign in: ${signedIn.error.code}`)
  const workspaceId = await createTestWorkspace({ ...account, client }, "freelancer")
  const { data } = await adminClient().from("workspaces").select("handle").eq("id", workspaceId).single()
  const handle = data!.handle

  await signInThroughUi(page, account.email, account.password, teamPath(handle))
  await expect(page).toHaveURL(new RegExp(`${teamPath(handle)}$`))
  await expect(page.getByText("Switch to Business to add your team")).toBeVisible()
  // U12b: the empty state links to the switch in Settings › Workspace.
  await expect(page.getByRole("link", { name: "Switch to Business in Settings" })).toHaveAttribute(
    "href",
    `/w/${handle}/settings/workspace#switch-to-business`,
  )
  await expect(page.getByRole("button", { name: "Invite member" })).toHaveCount(0)
  await expect(page.getByText("Pending invites")).toHaveCount(0)
  const menu = await openAccountMenu(page)
  await expect(menu.getByRole("menuitem", { name: "Invite members" })).toHaveCount(0)
  await page.keyboard.press("Escape")
  await expectNoSeriousA11yIssues(page)
})
