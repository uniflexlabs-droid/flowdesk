import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { err, ok } from "@/lib/result"

import { BrandColorPicker } from "./brand-color-picker"
import { BusinessForm, type BusinessFormValues } from "./business-form"
import { ConvertToBusiness } from "./convert-to-business"
import { LogoUpload } from "./logo-upload"
import { SettingsNav } from "./settings-nav"
import { WorkspaceForm } from "./workspace-form"

const toastError = vi.fn()
const toastSuccess = vi.fn()
vi.mock("sonner", () => ({
  toast: {
    error: (message: string) => toastError(message),
    success: (message: string) => toastSuccess(message),
  },
}))

const push = vi.fn()
let pathname = "/w/acme/settings/workspace"
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => pathname,
}))

vi.mock("@/lib/env", () => ({
  publicEnv: () => ({ NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test-key" }),
}))

afterEach(() => {
  cleanup()
  toastError.mockReset()
  toastSuccess.mockReset()
  push.mockReset()
})

const WORKSPACE = {
  name: "Acme Studio",
  timeZone: "Asia/Kolkata",
  workingDays: [1, 2, 3, 4, 5, 6] as (1 | 2 | 3 | 4 | 5 | 6 | 7)[],
  workStartsAt: "10:00",
  workEndsAt: "19:00",
}

const BUSINESS: BusinessFormValues = {
  legalName: "Acme Studio LLP",
  addressLine1: "12 MG Road",
  addressLine2: "",
  city: "Bengaluru",
  stateCode: "29",
  pinCode: "560001",
  gstRegistered: false,
  gstin: "",
  pan: "",
  defaultSacCode: "",
  defaultGstRateBp: 1800,
}

const save = () => screen.getByRole("button", { name: "Save changes" })

describe("WorkspaceForm", () => {
  it("keeps Save off until something changes, then saves the values", async () => {
    const update = vi.fn(async () => ok())
    render(<WorkspaceForm kind="business" defaults={WORKSPACE} save={update} />)
    expect(save()).toHaveProperty("disabled", true)

    fireEvent.change(screen.getByLabelText("Business name"), { target: { value: "Acme Design" } })
    await waitFor(() => expect(save()).toHaveProperty("disabled", false))
    fireEvent.click(save())

    await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ name: "Acme Design", timeZone: "Asia/Kolkata" }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("Changes saved."))
  })

  it("labels the name for a Freelancer", () => {
    render(<WorkspaceForm kind="freelancer" defaults={WORKSPACE} save={vi.fn()} />)
    expect(screen.getByLabelText("Name you work under")).toBeTruthy()
  })

  it("refuses a one-letter name, no working days, and an end before the start", async () => {
    const update = vi.fn(async () => ok())
    render(<WorkspaceForm kind="business" defaults={WORKSPACE} save={update} />)

    fireEvent.change(screen.getByLabelText("Business name"), { target: { value: "A" } })
    for (const day of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]) {
      fireEvent.click(screen.getByRole("button", { name: day }))
    }
    fireEvent.change(screen.getByLabelText("Ends"), { target: { value: "09:00" } })
    await waitFor(() => expect(save()).toHaveProperty("disabled", false))
    fireEvent.click(save())

    expect(await screen.findByText("Use 2 to 60 characters")).toBeTruthy()
    expect(await screen.findByText("Pick at least one working day")).toBeTruthy()
    expect(update).not.toHaveBeenCalled()
  })

  it("marks working days as pressed and toggles them", () => {
    render(<WorkspaceForm kind="business" defaults={WORKSPACE} save={vi.fn()} />)
    expect(screen.getByRole("button", { name: "Sun" }).getAttribute("aria-pressed")).toBe("false")
    fireEvent.click(screen.getByRole("button", { name: "Sun" }))
    expect(screen.getByRole("button", { name: "Sun" }).getAttribute("aria-pressed")).toBe("true")
    expect(screen.getByText("Mon–Sun, 10:00–19:00")).toBeTruthy()
  })

  it("shows a server message that no field takes as a form alert", async () => {
    const update = vi.fn(async () => err("FORBIDDEN", "req-1", { message: "You can't change this workspace." }))
    render(<WorkspaceForm kind="business" defaults={WORKSPACE} save={update} />)
    fireEvent.change(screen.getByLabelText("Business name"), { target: { value: "Acme Design" } })
    await waitFor(() => expect(save()).toHaveProperty("disabled", false))
    fireEvent.click(save())
    expect((await screen.findByRole("alert")).textContent).toContain("You can't change this workspace.")
  })
})

