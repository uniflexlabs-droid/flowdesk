import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { err, ok } from "@/lib/result"

import { InviteMemberSheet } from "./invite-member-sheet"
import { MemberActions, type MemberRow } from "./member-actions"
import { PendingInvitesTable, type PendingInviteRow } from "./pending-invites-table"
import { SeatNote, seatsText } from "./seat-note"
import type { TeamActions, TeamViewer } from "./team-types"

const toastError = vi.fn()
const toastSuccess = vi.fn()
vi.mock("sonner", () => ({
  toast: {
    error: (message: string) => toastError(message),
    success: (message: string) => toastSuccess(message),
    info: vi.fn(),
  },
}))

afterEach(() => {
  cleanup()
  toastError.mockReset()
  toastSuccess.mockReset()
})

const OWNER: TeamViewer = { userId: "00000000-0000-4000-8000-000000000001", role: "owner" }
const ADMIN: TeamViewer = { userId: "00000000-0000-4000-8000-000000000002", role: "admin" }
const MEMBER: TeamViewer = { userId: "00000000-0000-4000-8000-000000000003", role: "member" }

function row(role: MemberRow["role"], userId = "00000000-0000-4000-8000-00000000000a"): MemberRow {
  return { userId, name: "Sana Shaikh", email: "sana@studio.in", jobTitle: "Designer", role }
}

function actions(overrides: Partial<TeamActions> = {}): TeamActions {
  return {
    invite: vi.fn(async () => ok({ resent: false })),
    resend: vi.fn(async () => ok()),
    copyLink: vi.fn(async () => ok({ link: "https://example.test/invite/abc" })),
    cancel: vi.fn(async () => ok()),
    update: vi.fn(async () => ok()),
    remove: vi.fn(async () => ok()),
    transfer: vi.fn(async () => ok()),
    ...overrides,
  }
}

async function menuItems(trigger: HTMLElement): Promise<string[]> {
  fireEvent.click(trigger)
  const menu = await screen.findByRole("menu")
  return Array.from(menu.querySelectorAll('[role="menuitem"]')).map((item) => item.textContent ?? "")
}

describe("MemberActions (TM-01, TM-02)", () => {
  const cases: [string, TeamViewer, MemberRow["role"], string[]][] = [
    ["Owner on an Admin", OWNER, "admin", ["Edit job title", "Make Member", "Make owner", "Remove from team"]],
    ["Owner on a Member", OWNER, "member", ["Edit job title", "Make Admin", "Remove from team"]],
    ["Admin on a Member", ADMIN, "member", ["Edit job title", "Remove from team"]],
  ]
  it.each(cases)("%s gets exactly the allowed actions", async (_, viewer, role, expected) => {
    render(<MemberActions member={row(role)} viewer={viewer} actions={actions()} />)
    expect(await menuItems(screen.getByTestId("member-actions"))).toEqual(expected)
  })

  const none: [string, TeamViewer, MemberRow][] = [
    ["Admin on an Admin", ADMIN, row("admin")],
    ["Member on a Member", MEMBER, row("member")],
    ["anyone on the Owner", OWNER, row("owner", "00000000-0000-4000-8000-00000000000b")],
    ["an Admin on their own row", ADMIN, row("admin", ADMIN.userId)],
  ]
  it.each(none)("%s gets no menu", (_, viewer, member) => {
    render(<MemberActions member={member} viewer={viewer} actions={actions()} />)
    expect(screen.queryByTestId("member-actions")).toBeNull()
  })

  it("make owner asks for the person's name before it runs", async () => {
    const a = actions()
    render(<MemberActions member={row("admin")} viewer={OWNER} actions={a} />)
    fireEvent.click(screen.getByTestId("member-actions"))
    fireEvent.click(await screen.findByRole("menuitem", { name: "Make owner" }))
    const dialog = await screen.findByRole("alertdialog")
    expect(dialog.textContent).toContain("You become an Admin")
    const confirm = screen.getByRole("button", { name: "Make owner" })
    expect(confirm.hasAttribute("disabled") || confirm.getAttribute("aria-disabled") === "true").toBe(true)
    fireEvent.change(screen.getByLabelText(/to confirm/), { target: { value: "Sana Shaikh" } })
    await act(async () => fireEvent.click(confirm))
    await waitFor(() => expect(a.transfer).toHaveBeenCalledWith({ userId: row("admin").userId }))
  })

  it("shows the database's refusal as a toast", async () => {
    const a = actions({ remove: vi.fn(async () => err("FORBIDDEN", "req-1", { message: "Only the Owner can remove an Admin" })) })
    render(<MemberActions member={row("member")} viewer={ADMIN} actions={a} />)
    fireEvent.click(screen.getByTestId("member-actions"))
    fireEvent.click(await screen.findByRole("menuitem", { name: "Remove from team" }))
    await screen.findByRole("alertdialog")
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Remove" })))
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("Only the Owner can remove an Admin"))
    expect(screen.getByRole("alertdialog")).toBeTruthy()
  })
})

