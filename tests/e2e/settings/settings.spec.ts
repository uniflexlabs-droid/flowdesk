import type { Page } from "@playwright/test"

import { NOT_FOUND_AFTER_STREAMING, expect, test } from "../helpers/streaming"
import * as fixtures from "../../fixtures/factories"
import { expectNoSeriousA11yIssues } from "../helpers/axe"
import {
  adminClient,
  anonymousClient,
  cleanupAll,
  createAccountIn,
  createOwnerAccount,
  createTestAccount,
  createTestWorkspace,
  runId,
  signInWithRetry,
  testIp,
} from "../helpers/auth-admin"
import { navigationPanel, openAccountMenu } from "../helpers/shell"
import { signInThroughUi } from "../helpers/sign-in"

// U12b against DEV (A-16): Settings › Workspace and Settings › Business and
// tax for the Owner, an Admin's limits, a Member's 404 (U12-AC-03), GSTIN
// checks (U12-AC-01), handle change and old links (U12-AC-02), logo, brand
// colour (branding.portal), Freelancer → Business, and the unsaved guard.
// Both Playwright projects run it, so every page is also checked at 360px.

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": testIp() })
})
test.afterAll(cleanupAll)
// UI sign-ins may wait out Supabase's per-IP burst limit (helpers/sign-in.ts).
test.describe.configure({ timeout: 180_000 })

const NOT_FOUND = "Page not found"
const settingsPath = (handle: string, section = "") => `/w/${handle}/settings${section ? `/${section}` : ""}`

// A 1 × 1 PNG.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
)

async function freelancerOwner(label: string) {
  const account = await createTestAccount(label)
  const client = anonymousClient()
  const signedIn = await signInWithRetry(client, { email: account.email, password: account.password })
  if (signedIn.error) throw new Error(`${label} could not sign in: ${signedIn.error.code}`)
  const workspaceId = await createTestWorkspace({ ...account, client }, "freelancer")
  const { data } = await adminClient().from("workspaces").select("handle").eq("id", workspaceId).single()
  return { ...account, workspaceId, handle: data!.handle }
}

const saveButton = (page: Page) => page.getByRole("button", { name: "Save changes" })

test("the Owner opens Settings from the sidebar and saves the workspace section", async ({ page }) => {
  const owner = await createOwnerAccount("settings-workspace")
  await signInThroughUi(page, owner.email, owner.password)
  await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))

  await (await navigationPanel(page)).getByRole("link", { name: "Settings" }).click()
  await expect(page).toHaveURL(new RegExp(`${settingsPath(owner.handle, "workspace")}$`))
  await expect(page.getByRole("heading", { level: 1, name: "Workspace" })).toBeVisible()
  const sections = page.getByRole("navigation", { name: "Settings sections" })
  await expect(sections.getByRole("link")).toHaveText([
    "Account",
    "Workspace",
    "Business and tax",
    "Payments",
    "Documents",
    "Client portal",
    "Team",
    "Plan",
    "Data and privacy",
  ])
  await expect(sections.getByRole("link", { name: "Workspace" })).toHaveAttribute("aria-current", "page")
  await expect(page).toHaveTitle(/Workspace settings/)
  await expectNoSeriousA11yIssues(page)

  const name = `Studio ${runId.slice(0, 6)}`
  await page.getByLabel("Business name").fill(name)
  await page.getByRole("button", { name: "Sun" }).click()
  await page.getByLabel("Starts").fill("09:30")
  await saveButton(page).click()
  await expect(page.getByText("Changes saved.")).toBeVisible()
  await expect(saveButton(page)).toBeDisabled()

  await page.reload()
  await expect(page.getByLabel("Business name")).toHaveValue(name)
  await expect(page.getByRole("button", { name: "Sun" })).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByLabel("Starts")).toHaveValue("09:30")
  await expect(page.getByText("Mon–Sun, 09:30–19:00")).toBeVisible()
  // The shell shows the new name.
  await expect((await navigationPanel(page)).getByRole("button", { name: /^Account and workspaces/ })).toContainText(name)
  await page.keyboard.press("Escape")

  // The account menu reaches Settings too (PG-02 §6).
  const menu = await openAccountMenu(page)
  await expect(menu.getByRole("menuitem", { name: "Settings" })).toHaveAttribute("href", settingsPath(owner.handle))
  await page.keyboard.press("Escape")
})

