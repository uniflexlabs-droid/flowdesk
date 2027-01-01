import type { Page } from "@playwright/test"

import { expect, test } from "../helpers/streaming"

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

/**
 * Every link inside the page body (not the shell) opens a real page, then
 * comes back. Opened in the browser: a streamed page answers 200 even when it
 * renders the 404, and every page's HTML carries the 404's text for Next's
 * not-found boundary, so the response alone can't tell.
 */
async function expectPageLinksResolve(page: Page) {
  const back = page.url()
  const hrefs = await page
    .getByRole("main")
    .getByRole("link")
    .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""))
  for (const href of hrefs) {
    await page.goto(href)
    await expect(page.getByRole("heading", { level: 1 }), href).toBeVisible()
    await expect(page.getByRole("heading", { name: "Page not found" }), href).toHaveCount(0)
  }
  if (hrefs.length > 0) await page.goto(back)
}

test("a new Business workspace opens on the greeting and its setup checklist (U09-AC-04)", async ({ page }) => {
  const owner = await createOwnerAccount("dash-owner")
  await setFullName(owner.userId, "Asha Rao")
  await signInThroughUi(page, owner.email, owner.password)
  await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(GREETING)
  await expect(page.getByText(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), \d{1,2} [A-Z][a-z]+$/)).toBeVisible()

  // U11b, U12b, U12c: the items with a page so far. A new Business workspace sees
  // the checklist, and every link on the page reaches a real page.
  const checklist = page.getByTestId("setup-checklist")
  await expect(checklist).toBeVisible()
  await expect(checklist.getByTestId("setup-item")).toHaveText([
    /Add business details/,
    /Add payment details/,
    /Invite your team/,
  ])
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
  await expect(page.getByTestId("setup-checklist")).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
  await expectNoSeriousA11yIssues(page)
})
