import { expect, test, type BrowserContext, type Page } from "@playwright/test"

import { expectNoSeriousA11yIssues } from "../helpers/axe"
import { adminClient, cleanupAll, createAccountIn, createOwnerAccount, newPassword, testIp } from "../helpers/auth-admin"
import { openAccountMenu } from "../helpers/shell"
import { signInThroughUi } from "../helpers/sign-in"

// U12e against DEV (A-16): Settings › Account. A Member lands on it from
// /settings; name and photo save and show in the account menu; a password
// change needs the current one and signs out another browser; "Sign out of
// other devices" does the same and keeps this one. Email change: DEV has no
// custom SMTP, and Auth's generateLink can't make both halves of a double-
// confirmed change, so this checks the pending change and the first link's
// notice; the full change needs real email (E2E_AUTH_EMAIL, beta gate).
// Both Playwright projects run it, so the page is also checked at 360px.

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": testIp() })
})
test.afterAll(cleanupAll)
test.describe.configure({ timeout: 180_000 })

const accountPath = (handle: string) => `/w/${handle}/settings/account`

// A 1 × 1 PNG.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
)

/**
 * Revoking sessions ends their refresh tokens; an access token already issued
 * stays valid until it expires (up to an hour). This marks the other
 * browser's stored session as expired, as an hour passing would, so its next
 * request has to refresh, and a revoked refresh token can't.
 */
async function expireStoredSession(context: BrowserContext): Promise<void> {
  const cookies = await context.cookies()
  const parts = cookies
    .filter((cookie) => /-auth-token(\.\d+)?$/.test(cookie.name))
    .sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }))
  const first = parts[0]
  if (!first) throw new Error("No session cookie")
  const raw = parts.map((cookie) => cookie.value).join("")
  const json = raw.startsWith("base64-") ? Buffer.from(raw.slice(7), "base64url").toString("utf8") : decodeURIComponent(raw)
  const session = JSON.parse(json) as { expires_at?: number }
  session.expires_at = Math.floor(Date.now() / 1000) - 60
  const value = `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`
  const name = first.name.replace(/\.\d+$/, "")
  await context.clearCookies({ name: /-auth-token(\.\d+)?$/ })
  await context.addCookies([{ ...first, name, value }])
}

async function expectSignedOut(page: Page, path: string): Promise<void> {
  await expireStoredSession(page.context())
  await page.goto(path)
  await expect(page).toHaveURL(/\/auth\/login/)
}

test("a Member lands on Account from Settings and sees no workspace section (U12-AC-03)", async ({ page }) => {
  const owner = await createOwnerAccount("account-studio")
  const member = await createAccountIn("account-member", owner.workspaceId, "member")
  await signInThroughUi(page, member.email, member.password)
  await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))

  const menu = await openAccountMenu(page)
  await menu.getByRole("menuitem", { name: "Settings" }).click()
  await expect(page).toHaveURL(new RegExp(`${accountPath(owner.handle)}$`))
  await expect(page.getByRole("heading", { level: 1, name: "Account" })).toBeVisible()

  const nav = page.getByRole("navigation", { name: "Settings sections" })
  await expect(nav.getByRole("link")).toHaveText(["Account", "Team"])
  await expect(nav.getByRole("link", { name: "Account" })).toHaveAttribute("aria-current", "page")
  await expectNoSeriousA11yIssues(page)
})

test("the Owner saves a name and photo, shown in the account menu after a reload", async ({ page }) => {
  const owner = await createOwnerAccount("account-profile")
  await signInThroughUi(page, owner.email, owner.password, accountPath(owner.handle))
  await expect(page).toHaveURL(new RegExp(`${accountPath(owner.handle)}$`))
  await expect(
    page.getByRole("navigation", { name: "Settings sections" }).getByRole("link", { name: "Account" }),
  ).toHaveAttribute("aria-current", "page")

  await page.getByLabel("Full name").fill("Meera Iyer")
  await page.getByRole("button", { name: "Save changes" }).click()
  await expect(page.getByText("Changes saved.")).toBeVisible()

  await page.getByLabel("Photo file").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: PNG })
  await expect(page.getByText("Photo saved.")).toBeVisible()
  await expect(page.getByRole("button", { name: "Change photo" })).toBeVisible()

  await page.reload()
  await expect(page.getByLabel("Full name")).toHaveValue("Meera Iyer")
  const menu = await openAccountMenu(page)
  await expect(menu).toContainText("Meera Iyer")
  await expect(menu.getByTestId("account-avatar").locator("img")).toHaveAttribute("src", /\/storage\/v1\/object\/public\/avatars\//)
  // On a phone the menu sits in the navigation sheet; a reload closes both.
  await page.reload()
  await expect(page.getByRole("button", { name: "Change photo" })).toBeVisible()
  await expectNoSeriousA11yIssues(page)

  // Remove it again: the initials come back, and the file is gone.
  const { data } = await adminClient().from("profiles").select("avatar_path").eq("id", owner.userId).single()
  const path = data!.avatar_path!
  await page.getByRole("button", { name: "Remove" }).click()
  await page.getByRole("button", { name: "Remove photo" }).click()
  await expect(page.getByText("Photo removed.")).toBeVisible()
  await expect(page.getByRole("button", { name: "Upload photo" })).toBeVisible()
  expect((await adminClient().storage.from("avatars").exists(path)).data).toBe(false)
})

