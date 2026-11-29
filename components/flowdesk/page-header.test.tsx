import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { Button } from "@/components/ui/button"

import { PageHeader } from "./page-header"

afterEach(cleanup)

describe("PageHeader", () => {
  it("renders one h1 with the eyebrow, sub line and actions", () => {
    render(
      <PageHeader
        eyebrow="Money"
        title="Invoices"
        description="Everything you've billed, and what's still owed."
        actions={<Button>New invoice</Button>}
      />,
    )
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1)
    expect(screen.getByRole("heading", { level: 1, name: "Invoices" })).toBeTruthy()
    expect(screen.getByText("Money")).toBeTruthy()
    expect(screen.getByText(/still owed/)).toBeTruthy()
    expect(screen.getByRole("button", { name: "New invoice" })).toBeTruthy()
  })

  it("renders just the title when nothing else is given", () => {
    const { container } = render(<PageHeader title="Settings" />)
    expect(screen.getByRole("heading", { level: 1, name: "Settings" })).toBeTruthy()
    expect(container.querySelectorAll("p")).toHaveLength(0)
  })
})