describe("BusinessForm", () => {
  it("shows the not-registered note and no GSTIN field until GST is switched on", async () => {
    render(<BusinessForm defaults={BUSINESS} save={vi.fn()} />)
    expect(screen.getByTestId("gst-not-registered")).toBeTruthy()
    expect(screen.queryByLabelText("GSTIN")).toBeNull()

    fireEvent.click(screen.getByRole("switch"))
    expect(await screen.findByLabelText("GSTIN")).toBeTruthy()
    expect(screen.queryByTestId("gst-not-registered")).toBeNull()
  })

  it("refuses a GSTIN for another state, naming the state (ST-02, U12-AC-01)", async () => {
    const update = vi.fn(async () => ok())
    // A valid Maharashtra (27) GSTIN while the state is Karnataka (29).
    render(<BusinessForm defaults={{ ...BUSINESS, gstRegistered: true, gstin: "27AAPFU0939F1ZV" }} save={update} />)
    fireEvent.change(screen.getByLabelText("City"), { target: { value: "Mysuru" } })
    await waitFor(() => expect(save()).toHaveProperty("disabled", false))
    fireEvent.click(save())

    expect(await screen.findByText("This GSTIN is for Maharashtra. Pick that state or check the number.")).toBeTruthy()
    expect(update).not.toHaveBeenCalled()
  })

  it("refuses a GSTIN whose check character is wrong (U12-AC-01)", async () => {
    const update = vi.fn(async () => ok())
    render(<BusinessForm defaults={{ ...BUSINESS, stateCode: "27", gstRegistered: true, gstin: "27AAPFU0939F1ZX" }} save={update} />)
    fireEvent.change(screen.getByLabelText("City"), { target: { value: "Pune" } })
    await waitFor(() => expect(save()).toHaveProperty("disabled", false))
    fireEvent.click(save())

    expect(await screen.findByText("Enter a valid GSTIN, like 27AAPFU0939F1ZV")).toBeTruthy()
    expect(update).not.toHaveBeenCalled()
  })

  it("saves a matching GSTIN", async () => {
    const update = vi.fn(async () => ok())
    render(<BusinessForm defaults={{ ...BUSINESS, stateCode: "27", gstRegistered: true, gstin: "27AAPFU0939F1ZV" }} save={update} />)
    fireEvent.change(screen.getByLabelText("City"), { target: { value: "Pune" } })
    await waitFor(() => expect(save()).toHaveProperty("disabled", false))
    fireEvent.click(save())
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ city: "Pune", gstin: "27AAPFU0939F1ZV", stateCode: "27" }))
  })
})

describe("BrandColorPicker", () => {
  const props = { value: null, workspaceName: "Acme Studio", logoUrl: null }

  it("is disabled without branding.portal (rule 9)", () => {
    const update = vi.fn(async () => ok())
    render(<BrandColorPicker {...props} canBrand={false} save={update} />)
    const violet = screen.getByRole("radio", { name: "Violet" })
    expect(violet).toHaveProperty("disabled", true)
    fireEvent.click(violet)
    expect(update).not.toHaveBeenCalled()
  })

  it("saves on one click and marks the choice", async () => {
    const update = vi.fn(async () => ok())
    render(<BrandColorPicker {...props} canBrand save={update} />)
    expect(screen.getByRole("radio", { name: "None" }).getAttribute("aria-checked")).toBe("true")
    fireEvent.click(screen.getByRole("radio", { name: "Violet" }))
    await waitFor(() => expect(update).toHaveBeenCalledWith({ brandColor: "violet" }))
    expect(screen.getByRole("radio", { name: "Violet" }).getAttribute("aria-checked")).toBe("true")
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("Brand colour set to Violet."))
  })

  it("goes back to the saved colour when saving fails", async () => {
    const update = vi.fn(async () => err("LIMIT_REACHED", "req-1", { message: "Your plan doesn't include portal branding." }))
    render(<BrandColorPicker {...props} value="lime" canBrand save={update} />)
    fireEvent.click(screen.getByRole("radio", { name: "Violet" }))
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("Your plan doesn't include portal branding."))
    expect(screen.getByRole("radio", { name: "Lime" }).getAttribute("aria-checked")).toBe("true")
  })
})

