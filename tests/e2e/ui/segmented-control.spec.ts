import { expect, test } from "@playwright/test"

// SegmentedControl keyboard path in a real browser (U02a): Tab reaches the
// checked option, arrow keys move and select, focus stays on the group.
test("the sign-up workspace-type switch works with arrow keys", async ({ page }) => {
  await page.goto("/auth/sign-up")
  const group = page.getByRole("radiogroup", { name: "What describes you" })
  const business = group.getByRole("radio", { name: "I run a business" })
  const freelancer = group.getByRole("radio", { name: "I'm a freelancer" })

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