test("a handle change moves the workspace, and old links follow it (ST-04, U12-AC-02)", async ({ page }) => {
  const owner = await createOwnerAccount("settings-handle")
  const other = await createOwnerAccount("settings-handle-other")
  await signInThroughUi(page, owner.email, owner.password, settingsPath(owner.handle, "workspace"))
  await expect(page).toHaveURL(new RegExp(`${settingsPath(owner.handle, "workspace")}$`))

  await page.getByRole("button", { name: "Change", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "Change workspace link" })
  await expect(dialog).toBeVisible()
  await expectNoSeriousA11yIssues(page)

  // Another workspace's handle is taken.
  await dialog.getByLabel("Handle").fill(other.handle)
  await dialog.getByRole("button", { name: "Change link" }).click()
  await expect(dialog.getByText("This handle is taken")).toBeVisible()

  const next = `s${runId}`.slice(0, 30)
  await dialog.getByLabel("Handle").fill(next)
  await dialog.getByRole("button", { name: "Change link" }).click()
  await expect(page).toHaveURL(new RegExp(`${settingsPath(next, "workspace")}$`))
  await expect(page.getByText("Workspace link changed.")).toBeVisible()
  // The page under the old handle stays in the DOM, hidden (cacheComponents keeps it in an Activity).
  await expect(page.locator('[data-testid="workspace-address"]:visible')).toContainText(`/w/${next}`)

  // U12-AC-02: a deep link under the old handle opens the same page under the new one.
  await page.goto(`${settingsPath(owner.handle, "business")}`)
  await expect(page).toHaveURL(new RegExp(`${settingsPath(next, "business")}$`))
  await expect(page.getByRole("heading", { level: 1, name: "Business and tax" })).toBeVisible()
})

test("the logo uploads, changes and is removed; brand colour follows the plan", async ({ page }) => {
  const owner = await createOwnerAccount("settings-branding")
  await signInThroughUi(page, owner.email, owner.password, settingsPath(owner.handle, "workspace"))
  await expect(page).toHaveURL(new RegExp(`${settingsPath(owner.handle, "workspace")}$`))

  const file = page.locator('input[type="file"]')
  await file.setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PNG })
  await expect(page.getByText("Logo saved.")).toBeVisible()
  await expect(page.getByRole("img", { name: "Your logo" })).toBeVisible()
  const first = await page.getByRole("img", { name: "Your logo" }).getAttribute("src")

  // A new file goes to a new path, so the picture's address changes once the page refreshes.
  await file.setInputFiles({ name: "logo2.png", mimeType: "image/png", buffer: PNG })
  await expect(page.getByRole("img", { name: "Your logo" })).not.toHaveAttribute("src", first ?? "", { timeout: 15_000 })

  await page.getByRole("button", { name: "Remove", exact: true }).click()
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove logo" }).click()
  await expect(page.getByText("Logo removed.")).toBeVisible()
  await expect(page.getByRole("img", { name: "Your logo" })).toHaveCount(0)

  // Without branding.portal the swatches are locked and the upgrade prompt shows
  // (rule 9). A new workspace's trial includes it, so an override takes it away.
  await fixtures.addTestOverride(owner.workspaceId, "branding.portal", { enabled: false })
  await page.reload()
  await expect(page.getByTestId("upgrade-prompt")).toBeVisible()
  await expect(page.getByRole("radio", { name: "Violet" })).toBeDisabled()

  await fixtures.addTestOverride(owner.workspaceId, "branding.portal", { enabled: true })
  await page.reload()
  await expect(page.getByTestId("upgrade-prompt")).toHaveCount(0)
  await page.getByRole("radio", { name: "Violet" }).click()
  await expect(page.getByText("Brand colour set to Violet.")).toBeVisible()
  await page.reload()
  await expect(page.getByRole("radio", { name: "Violet" })).toHaveAttribute("aria-checked", "true")
})

test("business details save and reload, refuse a bad GSTIN, and tick the checklist (ST-02, U12-AC-01)", async ({
  page,
}) => {
  const owner = await createOwnerAccount("settings-business")
  await signInThroughUi(page, owner.email, owner.password)
  await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))
  const item = page.getByTestId("setup-item").filter({ hasText: "Add business details" })
  await expect(item).toHaveAttribute("data-done", "false")
  await item.getByRole("link").click()
  await expect(page).toHaveURL(new RegExp(`${settingsPath(owner.handle, "business")}$`))
  await expect(page.getByTestId("gst-not-registered")).toBeVisible()
  await expectNoSeriousA11yIssues(page)

  await page.getByLabel("Legal name").fill("Acme Studio LLP")
  await page.getByLabel("Address line 1").fill("12 MG Road")
  await page.getByLabel("City").fill("Bengaluru")
  await page.getByRole("combobox", { name: "State" }).click()
  await page.getByRole("option", { name: "Karnataka (29)" }).click()
  await page.getByLabel("PIN code").fill("560001")
  await page.getByRole("switch").click()

  // U12-AC-01: a wrong check character, then a GSTIN for another state.
  await page.getByLabel("GSTIN").fill("27AAPFU0939F1ZX")
  await saveButton(page).click()
  await expect(page.getByText("Enter a valid GSTIN, like 27AAPFU0939F1ZV")).toBeVisible()
  await page.getByLabel("GSTIN").fill("27AAPFU0939F1ZV")
  await saveButton(page).click()
  await expect(page.getByText("This GSTIN is for Maharashtra. Pick that state or check the number.")).toBeVisible()
  await expect(page.getByText("Changes saved.")).toHaveCount(0)

  // The matching state saves.
  await page.getByRole("combobox", { name: "State" }).click()
  await page.getByRole("option", { name: "Maharashtra (27)" }).click()
  await page.getByLabel("City").fill("Pune")
  await page.getByLabel("PIN code").fill("411001")
  await saveButton(page).click()
  await expect(page.getByText("Changes saved.")).toBeVisible()

  await page.reload()
  await expect(page.getByLabel("Legal name")).toHaveValue("Acme Studio LLP")
  await expect(page.getByLabel("GSTIN")).toHaveValue("27AAPFU0939F1ZV")
  await expect(page.getByRole("combobox", { name: "State" })).toContainText("Maharashtra (27)")

  await page.goto(`/w/${owner.handle}/dashboard`)
  await expect(item).toHaveAttribute("data-done", "true")
})

