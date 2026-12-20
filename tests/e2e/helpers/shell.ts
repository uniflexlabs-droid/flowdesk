import type { Locator, Page } from "@playwright/test"

// The studio shell (U09a): the sidebar, or under 980px the navigation sheet
// opened from the top bar, holds the navigation and the account menu.

/** The sidebar on wide screens; on narrow ones, opens the sheet and returns it. */
export async function navigationPanel(page: Page): Promise<Locator> {
  // Only visible panels count: a page in transition may briefly hold two.
  const sidebar = page.locator('[data-testid="studio-sidebar"]:visible').first()
  const menuButton = page.getByRole("button", { name: "Open navigation" })
  const sheet = page.getByRole("dialog", { name: "Navigation" })
  // A sheet that is closing (Escape, a link) stays visible for its 600ms exit
  // animation; using it then waits on a panel that is about to go (F-02).
  await page.locator('[data-slot="sheet-content"][data-ending-style]').waitFor({ state: "detached" })
  // An open sheet hides the menu button behind its modal.
  await sidebar.or(menuButton).or(sheet).first().waitFor()
  if (await sidebar.count()) return sidebar
  if (!(await sheet.isVisible())) await menuButton.click()
  await sheet.waitFor()
  return sheet
}

/** The account menu's trigger, wherever the navigation is. */
export async function accountMenuTrigger(page: Page): Promise<Locator> {
  return (await navigationPanel(page)).getByRole("button", { name: /^Account and workspaces/ })
}

/** Opens the account menu and returns it. */
export async function openAccountMenu(page: Page): Promise<Locator> {
  await (await accountMenuTrigger(page)).click()
  const menu = page.getByRole("menu")
  await menu.waitFor()
  return menu
}

/** Logs out through the account menu (SI-BR-09). */
export async function logOutFromShell(page: Page): Promise<void> {
  const menu = await openAccountMenu(page)
  await menu.getByRole("menuitem", { name: "Log out" }).click()
}
