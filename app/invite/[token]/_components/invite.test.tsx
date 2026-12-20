import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { err, type Result } from "@/lib/result"

// The auth forms import server actions and the Google button reads the public
// env; neither matters to what these tests check.
const signInWithPassword = vi.fn()
const signUp = vi.fn()
vi.mock("@/app/auth/actions", () => ({
  signInWithPassword: (input: unknown) => signInWithPassword(input),
  signUp: (input: unknown) => signUp(input),
  requestEmailLink: vi.fn(),
  resendEmail: vi.fn(),
}))
const googleNext = vi.fn()
vi.mock("@/app/auth/_components/google-button", () => ({
  GOOGLE_AUTH_ENABLED: true,
  GoogleButton: ({ next }: { next?: string }) => {
    googleNext(next)
    return null
  },
}))

const { AcceptInviteForm, joinFailedMessage } = await import("./accept-invite-form")
const { LoginForm } = await import("@/app/auth/_components/login-form")
const { SignUpForm } = await import("@/app/auth/_components/sign-up-form")

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const TOKEN = "A".repeat(43)
const INVITED = { email: "asha@meraki.in", googleNext: `/invite/${TOKEN}?via=google` }

type Accept = (input: { token: string; fullName?: string }) => Promise<Result<never>>

function renderAccept(accept: Accept, needsName = false) {
  render(
    <AcceptInviteForm token={TOKEN} kind="member" workspaceName="Meraki Studio" needsName={needsName} accept={accept} />,
  )
}

describe("AcceptInviteForm (PG-02 §5.3)", () => {
  it("sends only the token when the profile has a name", async () => {
    const accept = vi.fn(async () => err("INTERNAL", "req"))
    renderAccept(accept)
    expect(screen.queryByLabelText("Your name")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Join Meraki Studio" }))
    await waitFor(() => expect(accept).toHaveBeenCalledWith({ token: TOKEN }))
  })

  it("asks a new invitee for their name, and requires it", async () => {
    const accept = vi.fn(async () => err("INTERNAL", "req"))
    renderAccept(accept, true)
    fireEvent.click(screen.getByRole("button", { name: "Join Meraki Studio" }))
    expect(await screen.findByText("Enter your name")).toBeTruthy()
    expect(accept).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "  Asha Rao " } })
    fireEvent.click(screen.getByRole("button", { name: "Join Meraki Studio" }))
    await waitFor(() => expect(accept).toHaveBeenCalledWith({ token: TOKEN, fullName: "Asha Rao" }))
  })

  it.each([
    ["FORBIDDEN", "This invite is for a different email."],
    ["LIMIT_REACHED", "This workspace has no free seats. Ask them to free one up, then try again."],
    ["NOT_FOUND", "This invite has expired or was cancelled."],
  ] as const)("shows %s in the use case's words", async (code, message) => {
    renderAccept(vi.fn(async () => err(code, "req", { message })))
    fireEvent.click(screen.getByRole("button", { name: "Join Meraki Studio" }))
    expect((await screen.findByRole("alert")).textContent).toContain(message)
  })

  it("says nothing was saved when the join fails (PG-02 §8)", async () => {
    renderAccept(vi.fn(async () => err("INTERNAL", "req")))
    fireEvent.click(screen.getByRole("button", { name: "Join Meraki Studio" }))
    expect((await screen.findByRole("alert")).textContent).toContain(joinFailedMessage("Meraki Studio"))
  })

  it("puts a server name error on the field", async () => {
    renderAccept(vi.fn(async () => err("VALIDATION", "req", { fieldErrors: { fullName: ["Use 80 characters or fewer"] } })), true)
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Asha" } })
    fireEvent.click(screen.getByRole("button", { name: "Join Meraki Studio" }))
    expect(await screen.findByText("Use 80 characters or fewer")).toBeTruthy()
  })

  it("labels a client invite Open my project", () => {
    render(<AcceptInviteForm token={TOKEN} kind="client" workspaceName="Meraki Studio" needsName={false} accept={vi.fn<Accept>()} />)
    expect(screen.getByRole("button", { name: "Open my project" })).toBeTruthy()
  })
})

describe("the invited email on sign-in and sign-up (PG-02 §5.3)", () => {
  it("locks it on sign-in, posts it, and marks Google's return", async () => {
    signInWithPassword.mockResolvedValue({ ok: false, formError: "Email or password is incorrect." })
    render(<LoginForm next={`/invite/${TOKEN}`} invited={INVITED} />)
    const email = screen.getByLabelText("Email") as HTMLInputElement
    expect(email.value).toBe("asha@meraki.in")
    expect(email.readOnly).toBe(true)
    expect(screen.getByText("This invite is for this email.")).toBeTruthy()
    expect(googleNext).toHaveBeenCalledWith(INVITED.googleNext)

    fireEvent.change(screen.getByLabelText("Password", { exact: true }), { target: { value: "a-password-1" } })
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }))
    await waitFor(() =>
      expect(signInWithPassword).toHaveBeenCalledWith(
        expect.objectContaining({ email: "asha@meraki.in", next: `/invite/${TOKEN}` }),
      ),
    )
  })

  it("locks it on sign-up", () => {
    render(<SignUpForm next={`/invite/${TOKEN}`} invited={INVITED} />)
    const email = screen.getByLabelText("Work email") as HTMLInputElement
    expect(email.value).toBe("asha@meraki.in")
    expect(email.readOnly).toBe(true)
    expect(googleNext).toHaveBeenCalledWith(INVITED.googleNext)
  })

  it("leaves the fields open without an invite", () => {
    render(<LoginForm next="/w/meraki/invoices" />)
    const email = screen.getByLabelText("Email") as HTMLInputElement
    expect(email.value).toBe("")
    expect(email.readOnly).toBe(false)
    expect(googleNext).toHaveBeenCalledWith("/w/meraki/invoices")
  })
})
