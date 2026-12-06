import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { ShellProvider } from "./shell-context"
import { StudioTopBar } from "./studio-top-bar"

let pathname = "/w/acme/dashboard"
vi.mock("next/navigation", () => ({ usePathname: () => pathname }))

afterEach(cleanup)

function renderBar() {
  render(
    <ShellProvider>
      <StudioTopBar handle="acme" workspaceName="Acme Studio" />
    </ShellProvider>,
  )
  return screen.getByRole("navigation", { name: "Breadcrumb" })
}

describe("StudioTopBar breadcrumb", () => {
  it("reads Workspace / Page, with the page current", () => {
    pathname = "/w/acme/dashboard"
    const crumbs = renderBar()
    expect(crumbs.textContent).toBe("Acme Studio/Dashboard")
    expect(screen.getByText("Dashboard").getAttribute("aria-current")).toBe("page")
    expect(screen.getByRole("link", { name: "Acme Studio" }).getAttribute("href")).toBe("/w/acme")
  })

  it("shows only the workspace on a page without a navigation item", () => {
    pathname = "/w/acme/somewhere"
    const crumbs = renderBar()
    expect(crumbs.textContent).toBe("Acme Studio")
  })

  it("has a menu button for the navigation sheet", () => {
    renderBar()
    expect(screen.getByRole("button", { name: "Open navigation" })).toBeTruthy()
  })
})
