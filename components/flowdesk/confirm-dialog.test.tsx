import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { Button } from "@/components/ui/button"

import { ConfirmDialog } from "./confirm-dialog"

afterEach(cleanup)

function open() {
  fireEvent.click(screen.getByRole("button", { name: "Delete client" }))
  return screen.getByRole("alertdialog")
}

function confirmButton() {
  return screen.getByRole("button", { name: "Delete for good" })
}

function isDisabled(button: HTMLElement) {
  return button.hasAttribute("disabled") || button.getAttribute("aria-disabled") === "true"
}

describe("ConfirmDialog", () => {
  it("opens as an alertdialog with its title", () => {
    render(
      <ConfirmDialog
        trigger={<Button variant="outline">Delete client</Button>}
        title="Delete Acme Studio?"
        description="This can't be undone."
        confirmLabel="Delete for good"
        onConfirm={() => {}}
      />,
    )
    const dialog = open()
    expect(dialog.textContent).toContain("Delete Acme Studio?")
  })

  it("type-to-confirm keeps the button disabled until the text matches exactly", () => {
    const onConfirm = vi.fn()
    render(
      <ConfirmDialog
        trigger={<Button variant="outline">Delete client</Button>}
        title="Delete Acme Studio?"
        description="This can't be undone."
        confirmLabel="Delete for good"
        destructive
        confirmText="Acme Studio"
        onConfirm={onConfirm}
      />,
    )
    open()
    const input = screen.getByLabelText(/to confirm/)

    expect(isDisabled(confirmButton())).toBe(true)
    fireEvent.click(confirmButton())
    expect(onConfirm).not.toHaveBeenCalled()

    fireEvent.change(input, { target: { value: "acme studio" } })
    expect(isDisabled(confirmButton())).toBe(true)

    fireEvent.change(input, { target: { value: "Acme Studio " } })
    expect(isDisabled(confirmButton())).toBe(true)

    fireEvent.change(input, { target: { value: "Acme Studio" } })
    expect(isDisabled(confirmButton())).toBe(false)
    fireEvent.click(confirmButton())
    expect(onConfirm).toHaveBeenCalledOnce()
  })

  it("an async confirm shows progress, then closes", async () => {
    let resolve!: () => void
    const onConfirm = vi.fn(() => new Promise<void>((r) => (resolve = r)))
    render(
      <ConfirmDialog
        trigger={<Button variant="outline">Delete client</Button>}
        title="Delete Acme Studio?"
        description="This can't be undone."
        confirmLabel="Delete for good"
        onConfirm={onConfirm}
      />,
    )
    open()
    fireEvent.click(confirmButton())
    await waitFor(() => expect(confirmButton().getAttribute("aria-busy")).toBe("true"))
    await act(async () => resolve())
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull())
  })

  it("a failed confirm stays open so it can be tried again", async () => {
    const onConfirm = vi.fn(() => Promise.reject(new Error("network")))
    render(
      <ConfirmDialog
        trigger={<Button variant="outline">Delete client</Button>}
        title="Delete Acme Studio?"
        description="This can't be undone."
        confirmLabel="Delete for good"
        onConfirm={onConfirm}
      />,
    )
    open()
    fireEvent.click(confirmButton())
    await waitFor(() => expect(onConfirm).toHaveBeenCalledOnce())
    await waitFor(() => expect(confirmButton().getAttribute("aria-busy")).toBeNull())
    expect(screen.getByRole("alertdialog")).toBeTruthy()
  })
})
