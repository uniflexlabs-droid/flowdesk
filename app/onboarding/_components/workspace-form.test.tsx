import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

// Workspace setup form (PG-01 §5 step 3, SU-AC-04, SU-AC-11). The server action
// is stubbed: these tests cover the form only.

const setUpWorkspace = vi.fn()
vi.mock("../actions", () => ({ setUpWorkspace: (input: unknown) => setUpWorkspace(input) }))

const { WorkspaceForm } = await import("./workspace-form")

afterEach(() => {
  cleanup()
  setUpWorkspace.mockReset()
})

const typeGroup = () => screen.getByRole("radiogroup", { name: "Workspace type" })
const radio = (name: string) => screen.getByRole("radio", { name })
const workspaceName = () => screen.getByLabelText<HTMLInputElement>("Workspace name")
const teamSize = () => screen.queryByRole("radiogroup", { name: "Team size (optional)" })

describe("WorkspaceForm", () => {
  it("starts with no type chosen and Your name prefilled", () => {
    render(<WorkspaceForm defaultFullName="Riya Desai" />)
    expect(screen.getByLabelText<HTMLInputElement>("Your name").value).toBe("Riya Desai")
    expect(radio("Business").getAttribute("aria-checked")).toBe("false")
    expect(radio("Freelancer").getAttribute("aria-checked")).toBe("false")
    expect(screen.getByText("Freelancers can switch to Business later.")).toBeTruthy()
    expect(workspaceName().value).toBe("")
    expect(teamSize()).toBeNull()
  })

  it("shows team size for Business only, and clears it when Freelancer is chosen", async () => {
    render(<WorkspaceForm defaultFullName="Riya Desai" />)
    fireEvent.click(radio("Business"))
    await waitFor(() => expect(teamSize()).not.toBeNull())
    expect(screen.getAllByRole("radio")).toHaveLength(2 + 5)

    fireEvent.click(radio("21–50"))
    await waitFor(() => expect(radio("21–50").getAttribute("aria-checked")).toBe("true"))

    fireEvent.click(radio("Freelancer"))
    await waitFor(() => expect(teamSize()).toBeNull())
    fireEvent.click(radio("Business"))
    await waitFor(() => expect(radio("21–50").getAttribute("aria-checked")).toBe("false"))
  })

  it("fills the workspace name with Your name for a Freelancer, empty for a Business", async () => {
    render(<WorkspaceForm defaultFullName="Riya Desai" />)
    fireEvent.click(radio("Freelancer"))
    await waitFor(() => expect(workspaceName().value).toBe("Riya Desai"))

    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Riya D" } })
    await waitFor(() => expect(workspaceName().value).toBe("Riya D"))

    fireEvent.click(radio("Business"))
    await waitFor(() => expect(workspaceName().value).toBe(""))
  })

  it("keeps a workspace name the person typed", async () => {
    render(<WorkspaceForm defaultFullName="Riya Desai" />)
    fireEvent.change(workspaceName(), { target: { value: "Desai Studio" } })
    fireEvent.click(radio("Freelancer"))
    await waitFor(() => expect(radio("Freelancer").getAttribute("aria-checked")).toBe("true"))
    expect(workspaceName().value).toBe("Desai Studio")
  })

  it("won't submit without a name, a type and a workspace name (SU-AC-04)", async () => {
    render(<WorkspaceForm defaultFullName="" />)
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Create workspace" }))
    })
    expect(await screen.findByText("Enter your name")).toBeTruthy()
    expect(screen.getByText("Choose Business or Freelancer")).toBeTruthy()
    expect(screen.getByText("Enter a name for your workspace")).toBeTruthy()
    expect(typeGroup().getAttribute("aria-invalid")).toBe("true")
    expect(setUpWorkspace).not.toHaveBeenCalled()
  })

  it("sends the parsed fields, team size included when chosen", async () => {
    setUpWorkspace.mockResolvedValue(undefined)
    render(<WorkspaceForm defaultFullName=" Asha Rao " />)
    fireEvent.click(radio("Business"))
    fireEvent.change(workspaceName(), { target: { value: " Meraki Studio " } })
    await waitFor(() => expect(teamSize()).not.toBeNull())
    fireEvent.click(radio("6–10"))
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Create workspace" }))
    })
    await waitFor(() => expect(setUpWorkspace).toHaveBeenCalledTimes(1))
    expect(setUpWorkspace).toHaveBeenCalledWith({
      fullName: "Asha Rao",
      kind: "business",
      workspaceName: "Meraki Studio",
      teamSizeBand: "6-10",
    })
  })

  it("shows the failure message and keeps the inputs", async () => {
    setUpWorkspace.mockResolvedValue({
      ok: false,
      formError: "We couldn't create your workspace. Nothing was saved — try again.",
    })
    render(<WorkspaceForm defaultFullName="Asha Rao" />)
    fireEvent.click(radio("Freelancer"))
    await waitFor(() => expect(workspaceName().value).toBe("Asha Rao"))
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Create workspace" }))
    })
    expect(await screen.findByText("We couldn't create your workspace. Nothing was saved — try again.")).toBeTruthy()
    expect(workspaceName().value).toBe("Asha Rao")
    expect(radio("Freelancer").getAttribute("aria-checked")).toBe("true")
  })
})
