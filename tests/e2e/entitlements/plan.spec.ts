import { expect, test } from "@playwright/test"

import { expectNoSeriousA11yIssues } from "../helpers/axe"
import { cleanupAll, createAccountIn, createOwnerAccount, setTestPlan, testIp } from "../helpers/auth-admin"
import { navigationPanel } from "../helpers/shell"
import { signInThroughUi } from "../helpers/sign-in"

// U10b against DEV (A-16): the sidebar plan card and Settings › Plan with live
// usage (U10 tests: "plan page shows usage"), for Owners only, at both sizes.

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": testIp() })
})
test.afterAll(cleanupAll)
// UI sign-ins may wait out Supabase's per-IP burst limit (helpers/sign-in.ts).
test.describe.configure({ timeout: 120_000 })

const NOT_FOUND = "Page not found"

test("an Owner on a trial follows the plan card to the plan page and sees usage", async ({ page }) => {
  // A new Business workspace trials Studio for 14 days (EN-01).
  const owner = await createOwnerAccount("plan-owner")
  await signInThroughUi(page, owner.email, owner.password)
  await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))

  const card = (await navigationPanel(page)).getByTestId("plan-card")
  await expect(card).toContainText("Studio")
  await expect(card).toContainText(/Trial · 1[34] days left/)
  await card.getByRole("link", { name: "See plan" }).click()

  await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/settings/plan$`))
  await expect(page.getByRole("heading", { level: 1, name: "Plan" })).toBeVisible()
  const summary = page.getByTestId("plan-summary")
  await expect(summary).toContainText("Studio")
  await expect(summary).toContainText("Trial")
  await expect(page.getByTestId("trial-left")).toContainText(/1[34] days left/)
  await expect(summary).toContainText("Contact us during beta to upgrade.")

  const seats = page.locator('[data-testid="usage-meter"][data-key="seats.included"]')
  await expect(seats).toContainText("Seats")
  await expect(seats).toContainText("1 of 5")
  await expect(page.locator('[data-testid="usage-meter"][data-key="clients.active_limit"]')).toContainText("Unlimited")
  // Custom fields are on the top plan only (A-10), so Studio shows no meter for them.
  await expect(page.locator('[data-testid="usage-meter"][data-key="custom_fields.limit"]')).toHaveCount(0)
  await expect(page).toHaveTitle(/Plan/)
  await expectNoSeriousA11yIssues(page)
})

test("a workspace on Free sees its limits and no trial", async ({ page }) => {
  const owner = await createOwnerAccount("plan-free")
  await setTestPlan(owner.workspaceId, "free", { status: "free" })
  await signInThroughUi(page, owner.email, owner.password, `/w/${owner.handle}/settings/plan`)
  await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/settings/plan$`))

  await expect(page.getByTestId("plan-summary")).toContainText("Free")
  await expect(page.getByTestId("trial-left")).toHaveCount(0)
  await expect(page.locator('[data-testid="usage-meter"][data-key="seats.included"]')).toContainText("1 of 1")
  await expect(page.locator('[data-testid="usage-meter"][data-key="clients.active_limit"]')).toContainText("0 of 2")
  await expect((await navigationPanel(page)).getByTestId("plan-card")).toContainText("Seats 1 of 1")
})

test("a Member has no plan card and gets the 404 on the plan page", async ({ page }) => {
  const owner = await createOwnerAccount("plan-member-studio")
  const member = await createAccountIn("plan-member", owner.workspaceId, "member")
  await signInThroughUi(page, member.email, member.password)
  await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))
  await expect((await navigationPanel(page)).getByTestId("plan-card")).toHaveCount(0)

  await page.goto(`/w/${owner.handle}/settings/plan`)
  await expect(page.getByRole("heading", { name: NOT_FOUND })).toBeVisible()
})
