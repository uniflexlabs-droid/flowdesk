import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { err, ok } from "@/lib/result"

import { DocumentsForm, type DocumentsFormValues } from "./documents-form"
import { PaymentsForm, type PaymentsFormValues } from "./payments-form"
import { PortalForm } from "./portal-form"

// U12c: Settings › Payments, Documents and Client portal forms.

const toastSuccess = vi.fn()
vi.mock("sonner", () => ({ toast: { success: (message: string) => toastSuccess(message), error: vi.fn() } }))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/w/acme/settings/payments",
}))

afterEach(() => {
  cleanup()
  toastSuccess.mockReset()
})

const save = () => screen.getByRole("button", { name: "Save changes" })

const PAYMENTS: PaymentsFormValues = {
  upiId: "",
  upiPayeeName: "",
  bankAccountName: "",
  bankAccountNumber: "",
  bankAccountNumberConfirm: "",
  bankIfsc: "",
  bankName: "",
  bankBranch: "",
  showUpiOnInvoices: true,
  showBankOnInvoices: true,
}

const SAVED_BANK: PaymentsFormValues = {
  ...PAYMENTS,
  bankAccountName: "Acme Studio LLP",
  bankIfsc: "HDFC0001234",
  bankName: "HDFC Bank",
}

describe("PaymentsForm", () => {
  it("shows a saved account number masked, and Change asks for it twice", async () => {
    render(<PaymentsForm defaults={SAVED_BANK} maskedAccountNumber="•••• 6789" save={vi.fn()} />)
    expect(screen.getByTestId("masked-account-number").textContent).toBe("•••• 6789")
    expect(screen.queryByLabelText("Account number")).toBeNull()

    fireEvent.click(screen.getByRole("button", { name: "Change" }))
    expect(await screen.findByLabelText("Account number")).toBeTruthy()
    expect(screen.getByLabelText("Confirm account number")).toBeTruthy()
    expect(screen.getByText("Leave blank to keep the saved number.")).toBeTruthy()
  })

  it("refuses account numbers that don't match", async () => {
    const update = vi.fn(async () => ok())
    render(<PaymentsForm defaults={PAYMENTS} maskedAccountNumber={null} save={update} />)
    fireEvent.change(screen.getByLabelText("Account holder name"), { target: { value: "Acme Studio LLP" } })
    fireEvent.change(screen.getByLabelText("Account number"), { target: { value: "50100123456789" } })
    fireEvent.change(screen.getByLabelText("Confirm account number"), { target: { value: "50100123456788" } })
    fireEvent.change(screen.getByLabelText("IFSC"), { target: { value: "HDFC0001234" } })
    fireEvent.change(screen.getByLabelText("Bank"), { target: { value: "HDFC Bank" } })
    await waitFor(() => expect(save()).toHaveProperty("disabled", false))
    fireEvent.click(save())

    expect(await screen.findByText("The account numbers don't match")).toBeTruthy()
    expect(update).not.toHaveBeenCalled()
  })

  it("saves a UPI ID with its payee, normalized", async () => {
    const update = vi.fn(async () => ok())
    render(<PaymentsForm defaults={PAYMENTS} maskedAccountNumber={null} save={update} />)
    fireEvent.change(screen.getByLabelText("UPI ID"), { target: { value: "Acme@OKAxis" } })
    fireEvent.change(screen.getByLabelText("Payee name"), { target: { value: "Acme Studio" } })
    fireEvent.click(save())

    await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ upiId: "acme@okaxis", upiPayeeName: "Acme Studio" }))
    expect(toastSuccess).toHaveBeenCalledWith("Changes saved.")
  })

  it("asks for a new number after removing the saved account and typing a new one", async () => {
    const update = vi.fn(async () => ok())
    render(<PaymentsForm defaults={SAVED_BANK} maskedAccountNumber="•••• 6789" save={update} />)
    fireEvent.click(screen.getByRole("button", { name: "Remove bank account" }))
    fireEvent.change(screen.getByLabelText("Account holder name"), { target: { value: "New Name" } })
    fireEvent.change(screen.getByLabelText("IFSC"), { target: { value: "ICIC0001234" } })
    fireEvent.change(screen.getByLabelText("Bank"), { target: { value: "ICICI Bank" } })
    fireEvent.click(save())

    expect(await screen.findByText("Enter the account number")).toBeTruthy()
    expect(update).not.toHaveBeenCalled()
  })

  it("warns when invoices would show no way to pay", async () => {
    render(<PaymentsForm defaults={PAYMENTS} maskedAccountNumber={null} save={vi.fn()} />)
    expect(screen.queryByTestId("no-payment-shown")).toBeNull()
    fireEvent.click(screen.getByRole("switch", { name: "Show UPI and QR code" }))
    fireEvent.click(screen.getByRole("switch", { name: "Show bank details" }))
    expect(await screen.findByTestId("no-payment-shown")).toBeTruthy()
  })

  it("puts a server field error on its field", async () => {
    const update = vi.fn(async () =>
      err("VALIDATION", "req-1", { fieldErrors: { bankAccountNumber: ["Enter the account number"] } }),
    )
    render(<PaymentsForm defaults={SAVED_BANK} maskedAccountNumber="•••• 6789" save={update} />)
    fireEvent.change(screen.getByLabelText("Bank"), { target: { value: "HDFC" } })
    fireEvent.click(save())
    expect(await screen.findByText("Enter the account number")).toBeTruthy()
    expect(screen.getByLabelText("Account number")).toBeTruthy()
  })
})

