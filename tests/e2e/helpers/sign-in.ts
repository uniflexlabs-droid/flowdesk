import type { Page } from "@playwright/test"

// Supabase Auth smooths sign-ins per IP (about 3 a second, burst ~10), and every
// UI sign-in reaches it from the app server's IP (STATE Q-07), so parallel
// workers can get its 429, shown as the too-many-attempts message. Like
// signInWithRetry in the fixtures, this tries again with exponential backoff.
// Tests of the app's own limit click the button themselves.

const LIMITED = "Too many attempts"
const ATTEMPTS = 5

/** Signs in through /auth/login (with `next` if given) and waits for the outcome. */
export async function signInThroughUi(page: Page, email: string, password: string, next?: string): Promise<void> {
  const url = next === undefined ? "/auth/login" : `/auth/login?next=${encodeURIComponent(next)}`
  for (let attempt = 1; ; attempt++) {
    await page.goto(url)
    // Signing in to accept an invite locks the email to the invited one (U11c).
    const field = page.getByLabel("Email")
    if (await field.isEditable()) await field.fill(email)
    await page.getByLabel("Password", { exact: true }).fill(password)
    await page.getByRole("button", { name: "Sign in", exact: true }).click()

    // Either the page moves on, or the form shows a message.
    const left = page
      .waitForURL((u) => u.pathname !== "/auth/login", { timeout: 15_000 })
      .then(() => "left" as const)
    const answered = page
      .getByRole("alert")
      .filter({ hasText: /\S/ })
      .first()
      .waitFor({ timeout: 15_000 })
      .then(() => "answered" as const)
    const outcome = await Promise.race([left, answered]).catch(() => "timeout" as const)
    left.catch(() => {})
    answered.catch(() => {})

    const limited = outcome === "answered" && (await page.getByRole("alert").filter({ hasText: LIMITED }).count()) > 0
    if (!limited || attempt >= ATTEMPTS) return
    await page.waitForTimeout(1_000 * 2 ** attempt)
  }
}
