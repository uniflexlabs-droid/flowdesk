import { expect, test } from "@playwright/test"

// SegmentedControl keyboard path in a real browser (U02a): Tab reaches the
// checked option, arrow keys move and select, focus stays on the group.
// Sign-up no longer has a type switch (U07a); the gallery's copy is used.
test("the workspace-type switch works with arrow keys", async ({ page }) => {
  await page.goto("/styleguide")
  const group = page.getByRole("radiogroup", { name: "Workspace type" })
  const business = group.getByRole("radio", { name: "Business" })
  const freelancer = group.getByRole("radio", { name: "Freelancer" })

  await expect(business).toBeChecked()
  await business.focus()
  await page.keyboard.press("ArrowRight")
  await expect(freelancer).toBeChecked()
  await expect(freelancer).toBeFocused()
  await page.keyboard.press("ArrowLeft")
  await expect(business).toBeChecked()

  await freelancer.click()
  await expect(freelancer).toBeChecked()
})
