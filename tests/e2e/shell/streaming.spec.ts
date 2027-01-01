import type { Page } from "@playwright/test"

import { expect, test } from "../helpers/streaming"
import { cleanupAll, confirmPath, createOwnerAccount, newPassword, newSignUpEmail, testIp } from "../helpers/auth-admin"
import { signInThroughUi } from "../helpers/sign-in"

// Q-11 regression: after a full page load each streamed section is on the page
// once. React reveals streamed content a frame or a throttle after it arrives;
// an update above a boundary still waiting for that reveal made React render
// it on the client too, leaving the server's hidden copy next to it (seen as
// two matches for one label). The probe fixture (helpers/streaming.ts) fails
// any test in which the client rendered a streamed boundary. Slow network and
// CPU spread the stream out, as on CI. Both projects run it (360px too).

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": testIp() })
})
test.afterAll(cleanupAll)
test.describe.configure({ timeout: 240_000 })

const LOADS_PER_PAGE = 4

async function throttle(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 })
  await cdp.send("Network.enable")
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 80,
    downloadThroughput: 250_000,
    uploadThroughput: 250_000,
  })
}

/**
 * Right at `load`, before React's reveal throttle runs out: one copy of the page.
 * A path with ?notice= is opened afresh each time, as the page then drops the
 * parameter (AuthNotice: a router update while the page streams).
 */
async function expectOneCopy(page: Page, path: string, marker: ReturnType<Page["locator"]>) {
  for (let load = 1; load <= LOADS_PER_PAGE; load++) {
    if (load === 1 || path.includes("notice=")) await page.goto(path)
    else await page.reload()
    // count(), not toHaveCount(): a duplicate lasts a few hundred ms, and retrying would wait it out.
    expect(await marker.count(), `${path}, load ${load}`).toBe(1)
    await expect(marker).toBeVisible()
  }
}

test("studio pages show each streamed section once after a full load", async ({ page }) => {
  const owner = await createOwnerAccount("streaming-studio")
  await signInThroughUi(page, owner.email, owner.password)
  await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))
  await throttle(page)

  const base = `/w/${owner.handle}`
  // Each page's heading lives in its streamed section, so a duplicate has two.
  for (const path of [
    `${base}/dashboard`,
    `${base}/settings/business`,
    `${base}/settings/workspace`,
    `${base}/settings/team`,
  ]) {
    await expectOneCopy(page, path, page.locator("h1"))
  }
  await expectOneCopy(page, `${base}/settings/business`, page.getByLabel("Legal name"))
  await expectOneCopy(
    page,
    `${base}/dashboard`,
    page.getByTestId("setup-item").filter({ hasText: "Add business details" }),
  )
  // Signing in with an email link lands with a notice (U08a).
  await expectOneCopy(page, `${base}/dashboard?notice=signed-in`, page.locator("h1"))
})

test("workspace setup shows its form once after a full load", async ({ page }) => {
  await page.goto(await confirmPath("signup", newSignUpEmail("streaming-setup"), newPassword()))
  await expect(page).toHaveURL(/\/onboarding/)
  // The sign-up link lands here with a notice (U07a). Dropping it is a router
  // update; unthrottled, it lands while the form's section is still queued.
  await expectOneCopy(page, "/onboarding?notice=email-confirmed", page.getByLabel("Your name"))
  await throttle(page)
  await expectOneCopy(page, "/onboarding", page.getByLabel("Your name"))
})