describe("PendingInvitesTable", () => {
  const invite = (role: PendingInviteRow["role"], state: PendingInviteRow["state"] = "pending"): PendingInviteRow => ({
    id: `00000000-0000-4000-8000-0000000000${role === "admin" ? "c1" : "c2"}`,
    email: `${role}@studio.in`,
    name: null,
    role,
    state,
    sentAt: "2026-12-20T10:00:00.000Z",
    expiresAt: "2026-12-27T10:00:00.000Z",
  })

  it("shows the empty state", () => {
    render(<PendingInvitesTable invites={[]} viewer={OWNER} actions={actions()} />)
    expect(screen.getByText("No pending invites")).toBeTruthy()
  })

  it("gives an Admin no actions on an Admin invite (TM-01)", () => {
    render(<PendingInvitesTable invites={[invite("admin"), invite("member")]} viewer={ADMIN} actions={actions()} />)
    expect(screen.getAllByTestId("invite-actions")).toHaveLength(1)
  })

  it("shows the expiry for a live invite and Expired for an old one", () => {
    render(<PendingInvitesTable invites={[invite("member"), invite("admin", "expired")]} viewer={OWNER} actions={actions()} />)
    const rows = screen.getAllByTestId("pending-invite-row").map((r) => r.textContent ?? "")
    expect(rows[0]).toContain("Expires 27 Dec 2026")
    expect(rows[1]).toContain("Expired")
  })

  it("copies a new link and says the emailed one stops working", async () => {
    const writeText = vi.fn(async () => {})
    Object.assign(navigator, { clipboard: { writeText } })
    const a = actions()
    render(<PendingInvitesTable invites={[invite("member")]} viewer={OWNER} actions={a} />)
    expect(await menuItems(screen.getByTestId("invite-actions"))).toEqual(["Resend invite", "Copy new link", "Cancel invite"])
    await act(async () => fireEvent.click(screen.getByRole("menuitem", { name: "Copy new link" })))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("https://example.test/invite/abc"))
    expect(toastSuccess).toHaveBeenCalledWith("New link copied. The emailed link no longer works.")
  })
})

describe("InviteMemberSheet", () => {
  function openSheet() {
    fireEvent.click(screen.getByRole("button", { name: "Invite member" }))
    return screen.findByRole("dialog")
  }

  it("offers Admin to the Owner (SI-D-05)", async () => {
    render(<InviteMemberSheet viewer={OWNER} invite={actions().invite} />)
    await openSheet()
    expect(screen.getAllByRole("radio")).toHaveLength(2)
    expect(screen.getByText("Admin")).toBeTruthy()
  })

  it("never offers Admin to an Admin (SI-AC-05)", async () => {
    render(<InviteMemberSheet viewer={ADMIN} invite={actions().invite} />)
    const sheet = await openSheet()
    expect(screen.queryAllByRole("radio")).toHaveLength(0)
    expect(sheet.textContent).toContain("They join as a Member")
  })

  it("checks the fields before sending", async () => {
    const a = actions()
    render(<InviteMemberSheet viewer={OWNER} invite={a.invite} />)
    await openSheet()
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Send invite" })))
    expect(await screen.findByText("Enter their name")).toBeTruthy()
    expect(screen.getByText("Enter a valid email")).toBeTruthy()
    expect(a.invite).not.toHaveBeenCalled()
  })

  async function fillAndSend() {
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Sana Shaikh" } })
    fireEvent.change(screen.getByLabelText("Work email"), { target: { value: "Sana@Studio.in" } })
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Send invite" })))
  }

  it("sends the parsed values and closes", async () => {
    const a = actions()
    render(<InviteMemberSheet viewer={OWNER} invite={a.invite} />)
    await openSheet()
    await fillAndSend()
    await waitFor(() =>
      expect(a.invite).toHaveBeenCalledWith({ name: "Sana Shaikh", email: "sana@studio.in", jobTitle: null, role: "member" }),
    )
    expect(toastSuccess).toHaveBeenCalledWith("Invite sent to sana@studio.in.")
  })

  it("puts 'Already in this workspace' on the email field", async () => {
    const invite = vi.fn(async () => err("CONFLICT", "req-1", { message: "Already in this workspace" }))
    render(<InviteMemberSheet viewer={OWNER} invite={invite} />)
    await openSheet()
    await fillAndSend()
    expect(await screen.findByText("Already in this workspace")).toBeTruthy()
    expect(screen.getByLabelText("Work email").getAttribute("aria-invalid")).toBe("true")
  })

  it("shows a seat limit as a form alert", async () => {
    const invite = vi.fn(async () => err("LIMIT_REACHED", "req-1", { message: "You've used all 5 seats." }))
    render(<InviteMemberSheet viewer={OWNER} invite={invite} />)
    await openSheet()
    await fillAndSend()
    expect((await screen.findByRole("alert")).textContent).toContain("You've used all 5 seats.")
  })

  it("closes and says so when the invite is saved but the email can't be queued", async () => {
    const invite = vi.fn(async () => err("EXTERNAL", "req-1"))
    render(<InviteMemberSheet viewer={OWNER} invite={invite} />)
    await openSheet()
    await fillAndSend()
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        "Invite saved, but we couldn't email sana@studio.in. Use Resend or Copy new link.",
      ),
    )
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  })

  it("opens on arrival from the account menu", async () => {
    render(<InviteMemberSheet viewer={OWNER} invite={actions().invite} defaultOpen />)
    expect(await screen.findByRole("dialog")).toBeTruthy()
  })
})

describe("SeatNote (TM-03)", () => {
  it("tells the Owner how to get a seat, with the plan link", () => {
    render(<SeatNote limit={5} role="owner" planHref="/w/acme/settings/plan" />)
    expect(screen.getByTestId("seat-note").textContent).toContain("All 5 seats are in use.")
    expect(screen.getByRole("link", { name: "See your plan" }).getAttribute("href")).toBe("/w/acme/settings/plan")
  })

  it("tells an Admin to ask the owner", () => {
    render(<SeatNote limit={1} role="admin" planHref="/x" />)
    expect(screen.getByTestId("seat-note").textContent).toContain("All 1 seat is in use.Ask the owner to add a seat.")
  })

  it("words the counter with and without a limit", () => {
    expect(seatsText({ used: 3, limit: 5 })).toBe("3 of 5 seats used.")
    expect(seatsText({ used: 1, limit: null })).toBe("1 seat used.")
  })
})
