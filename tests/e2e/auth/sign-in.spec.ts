import { randomUUID } from "node:crypto"

import { expect, test, type Page } from "@playwright/test"

import { expectNoSeriousA11yIssues } from "../helpers/axe"
import {
  accountLinkPath,
  cleanupAll,
  createOwnerAccount,
  fillSignInLimit,
  newPassword,
  testIp,
} from "../helpers/auth-admin"
import { signInThroughUi } from "../helpers/sign-in"

// PG-02 sign-in and password reset (U08a), against DEV (A-16). Links come from
// generateLink, so no email is sent. Google is a manual check (provider off).

// A fresh client IP per test, so the app's per-IP auth limits don't carry over.
test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": testIp() })
})
test.afterAll(cleanupAll)

const WRONG = "Email or password is incorrect."

const signIn = signInThroughUi

/** One click, no retry: for the test of the app's own limit. */
async function signInOnce(page: Page, email: string, password: string) {
  await page.goto("/auth/login")
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Password", { exact: true }).fill(password)
  await page.getByRole("button", { name: "Sign in", exact: true }).click()
}

function banner(page: Page, text: string) {
  return page.getByRole("alert").filter({ hasText: text })
}

test("one sign-in page with no role toggle (SI-AC-01)", async ({ page }) => {
  await page.goto("/auth/login")
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible()
  await expect(page.getByLabel("Email")).toBeVisible()
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: "Email me a sign-in link" })).toBeVisible()
  await expect(page.getByRole("link", { name: "Forgot password?" })).toHaveAttribute("href", "/auth/forgot-password")
  await expect(page.getByRole("link", { name: "Create a workspace" })).toHaveAttribute("href", "/auth/sign-up")
  // PG-02 §13: no Client/Workspace switch, no "Keep me signed in".
  await expect(page.getByRole("radiogroup")).toHaveCount(0)
  await expect(page.getByText("Client", { exact: true })).toHaveCount(0)
  await expect(page.getByText(/keep me signed in/i)).toHaveCount(0)
  await expectNoSeriousA11yIssues(page)
})

test("password sign-in reaches the workspace", async ({ page }) => {
  const owner = await createOwnerAccount("signin-pw")
  await signIn(page, owner.email, owner.password)
  await expect(page).toHaveURL(/\/w\/[a-z0-9-]+\/dashboard/)
})

test("a wrong password and an unknown email get the same message (SG-02)", async ({ page }) => {
  const owner = await createOwnerAccount("signin-wrong")

  await signIn(page, owner.email, newPassword())
  await expect(banner(page, WRONG)).toBeVisible()
  await expect(page).toHaveURL(/\/auth\/login/)

  await signIn(page, `e2e-nobody-${randomUUID()}@example.com`, newPassword())
  await expect(banner(page, WRONG)).toBeVisible()
})

test("a sign-in link signs the user in", async ({ page }) => {
  const owner = await createOwnerAccount("signin-link")
  await page.goto(await accountLinkPath("magiclink", owner.email))
  await expect(page).toHaveURL(/\/w\/[a-z0-9-]+\/dashboard/)
})

test("forgot password, reset link, new password (PG-02 §3)", async ({ page }) => {
  const owner = await createOwnerAccount("reset")

  // The request screen. An unknown address gets the same answer, and Supabase
  // sends nothing for it (DEV has no custom SMTP).
  await page.goto("/auth/forgot-password")
  await expectNoSeriousA11yIssues(page)
  const unknown = `e2e-nobody-${randomUUID()}@example.com`
  await page.getByLabel("Email").fill(unknown)
  await page.getByRole("button", { name: "Send reset link" }).click()
  await expect(page.getByText(`If an account exists for ${unknown}, we've sent a reset link.`)).toBeVisible()

  // The emailed link, from generateLink.
  const link = await accountLinkPath("recovery", owner.email)
  await page.goto(link)
  await expect(page).toHaveURL(/\/auth\/update-password/)
  await expect(page.getByRole("heading", { name: "Choose a new password" })).toBeVisible()
  await expectNoSeriousA11yIssues(page)

  const fresh = newPassword()
  await page.getByLabel("New password", { exact: true }).fill(fresh)
  await page.getByLabel("Confirm new password").fill(fresh)
  await page.getByRole("button", { name: "Update password" }).click()
  await expect(page).toHaveURL(/\/w\/[a-z0-9-]+\/dashboard/)

  // The old password no longer works; the new one does.
  await page.context().clearCookies()
  await signIn(page, owner.email, owner.password)
  await expect(banner(page, WRONG)).toBeVisible()
  await signIn(page, owner.email, fresh)
  await expect(page).toHaveURL(/\/w\/[a-z0-9-]+\/dashboard/)

  // The same link again: expired, with a way to ask for a new one (PG-02 §8).
  await page.context().clearCookies()
  await page.goto(link)
  await expect(page).toHaveURL(/\/auth\/error\?reason=expired-reset/)
  await expect(page.getByRole("heading", { name: "This link has expired" })).toBeVisible()
  await expect(page.getByRole("link", { name: "Send a new reset link" })).toHaveAttribute(
    "href",
    "/auth/forgot-password",
  )
})

test("past the attempt limit, sign-in is blocked with the sign-in-link hint (PG-02 §8)", async ({ page }) => {
  const email = `e2e-nobody-${randomUUID()}@example.com`
  await fillSignInLimit(email)
  await signInOnce(page, email, newPassword())
  await expect(
    banner(page, "Too many attempts. Try again in a few minutes, or use an email sign-in link."),
  ).toBeVisible()
  await expect(page).toHaveURL(/\/auth\/login/)
})

test("a failed Google sign-in comes back with a message", async ({ page }) => {
  await page.goto("/auth/login?error=oauth")
  await expect(banner(page, "Google sign-in didn't complete.")).toBeVisible()
})
