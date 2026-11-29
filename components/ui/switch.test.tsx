import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { Switch } from "./switch"

afterEach(cleanup)

describe("Switch", () => {
  it("toggles on click and reports its state", () => {
    const onCheckedChange = vi.fn()
    render(<Switch aria-label="Show in portal" onCheckedChange={onCheckedChange} />)
    const toggle = screen.getByRole("switch", { name: "Show in portal" })
    expect(toggle.getAttribute("aria-checked")).toBe("false")
    fireEvent.click(toggle)
    expect(onCheckedChange).toHaveBeenCalledWith(true, expect.anything())
    expect(toggle.getAttribute("aria-checked")).toBe("true")
  })

  it("does not toggle when disabled", () => {
    const onCheckedChange = vi.fn()
    render(<Switch aria-label="Show in portal" disabled onCheckedChange={onCheckedChange} />)
    fireEvent.click(screen.getByRole("switch", { name: "Show in portal" }))
    expect(onCheckedChange).not.toHaveBeenCalled()
  })
})
