import { expect, test, type Page } from "@playwright/test"

import { expectNoSeriousA11yIssues } from "../helpers/axe"
import { adminClient, cleanupAll, createAccountIn, createOwnerAccount, testIp } from "../helpers/auth-admin"
import { signInThroughUi } from "../helpers/sign-in"

// U09b: the first-run dashboard against DEV (A-16). The greeting, the setup
// checklist state (U09-AC-04), the Member's view, 360px and axe.

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": testIp() })
})
test.afterAll(cleanupAll)
// UI sign-ins may wait out Supabase's per-IP burst limit (helpers/sign-in.ts).
test.describe.configure({ timeout: 120_000 })

async function setFullName(userId: string, fullName: string) {
  const { error } = await adminClient().from("profiles").update({ full_name: fullName }).eq("id", userId)
  if (error) throw new Error(`Could not set the name: ${error.code}`)
}

const GREETING = /^Good (morning|afternoon|evening), Asha$/

/** Every link inside the page body (not the shell) goes somewhere other than the 404. */
async function expectPageLinksResolve(page: Page) {
  const hrefs = await page
    .getByRole("main")
    .getByRole("link")
    .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""))
  for (const href of hrefs) {
    const response = await page.request.get(href)
    expect(response.ok(), href).toBe(true)
    expect(await response.text(), href).not.toContain("Page not found")
  }
}

test("a new workspace opens on the greeting and its setup state (U09-AC-04)", async ({ page }) => {
  const owner = await createOwnerAccount("dash-owner")
  await setFullName(owner.userId, "Asha Rao")
  await signInThroughUi(page, owner.email, owner.password)
  await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(GREETING)
  await expect(page.getByText(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), \d{1,2} [A-Z][a-z]+$/)).toBeVisible()

  // No checklist item's page is built yet (U09b decision 1): the first-run state
  // shows, and every link on the page reaches a real page.
  await expect(page.getByTestId("setup-checklist")).toHaveCount(0)
  await expect(page.getByText("Your studio at a glance")).toBeVisible()
  await expectPageLinksResolve(page)
  await expect(page).toHaveTitle(/Dashboard/)
  await expectNoSeriousA11yIssues(page)
})

test("a Member sees the greeting and no setup checklist", async ({ page }) => {
  const owner = await createOwnerAccount("dash-member-studio")
  const member = await createAccountIn("dash-member", owner.workspaceId, "member")
  await setFullName(member.userId, "Asha Iyer")
  await signInThroughUi(page, member.email, member.password)
  await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(GREETING)
  await expect(page.getByTestId("setup-checklist")).toHaveCount(0)
})

test("the dashboard fits a 360px screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  const owner = await createOwnerAccount("dash-mobile")
  await setFullName(owner.userId, "Asha Rao")
  await signInThroughUi(page, owner.email, owner.password)
  await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(GREETING)
  await expect(page.getByText("Your studio at a glance")).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
  await expectNoSeriousA11yIssues(page)
})
