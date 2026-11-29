import { expect, test } from "@playwright/test"

import { expectNoSeriousA11yIssues } from "../helpers/axe"

test("the root page sends a visitor to sign-in", async ({ page }) => {
  await page.goto("/")
  await expect(page).toHaveURL(/\/auth\/login/)
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible()
  await expectNoSeriousA11yIssues(page)
})
