import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { Button } from "@/components/ui/button"

import { EmptyState } from "./empty-state"

afterEach(cleanup)

describe("EmptyState", () => {
  it("first-run shows what the page is for and one action", () => {
    render(
      <EmptyState
        title="No clients yet"
        description="Clients you add appear here, with their projects and invoices."
        action={<Button>New client</Button>}
      />,
    )
    expect(screen.getByText("No clients yet")).toBeTruthy()
    expect(screen.getByText(/Clients you add appear here/)).toBeTruthy()
    expect(screen.getAllByRole("button")).toHaveLength(1)
    expect(screen.getByRole("button", { name: "New client" })).toBeTruthy()
  })

  it("filtered says nothing matches and clears the filters", () => {
    const onClear = vi.fn()
    render(<EmptyState variant="filtered" onClear={onClear} />)
    expect(screen.getByText("Nothing matches these filters")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))
    expect(onClear).toHaveBeenCalledOnce()
  })
})
