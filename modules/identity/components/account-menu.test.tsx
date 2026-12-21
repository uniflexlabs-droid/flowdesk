import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { err } from "@/lib/result"

import { AccountMenu, type AccountMenuProps } from "./account-menu"

const toastError = vi.fn()
vi.mock("sonner", () => ({ toast: { error: (message: string) => toastError(message) } }))

afterEach(() => {
  cleanup()
  toastError.mockReset()
})

function props(overrides: Partial<AccountMenuProps> = {}): AccountMenuProps {
  const current = { handle: "acme", name: "Acme Studio", role: "owner" as const }
  return {
    current,
    workspaces: [
      current,
      { handle: "beta", name: "Beta Works", role: "member" },
      { handle: "gamma", name: "Gamma Films", role: "client" },
    ],
    fullName: "Asha Rao",
    email: "asha@example.com",
    switchWorkspace: vi.fn(async () => err("NOT_FOUND", "req-1", { message: "We couldn't find that." })),
    signOut: vi.fn(async () => {}),
    ...overrides,
  }
}

function openMenu() {
  fireEvent.click(screen.getByRole("button", { name: /^Account and workspaces/ }))
  return screen.getByRole("menu")
}

describe("AccountMenu", () => {
  it("shows the current workspace and role on the trigger", () => {
    render(<AccountMenu {...props()} />)
    const trigger = screen.getByRole("button", { name: /^Account and workspaces/ })
    expect(trigger.textContent).toContain("Acme Studio")
    expect(trigger.textContent).toContain("Owner")
  })

  it("lists every membership with its role, marks client ones and ticks the current one", async () => {
    render(<AccountMenu {...props()} />)
    const menu = openMenu()
    await waitFor(() => expect(menu.textContent).toContain("Gamma Films"))
    const options = screen.getAllByTestId("workspace-option").map((o) => o.textContent ?? "")
    expect(options).toHaveLength(3)
    expect(options[0]).toContain("(current)")
    expect(options[1]).toContain("Member")
    expect(options[2]).toContain("Client portal")
    expect(menu.textContent).toContain("Asha Rao")
    expect(menu.textContent).toContain("asha@example.com")
    // Hidden in the MVP (PG-02 §6).
    expect(menu.textContent).not.toMatch(/New workspace|Add account/)
  })

  it("switches through the action and shows its error when it fails", async () => {
    const p = props()
    render(<AccountMenu {...p} />)
    openMenu()
    const beta = screen.getAllByTestId("workspace-option")[1]!
    await act(async () => fireEvent.click(beta))
    await waitFor(() => expect(p.switchWorkspace).toHaveBeenCalledWith({ handle: "beta" }))
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("We couldn't find that."))
  })

  it("does nothing for the current workspace", async () => {
    const p = props()
    render(<AccountMenu {...p} />)
    openMenu()
    await act(async () => fireEvent.click(screen.getAllByTestId("workspace-option")[0]!))
    expect(p.switchWorkspace).not.toHaveBeenCalled()
  })

  it("shows Invite members only with a link, and closes the mobile navigation on it (PG-02 §6)", async () => {
    render(<AccountMenu {...props()} />)
    openMenu()
    expect(screen.queryByRole("menuitem", { name: "Invite members" })).toBeNull()
    cleanup()

    const onNavigate = vi.fn()
    render(<AccountMenu {...props({ inviteHref: "/w/acme/settings/team?invite=1", onNavigate })} />)
    openMenu()
    const item = await screen.findByRole("menuitem", { name: "Invite members" })
    expect(item.getAttribute("href")).toBe("/w/acme/settings/team?invite=1")
    await act(async () => fireEvent.click(item))
    expect(onNavigate).toHaveBeenCalled()
  })

  it("shows Settings only with a link (PG-02 §6, U12b)", async () => {
    render(<AccountMenu {...props()} />)
    openMenu()
    expect(screen.queryByRole("menuitem", { name: "Settings" })).toBeNull()
    cleanup()

    render(<AccountMenu {...props({ settingsHref: "/w/acme/settings" })} />)
    openMenu()
    const item = await screen.findByRole("menuitem", { name: "Settings" })
    expect(item.getAttribute("href")).toBe("/w/acme/settings")
  })

  it("logs out", async () => {
    const p = props()
    render(<AccountMenu {...p} />)
    openMenu()
    await act(async () => fireEvent.click(screen.getByRole("menuitem", { name: "Log out" })))
    await waitFor(() => expect(p.signOut).toHaveBeenCalled())
  })
})
