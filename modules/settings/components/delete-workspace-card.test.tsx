import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { err, ok } from "@/lib/result"

import { DeleteWorkspaceCard } from "./delete-workspace-card"

// U12d: the danger card on Settings › Data and privacy.

const replace = vi.fn()
const toastSuccess = vi.fn()
vi.mock("sonner", () => ({ toast: { success: (message: string) => toastSuccess(message), error: vi.fn() } }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace, refresh: vi.fn() }) }))

afterEach(() => {
  cleanup()
  replace.mockReset()
  toastSuccess.mockReset()
})

const button = () => screen.getByRole("button", { name: "Delete workspace" }) as HTMLButtonElement
const field = () => screen.getByLabelText(/to confirm/)

describe("DeleteWorkspaceCard", () => {
  it("keeps the button disabled until the name matches", () => {
    render(<DeleteWorkspaceCard workspaceName="Pixel Works" deleteWorkspace={vi.fn()} />)
    expect(button().disabled).toBe(true)
    fireEvent.change(field(), { target: { value: "pixel works" } })
    expect(button().disabled).toBe(true)
    fireEvent.change(field(), { target: { value: " Pixel Works " } })
    expect(button().disabled).toBe(false)
  })

  it("deletes, says so and goes where the server says", async () => {
    const deleteWorkspace = vi.fn(async () => ok({ path: "/onboarding" }))
    render(<DeleteWorkspaceCard workspaceName="Pixel Works" deleteWorkspace={deleteWorkspace} />)
    fireEvent.change(field(), { target: { value: "Pixel Works" } })
    fireEvent.click(button())
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/onboarding"))
    expect(deleteWorkspace).toHaveBeenCalledWith({ confirmName: "Pixel Works" })
    expect(toastSuccess).toHaveBeenCalledWith("Workspace deleted.")
  })

  it("shows the server's name error under the field", async () => {
    const deleteWorkspace = vi.fn(async () =>
      err("VALIDATION", "req", { fieldErrors: { confirmName: ["Type the workspace name exactly as shown."] } }),
    )
    render(<DeleteWorkspaceCard workspaceName="Pixel Works" deleteWorkspace={deleteWorkspace} />)
    fireEvent.change(field(), { target: { value: "Pixel Works" } })
    fireEvent.click(button())
    expect(await screen.findByText("Type the workspace name exactly as shown.")).toBeTruthy()
    expect(field().getAttribute("aria-invalid")).toBe("true")
    expect(replace).not.toHaveBeenCalled()
  })
})
