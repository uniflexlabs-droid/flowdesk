import { expect, test } from "@playwright/test"

import { expectNoSeriousA11yIssues } from "../helpers/axe"
import { adminClient, cleanupAll, createAccountIn, createOwnerAccount, testIp } from "../helpers/auth-admin"
import { signInThroughUi } from "../helpers/sign-in"

// U12d against DEV (A-16): Settings › Data and privacy. The Owner deletes the
// workspace with its name typed and lands on onboarding; a Member and a client
// already signed in elsewhere get the 404 on their next load (U12-AC-05).
// Admins and Members get the 404 on the page itself (U12-AC-03). Both
// Playwright projects run it, so the page is also checked at 360px.

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": testIp() })
})
test.afterAll(cleanupAll)
test.describe.configure({ timeout: 180_000 })

const NOT_FOUND = "Page not found"
const dataPath = (handle: string) => `/w/${handle}/settings/data`

test("the Owner deletes the workspace; its Member and client lose it at once (U12-AC-05)", async ({ page, browser }) => {
  const owner = await createOwnerAccount("delete-owner")
  const member = await createAccountIn("delete-member", owner.workspaceId, "member")
  const client = await createAccountIn("delete-client", owner.workspaceId, "client")
  const { data } = await adminClient().from("workspaces").select("name").eq("id", owner.workspaceId).single()
  const name = data!.name

  // The Member and the client are signed in before the delete.
  const others = await Promise.all(
    [
      [member, `/w/${owner.handle}/dashboard`],
      [client, `/w/${owner.handle}/portal`],
    ].map(async ([account, path]) => {
      const context = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": testIp() } })
      const other = await context.newPage()
      const { email, password } = account as typeof member
      await signInThroughUi(other, email, password)
      await expect(other).toHaveURL(new RegExp(`${path}$`))
      return { context, page: other, path: path as string }
    }),
  )

  await signInThroughUi(page, owner.email, owner.password, dataPath(owner.handle))
  await expect(page).toHaveURL(new RegExp(`${dataPath(owner.handle)}$`))
  await expect(page.getByRole("heading", { level: 1, name: "Data and privacy" })).toBeVisible()
  await expect(page.getByRole("navigation", { name: "Settings sections" }).getByRole("link", { name: "Data and privacy" })).toHaveAttribute("aria-current", "page")
  await expectNoSeriousA11yIssues(page)

  const button = page.getByRole("button", { name: "Delete workspace" })
  await expect(button).toBeDisabled()
  await page.getByLabel(/to confirm/).fill(name.toUpperCase())
  await expect(button).toBeDisabled()
  await page.getByLabel(/to confirm/).fill(name)
  await button.click()
  await expect(page).toHaveURL(/\/onboarding$/)
  await expect(page.getByText("Workspace deleted.")).toBeVisible()

  await page.goto(`/w/${owner.handle}/dashboard`)
  await expect(page.getByRole("heading", { name: NOT_FOUND })).toBeVisible()

  for (const other of others) {
    await other.page.goto(other.path)
    await expect(other.page.getByRole("heading", { name: NOT_FOUND }), other.path).toBeVisible()
    await other.context.close()
  }
})

test("Admins and Members get the 404 on Data and privacy (U12-AC-03)", async ({ page }) => {
  const owner = await createOwnerAccount("delete-studio")
  const admin = await createAccountIn("delete-admin", owner.workspaceId, "admin")
  const member = await createAccountIn("delete-member2", owner.workspaceId, "member")

  for (const account of [admin, member]) {
    await page.context().clearCookies()
    await signInThroughUi(page, account.email, account.password, dataPath(owner.handle))
    await expect(page.getByRole("heading", { name: NOT_FOUND })).toBeVisible()
  }

  // An Admin's section nav doesn't list it.
  await page.context().clearCookies()
  await signInThroughUi(page, admin.email, admin.password, `/w/${owner.handle}/settings/workspace`)
  const sections = page.getByRole("navigation", { name: "Settings sections" })
  await expect(sections.getByRole("link", { name: "Plan" })).toBeVisible()
  await expect(sections.getByRole("link", { name: "Data and privacy" })).toHaveCount(0)
})
