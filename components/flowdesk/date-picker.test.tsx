import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { useState } from "react"
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest"

import type { DateString } from "@/lib/dates"

import { DatePicker } from "./date-picker"

afterEach(cleanup)

function Harness(props: {
  initial?: DateString | null
  min?: DateString
  max?: DateString
  spy: (v: DateString | null) => void
}) {
  const [value, setValue] = useState<DateString | null>(props.initial ?? null)
  return (
    <>
      <label htmlFor="due">Due date</label>
      <DatePicker
        id="due"
        value={value}
        min={props.min}
        max={props.max}
        clearable
        onChange={(v) => {
          props.spy(v)
          setValue(v)
        }}
      />
    </>
  )
}

const trigger = () => screen.getByRole("button", { name: /Due date/ })
const day = (name: RegExp) => screen.getByRole("button", { name }) as HTMLButtonElement

// The browser's own time zone must not move the picked day. UTC is the server;
// Los Angeles is behind UTC, so a UTC-midnight conversion would land a day early.
describe.each(["UTC", "America/Los_Angeles", "Asia/Kolkata"])("DatePicker with TZ=%s", (tz) => {
  const original = process.env.TZ
  beforeAll(() => {
    process.env.TZ = tz
  })
  afterAll(() => {
    process.env.TZ = original
  })

  it("shows the value and picks a day as YYYY-MM-DD", async () => {
    const spy = vi.fn()
    render(<Harness spy={spy} initial="2026-11-01" />)
    expect(trigger().textContent).toContain("01 Nov 2026")
    fireEvent.click(trigger())
    fireEvent.click(await waitFor(() => day(/^9 November 2026,/)))
    expect(spy).toHaveBeenLastCalledWith("2026-11-09")
    await waitFor(() => expect(trigger().textContent).toContain("09 Nov 2026"))
  })

  it("closes on Escape and returns focus to the field", async () => {
    render(<Harness spy={vi.fn()} initial="2026-11-01" />)
    trigger().focus()
    fireEvent.click(trigger())
    const dialog = await waitFor(() => screen.getByRole("dialog"))
    fireEvent.keyDown(dialog, { key: "Escape" })
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(trigger()))
  })

  it("disables days outside min and max", async () => {
    render(<Harness spy={vi.fn()} initial="2026-11-10" min="2026-11-05" max="2026-11-20" />)
    fireEvent.click(trigger())
    await waitFor(() => day(/^10 November 2026,/))
    expect(day(/^4 November 2026,/).disabled).toBe(true)
    expect(day(/^21 November 2026,/).disabled).toBe(true)
    expect(day(/^5 November 2026,/).disabled).toBe(false)
    expect(day(/^20 November 2026,/).disabled).toBe(false)
  })

  it("clears to null", async () => {
    const spy = vi.fn()
    render(<Harness spy={spy} initial="2026-11-01" />)
    fireEvent.click(trigger())
    fireEvent.click(await waitFor(() => screen.getByRole("button", { name: "Clear" })))
    expect(spy).toHaveBeenLastCalledWith(null)
    await waitFor(() => expect(trigger().textContent).toContain("Pick a date"))
  })
})
