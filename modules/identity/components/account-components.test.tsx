import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { err, ok } from "@/lib/result"

import { EmailCard, PasswordCard } from "./account-forms"
import { AvatarUpload } from "./avatar-upload"
import { SignInMethodsCard } from "./sign-in-cards"

const toastError = vi.fn()
const toastSuccess = vi.fn()
vi.mock("sonner", () => ({
  toast: {
    error: (message: string) => toastError(message),
    success: (message: string) => toastSuccess(message),
  },
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/w/acme/settings/account",
}))

vi.mock("@/lib/env", () => ({
  publicEnv: () => ({ NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test-key", NEXT_PUBLIC_SITE_URL: "http://localhost:3000" }),
}))

const linkIdentity = vi.fn(async () => ({ data: {}, error: null }))
vi.mock("@/lib/client", () => ({ createClient: () => ({ auth: { linkIdentity } }) }))

afterEach(() => {
  cleanup()
  toastError.mockReset()
  toastSuccess.mockReset()
  linkIdentity.mockClear()
})

describe("PasswordCard", () => {
  it("asks for the current password and offers a link instead", () => {
    render(<PasswordCard changePassword={vi.fn()} sendPasswordLink={vi.fn()} />)
    expect(screen.getByLabelText("Current password")).toBeTruthy()
    expect(screen.getByRole("button", { name: "Change password" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "Email me a link to set one" })).toBeTruthy()
  })

  it("says where the link went", async () => {
    const sendPasswordLink = vi.fn(async () => ok({ email: "asha@studio.in" }))
    render(<PasswordCard changePassword={vi.fn()} sendPasswordLink={sendPasswordLink} />)
    fireEvent.click(screen.getByRole("button", { name: "Email me a link to set one" }))
    expect(
      await screen.findByText("We’ve sent a link to asha@studio.in. Open it to choose a new password."),
    ).toBeTruthy()
  })

  it("puts a wrong current password on its field", async () => {
    const changePassword = vi.fn(async () =>
      err("VALIDATION", "r1", { fieldErrors: { currentPassword: ["That's not your current password."] } }),
    )
    render(<PasswordCard changePassword={changePassword} sendPasswordLink={vi.fn()} />)
    fireEvent.change(screen.getByLabelText("Current password"), { target: { value: "old-pass1" } })
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "new-pass12" } })
    fireEvent.click(screen.getByRole("button", { name: "Change password" }))
    expect(await screen.findByText("That's not your current password.")).toBeTruthy()
    expect(changePassword).toHaveBeenCalledWith({ currentPassword: "old-pass1", newPassword: "new-pass12" })
  })
})

describe("EmailCard", () => {
  it("says both addresses got a link after a change", async () => {
    const changeEmail = vi.fn(async () => ok())
    render(<EmailCard email="asha@studio.in" pendingEmail={null} changeEmail={changeEmail} />)
    fireEvent.change(screen.getByLabelText("New email"), { target: { value: "asha@new.in" } })
    fireEvent.click(screen.getByRole("button", { name: "Change email" }))
    expect(
      await screen.findByText("We’ve sent a link to asha@studio.in and to asha@new.in. The change happens when you open both."),
    ).toBeTruthy()
  })

  it("shows a change still waiting when the page loads", () => {
    render(<EmailCard email="asha@studio.in" pendingEmail="asha@new.in" changeEmail={vi.fn()} />)
    expect(screen.getByRole("status").textContent).toContain("asha@new.in")
  })
})