test("changing the password needs the current one and signs out another browser", async ({ page, browser }) => {
  const owner = await createOwnerAccount("account-password")
  const other = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": testIp() } })
  const otherPage = await other.newPage()
  await signInThroughUi(otherPage, owner.email, owner.password)
  await expect(otherPage).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))

  await signInThroughUi(page, owner.email, owner.password, accountPath(owner.handle))
  const next = newPassword()
  await page.getByLabel("Current password").fill("not-my-password1")
  await page.getByLabel("New password").fill(next)
  await page.getByRole("button", { name: "Change password" }).click()
  await expect(page.getByText("That's not your current password.")).toBeVisible()

  await page.getByLabel("Current password").fill(owner.password)
  await page.getByRole("button", { name: "Change password" }).click()
  await expect(page.getByText("Password changed. Other devices are signed out.")).toBeVisible()

  // This browser stays in; the other one is out once its access token is refreshed.
  await page.reload()
  await expect(page.getByRole("heading", { level: 1, name: "Account" })).toBeVisible()
  await expectSignedOut(otherPage, `/w/${owner.handle}/dashboard`)
  await other.close()

  // The new password signs in.
  await page.context().clearCookies()
  await signInThroughUi(page, owner.email, next)
  await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))
})

test("Sign out of other devices ends the other browser's session and keeps this one", async ({ page, browser }) => {
  const owner = await createOwnerAccount("account-devices")
  const other = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": testIp() } })
  const otherPage = await other.newPage()
  await signInThroughUi(otherPage, owner.email, owner.password)
  await expect(otherPage).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))

  await signInThroughUi(page, owner.email, owner.password, accountPath(owner.handle))
  await page.getByRole("button", { name: "Sign out of other devices" }).click()
  await expect(page.getByText("Signed out of other devices.")).toBeVisible()
  await page.reload()
  await expect(page.getByRole("heading", { level: 1, name: "Account" })).toBeVisible()

  await expectSignedOut(otherPage, `/w/${owner.handle}/dashboard`)
  await other.close()
})

test("an email change waits for both links; the first link says so", async ({ page }) => {
  const owner = await createOwnerAccount("account-email")
  const newEmail = owner.email.replace("@", "-new@")
  // What the page's "Change email" starts (it sends the two emails; DEV can't).
  const link = await adminClient().auth.admin.generateLink({ type: "email_change_current", email: owner.email, newEmail })
  if (link.error || !link.data.properties?.hashed_token) throw new Error(`generateLink failed: ${link.error?.code}`)

  await signInThroughUi(page, owner.email, owner.password, accountPath(owner.handle))
  await expect(page.getByText(`You sign in with ${owner.email}.`)).toBeVisible()
  await expect(page.getByRole("status").filter({ hasText: newEmail })).toBeVisible()

  // The same email is refused before anything is sent.
  await page.getByLabel("New email").fill(owner.email.toUpperCase())
  await page.getByRole("button", { name: "Change email" }).click()
  await expect(page.getByText("That's already your email")).toBeVisible()

  const params = new URLSearchParams({ token_hash: link.data.properties.hashed_token, type: "email_change" })
  await page.goto(`/auth/confirm?${params}`)
  await expect(page.getByText("Link accepted. Open the link we sent to your other address too.")).toBeVisible()
  const { data } = await adminClient().auth.admin.getUserById(owner.userId)
  expect(data.user?.email).toBe(owner.email)
  expect(data.user?.new_email).toBe(newEmail)
})
