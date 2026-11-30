import { expect, test, type Locator, type Page } from "@playwright/test"

import { expectNoSeriousA11yIssues } from "../helpers/axe"

// U02-AC-02 (gallery passes axe) and U02-AC-03 (dialogs and menus by keyboard
// alone, focus returned on close). The production build serves /styleguide
// because playwright.config.ts sets STYLEGUIDE_ENABLED (lib/styleguide.ts).

async function openGallery(page: Page) {
  await page.goto("/styleguide")
  await expect(page.getByRole("heading", { name: "Confirm dialog" })).toBeVisible()
  // Base UI names a control wrapped in a <label> only once it hydrates (a layout
  // effect sets aria-labelledby), so wait for that before scanning or pressing keys.
  await expect(page.getByRole("switch", { name: "Show in client portal" })).toBeVisible()
}

/**
 * Tab several times and check focus never leaves the open dialog. Base UI's
 * trap uses guard elements at the popup's edges that hand focus back inside,
 * so focus can sit on a guard for a moment while wrapping; poll until it settles.
 */
async function expectFocusTrapped(page: Page, dialog: Locator, presses = 6) {
  for (let i = 0; i < presses; i++) {
    await page.keyboard.press("Tab")
    await expect
      .poll(() => dialog.evaluate((node) => node.contains(document.activeElement)), {
        message: `focus left the dialog after ${i + 1} Tab presses`,
        timeout: 2000,
      })
      .toBe(true)
  }
}

test("the gallery has no serious accessibility issues", async ({ page }) => {
  await openGallery(page)
  await expectNoSeriousA11yIssues(page)
})

test("Dialog opens by keyboard, traps focus, and returns it on Escape", async ({ page }) => {
  await openGallery(page)
  const trigger = page.getByRole("button", { name: "Open dialog" })
  await trigger.focus()
  await page.keyboard.press("Enter")
  const dialog = page.getByRole("dialog", { name: "Archive this client?" })
  await expect(dialog).toBeVisible()
  await expectFocusTrapped(page, dialog)
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
})

test("Sheet opens by keyboard, traps focus, and returns it on Escape", async ({ page }) => {
  await openGallery(page)
  const trigger = page.getByRole("button", { name: "Open detail panel" })
  await trigger.focus()
  await page.keyboard.press("Enter")
  const sheet = page.getByRole("dialog", { name: "Homepage design" })
  await expect(sheet).toBeVisible()
  await expectFocusTrapped(page, sheet)
  await page.keyboard.press("Escape")
  await expect(sheet).toBeHidden()
  await expect(trigger).toBeFocused()
})

test("DropdownMenu opens by keyboard, moves with arrows, and returns focus on Escape", async ({ page }) => {
  await openGallery(page)
  const trigger = page.getByRole("button", { name: "More actions" })
  await trigger.focus()
  await page.keyboard.press("Enter")
  const menu = page.getByRole("menu")
  await expect(menu).toBeVisible()
  // Opening by keyboard highlights the first item; arrows move from there.
  await expect(page.getByRole("menuitem", { name: /Edit draft/ })).toBeFocused()
  await page.keyboard.press("ArrowDown")
  await expect(page.getByRole("menuitem", { name: /Duplicate/ })).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(menu).toBeHidden()
  await expect(trigger).toBeFocused()
})

test("ConfirmDialog type-to-confirm works by keyboard alone", async ({ page }) => {
  await openGallery(page)
  const trigger = page.getByRole("button", { name: "Delete workspace" })
  await trigger.focus()
  await page.keyboard.press("Enter")
  const dialog = page.getByRole("alertdialog", { name: "Delete this workspace?" })
  await expect(dialog).toBeVisible()

  const confirm = dialog.getByRole("button", { name: "Delete workspace" })
  await expect(confirm).toBeDisabled()
  await dialog.getByLabel(/to confirm/).focus()
  await page.keyboard.type("Acme Studi")
  await expect(confirm).toBeDisabled()
  await page.keyboard.type("o")
  await expect(confirm).toBeEnabled()
  await page.keyboard.press("Enter")
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
})

test("DatePicker opens by keyboard, moves with arrows, picks with Enter and returns focus", async ({ page }) => {
  await openGallery(page)
  const trigger = page.getByRole("button", { name: /Due date/ })
  await expect(trigger).toContainText("09 Nov 2026")
  await trigger.focus()
  await page.keyboard.press("Enter")
  const dialog = page.getByRole("dialog")
  await expect(dialog).toBeVisible()
  // Focus starts on the selected day; ArrowRight moves one day on.
  await expect(dialog.getByRole("button", { name: /^9 November 2026,/ })).toBeFocused()
  await page.keyboard.press("ArrowRight")
  await expect(dialog.getByRole("button", { name: /^10 November 2026,/ })).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(dialog).toBeHidden()
  await expect(trigger).toContainText("10 Nov 2026")
  await expect(trigger).toBeFocused()

  await page.keyboard.press("Enter")
  await expect(dialog).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
})

test("MoneyInput turns a pasted ₹1,23,456.5 into 12345650 paise (U03-AC-04)", async ({ page }) => {
  await openGallery(page)
  const field = page.getByLabel("Rate", { exact: true })
  await field.fill("")
  // Playwright can't read the OS clipboard in every browser, so the pasted
  // text goes in as one browser insertion: the same single input event a paste fires.
  await field.focus()
  await page.keyboard.insertText("₹1,23,456.5")
  await expect(page.getByText("12345650 paise")).toBeVisible()
  await field.blur()
  await expect(field).toHaveValue("1,23,456.50")
})