describe("LogoUpload", () => {
  const signed = { path: "ws-1/branding/a.png", token: "t", signedUrl: "https://storage.test/upload?token=t" }

  type Upload = (upload: unknown, file: File, onProgress: (percent: number) => void) => Promise<boolean>

  function setup(upload = vi.fn<Upload>(async () => true)) {
    const actions = {
      createLogoUpload: vi.fn(async () => ok(signed)),
      saveLogo: vi.fn(async () => ok()),
      removeLogo: vi.fn(async () => ok()),
    }
    const view = render(<LogoUpload logoUrl={null} actions={actions} upload={upload} />)
    const input = view.container.querySelector<HTMLInputElement>('input[type="file"]')
    if (!input) throw new Error("no file input")
    const pick = (file: File) => act(async () => void fireEvent.change(input, { target: { files: [file] } }))
    return { actions, upload, pick }
  }

  it("refuses another file type before uploading", async () => {
    const { actions, pick } = setup()
    await pick(new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" }))
    expect((await screen.findByRole("alert")).textContent).toBe("Upload a PNG, JPG or WebP image")
    expect(actions.createLogoUpload).not.toHaveBeenCalled()
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull()
  })

  it("refuses a file over 2 MB before uploading", async () => {
    const { actions, pick } = setup()
    const big = new File(["x"], "logo.png", { type: "image/png" })
    Object.defineProperty(big, "size", { value: 3 * 1024 * 1024 })
    await pick(big)
    expect((await screen.findByRole("alert")).textContent).toBe("Upload an image up to 2 MB")
    expect(actions.createLogoUpload).not.toHaveBeenCalled()
  })

  it("uploads to the signed URL, then saves the path", async () => {
    const { actions, upload, pick } = setup()
    const file = new File(["png"], "logo.png", { type: "image/png" })
    await pick(file)
    await waitFor(() => expect(actions.saveLogo).toHaveBeenCalledWith({ path: signed.path }))
    expect(actions.createLogoUpload).toHaveBeenCalledWith({ contentType: "image/png", size: file.size })
    expect(upload).toHaveBeenCalledWith(signed, file, expect.any(Function))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("Logo saved."))
  })

  it("shows progress while uploading", async () => {
    let finish: (ok: boolean) => void = () => {}
    const upload = vi.fn<Upload>((_upload, _file, onProgress) => {
      onProgress(40)
      return new Promise<boolean>((resolve) => (finish = resolve))
    })
    const { pick } = setup(upload)
    await pick(new File(["png"], "logo.png", { type: "image/png" }))
    const bar = await screen.findByRole("progressbar", { name: "Uploading logo" })
    expect(bar.getAttribute("aria-valuenow")).toBe("40")
    await act(async () => finish(true))
  })

  it("says when the upload failed, saves nothing, and offers to try again", async () => {
    const { actions, pick } = setup(vi.fn<Upload>(async () => false))
    await pick(new File(["png"], "logo.png", { type: "image/png" }))
    expect((await screen.findByRole("alert")).textContent).toBe("Upload failed. Try again.")
    expect(actions.saveLogo).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy()
  })
})

describe("ConvertToBusiness", () => {
  it("lets the Owner switch after typing the workspace name (ST-05)", async () => {
    const convert = vi.fn(async () => ok({ trialMoved: true }))
    render(<ConvertToBusiness workspaceName="Acme Studio" isOwner trialEndsOn="03 Jan 2027" convert={convert} />)
    expect(screen.getByText("03 Jan 2027")).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: "Switch to Business" }))
    const dialog = await screen.findByRole("alertdialog")
    const confirm = screen.getAllByRole("button", { name: "Switch to Business" }).find((b) => dialog.contains(b))
    expect(confirm).toHaveProperty("disabled", true)

    fireEvent.change(screen.getByLabelText(/to confirm/), { target: { value: "Acme Studio" } })
    expect(confirm).toHaveProperty("disabled", false)
    fireEvent.click(confirm!)
    await waitFor(() => expect(convert).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("You're on a Business workspace now."))
  })

  it("tells an Admin only the owner can switch", () => {
    render(<ConvertToBusiness workspaceName="Acme Studio" isOwner={false} trialEndsOn={null} convert={vi.fn()} />)
    expect(screen.queryByRole("button", { name: "Switch to Business" })).toBeNull()
    expect(screen.getByText("Only the owner can switch the workspace to Business.")).toBeTruthy()
  })
})

describe("SettingsNav", () => {
  it("links each section under the workspace and marks the current one", () => {
    pathname = "/w/acme/settings/business"
    render(
      <SettingsNav
        handle="acme"
        sections={[
          { slug: "workspace", label: "Workspace", group: "Workspace", roles: ["owner"] },
          { slug: "business", label: "Business and tax", group: "Workspace", roles: ["owner"] },
        ]}
      />,
    )
    const business = screen.getByRole("link", { name: "Business and tax" })
    expect(business.getAttribute("href")).toBe("/w/acme/settings/business")
    expect(business.getAttribute("aria-current")).toBe("page")
    expect(screen.getByRole("link", { name: "Workspace" }).getAttribute("aria-current")).toBeNull()
  })
})
