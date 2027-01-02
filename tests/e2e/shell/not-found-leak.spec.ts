import { expect, test, type APIRequestContext, type Page, type Response } from "@playwright/test"

import {
  adminClient,
  cleanupAll,
  createAccountIn,
  createOwnerAccount,
  runId,
  testIp,
} from "../helpers/auth-admin"
import { signInThroughUi } from "../helpers/sign-in"

// A page that answers with the 404 must not send anything from the workspace
// or page it refuses, in the HTML or in the RSC payload the router fetches.
// Pages stream, so the 404 can come after parts of the page were already
// rendered (Q-11): this reads the raw responses, not the DOM. Each forbidden
// value is a unique marker written with the secret key; none may appear.

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": testIp() })
})
test.afterAll(cleanupAll)
test.describe.configure({ timeout: 180_000 })

const SETTINGS_SECTIONS = ["workspace", "business", "payments", "documents", "portal", "team", "plan", "data", "account"]

/** Markers for one workspace's settings and payment details; returns them. */
async function seedSettings(workspaceId: string, tag: string): Promise<string[]> {
  const mark = (field: string) => `Lk${tag}${field}${runId}`
  const settings = {
    legal_name: mark("legal"),
    address_line1: mark("addr"),
    city: mark("city"),
    invoice_footer: mark("footer"),
    default_terms: mark("terms"),
  }
  // Payment details must be whole (a full bank account, a UPI ID with its payee).
  const digits = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join("")
  const payment = {
    bank_name: mark("bank"),
    bank_account_name: mark("acct"),
    bank_account_number: `9${digits(15)}`,
    bank_ifsc: `LKQZ0${digits(6)}`,
    upi_id: `${mark("upi").toLowerCase()}@okaxis`,
    upi_payee_name: mark("payee"),
  }
  const admin = adminClient()
  const updated = await admin.from("workspace_settings").update(settings).eq("workspace_id", workspaceId)
  if (updated.error) throw new Error(`Seeding settings failed: ${updated.error.code}`)
  const paid = await admin
    .from("workspace_payment_details")
    .upsert({ workspace_id: workspaceId, ...payment }, { onConflict: "workspace_id" })
  if (paid.error) throw new Error(`Seeding payment details failed: ${paid.error.code}`)
  return [...Object.values(settings), ...Object.values(payment)]
}

type Variant = { name: string; headers: Record<string, string> }
const VARIANTS: Variant[] = [
  { name: "document", headers: { accept: "text/html" } },
  { name: "rsc", headers: { rsc: "1" } },
  { name: "rsc prefetch", headers: { rsc: "1", "next-router-prefetch": "1" } },
  { name: "rsc segment prefetch", headers: { rsc: "1", "next-router-prefetch": "1", "next-router-segment-prefetch": "/_tree" } },
]

/** Fetches every variant of `path` with the signed-in session and checks the raw bytes. */
async function expectNoMarkers(request: APIRequestContext, path: string, markers: string[]) {
  for (const variant of VARIANTS) {
    // Redirects are followed: Next sends RSC requests without its `_rsc` key to one with it.
    const response = await request.get(path, { headers: variant.headers })
    const body = await response.text()
    const label = `${variant.name} ${path} → ${new URL(response.url()).pathname} (${response.status()})`
    // A refused prefetch may answer with nothing at all, which sends nothing.
    const mayBeEmpty = variant.name.includes("prefetch")
    if (!mayBeEmpty) expect(body.length, label).toBeGreaterThan(0)
    if (body.length > 0) {
      // An RSC request that came back as HTML would check the wrong bytes.
      expect(response.headers()["content-type"], label).toContain(variant.name === "document" ? "text/html" : "text/x-component")
    }
    for (const marker of markers) expect(body.includes(marker), `${label} holds ${marker}`).toBe(false)
  }
}

/** Every response the browser gets from the app while `run` runs, router prefetches included. */
async function expectNoMarkersInTraffic(page: Page, markers: string[], run: () => Promise<void>) {
  const bodies: Promise<{ url: string; body: string }>[] = []
  const listener = (response: Response) => {
    if (!response.url().startsWith(new URL(page.url() || "http://localhost:3100").origin)) return
    if (response.request().resourceType() === "image" || response.status() >= 300 && response.status() < 400) return
    bodies.push(response.text().then((body) => ({ url: response.url(), body }), () => ({ url: response.url(), body: "" })))
  }
  page.on("response", listener)
  await run()
  page.off("response", listener)
  const seen = await Promise.all(bodies)
  expect(seen.length).toBeGreaterThan(0)
  for (const { url, body } of seen) {
    for (const marker of markers) expect(body.includes(marker), `${url} holds ${marker}`).toBe(false)
  }
}

