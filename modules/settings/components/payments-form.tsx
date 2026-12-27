"use client"

import { useState, useTransition } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlertIcon } from "lucide-react"
import { useController, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { FormField } from "@/components/flowdesk/form-field"
import { UnsavedChangesGuard } from "@/components/flowdesk/navigation-guard"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { PAYMENT_MESSAGES, paymentDetailsSchema, type PaymentDetailsInput, type PaymentDetailsSettings } from "../schemas"
import { SectionCard } from "@/components/flowdesk/section-card"
import { SettingSwitch } from "./setting-switch"
import { SAVE_FAILED_MESSAGE, applyServerErrors, type PaymentsActions } from "./settings-types"

// Settings › Payments (mvp-plan U12): how clients pay, and what invoices show.
// A saved account number is only ever shown masked; "Change" asks for the new
// one twice. Leaving the number blank keeps the saved one.

const FIELDS = [
  "upiId",
  "upiPayeeName",
  "bankAccountName",
  "bankAccountNumber",
  "bankAccountNumberConfirm",
  "bankIfsc",
  "bankName",
  "bankBranch",
  "showUpiOnInvoices",
  "showBankOnInvoices",
] as const

/** The form's values: text fields as strings, never null. */
export type PaymentsFormValues = {
  upiId: string
  upiPayeeName: string
  bankAccountName: string
  bankAccountNumber: string
  bankAccountNumberConfirm: string
  bankIfsc: string
  bankName: string
  bankBranch: string
  showUpiOnInvoices: boolean
  showBankOnInvoices: boolean
}

const BANK_FIELDS = ["bankAccountName", "bankAccountNumber", "bankAccountNumberConfirm", "bankIfsc", "bankName", "bankBranch"] as const

export function PaymentsForm({
  defaults,
  maskedAccountNumber,
  save,
}: {
  defaults: PaymentsFormValues
  /** "•••• 4321" when an account number is saved. */
  maskedAccountNumber: string | null
  save: PaymentsActions["updatePaymentDetails"]
}) {
  const [formError, setFormError] = useState<string | null>(null)
  const [changingNumber, setChangingNumber] = useState(maskedAccountNumber === null)
  const [bankRemoved, setBankRemoved] = useState(false)
  const [pending, startTransition] = useTransition()

  const form = useForm<PaymentDetailsInput, unknown, PaymentDetailsSettings>({
    resolver: zodResolver(paymentDetailsSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: defaults,
  })
  const showUpi = useController({ control: form.control, name: "showUpiOnInvoices" })
  const showBank = useController({ control: form.control, name: "showBankOnInvoices" })
  const bank = useWatch({ control: form.control, name: ["bankAccountName", "bankIfsc", "bankName", "bankBranch"] })
  const { isDirty } = form.formState

  const hasSavedNumber = maskedAccountNumber !== null && !bankRemoved
  const bankFilled = bank.some((value) => typeof value === "string" && value.trim() !== "")

  const removeBank = () => {
    for (const name of BANK_FIELDS) form.setValue(name, "", { shouldDirty: true })
    setBankRemoved(true)
    setChangingNumber(true)
  }

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null)
    // Removed, then a new account typed in: a blank number would keep the old one.
    if (bankRemoved && bankFilled && !values.bankAccountNumber) {
      form.setError("bankAccountNumber", { type: "required", message: PAYMENT_MESSAGES.accountNumberRequired }, { shouldFocus: true })
      return
    }
    startTransition(async () => {
      try {
        const result = await save(values)
        if (result.ok) {
          toast.success("Changes saved.")
          // The page reloads with the saved values (and the new mask).
          return
        }
        setFormError(applyServerErrors(form, result, FIELDS))
        if (result.error.fieldErrors?.bankAccountNumber) setChangingNumber(true)
      } catch {
        setFormError(SAVE_FAILED_MESSAGE)
      }
    })
  })

  return (
    <form noValidate onSubmit={onSubmit} aria-busy={pending} className="grid gap-6">
      <UnsavedChangesGuard when={isDirty && !pending} />
      {formError ? (
        <Alert tone="error" role="alert">
          <CircleAlertIcon strokeWidth={1.8} aria-hidden="true" />
          <AlertDescription>
            <p>{formError}</p>
          </AlertDescription>
        </Alert>
      ) : null}

      <SectionCard title="UPI" description="Clients scan a QR code for the amount due.">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            form={form}
            name="upiId"
            label="UPI ID"
            placeholder="studio@okaxis"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            inputClassName="num"
            readOnly={pending}
          />
          <FormField
            form={form}
            name="upiPayeeName"
            label="Payee name"
            hint="The name clients see in their UPI app."
            readOnly={pending}
          />
        </div>
      </SectionCard>

      <SectionCard title="Bank account" description="For clients who pay by bank transfer.">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            form={form}
            name="bankAccountName"
            label="Account holder name"
            className="sm:col-span-2"
            readOnly={pending}
          />
          {changingNumber ? (
            <>
              <FormField
                form={form}
                name="bankAccountNumber"
                label="Account number"
                hint={hasSavedNumber ? "Leave blank to keep the saved number." : undefined}
                inputMode="numeric"
                autoComplete="off"
                maxLength={22}
                inputClassName="num"
                readOnly={pending}
              />
              <FormField
                form={form}
                name="bankAccountNumberConfirm"
                label="Confirm account number"
                inputMode="numeric"
                autoComplete="off"
                maxLength={22}
                inputClassName="num"
                readOnly={pending}
              />
            </>
          ) : (
            <div className="grid content-start gap-2 sm:col-span-2">
              <p className="text-sm leading-5 font-semibold text-ink">Account number</p>
              <div className="flex flex-wrap items-center gap-3">
                <span className="num text-sm leading-5 text-body" data-testid="masked-account-number">
                  {maskedAccountNumber}
                </span>
                <Button type="button" variant="outline" size="sm" onClick={() => setChangingNumber(true)} disabled={pending}>
                  Change
                </Button>
              </div>
            </div>
          )}
          <FormField
            form={form}
            name="bankIfsc"
            label="IFSC"
            placeholder="HDFC0001234"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={11}
            inputClassName="num uppercase"
            readOnly={pending}
          />
          <FormField form={form} name="bankName" label="Bank" readOnly={pending} />
          <FormField
            form={form}
            name="bankBranch"
            label="Branch (optional)"
            className="sm:col-span-2"
            readOnly={pending}
          />
        </div>
        {hasSavedNumber || bankFilled ? (
          <div>
            <Button type="button" variant="ghost" size="sm" onClick={removeBank} disabled={pending}>
              Remove bank account
            </Button>
          </div>
        ) : null}
      </SectionCard>

      <SectionCard
        title="On invoices"
        description="What your invoices and the client portal show under “How to pay”."
        footer={
          <Button type="submit" loading={pending} disabled={!isDirty}>
            Save changes
          </Button>
        }
      >
        <div className="grid gap-4">
          <SettingSwitch
            label="Show UPI and QR code"
            checked={showUpi.field.value}
            onCheckedChange={showUpi.field.onChange}
            disabled={pending}
          />
          <SettingSwitch
            label="Show bank details"
            checked={showBank.field.value}
            onCheckedChange={showBank.field.onChange}
            disabled={pending}
          />
          {!showUpi.field.value && !showBank.field.value ? (
            <p className="text-sm leading-5 text-muted-foreground" data-testid="no-payment-shown">
              Clients won’t see how to pay you on invoices.
            </p>
          ) : null}
        </div>
      </SectionCard>
    </form>
  )
}
