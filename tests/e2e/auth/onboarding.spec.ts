import { expect, test, type Page } from "@playwright/test"

import { expectNoSeriousA11yIssues } from "../helpers/axe"
import { adminClient, cleanupAll, confirmPath, findUser, newPassword, newSignUpEmail, testIp } from "../helpers/auth-admin"

// PG-01 §5 step 3, workspace setup (U07b). Each test confirms a new password
// account through generateLink (no email sent, see sign-up.spec.ts), which
// signs it in and lands it on /onboarding. Runs against DEV (A-16).

test.use({ extraHTTPHeaders: { "x-forwarded-for": testIp() } })
test.afterAll(cleanupAll)

/** A new, confirmed, signed-in account on the setup page. */
async function startSetup(page: Page, label: string) {
  const email = newSignUpEmail(label)
  const password = newPassword()
  await page.goto(await confirmPath("signup", email, password))
  await expect(page).toHaveURL(/\/onboarding/)
  await expect(page.getByRole("heading", { name: "Set up your workspace" })).toBeVisible()
  const user = await findUser(email)
  if (!user) throw new Error("The confirmed account was not found")
  return { email, password, userId: user.id }
}

/** What the database holds for this user: owned workspaces and memberships. */
async function workspacesOf(userId: string) {
  const admin = adminClient()
  const owned = await admin.from("workspaces").select("id, name, kind, team_size_band").eq("created_by", userId)
  const memberships = await admin.from("workspace_members").select("workspace_id, role").eq("user_id", userId)
  if (owned.error || memberships.error) throw new Error("Could not read the user's workspaces")
  return { owned: owned.data, memberships: memberships.data }
}

const createButton = (page: Page) => page.getByRole("button", { name: "Create workspace" })

test("a Business sets up with a team size and lands on the dashboard (SU-AC-05, SU-AC-11)", async ({ page }) => {
  const { userId } = await startSetup(page, "business")
  await page.getByLabel("Your name").fill("Asha Rao")
  await page.getByRole("radio", { name: "Business" }).click()
  await expect(page.getByRole("radiogroup", { name: "Team size (optional)" })).toBeVisible()
  await page.getByLabel("Workspace name").fill("Meraki Studio")
  await page.getByRole("radio", { name: "6–10" }).click()
  await expectNoSeriousA11yIssues(page)

  await createButton(page).click()
  await expect(page).toHaveURL(/\/dashboard/)
  await expect(page.getByText("Your workspace is ready")).toBeVisible()

  const { owned, memberships } = await workspacesOf(userId)
  expect(owned).toEqual([{ id: expect.any(String), name: "Meraki Studio", kind: "business", team_size_band: "6-10" }])
  expect(memberships).toEqual([{ workspace_id: owned[0]?.id, role: "owner" }])
  const profile = await adminClient().from("profiles").select("full_name").eq("id", userId).single()
  expect(profile.data?.full_name).toBe("Asha Rao")
})

test("setup can't be sent without a name, a type and a valid workspace name (SU-AC-04)", async ({ page }) => {
  const { userId } = await startSetup(page, "blank")
  // A password account has no name yet, so all three are empty.
  await expect(page.getByLabel("Your name")).toHaveValue("")
  await createButton(page).click()
  await expect(page.getByText("Enter your name")).toBeVisible()
  await expect(page.getByText("Choose Business or Freelancer")).toBeVisible()
  await expect(page.getByText("Enter a name for your workspace")).toBeVisible()

  await page.getByLabel("Your name").fill("Asha Rao")
  await page.getByRole("radio", { name: "Business" }).click()
  await page.getByLabel("Workspace name").fill("x".repeat(61))
  await createButton(page).click()
  await expect(page.getByText("Use 2 to 60 characters")).toBeVisible()
  await expect(page).toHaveURL(/\/onboarding/)
  await expectNoSeriousA11yIssues(page)
  expect((await workspacesOf(userId)).owned).toEqual([])
})

test("a Freelancer gets no team size, the name fills in, and a double click makes one workspace (SU-AC-06)", async ({
  page,
}) => {
  const { userId } = await startSetup(page, "solo")
  await page.getByLabel("Your name").fill("Riya Desai")
  await page.getByRole("radio", { name: "Business" }).click()
  await expect(page.getByRole("radiogroup", { name: "Team size (optional)" })).toBeVisible()
  await page.getByRole("radio", { name: "Freelancer" }).click()
  await expect(page.getByRole("radiogroup", { name: "Team size (optional)" })).toHaveCount(0)
  await expect(page.getByLabel("Workspace name")).toHaveValue("Riya Desai")

  await createButton(page).dblclick()
  await expect(page).toHaveURL(/\/dashboard/)

  const { owned, memberships } = await workspacesOf(userId)
  expect(owned).toEqual([{ id: expect.any(String), name: "Riya Desai", kind: "freelancer", team_size_band: null }])
  expect(memberships).toEqual([{ workspace_id: owned[0]?.id, role: "owner" }])
})

test("someone who leaves before setup comes back to it, then finishes (SU-AC-07)", async ({ page }) => {
  const { email, password, userId } = await startSetup(page, "resume")
  await page.context().clearCookies()

  await page.goto("/auth/login")
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Password", { exact: true }).fill(password)
  await page.getByRole("button", { name: "Sign in", exact: true }).click()
  await expect(page).toHaveURL(/\/onboarding/)

  // Business with the team size skipped.
  await page.getByLabel("Your name").fill("Kabir Shah")
  await page.getByRole("radio", { name: "Business" }).click()
  await page.getByLabel("Workspace name").fill("Kite Labs")
  await createButton(page).click()
  await expect(page).toHaveURL(/\/dashboard/)
  expect((await workspacesOf(userId)).owned).toEqual([
    { id: expect.any(String), name: "Kite Labs", kind: "business", team_size_band: null },
  ])

  // Setup is done: the page now sends them to the dashboard.
  await page.goto("/onboarding")
  await expect(page).toHaveURL(/\/dashboard/)
})