describe("AvatarUpload", () => {
  const signed = { path: "u-1/a.png", token: "t", signedUrl: "https://storage.test/upload?token=t" }
  type Upload = (upload: unknown, file: File, onProgress: (percent: number) => void) => Promise<boolean>

  function setup(upload: Upload) {
    const actions = {
      createAvatarUpload: vi.fn(async () => ok(signed)),
      saveAvatar: vi.fn(async () => ok()),
      removeAvatar: vi.fn(async () => ok()),
    }
    const view = render(
      <AvatarUpload avatarUrl={null} fullName="Asha Rao" email="asha@studio.in" actions={actions} upload={upload} />,
    )
    const input = view.container.querySelector<HTMLInputElement>('input[type="file"]')
    if (!input) throw new Error("no file input")
    const pick = (file: File) => act(async () => void fireEvent.change(input, { target: { files: [file] } }))
    return { actions, pick }
  }

  const png = () => new File(["x"], "me.png", { type: "image/png" })

  it("shows the initials without a photo", () => {
    setup(vi.fn<Upload>(async () => true))
    expect(screen.getByText("AR")).toBeTruthy()
  })

  it("shows progress while uploading, then saves the path", async () => {
    let finish: (ok: boolean) => void = () => {}
    const upload = vi.fn<Upload>(
      (_upload, _file, onProgress) =>
        new Promise((resolve) => {
          onProgress(40)
          finish = resolve
        }),
    )
    const { actions, pick } = setup(upload)
    await pick(png())
    const bar = await screen.findByRole("progressbar", { name: "Uploading photo" })
    expect(bar.getAttribute("aria-valuenow")).toBe("40")
    await act(async () => finish(true))
    await waitFor(() => expect(actions.saveAvatar).toHaveBeenCalledWith({ path: "u-1/a.png" }))
    expect(toastSuccess).toHaveBeenCalledWith("Photo saved.")
  })

  it("says the upload failed and offers to try again", async () => {
    const { actions, pick } = setup(vi.fn<Upload>(async () => false))
    await pick(png())
    expect((await screen.findByRole("alert")).textContent).toBe("Upload failed. Try again.")
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy()
    expect(actions.saveAvatar).not.toHaveBeenCalled()
  })

  it("refuses a file over 1 MB before uploading", async () => {
    const { actions, pick } = setup(vi.fn<Upload>(async () => true))
    const big = new File([new Uint8Array(1024 * 1024 + 1)], "big.png", { type: "image/png" })
    await pick(big)
    expect((await screen.findByRole("alert")).textContent).toBe("Use an image of 1 MB or smaller")
    expect(actions.createAvatarUpload).not.toHaveBeenCalled()
  })
})

describe("SignInMethodsCard", () => {
  const methods = { googleEmail: null, googleIdentityId: null, identityCount: 1 }

  it("links Google back to this page through the callback", async () => {
    render(
      <SignInMethodsCard
        email="asha@studio.in"
        methods={methods}
        googleEnabled
        returnTo="/w/acme/settings/account"
        unlinkGoogle={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole("button", { name: "Link Google" }))
    await waitFor(() => expect(linkIdentity).toHaveBeenCalled())
    const [args] = linkIdentity.mock.calls[0] as unknown as [{ options: { redirectTo: string } }]
    const url = new URL(args.options.redirectTo)
    expect(url.pathname).toBe("/auth/callback")
    expect(url.searchParams.get("link")).toBe("google")
    expect(url.searchParams.get("next")).toBe("/w/acme/settings/account")
  })

  it("hides Google when the provider is off and nothing is linked", () => {
    render(
      <SignInMethodsCard email="a@b.in" methods={methods} googleEnabled={false} returnTo="/x" unlinkGoogle={vi.fn()} />,
    )
    expect(screen.queryByText("Google")).toBeNull()
    expect(screen.getByText("Password")).toBeTruthy()
  })

  it("shows the linked Google account with Unlink", () => {
    render(
      <SignInMethodsCard
        email="a@b.in"
        methods={{ ...methods, googleEmail: "a@b.in", googleIdentityId: "g1", identityCount: 2 }}
        googleEnabled
        returnTo="/x"
        unlinkGoogle={vi.fn()}
      />,
    )
    expect(screen.getByText("Linked to a@b.in")).toBeTruthy()
    expect(screen.getByRole("button", { name: "Unlink" })).toBeTruthy()
  })
})
