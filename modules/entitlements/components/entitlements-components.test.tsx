import { cleanup, render, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { toEntitlements, type EntitlementRow } from "../domain/entitlements"
import { LimitBanner } from "./limit-banner"
import { PlanCard } from "./plan-card"
import { PlanSummary } from "./plan-summary"
import { ReadOnlyBanner } from "./read-only-banner"
import { UpgradePrompt } from "./upgrade-prompt"
import { UsageMeters } from "./usage-meters"

afterEach(cleanup)

const GB = 1024 ** 3

const limit = (key: string, limitValue: number | null, used: number, unit = "count", enabled = true): EntitlementRow => ({
  key,
  kind: "limit",
  unit,
  enabled,
  limit_value: limitValue,
  used,
})

describe("LimitBanner (pricing §6.3)", () => {
  it("shows nothing under 80%", () => {
    const { container } = render(
      <LimitBanner entitlements={toEntitlements([limit("seats.included", 5, 3)])} limit="seats.included" />,
    )
    expect(container.innerHTML).toBe("")
  })

  it("warns at 80% and links to the plan when given", () => {
    render(
      <LimitBanner
        entitlements={toEntitlements([limit("seats.included", 5, 4)])}
        limit="seats.included"
        planHref="/w/acme/settings/plan"
      />,
    )
    const banner = screen.getByTestId("limit-banner")
    expect(banner.getAttribute("data-level")).toBe("warning")
    expect(within(banner).getByText("Nearing your limit")).toBeTruthy()
    expect(banner.textContent).toContain("You've used 4 of 5 seats.")
    expect(within(banner).getByRole("link", { name: "See plan" }).getAttribute("href")).toBe("/w/acme/settings/plan")
  })

  it("says the limit is reached at 100%, without a link for Members", () => {
    render(<LimitBanner entitlements={toEntitlements([limit("clients.active_limit", 2, 2)])} limit="clients.active_limit" />)
    const banner = screen.getByTestId("limit-banner")
    expect(banner.getAttribute("data-level")).toBe("full")
    expect(within(banner).getByText("Limit reached")).toBeTruthy()
    expect(within(banner).queryByRole("link")).toBeNull()
  })
})

describe("ReadOnlyBanner and UpgradePrompt", () => {
  it("tells the person their data is safe", () => {
    render(<ReadOnlyBanner />)
    expect(screen.getByTestId("read-only-banner").textContent).toContain("Your data is safe.")
  })

  it("explains the feature and how to get it, naming no plan or price", () => {
    render(<UpgradePrompt title="Approvals" description="Review work before clients see it." />)
    const prompt = screen.getByRole("region", { name: "Approvals" })
    expect(prompt.textContent).toContain("Not on your plan")
    expect(prompt.textContent).toContain("Contact us during beta to upgrade.")
    expect(prompt.textContent).not.toMatch(/₹|Studio|Agency|Solo/)
  })
})

describe("PlanCard", () => {
  it("shows the plan, its line and a link to the plan page", () => {
    render(<PlanCard planName="Studio" detail="Trial · 9 days left" href="/w/acme/settings/plan" />)
    const card = screen.getByTestId("plan-card")
    expect(card.textContent).toContain("Studio")
    expect(card.textContent).toContain("Trial · 9 days left")
    expect(within(card).getByRole("link", { name: "See plan" }).getAttribute("href")).toBe("/w/acme/settings/plan")
  })
})

describe("UsageMeters", () => {
  it("shows a meter per limit the plan has, and leaves out one it switches off", () => {
    render(
      <UsageMeters
        entitlements={toEntitlements([
          limit("seats.included", 5, 1),
          limit("clients.active_limit", null, 3),
          limit("storage.gb", 50, 2 * GB, "gb"),
          limit("custom_fields.limit", null, 0, "count", false),
        ])}
      />,
    )
    const meters = screen.getAllByTestId("usage-meter")
    expect(meters.map((m) => m.getAttribute("data-key"))).toEqual(["seats.included", "clients.active_limit", "storage.gb"])
    expect(meters[0]!.textContent).toContain("Seats")
    expect(meters[0]!.textContent).toContain("1 of 5")
    expect(meters[1]!.textContent).toContain("3 · Unlimited")
    expect(meters[2]!.textContent).toContain("2 of 50 GB")
  })
})

describe("PlanSummary", () => {
  const base = { planKey: "x", planName: "Studio", trialEndsAt: null, currentPeriodEnd: null, foundingMember: false }

  it("shows a trial with days left and its end date", () => {
    render(<PlanSummary plan={{ ...base, status: "trialing", trialEndsAt: "2026-12-26T04:30:00Z" }} trialDays={14} />)
    const card = screen.getByRole("region", { name: "Studio" })
    expect(within(card).getByText("Trial")).toBeTruthy()
    expect(screen.getByTestId("trial-left").textContent).toContain("14 days left")
    expect(screen.getByTestId("trial-left").textContent).toContain("26 Dec 2026")
  })

  it("shows no pill that would repeat the plan name on the free status", () => {
    render(<PlanSummary plan={{ ...base, planName: "Free", status: "free" }} trialDays={null} />)
    expect(screen.getByRole("region", { name: "Free" }).textContent).not.toMatch(/FreeFree/)
    expect(screen.queryByTestId("trial-left")).toBeNull()
  })
})
