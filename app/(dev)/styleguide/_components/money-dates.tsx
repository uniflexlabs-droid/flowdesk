"use client"

import { useState } from "react"

import { DateDisplay } from "@/components/flowdesk/date-display"
import { DatePicker } from "@/components/flowdesk/date-picker"
import { MoneyDisplay } from "@/components/flowdesk/money-display"
import { MoneyInput } from "@/components/flowdesk/money-input"
import { Calendar } from "@/components/ui/calendar"
import { Label } from "@/components/ui/label"
import { dateStringToLocalDate, localDateToDateString, type DateString } from "@/lib/dates"
import { formatINR, type Paise } from "@/lib/money"

// U03b money and date components in every state (DESIGN.md 1.6). Dev only.

export function MoneyDates() {
  const [rate, setRate] = useState<Paise | null>(12345650n)
  const [credit, setCredit] = useState<Paise | null>(-250000n)
  const [broken, setBroken] = useState<Paise | null>(null)
  const [due, setDue] = useState<DateString | null>("2026-11-09")
  const [start, setStart] = useState<DateString | null>(null)
  const [day, setDay] = useState<DateString>("2026-11-09")

  return (
    <section
      id="money-dates"
      aria-labelledby="money-dates-title"
      className="flex flex-col gap-4 rounded-card border border-line p-5"
    >
      <h2 id="money-dates-title" className="text-lg leading-6 font-bold tracking-[-0.03em] text-ink">
        Money and dates
      </h2>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="grid content-start gap-2">
          <Label htmlFor="sg-money">Rate</Label>
          <MoneyInput id="sg-money" value={rate} onChange={setRate} />
          <p className="text-xs text-muted-foreground">
            Value: <span className="num">{rate === null ? "none" : `${rate} paise (${formatINR(rate)})`}</span>
          </p>
        </div>
        <div className="grid content-start gap-2">
          <Label htmlFor="sg-money-negative">Credit (negative allowed)</Label>
          <MoneyInput id="sg-money-negative" value={credit} onChange={setCredit} allowNegative />
        </div>
        <div className="grid content-start gap-2">
          <Label htmlFor="sg-money-error">With an error (try 12.345)</Label>
          <MoneyInput id="sg-money-error" value={broken} onChange={setBroken} placeholder="0.00" />
        </div>
        <div className="grid content-start gap-2">
          <Label htmlFor="sg-money-disabled">Disabled</Label>
          <MoneyInput id="sg-money-disabled" value={500000n} onChange={() => {}} disabled />
        </div>

        <div className="grid content-start gap-2">
          <Label htmlFor="sg-due">Due date</Label>
          <DatePicker id="sg-due" value={due} onChange={setDue} clearable />
        </div>
        <div className="grid content-start gap-2">
          <Label htmlFor="sg-start">Start date (empty, from 01 Nov 2026)</Label>
          <DatePicker id="sg-start" value={start} onChange={setStart} min="2026-11-01" />
        </div>
        <div className="grid content-start gap-2">
          <Label htmlFor="sg-date-disabled">Disabled</Label>
          <DatePicker id="sg-date-disabled" value="2026-11-09" onChange={() => {}} disabled />
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="grid content-start gap-2 text-sm text-body">
          <p className="text-xs font-semibold text-muted-foreground">MoneyDisplay</p>
          <p>
            Default <MoneyDisplay paise={12345650n} />
          </p>
          <p>
            Muted <MoneyDisplay paise={1800000n} tone="muted" />
          </p>
          <p>
            Overdue <MoneyDisplay paise={4250000n} tone="bad" />
          </p>
          <p>
            Credit note <MoneyDisplay paise={-123405n} />
          </p>
          <p>
            Ledger <MoneyDisplay paise={500000n} signed /> <MoneyDisplay paise={-500000n} signed />
          </p>
          <p className="pt-2 text-xs font-semibold text-muted-foreground">DateDisplay</p>
          <p>
            Due <DateDisplay date="2026-11-09" />
          </p>
          <p>
            In a table <DateDisplay date="2026-11-09" mono />
          </p>
          <p>
            Sent <DateDisplay date={new Date("2026-11-09T09:00:00Z")} withTime />
          </p>
        </div>
        <div className="grid content-start gap-2">
          <p className="text-xs font-semibold text-muted-foreground">Calendar</p>
          <div className="w-fit rounded-card border border-line p-2">
            <Calendar
              mode="single"
              selected={dateStringToLocalDate(day)}
              onSelect={(d) => d && setDay(localDateToDateString(d))}
              defaultMonth={dateStringToLocalDate("2026-11-01")}
            />
          </div>
        </div>
      </div>
    </section>
  )
}
