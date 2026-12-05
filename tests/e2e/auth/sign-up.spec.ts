import { expect, test, type Page } from "@playwright/test"

import { expectNoSeriousA11yIssues } from "../helpers/axe"
import {
  cleanupAll,
  confirmPath,
  createOwnerAccount,
  createTestAccount,
  findUser,
  newPassword,
  newSignUpEmail,
  testIp,
} from "../helpers/auth-admin"

// PG-01 sign-up (U07a): the method-only sign-up page, check email, confirm and
// resume at /onboarding. Runs against DEV (A-16); Google is a manual check.
//
// DEV sends auth email through Supabase's built-in service, which allows only a
// few emails an hour. So by default a new account is made with generateLink
// (which sends nothing) instead of submitting a new address on the page;
// E2E_AUTH_EMAIL=true submits it through the page once DEV has custom SMTP
// (founder, 2026-12-05). Until then that step is a manual check.
const SEND_EMAIL = process.env.E2E_AUTH_EMAIL === "true"

test.use({ extraHTTPHeaders: { "x-forwarded-for": testIp() } })
test.afterAll(cleanupAll)

async function signUpWithPassword(page: Page, email: string, password: string) {
  await page.goto("/auth/sign-up")
  await page.getByLabel("Work email").fill(email)
  await page.getByLabel("Password", { exact: true }).fill(password)
  await page.getByRole("button", { name: "Create account" }).click()
  await expect(page).toHaveURL(/\/auth\/check-email\?/)
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible()
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/auth/login")
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Password", { exact: true }).fill(password)
  await page.getByRole("button", { name: "Sign in", exact: true }).click()
}

test("asks only for the method, with the consent line", async ({ page }) => {
  await page.goto("/auth/sign-up")
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible()
  await expect(page.getByLabel("Work email")).toBeVisible()
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: "Email me a sign-in link" })).toBeVisible()
  await expect(page.getByText("By continuing, you agree to the Terms of Service and Privacy Policy.")).toBeVisible()
  // Name and workspace moved to /onboarding (PG-01 §5).
  await expect(page.getByLabel(/name/i)).toHaveCount(0)
  await expectNoSeriousA11yIssues(page)
})

test("password sign-up confirms by link, then resumes at setup (SU-AC-02, SU-AC-07)", async ({ page }) => {
  const email = newSignUpEmail("pw")
  const password = newPassword()
  if (SEND_EMAIL) {
    await signUpWithPassword(page, email, password)
    await expectNoSeriousA11yIssues(page)
  }
  // Without SEND_EMAIL, generateLink below creates the unconfirmed account.
  const link = await confirmPath("signup", email, password)

  // Not confirmed yet: no session, so setup sends them to sign in.
  await page.goto("/onboarding")
  await expect(page).toHaveURL(/\/auth\/login/)

  await page.goto(link)
  await expect(page).toHaveURL(/\/onboarding/)

  // Abandon setup, come back later: setup again.
  await page.context().clearCookies()
  await signIn(page, email, password)
  await expect(page).toHaveURL(/\/onboarding/)
})

test("sign-in-link sign-up reaches setup (SU-AC-03)", async ({ page }) => {
  const email = newSignUpEmail("link")
  if (SEND_EMAIL) {
    await page.goto("/auth/sign-up")
    await page.getByLabel("Work email").fill(email)
    await page.getByRole("button", { name: "Email me a sign-in link" }).click()
    await expect(page).toHaveURL(/\/auth\/check-email\?/)
    await expect(page.getByText("a sign-in link and a 6-digit code")).toBeVisible()
  }

  await page.goto(await confirmPath("magiclink", email))
  await expect(page).toHaveURL(/\/onboarding/)
})

test("check email shows the address, resend cooldown and a way back", async ({ page }) => {
  // The page an emailed sign-up lands on; reached directly, nothing is sent.
  await page.goto(`/auth/check-email?${new URLSearchParams({ email: "someone@example.com", reason: "signup" })}`)
  await expect(page.getByText("someone@example.com")).toBeVisible()
  await expect(page.getByRole("button", { name: /Resend in 0:5\d/ })).toBeDisabled()
  await expect(page.getByRole("link", { name: "Use a different email" })).toHaveAttribute("href", "/auth/sign-up")
  await expectNoSeriousA11yIssues(page)
})

test("an existing email gets the same screen and no new email (SU-AC-08)", async ({ page }) => {
  const account = await createTestAccount("dup")
  const before = await findUser(account.email)

  await signUpWithPassword(page, account.email, newPassword())

  const after = await findUser(account.email)
  expect(after?.confirmation_sent_at ?? null).toBe(before?.confirmation_sent_at ?? null)
  expect(after?.id).toBe(account.userId)
})

test("a signed-in user with a workspace is sent to the dashboard", async ({ page }) => {
  const owner = await createOwnerAccount("signed-in")
  await signIn(page, owner.email, owner.password)
  await expect(page).toHaveURL(/\/dashboard/)

  await page.goto("/auth/sign-up")
  await expect(page).toHaveURL(/\/dashboard/)
})

test("a cancelled Google sign-up comes back with a message", async ({ page }) => {
  await page.goto("/auth/sign-up?error=oauth")
  await expect(
    page.getByRole("alert").filter({ hasText: "Google sign-in didn't complete. Try again or use email." }),
  ).toBeVisible()
})
