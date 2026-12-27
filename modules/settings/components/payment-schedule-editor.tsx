"use client"

import { useId, useState } from "react"
import { PlusIcon, Trash2Icon } from "lucide-react"
import { cn } from "cn"
import { useController, useFieldArray, useWatch, type Control, type UseFormReturn } from "react-hook-form"

import { FieldMessage, FormField } from "@/components/flowdesk/form-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

import {
  SCHEDULE_MAX_ITEMS,
  SCHEDULE_TOTAL_BP,
  SCHEDULE_TRIGGERS,
  SCHEDULE_TRIGGER_LABELS,
  percentLabel,
  scheduleTotalBp,
} from "../domain/documents"
import type { DocumentDefaults, DocumentDefaultsInput } from "../schemas"

// The default payment schedule (mvp-plan U12): up to six payments, each a
// label, a percentage and when it falls due, adding up to 100%. Percentages
// are kept in basis points; the input shows them as a percent.

type Form = UseFormReturn<DocumentDefaultsInput, unknown, DocumentDefaults>

const TRIGGER_ITEMS = SCHEDULE_TRIGGERS.map((value) => ({ value, label: SCHEDULE_TRIGGER_LABELS[value] }))

/** "50", "33.33" → basis points; anything else → NaN, which the schema refuses. */
function toBp(text: string): number {
  return /^\d{1,3}(\.\d{1,2})?$/.test(text.trim()) ? Math.round(Number(text.trim()) * 100) : Number.NaN
}

export function PaymentScheduleEditor({ form, disabled }: { form: Form; disabled?: boolean }) {
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "paymentSchedule" })
  const items = useWatch({ control: form.control, name: "paymentSchedule" }) ?? []
  const totalBp = scheduleTotalBp(items.map((item) => ({ percentBp: Number.isFinite(item?.percentBp) ? item.percentBp : 0 })))
  const arrayError = form.formState.errors.paymentSchedule
  const totalError = arrayError?.root?.message ?? arrayError?.message

  return (
    <div className="grid gap-3" data-testid="payment-schedule">
      <ol className="grid gap-3">
        {fields.map((field, index) => (
          <li
            key={field.id}
            className="grid items-start gap-3 rounded-input border border-line p-3 sm:grid-cols-[minmax(0,1fr)_7rem_11rem_auto] sm:border-0 sm:p-0"
          >
            <FormField
              form={form}
              name={`paymentSchedule.${index}.label`}
              label={`Payment ${index + 1}`}
              readOnly={disabled}
            />
            <PercentField control={form.control} index={index} disabled={disabled} />
            <TriggerField control={form.control} index={index} disabled={disabled} />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="sm:mt-7"
              aria-label={`Remove payment ${index + 1}`}
              onClick={() => remove(index)}
              disabled={disabled || fields.length === 1}
            >
              <Trash2Icon strokeWidth={1.8} aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => append({ label: "", percentBp: Math.max(SCHEDULE_TOTAL_BP - totalBp, 0), trigger: "manual" })}
          disabled={disabled || fields.length >= SCHEDULE_MAX_ITEMS}
        >
          <PlusIcon strokeWidth={1.8} aria-hidden="true" />
          Add payment
        </Button>
        <p
          className={cn("text-sm leading-5", totalBp === SCHEDULE_TOTAL_BP ? "text-muted-foreground" : "text-bad-ink")}
          aria-live="polite"
          data-testid="schedule-total"
        >
          Total <span className="num font-semibold">{percentLabel(totalBp)}</span>
        </p>
      </div>
      {totalError ? (
        <p role="alert" className="text-xs leading-4 text-bad-ink">
          {totalError}
        </p>
      ) : null}
    </div>
  )
}

function PercentField({
  control,
  index,
  disabled,
}: {
  control: Control<DocumentDefaultsInput, unknown, DocumentDefaults>
  index: number
  disabled?: boolean
}) {
  const id = useId()
  const {
    field: { ref, name, value, onChange, onBlur },
    fieldState,
  } = useController({ control, name: `paymentSchedule.${index}.percentBp` })
  const [text, setText] = useState(() => (Number.isFinite(value) ? String(value / 100) : ""))
  const error = fieldState.error?.message

  return (
    <div className="grid content-start gap-2">
      <Label htmlFor={id}>Percent</Label>
      <div className="relative">
        <Input
          id={id}
          ref={ref}
          name={name}
          value={text}
          inputMode="decimal"
          autoComplete="off"
          className="num pr-7"
          readOnly={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => {
            setText(event.target.value)
            onChange(toBp(event.target.value))
          }}
          onBlur={onBlur}
        />
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-sm text-muted-foreground">
          %
        </span>
      </div>
      <FieldMessage id={id} error={error} />
    </div>
  )
}

function TriggerField({
  control,
  index,
  disabled,
}: {
  control: Control<DocumentDefaultsInput, unknown, DocumentDefaults>
  index: number
  disabled?: boolean
}) {
  const id = useId()
  const { field } = useController({ control, name: `paymentSchedule.${index}.trigger` })
  return (
    <div className="grid content-start gap-2">
      <Label id={`${id}-label`}>Due</Label>
      <Select
        items={TRIGGER_ITEMS}
        value={field.value}
        onValueChange={(value) => {
          if (value) field.onChange(value)
        }}
        disabled={disabled}
      >
        <SelectTrigger aria-labelledby={`${id}-label`} onBlur={field.onBlur} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {TRIGGER_ITEMS.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