test("unsaved changes ask before leaving: Stay keeps them, Leave goes", async ({ page }) => {
  const owner = await createOwnerAccount("settings-guard")
  await signInThroughUi(page, owner.email, owner.password, settingsPath(owner.handle, "business"))
  await expect(page).toHaveURL(new RegExp(`${settingsPath(owner.handle, "business")}$`))

  await page.getByLabel("City").fill("Chennai")
  const sections = page.getByRole("navigation", { name: "Settings sections" })
  await sections.getByRole("link", { name: "Workspace" }).click()
  const dialog = page.getByRole("alertdialog", { name: "Leave without saving?" })
  await expect(dialog).toBeVisible()
  await dialog.getByRole("button", { name: "Stay" }).click()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(new RegExp(`${settingsPath(owner.handle, "business")}$`))
  await expect(page.getByLabel("City")).toHaveValue("Chennai")

  await sections.getByRole("link", { name: "Workspace" }).click()
  await page.getByRole("alertdialog").getByRole("button", { name: "Leave" }).click()
  await expect(page).toHaveURL(new RegExp(`${settingsPath(owner.handle, "workspace")}$`))
})

test("a Freelancer switches to Business with type-to-confirm (ST-05)", async ({ page }) => {
  const freelancer = await freelancerOwner("settings-convert")
  await signInThroughUi(page, freelancer.email, freelancer.password, settingsPath(freelancer.handle, "workspace"))
  await expect(page).toHaveURL(new RegExp(`${settingsPath(freelancer.handle, "workspace")}$`))
  const sections = page.getByRole("navigation", { name: "Settings sections" })
  await expect(sections.getByRole("link", { name: "Team" })).toHaveCount(0)
  await expect(page.getByLabel("Name you work under")).toBeVisible()

  const { data } = await adminClient().from("workspaces").select("name").eq("id", freelancer.workspaceId).single()
  await page.getByRole("button", { name: "Switch to Business" }).click()
  const dialog = page.getByRole("alertdialog", { name: "Switch to a Business workspace?" })
  await expect(dialog.getByRole("button", { name: "Switch to Business" })).toBeDisabled()
  await expectNoSeriousA11yIssues(page)
  await dialog.getByLabel(/to confirm/).fill(data!.name)
  await dialog.getByRole("button", { name: "Switch to Business" }).click()

  await expect(page.getByText("You're on a Business workspace now.")).toBeVisible()
  await expect(sections.getByRole("link", { name: "Team" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Switch to Business" })).toHaveCount(0)
  await expect(page.getByLabel("Business name")).toBeVisible()
})

test("an Admin edits settings but can't switch to Business", async ({ page }) => {
  const freelancer = await freelancerOwner("settings-admin-studio")
  const admin = await createAccountIn("settings-admin", freelancer.workspaceId, "admin")
  await signInThroughUi(page, admin.email, admin.password, settingsPath(freelancer.handle, "workspace"))
  await expect(page).toHaveURL(new RegExp(`${settingsPath(freelancer.handle, "workspace")}$`))
  await expect(page.getByText("Only the owner can switch the workspace to Business.")).toBeVisible()
  await expect(page.getByRole("button", { name: "Switch to Business" })).toHaveCount(0)
})

test(
  "a Member gets the 404 on every workspace settings page (U12-AC-03)",
  { annotation: NOT_FOUND_AFTER_STREAMING },
  async ({ page }) => {
  const owner = await createOwnerAccount("settings-member-studio")
  const member = await createAccountIn("settings-member", owner.workspaceId, "member")
  await signInThroughUi(page, member.email, member.password)
  await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))
  await expect((await navigationPanel(page)).getByRole("link", { name: "Settings" })).toHaveCount(0)
  await page.keyboard.press("Escape")

  for (const section of ["workspace", "business", "payments", "documents", "portal", "plan", "data"]) {
    await page.goto(settingsPath(owner.handle, section))
    await expect(page.getByRole("heading", { name: NOT_FOUND }), section).toBeVisible()
  }
  // U12e: /settings itself is their Account now (tests/e2e/settings/account.spec.ts).
  },
)
