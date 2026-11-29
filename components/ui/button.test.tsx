import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { Button } from "./button"

afterEach(cleanup)

describe("Button", () => {
  it("renders as a button with its label and fires click", () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Save client</Button>)
    fireEvent.click(screen.getByRole("button", { name: "Save client" }))
    expect(onClick).toHaveBeenCalledOnce()
  })

  it("does not fire click when disabled", () => {
    const onClick = vi.fn()
    render(
      <Button onClick={onClick} disabled>
        Save client
      </Button>,
    )
    const button = screen.getByRole("button", { name: "Save client" })
    fireEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
    expect(button.hasAttribute("disabled") || button.getAttribute("aria-disabled") === "true").toBe(true)
  })

  it("while loading, is busy, keeps its label and blocks clicks", () => {
    const onClick = vi.fn()
    render(
      <Button onClick={onClick} loading>
        Save client
      </Button>,
    )
    const button = screen.getByRole("button", { name: "Save client" })
    expect(button.getAttribute("aria-busy")).toBe("true")
    fireEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
    // Stays focusable so keyboard users don't lose their place.
    button.focus()
    expect(document.activeElement).toBe(button)
  })
})
