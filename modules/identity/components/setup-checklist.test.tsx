import { cleanup, render, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { SETUP_ITEMS, setupChecklist } from "../domain/setup-checklist"
import { SetupChecklist } from "./setup-checklist"

afterEach(cleanup)

const items = SETUP_ITEMS.filter((item) => item.unit === "U12" || item.id === "first-client")

describe("SetupChecklist", () => {
  it("counts the done steps and links only the ones left, under the workspace", () => {
    render(<SetupChecklist handle="acme" checklist={setupChecklist(items, new Set(["payment-details"]))} />)

    const card = screen.getByRole("region", { name: "Finish setting up" })
    expect(within(card).getByText("1 of 3")).toBeTruthy()

    const rows = within(card).getAllByTestId("setup-item")
    expect(rows.map((row) => row.getAttribute("data-done"))).toEqual(["false", "true", "false"])
    expect(within(rows[1]!).queryByRole("link")).toBeNull()
    expect(within(rows[1]!).getByText("(done)")).toBeTruthy()

    const links = within(card).getAllByRole("link")
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/w/acme/settings/business", "/w/acme/clients"])
    expect(links[0]!.getAttribute("aria-label")).toBe("Start: Add business details")
  })
})
