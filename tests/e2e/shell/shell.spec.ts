import type { Page } from "@playwright/test"

import { NOT_FOUND_AFTER_STREAMING, expect, test } from "../helpers/streaming"
import { expectNoSeriousA11yIssues } from "../helpers/axe"
import { addMember, cleanupAll, createAccountIn, createOwnerAccount, testIp } from "../helpers/auth-admin"
import { accountMenuTrigger, logOutFromShell, navigationPanel, openAccountMenu } from "../helpers/shell"
import { signInThroughUi } from "../helpers/sign-in"

// U09a: the studio shell against DEV (A-16). Sidebar by role (U09-AC-01), the
// workspace switcher (U09-AC-02), one 404 (U09-AC-03), mobile navigation at
// 360px, and axe on the dashboard and the 404.

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": testIp() })
})
test.afterAll(cleanupAll)
// UI sign-ins may wait out Supabase's per-IP burst limit (helpers/sign-in.ts).
test.describe.configure({ timeout: 120_000 })

const signIn = signInThroughUi

/** The labels of the links in the sidebar's main navigation, in order. */
async function sidebarLinks(page: Page): Promise<string[]> {
  const nav = (await navigationPanel(page)).getByRole("navigation", { name: "Main" })
  await nav.getByRole("link").first().waitFor()
  return (await nav.getByRole("link").allInnerTexts()).map((t) => t.trim())
}

test("Owner, Admin and Member each see the sidebar their role allows (U09-AC-01)", async ({ page, context }) => {
  const owner = await createOwnerAccount("shell-nav-owner")
  const admin = await createAccountIn("shell-nav-admin", owner.workspaceId, "admin")
  const member = await createAccountIn("shell-nav-member", owner.workspaceId, "member")

  // Only Dashboard and Settings (U12b, Owner and Admin) exist so far; every
  // other §4.4 item is hidden until its unit builds it (U09a decision 1). The
  // full matrix is unit-tested.
  for (const [account, role] of [
    [owner, "Owner"],
    [admin, "Admin"],
    [member, "Member"],
  ] as const) {
    await context.clearCookies()
    await signIn(page, account.email, account.password)
    await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))
    expect(await sidebarLinks(page)).toEqual(["Dashboard"])
    const panel = await navigationPanel(page)
    await expect(panel.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page")
    await expect(panel.getByRole("link", { name: "Settings" })).toHaveCount(role === "Member" ? 0 : 1)
    await expect(await accountMenuTrigger(page)).toContainText(role)
    await page.keyboard.press("Escape")
    await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText("Dashboard")
  }
  await expectNoSeriousA11yIssues(page)
})

test("a person in several workspaces switches from the account menu, and it is remembered (U09-AC-02)", async ({
  page,
  context,
}) => {
  const owner = await createOwnerAccount("shell-switch-me")
  const studio = await createOwnerAccount("shell-switch-studio")
  const clientStudio = await createOwnerAccount("shell-switch-client")
  await addMember(studio.workspaceId, owner, "member")
  await addMember(clientStudio.workspaceId, owner, "client")

  await signIn(page, owner.email, owner.password)
  await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))

  // Every membership is listed with its role; client ones are marked; the current one is ticked.
  const menu = await openAccountMenu(page)
  const options = menu.getByTestId("workspace-option")
  await expect(options).toHaveCount(3)
  await expect(options.filter({ hasText: "Client portal" })).toHaveCount(1)
  await expect(options.filter({ hasText: "(current)" })).toContainText("Owner")

  await options.filter({ hasText: "Member" }).click()
  await expect(page).toHaveURL(new RegExp(`/w/${studio.handle}/dashboard$`))
  await expect(await accountMenuTrigger(page)).toContainText("Member")
  await page.keyboard.press("Escape")

  // A fresh sign-in lands on the workspace chosen last.
  await logOutFromShell(page)
  await expect(page).toHaveURL(/\/auth\/login/)
  await context.clearCookies()
  await signIn(page, owner.email, owner.password)
  await expect(page).toHaveURL(new RegExp(`/w/${studio.handle}/dashboard$`))

  // A client membership opens that studio's portal.
  const again = await openAccountMenu(page)
  await again.getByTestId("workspace-option").filter({ hasText: "Client portal" }).click()
  await expect(page).toHaveURL(new RegExp(`/w/${clientStudio.handle}/portal$`))
})

test(
  "someone else's workspace shows the same 404 as one that doesn't exist (U09-AC-03)",
  { annotation: NOT_FOUND_AFTER_STREAMING },
  async ({ page }) => {
  const owner = await createOwnerAccount("shell-404-me")
  const other = await createOwnerAccount("shell-404-other")
  await signIn(page, owner.email, owner.password)
  await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))

  await page.goto(`/w/${other.handle}/dashboard`)
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible()
  const hidden = await page.getByRole("main").innerText()
  await expect(page.getByTestId("studio-sidebar")).toHaveCount(0)

  await page.goto("/w/no-such-handle-u09a/dashboard")
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible()
  expect(await page.getByRole("main").innerText()).toBe(hidden)
  await expectNoSeriousA11yIssues(page)

  await page.getByRole("link", { name: "Go to my workspace" }).click()
  await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))
  },
)

test("mobile navigation at 360px opens in a sheet and closes", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  const owner = await createOwnerAccount("shell-mobile")
  await signIn(page, owner.email, owner.password)
  await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))

  await expect(page.getByTestId("studio-sidebar")).toBeHidden()
  await page.getByRole("button", { name: "Open navigation" }).click()
  const sheet = page.getByRole("dialog", { name: "Navigation" })
  await expect(sheet).toBeVisible()
  await expect(sheet.getByRole("link", { name: "Dashboard" })).toBeVisible()
  await expect(sheet.getByRole("button", { name: /^Account and workspaces/ })).toBeVisible()
  await expectNoSeriousA11yIssues(page)

  await page.keyboard.press("Escape")
  await expect(sheet).toBeHidden()

  // Following a link closes the sheet too.
  await page.getByRole("button", { name: "Open navigation" }).click()
  await page.getByRole("dialog", { name: "Navigation" }).getByRole("link", { name: "Dashboard" }).click()
  await expect(page.getByRole("dialog", { name: "Navigation" })).toBeHidden()

  // Nothing overflows sideways at 360px.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})