test("someone else's workspace sends none of its data with the 404 (U09-AC-03)", async ({ page }) => {
  const me = await createOwnerAccount("leak-me")
  const other = await createOwnerAccount("leak-other")

  const admin = adminClient()
  const otherName = `Lkname${runId}`
  const ownerName = `Lkowner${runId}`
  expect((await admin.from("workspaces").update({ name: otherName }).eq("id", other.workspaceId)).error).toBeNull()
  expect((await admin.from("profiles").update({ full_name: ownerName }).eq("id", other.userId)).error).toBeNull()
  const markers = [otherName, ownerName, other.email, other.workspaceId, ...(await seedSettings(other.workspaceId, "B"))]

  await signInThroughUi(page, me.email, me.password)
  await expect(page).toHaveURL(new RegExp(`/w/${me.handle}/dashboard$`))
  // The 404 the user sees, with every response the browser gets on the way
  // (the router's own prefetches of the page's links included).
  await expectNoMarkersInTraffic(page, markers, async () => {
    for (const path of [`/w/${other.handle}`, `/w/${other.handle}/dashboard`, `/w/${other.handle}/settings/business`]) {
      await page.goto(path)
      await expect(page.getByRole("heading", { name: "Page not found" }), path).toBeVisible()
      await page.waitForLoadState("networkidle")
    }
  })

  const base = `/w/${other.handle}`
  for (const path of [base, `${base}/dashboard`, `${base}/portal`, ...SETTINGS_SECTIONS.map((s) => `${base}/settings/${s}`)]) {
    await expectNoMarkers(page.request, path, markers)
  }
})

test("a Member's settings 404s send none of the refused settings (U12-AC-03)", async ({ page, browser }) => {
  const owner = await createOwnerAccount("leak-studio")
  const member = await createAccountIn("leak-member", owner.workspaceId, "member")
  const markers = await seedSettings(owner.workspaceId, "A")

  await signInThroughUi(page, member.email, member.password)
  await expect(page).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))

  // Members may see the workspace, not these pages (Team stays readable, Account is theirs).
  for (const section of ["workspace", "business", "payments", "documents", "portal", "plan", "data"]) {
    const path = `/w/${owner.handle}/settings/${section}`
    await expectNoMarkersInTraffic(page, markers, async () => {
      await page.goto(path)
      await expect(page.getByRole("heading", { name: "Page not found" }), section).toBeVisible()
      await page.waitForLoadState("networkidle")
    })
    await expectNoMarkers(page.request, path, markers)
  }

  // Control: the Owner gets the same values the same way, so the checks above can fail.
  const ownerContext = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": testIp() } })
  const ownerPage = await ownerContext.newPage()
  await signInThroughUi(ownerPage, owner.email, owner.password)
  await expect(ownerPage).toHaveURL(new RegExp(`/w/${owner.handle}/dashboard$`))
  const seen = new Set<string>()
  for (const section of ["business", "payments", "documents"]) {
    for (const variant of VARIANTS.filter((v) => v.name === "document" || v.name === "rsc")) {
      const response = await ownerPage.request.get(`/w/${owner.handle}/settings/${section}`, { headers: variant.headers })
      expect(response.status(), `${variant.name} ${section}`).toBe(200)
      expect(response.headers()["content-type"], `${variant.name} ${section}`).toContain(
        variant.name === "rsc" ? "text/x-component" : "text/html",
      )
      const body = await response.text()
      markers.filter((m) => body.includes(m)).forEach((m) => seen.add(m))
    }
  }
  // The full account number reaches nobody's browser, the Owner's included (it is masked, U12c).
  const accountNumber = markers.filter((m) => /^[0-9]+$/.test(m))
  expect(accountNumber).toHaveLength(1)
  expect([...seen].sort()).toEqual(markers.filter((m) => !accountNumber.includes(m)).sort())
  await ownerContext.close()
})
