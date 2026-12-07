import { expect, test } from "@playwright/test"

import { expectNoSeriousA11yIssues } from "../helpers/axe"
import {
  cleanupAll,
  createAccountIn,
  createOwnerAccount,
  removeMembership,
  testIp,
} from "../helpers/auth-admin"
import { accountMenuTrigger, logOutFromShell } from "../helpers/shell"
import { signInThroughUi } from "../helpers/sign-in"

// PG-02 §4 and §7 (U08b): where people land after sign-in, deep links, losing
// access and sign-out, against DEV (A-16). The studio pages sit in U09a's
// shell; the portal is U08b's placeholder until U14.

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": testIp() })
})
test.afterAll(cleanupAll)
// UI sign-ins may wait out Supabase's per-IP burst limit (helpers/sign-in.ts).
test.describe.configure({ timeout: 90_000 })

const NO_ACCESS = "You don't have access to that page"
const NOT_FOUND = "Page not found"

const signIn = signInThroughUi

function escape(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

/** The URL is exactly `path`, with no query left behind once the notice is shown. */
function exactly(path: string) {
  return new RegExp(`${escape(path)}$`)
}

test("an Owner lands on the dashboard (SI-AC-02)", async ({ page }) => {
  const owner = await createOwnerAccount("land-owner")
  await signIn(page, owner.email, owner.password)
  await expect(page).toHaveURL(exactly(`/w/${owner.handle}/dashboard`))
  await expect(page.getByRole("heading", { level: 1, name: /^Good (morning|afternoon|evening)/ })).toBeVisible()
  await expect(await accountMenuTrigger(page)).toBeVisible()
  // The title streams in with the per-request part of the page.
  await expect(page).toHaveTitle(/Dashboard/)
  await expectNoSeriousA11yIssues(page)
})

test("a Member lands on the dashboard until My work exists (SI-AC-02, SH-02)", async ({ page }) => {
  const owner = await createOwnerAccount("land-member-owner")
  const member = await createAccountIn("land-member", owner.workspaceId, "member")
  await signIn(page, member.email, member.password)
  await expect(page).toHaveURL(exactly(`/w/${owner.handle}/dashboard`))
  await expect(await accountMenuTrigger(page)).toContainText("Member")
})

test("a Client lands on My project and never the studio (SI-AC-02)", async ({ page }) => {
  const owner = await createOwnerAccount("land-client-owner")
  const client = await createAccountIn("land-client", owner.workspaceId, "client")
  await signIn(page, client.email, client.password)
  await expect(page).toHaveURL(exactly(`/w/${owner.handle}/portal`))
  await expect(page.getByRole("heading", { name: "My project" })).toBeVisible()
  await expect(page.getByText(`Signed in as ${client.email}`)).toBeVisible()
  await expect(page).toHaveTitle(/My project/)
  await expectNoSeriousA11yIssues(page)

  await page.goto(`/w/${owner.handle}/dashboard`)
  await expect(page.getByRole("heading", { name: NOT_FOUND })).toBeVisible()

  // The workspace root sends each role on to its page.
  await page.goto(`/w/${owner.handle}`)
  await expect(page).toHaveURL(exactly(`/w/${owner.handle}/portal`))
})

test("a deep link opened while signed out returns after sign-in (SI-AC-04)", async ({ page }) => {
  const owner = await createOwnerAccount("land-deep")
  const deep = `/w/${owner.handle}/dashboard?from=email`

  // Proxy sends a signed-out visitor to sign in with the page as `next`.
  await page.goto(deep)
  await expect(page).toHaveURL(`/auth/login?next=${encodeURIComponent(deep)}`)
  await signIn(page, owner.email, owner.password, deep)
  await expect(page).toHaveURL(exactly(deep))
})

test("an off-site next lands on the normal page (U08-AC-01, SG-01)", async ({ page }) => {
  const owner = await createOwnerAccount("land-offsite")
  await signIn(page, owner.email, owner.password, "https://example.com")
  await expect(page).toHaveURL(exactly(`/w/${owner.handle}/dashboard`))
  await expect(page.getByText(NO_ACCESS)).toHaveCount(0)
})

test("a deep link without access lands on the usual page with a notice (PG-02 §4 row 3)", async ({ page }) => {
  const owner = await createOwnerAccount("land-noaccess")
  const other = await createOwnerAccount("land-other")

  await signIn(page, owner.email, owner.password, `/w/${other.handle}/dashboard`)
  await expect(page).toHaveURL(exactly(`/w/${owner.handle}/dashboard`))
  await expect(page.getByText(NO_ACCESS)).toBeVisible()
})

test("a removed member loses access on the next request (SI-AC-10, SI-BR-11)", async ({ page }) => {
  const owner = await createOwnerAccount("land-owner-rm")
  const member = await createAccountIn("land-removed", owner.workspaceId, "member")

  await signIn(page, member.email, member.password)
  await expect(page).toHaveURL(exactly(`/w/${owner.handle}/dashboard`))
  await expect(await accountMenuTrigger(page)).toBeVisible()

  // Removed while still signed in: the next request shows the 404 and no data.
  await removeMembership(owner.workspaceId, member.userId)
  await page.reload()
  await expect(page.getByRole("heading", { name: NOT_FOUND })).toBeVisible()
  await expect(page.getByTestId("studio-sidebar")).toHaveCount(0)

  // Their landing is now "not part of any workspace", with a way to create one.
  await page.goto("/dashboard")
  await expect(page).toHaveURL(/\/no-workspace$/)
  await expect(page.getByRole("heading", { name: "You're not part of any workspace" })).toBeVisible()
  await expect(page).toHaveTitle(/No workspace/)
  await expect(page.getByRole("link", { name: "Create a workspace" })).toHaveAttribute("href", "/onboarding")
  await expectNoSeriousA11yIssues(page)

  await page.getByRole("button", { name: "Sign out" }).click()
  await expect(page).toHaveURL(/\/auth\/login/)
  await expect(page.getByText("Signed out")).toBeVisible()
})

test("sign out from the studio and the portal (SI-BR-09)", async ({ page, context }) => {
  const owner = await createOwnerAccount("land-out-owner")
  const client = await createAccountIn("land-out-client", owner.workspaceId, "client")

  for (const [account, path, logOut] of [
    // The studio logs out from the account menu (U09a); the portal placeholder
    // keeps its button until U14.
    [owner, `/w/${owner.handle}/dashboard`, () => logOutFromShell(page)],
    [client, `/w/${owner.handle}/portal`, () => page.getByRole("button", { name: "Sign out" }).click()],
  ] as const) {
    await context.clearCookies()
    await signIn(page, account.email, account.password)
    await expect(page).toHaveURL(exactly(path))
    await logOut()
    await expect(page).toHaveURL(/\/auth\/login/)
    await expect(page.getByText("Signed out")).toBeVisible()

    // The session is gone: the page asks to sign in again.
    await page.goto(path)
    await expect(page).toHaveURL(/\/auth\/login\?next=/)
  }
})
