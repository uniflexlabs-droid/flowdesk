"use client"

import { useId, useState, useTransition } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlertIcon } from "lucide-react"
import { useController, useForm } from "react-hook-form"
import { toast } from "sonner"

import { FieldMessage, FormField } from "@/components/flowdesk/form-field"
import { UnsavedChangesGuard } from "@/components/flowdesk/navigation-guard"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"

import { GST_RATES_BP, SUGGESTED_SAC_CODE, gstRateLabel } from "../domain/business"
import { selectableStates } from "../domain/states"
import { businessSchema, type BusinessInput, type BusinessSettings } from "../schemas"
import { SectionCard } from "@/components/flowdesk/section-card"
import { SAVE_FAILED_MESSAGE, applyServerErrors, type BusinessActions } from "./settings-types"

// Settings › Business and tax (mvp-plan U12, ST-02): what quotations and
// invoices print. One form, one Save. The GSTIN's state check (U12-AC-01)
// shows on the GSTIN field; the server and database check it again.

const FIELDS = [
  "legalName",
  "addressLine1",
  "addressLine2",
  "city",
  "stateCode",
  "pinCode",
  "gstRegistered",
  "gstin",
  "pan",
  "defaultSacCode",
  "defaultGstRateBp",
] as const

/** The form's values: text fields as strings, never null. */
export type BusinessFormValues = {
  legalName: string
  addressLine1: string
  addressLine2: string
  city: string
  stateCode: string
  pinCode: string
  gstRegistered: boolean
  gstin: string
  pan: string
  defaultSacCode: string
  defaultGstRateBp: number
}

const STATE_ITEMS = selectableStates().map((state) => ({ value: state.code, label: `${state.name} (${state.code})` }))
const RATE_ITEMS = GST_RATES_BP.map((bp) => ({ value: bp, label: gstRateLabel(bp) }))

export function BusinessForm({ defaults, save }: { defaults: BusinessFormValues; save: BusinessActions["updateBusiness"] }) {
  const id = useId()
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const form = useForm<BusinessInput, unknown, BusinessSettings>({
    resolver: zodResolver(businessSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: defaults,
  })
  const state = useController({ control: form.control, name: "stateCode" })
  const registered = useController({ control: form.control, name: "gstRegistered" })
  const rate = useController({ control: form.control, name: "defaultGstRateBp" })
  const { isDirty, errors } = form.formState

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null)
    // What was typed, so the saved form compares as clean.
    const typed = form.getValues()
    startTransition(async () => {
      try {
        const result = await save(values)
        if (result.ok) {
          form.reset(typed)
          toast.success("Changes saved.")
          return
        }
        setFormError(applyServerErrors(form, result, FIELDS))
      } catch {
        setFormError(SAVE_FAILED_MESSAGE)
      }
    })
  })

  const stateError = errors.stateCode?.message
  const rateError = errors.defaultGstRateBp?.message

  return (
    <form noValidate onSubmit={onSubmit} aria-busy={pending}>
      <UnsavedChangesGuard when={isDirty && !pending} />
      <SectionCard
        title="Business details"
        description="Printed on your quotations and invoices."
        footer={
          <Button type="submit" loading={pending} disabled={!isDirty}>
            Save changes
          </Button>
        }
      >
        {formError ? (
          <Alert tone="error" role="alert">
            <CircleAlertIcon strokeWidth={1.8} aria-hidden="true" />
            <AlertDescription>
              <p>{formError}</p>
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            form={form}
            name="legalName"
            label="Legal name"
            hint="Printed on invoices."
            autoComplete="organization"
            className="sm:col-span-2"
            readOnly={pending}
          />
          <FormField
            form={form}
            name="addressLine1"
            label="Address line 1"
            autoComplete="address-line1"
            className="sm:col-span-2"
            readOnly={pending}
          />
          <FormField
            form={form}
            name="addressLine2"
            label="Address line 2 (optional)"
            autoComplete="address-line2"
            className="sm:col-span-2"
            readOnly={pending}
          />
          <FormField form={form} name="city" label="City" autoComplete="address-level2" readOnly={pending} />
          <div className="grid content-start gap-2">
            <Label id={`${id}-state-label`}>State</Label>
            <Select
              items={STATE_ITEMS}
              value={state.field.value || null}
              onValueChange={(value) => state.field.onChange(value ?? "")}
              disabled={pending}
            >
              <SelectTrigger
                aria-labelledby={`${id}-state-label`}
                aria-invalid={stateError ? true : undefined}
                aria-describedby={stateError ? `${id}-state-error` : undefined}
                onBlur={state.field.onBlur}
                className="w-full"
              >
                <SelectValue placeholder="Pick your state" />
              </SelectTrigger>
              <SelectContent>
                {STATE_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldMessage id={`${id}-state`} error={stateError} />
          </div>
          <FormField
            form={form}
            name="pinCode"
            label="PIN code"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={7}
            inputClassName="num"
            readOnly={pending}
          />
        </div>

        <div className="grid gap-4 border-t border-line pt-5">
          <label className="flex cursor-pointer items-center gap-3 text-sm leading-5 font-semibold text-ink">
            <Switch
              checked={registered.field.value ?? false}
              onCheckedChange={(checked) => registered.field.onChange(checked)}
              disabled={pending}
            />
            I’m registered for GST
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            {registered.field.value ? (
              <FormField
                form={form}
                name="gstin"
                label="GSTIN"
                placeholder="29ABCDE1234F1Z5"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={15}
                inputClassName="num uppercase"
                readOnly={pending}
              />
            ) : (
              <p className="text-sm leading-5 text-muted-foreground sm:col-span-2" data-testid="gst-not-registered">
                Not registered, so invoices go out without GST. This is usual below ₹20 lakh turnover. Check with
                your CA.
              </p>
            )}
            <FormField
              form={form}
              name="pan"
              label="PAN (optional)"
              placeholder="ABCDE1234F"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={10}
              inputClassName="num uppercase"
              readOnly={pending}
            />
            <FormField
              form={form}
              name="defaultSacCode"
              label="Default SAC code (optional)"
              hint={`${SUGGESTED_SAC_CODE} covers specialty design services.`}
              inputMode="numeric"
              placeholder={SUGGESTED_SAC_CODE}
              maxLength={6}
              inputClassName="num"
              readOnly={pending}
            />
            <div className="grid content-start gap-2">
              <Label id={`${id}-rate-label`}>Default GST rate</Label>
              <Select
                items={RATE_ITEMS}
                value={rate.field.value}
                onValueChange={(value) => {
                  if (typeof value === "number") rate.field.onChange(value)
                }}
                disabled={pending}
              >
                <SelectTrigger
                  aria-labelledby={`${id}-rate-label`}
                  aria-invalid={rateError ? true : undefined}
                  onBlur={rate.field.onBlur}
                  className="w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RATE_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldMessage id={`${id}-rate`} error={rateError} hint="Used on new quotation and invoice lines." />
            </div>
          </div>
        </div>
      </SectionCard>
    </form>
  )
}
