import { expect, test } from "@playwright/test"

import { APP_NAME } from "@/lib/brand"

import { expectNoSeriousA11yIssues } from "../helpers/axe"

test("the root page sends a visitor to sign-in", async ({ page }) => {
  await page.goto("/")
  await expect(page).toHaveURL(/\/auth\/login/)
  // The root layout's title template adds the app name from lib/brand.ts.
  await expect(page).toHaveTitle(`Sign in · ${APP_NAME}`)
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible()
  await expectNoSeriousA11yIssues(page)
})
