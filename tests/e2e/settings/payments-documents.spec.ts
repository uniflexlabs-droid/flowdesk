import type { Page } from "@playwright/test"

import { expect, test } from "../helpers/streaming"

import * as fixtures from "../../fixtures/factories"
import { expectNoSeriousA11yIssues } from "../helpers/axe"
import { cleanupAll, createOwnerAccount, testIp } from "../helpers/auth-admin"
import { signInThroughUi } from "../helpers/sign-in"

// U12c against DEV (A-16): Settings › Payments, Documents and Client portal.
// Each section saves and reloads; the account number comes back masked;
// "Add payment details" ticks; the next-number preview follows the prefix
// (U12-AC-04); reminders follow invoices.reminders (rule 9). Both Playwright
// projects run it, so every page is also checked at 360px. A Member's 404 on
// these pages is in settings.spec.ts (U12-AC-03).

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": testIp() })
})
test.afterAll(cleanupAll)
test.describe.configure({ timeout: 180_000 })

const settingsPath = (handle: string, section: string) => `/w/${handle}/settings/${section}`
const saveButton = (page: Page) => page.getByRole("button", { name: "Save changes" })

test("payment details save, come back masked, and tick the checklist", async ({ page }) => {
  const owner = await createOwnerAccount("settings-payments")
  await signInThroughUi(page, owner.email, owner.password)
  await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))
  const item = page.getByTestId("setup-item").filter({ hasText: "Add payment details" })
  await expect(item).toHaveAttribute("data-done", "false")
  await item.getByRole("link").click()
  await expect(page).toHaveURL(new RegExp(`${settingsPath(owner.handle, "payments")}$`))
  await expect(page.getByRole("heading", { level: 1, name: "Payments" })).toBeVisible()
  await expectNoSeriousA11yIssues(page)

  await page.getByLabel("UPI ID").fill("Acme@OKAxis")
  await page.getByLabel("Payee name").fill("Acme Studio")
  await page.getByLabel("Account holder name").fill("Acme Studio LLP")
  await page.getByLabel("Account number", { exact: true }).fill("50100123456789")
  await page.getByLabel("Confirm account number").fill("50100123456788")
  await page.getByLabel("IFSC").fill("hdfc0001234")
  await page.getByLabel("Bank", { exact: true }).fill("HDFC Bank")
  await saveButton(page).click()
  await expect(page.getByText("The account numbers don't match")).toBeVisible()

  await page.getByLabel("Confirm account number").fill("50100123456789")
  await page.getByRole("switch", { name: "Show bank details" }).click()
  await saveButton(page).click()
  await expect(page.getByText("Changes saved.")).toBeVisible()

  await page.reload()
  await expect(page.getByLabel("UPI ID")).toHaveValue("acme@okaxis")
  await expect(page.getByLabel("IFSC")).toHaveValue("HDFC0001234")
  await expect(page.getByTestId("masked-account-number")).toHaveText("•••• 6789")
  await expect(page.getByLabel("Account number", { exact: true })).toHaveCount(0)
  await expect(page.getByRole("switch", { name: "Show bank details" })).toHaveAttribute("aria-checked", "false")
  // The full number never reaches the browser.
  expect(await page.content()).not.toContain("50100123456789")

  // A blank number keeps the saved one.
  await page.getByRole("button", { name: "Change", exact: true }).click()
  await page.getByLabel("Branch (optional)").fill("Andheri East")
  await saveButton(page).click()
  await expect(page.getByText("Changes saved.")).toBeVisible()
  await page.reload()
  await expect(page.getByTestId("masked-account-number")).toHaveText("•••• 6789")
  await expect(page.getByLabel("Branch (optional)")).toHaveValue("Andheri East")

  await page.goto(`/w/${owner.handle}/dashboard`)
  await expect(item).toHaveAttribute("data-done", "true")
})