const DOCUMENTS: DocumentsFormValues = {
  prefixes: { invoice: "INV", retainer: "RET", creditNote: "CN", receipt: "RCT", quotation: "QT", scope: "SOW", contract: "CTR" },
  paymentTermsDays: 15,
  paymentSchedule: [
    { label: "On signing", percentBp: 5000, trigger: "on_signing" },
    { label: "Before final files", percentBp: 5000, trigger: "manual" },
  ],
  defaultTerms: "",
  invoiceFooter: "",
  paymentRemindersEnabled: true,
}

function renderDocuments(props: Partial<Parameters<typeof DocumentsForm>[0]> = {}) {
  const update = vi.fn(async () => ok())
  render(
    <DocumentsForm
      defaults={DOCUMENTS}
      financialYearShort="26-27"
      canRemind
      upgradePrompt={<p data-testid="upgrade">Upgrade</p>}
      save={update}
      {...props}
    />,
  )
  return update
}

describe("DocumentsForm", () => {
  it("previews each series' next number and follows the typed prefix (U12-AC-04)", async () => {
    renderDocuments()
    expect(screen.getByTestId("next-number-invoice").textContent).toBe("INV/26-27/0001")
    expect(screen.getByTestId("next-number-creditNote").textContent).toBe("CN/26-27/0001")

    fireEvent.change(screen.getByLabelText("Tax invoice"), { target: { value: "pw" } })
    await waitFor(() => expect(screen.getByTestId("next-number-invoice").textContent).toBe("PW/26-27/0001"))
    fireEvent.change(screen.getByLabelText("Tax invoice"), { target: { value: "" } })
    await waitFor(() => expect(screen.getByTestId("next-number-invoice").textContent).toBe("—"))
  })

  it("refuses a prefix another series uses", async () => {
    const update = renderDocuments()
    fireEvent.change(screen.getByLabelText("Credit note"), { target: { value: "INV" } })
    fireEvent.click(save())
    expect(await screen.findByText("Another series uses this prefix")).toBeTruthy()
    expect(update).not.toHaveBeenCalled()
  })

  it("shows the schedule total and refuses one that isn't 100%", async () => {
    const update = renderDocuments()
    expect(screen.getByTestId("schedule-total").textContent).toContain("100%")
    fireEvent.change(screen.getAllByLabelText("Percent")[0]!, { target: { value: "40" } })
    await waitFor(() => expect(screen.getByTestId("schedule-total").textContent).toContain("90%"))
    fireEvent.click(save())
    expect(await screen.findByText("The schedule must add up to 100%")).toBeTruthy()
    expect(update).not.toHaveBeenCalled()
  })

  it("adds a payment with what's left, and saves the schedule in basis points", async () => {
    const update = renderDocuments()
    fireEvent.change(screen.getAllByLabelText("Percent")[1]!, { target: { value: "30" } })
    fireEvent.click(screen.getByRole("button", { name: "Add payment" }))
    expect(screen.getAllByLabelText("Percent")).toHaveLength(3)
    fireEvent.change(screen.getByLabelText("Payment 3"), { target: { value: "On delivery" } })
    await waitFor(() => expect(screen.getByTestId("schedule-total").textContent).toContain("100%"))
    fireEvent.click(save())

    await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentSchedule: [
          { label: "On signing", percentBp: 5000, trigger: "on_signing" },
          { label: "Before final files", percentBp: 3000, trigger: "manual" },
          { label: "On delivery", percentBp: 2000, trigger: "manual" },
        ],
      }),
    )
  })

  it("can't remove the last payment", () => {
    renderDocuments({ defaults: { ...DOCUMENTS, paymentSchedule: [{ label: "All", percentBp: 10_000, trigger: "manual" }] } })
    expect(screen.getByRole("button", { name: "Remove payment 1" })).toHaveProperty("disabled", true)
  })

  it("locks reminders off with the upgrade prompt without invoices.reminders, and doesn't send them", async () => {
    const withoutReminders = { ...DOCUMENTS }
    delete withoutReminders.paymentRemindersEnabled
    const update = renderDocuments({ canRemind: false, defaults: withoutReminders })
    const reminders = screen.getByRole("switch", { name: "Send payment reminders" })
    expect(reminders.getAttribute("aria-checked")).toBe("false")
    expect(reminders.hasAttribute("data-disabled")).toBe(true)
    expect(screen.getByTestId("upgrade")).toBeTruthy()

    fireEvent.change(screen.getByLabelText("Payment terms (days)"), { target: { value: "30" } })
    fireEvent.click(save())
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
    const sent = (update.mock.calls[0] as unknown[])[0]
    expect(sent).toMatchObject({ paymentTermsDays: 30 })
    expect(sent).not.toHaveProperty("paymentRemindersEnabled")
  })

  it("lets reminders be turned off with the feature", async () => {
    const update = renderDocuments()
    fireEvent.click(screen.getByRole("switch", { name: "Send payment reminders" }))
    fireEvent.click(save())
    await waitFor(() => expect(update).toHaveBeenCalledWith(expect.objectContaining({ paymentRemindersEnabled: false })))
  })
})

describe("PortalForm", () => {
  it("saves the three switches, Save enabled only once one changes", async () => {
    const update = vi.fn(async () => ok())
    render(<PortalForm defaults={{ showInvoices: true, showProgress: true, allowMessages: true }} save={update} />)
    expect(save()).toHaveProperty("disabled", true)

    fireEvent.click(screen.getByRole("switch", { name: "Allow messages" }))
    await waitFor(() => expect(save()).toHaveProperty("disabled", false))
    fireEvent.click(save())
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith({ showInvoices: true, showProgress: true, allowMessages: false }),
    )
    expect(toastSuccess).toHaveBeenCalledWith("Changes saved.")
  })
})
