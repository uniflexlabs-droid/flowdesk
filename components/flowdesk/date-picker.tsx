"use client"

import * as React from "react"
import { CalendarIcon } from "lucide-react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  dateStringToLocalDate,
  formatDate,
  localDateToDateString,
  type DateString,
} from "@/lib/dates"

// DatePicker (mvp-plan U03, LB-01): a field-shaped button showing
// "09 Nov 2026" that opens the Calendar in a popover. Values in and out are
// YYYY-MM-DD strings, never Date objects, so the picked day can't shift with
// the browser's time zone. Keyboard: Enter or Space opens, arrows move between
// days, Enter picks, Escape closes and focus goes back to the field.

type DatePickerProps = {
  value: DateString | null
  onChange: (date: DateString | null) => void
  /** Earliest day that can be picked. */
  min?: DateString
  /** Latest day that can be picked. */
  max?: DateString
  /** Show a "Clear" button when a date is set. */
  clearable?: boolean
  placeholder?: string
  disabled?: boolean
  id?: string
  /** Also posts the value in a hidden input, for plain form submits. */
  name?: string
  className?: string
  onBlur?: React.FocusEventHandler<HTMLButtonElement>
  "aria-label"?: string
  "aria-labelledby"?: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean | "true" | "false"
}

export function DatePicker({
  value,
  onChange,
  min,
  max,
  clearable = false,
  placeholder = "Pick a date",
  disabled,
  id,
  name,
  className,
  onBlur,
  ...aria
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false)
  const selected = value ? dateStringToLocalDate(value) : undefined

  const outOfRange = [
    ...(min ? [{ before: dateStringToLocalDate(min) }] : []),
    ...(max ? [{ after: dateStringToLocalDate(max) }] : []),
  ]

  function pick(date: Date | undefined) {
    if (!date) return
    onChange(localDateToDateString(date))
    setOpen(false)
  }

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          id={id}
          disabled={disabled}
          onBlur={onBlur}
          {...aria}
          className={cn(
            "flex w-full cursor-pointer items-center gap-2 rounded-input border-[1.5px] border-line-strong bg-background px-3 py-2.75 text-left text-base leading-5 whitespace-nowrap text-ink transition-colors duration-300 ease-flow outline-none select-none focus-visible:border-ink data-popup-open:border-ink disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-muted-foreground aria-invalid:border-bad-ink md:text-sm",
            className
          )}
        >
          <CalendarIcon strokeWidth={1.8} aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          {value ? (
            <span className="num">{formatDate(value)}</span>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto gap-2 p-3">
          <Calendar
            mode="single"
            autoFocus
            selected={selected}
            onSelect={pick}
            defaultMonth={selected}
            disabled={outOfRange}
          />
          {clearable && value ? (
            <div className="flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  onChange(null)
                  setOpen(false)
                }}
              >
                Clear
              </Button>
            </div>
          ) : null}
        </PopoverContent>
      </Popover>
      {name ? <input type="hidden" name={name} value={value ?? ""} /> : null}
    </>
  )
}