test("document defaults: the next number follows the prefix, the schedule must add up, and it all reloads", async ({
  page,
}) => {
  const owner = await createOwnerAccount("settings-documents")
  await signInThroughUi(page, owner.email, owner.password, settingsPath(owner.handle, "documents"))
  await expect(page).toHaveURL(new RegExp(`${settingsPath(owner.handle, "documents")}$`))
  await expect(page.getByRole("heading", { level: 1, name: "Documents" })).toBeVisible()
  await expectNoSeriousA11yIssues(page)

  // U12-AC-04 (this part): number 1 of this financial year, in Asia/Kolkata.
  const fy = page.getByTestId("next-number-invoice")
  await expect(fy).toHaveText(/^INV\/\d{2}-\d{2}\/0001$/)
  const year = (await fy.textContent())!.split("/")[1]
  await page.getByLabel("Tax invoice").fill("pw")
  await expect(fy).toHaveText(`PW/${year}/0001`)
  await page.getByLabel("Credit note").fill("PW")
  await saveButton(page).click()
  await expect(page.getByText("Another series uses this prefix")).toBeVisible()
  await page.getByLabel("Credit note").fill("PWC")

  await page.getByLabel("Payment terms (days)").fill("30")
  await page.getByLabel("Percent").first().fill("40")
  await expect(page.getByTestId("schedule-total")).toContainText("90%")
  await saveButton(page).click()
  await expect(page.getByText("The schedule must add up to 100%")).toBeVisible()

  await page.getByRole("button", { name: "Add payment" }).click()
  await page.getByLabel("Payment 3", { exact: true }).fill("On delivery")
  await expect(page.getByTestId("schedule-total")).toContainText("100%")
  await page.getByLabel("Terms and conditions").fill("Fifty percent up front.")
  await page.getByLabel("Invoice footer").fill("Thank you for your business.")
  await saveButton(page).click()
  await expect(page.getByText("Changes saved.")).toBeVisible()

  await page.reload()
  await expect(page.getByLabel("Tax invoice")).toHaveValue("PW")
  await expect(page.getByTestId("next-number-creditNote")).toHaveText(`PWC/${year}/0001`)
  await expect(page.getByLabel("Payment terms (days)")).toHaveValue("30")
  await expect(page.getByLabel("Percent")).toHaveCount(3)
  await expect(page.getByLabel("Payment 3", { exact: true })).toHaveValue("On delivery")
  await expect(page.getByLabel("Invoice footer")).toHaveValue("Thank you for your business.")
})

test("payment reminders are locked without invoices.reminders and switch off with it", async ({ page }) => {
  const owner = await createOwnerAccount("settings-reminders")
  await fixtures.addTestOverride(owner.workspaceId, "invoices.reminders", { enabled: false })
  await signInThroughUi(page, owner.email, owner.password, settingsPath(owner.handle, "documents"))
  await expect(page).toHaveURL(new RegExp(`${settingsPath(owner.handle, "documents")}$`))

  const reminders = page.getByRole("switch", { name: "Send payment reminders" })
  await expect(page.getByTestId("upgrade-prompt")).toBeVisible()
  await expect(reminders).toHaveAttribute("aria-checked", "false")
  await expect(reminders).toHaveAttribute("data-disabled", "")
  await expectNoSeriousA11yIssues(page)

  await fixtures.addTestOverride(owner.workspaceId, "invoices.reminders", { enabled: true })
  await page.reload()
  await expect(page.getByTestId("upgrade-prompt")).toHaveCount(0)
  await expect(reminders).toHaveAttribute("aria-checked", "true")
  await reminders.click()
  await saveButton(page).click()
  await expect(page.getByText("Changes saved.")).toBeVisible()
  await page.reload()
  await expect(reminders).toHaveAttribute("aria-checked", "false")
})

test("client portal defaults save and reload", async ({ page }) => {
  const owner = await createOwnerAccount("settings-portal")
  await signInThroughUi(page, owner.email, owner.password, settingsPath(owner.handle, "portal"))
  await expect(page).toHaveURL(new RegExp(`${settingsPath(owner.handle, "portal")}$`))
  await expect(page.getByRole("heading", { level: 1, name: "Client portal" })).toBeVisible()
  await expectNoSeriousA11yIssues(page)

  await expect(saveButton(page)).toBeDisabled()
  await page.getByRole("switch", { name: "Allow messages" }).click()
  await saveButton(page).click()
  await expect(page.getByText("Changes saved.")).toBeVisible()

  await page.reload()
  await expect(page.getByRole("switch", { name: "Allow messages" })).toHaveAttribute("aria-checked", "false")
  await expect(page.getByRole("switch", { name: "Show invoices" })).toHaveAttribute("aria-checked", "true")
})
