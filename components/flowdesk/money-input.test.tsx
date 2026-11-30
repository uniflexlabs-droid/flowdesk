import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { Paise } from "@/lib/money"

import { MoneyInput } from "./money-input"

afterEach(cleanup)

function Harness(props: { initial?: Paise | null; allowNegative?: boolean; max?: Paise; spy: (v: Paise | null) => void }) {
  const [value, setValue] = useState<Paise | null>(props.initial ?? null)
  return (
    <>
      <label htmlFor="amount">Rate</label>
      <MoneyInput
        id="amount"
        value={value}
        allowNegative={props.allowNegative}
        max={props.max}
        onChange={(v) => {
          props.spy(v)
          setValue(v)
        }}
      />
    </>
  )
}

const field = () => screen.getByLabelText("Rate") as HTMLInputElement
const type = (text: string) => fireEvent.change(field(), { target: { value: text } })

describe("MoneyInput", () => {
  it("reports paise as a bigint while typing", () => {
    const spy = vi.fn()
    render(<Harness spy={spy} />)
    type("1234.5")
    expect(spy).toHaveBeenLastCalledWith(123450n)
  })

  it("pasting ₹1,23,456.5 gives 12345650 paise (U03-AC-04)", () => {
    const spy = vi.fn()
    render(<Harness spy={spy} />)
    // A paste reaches React as a change event carrying the pasted text.
    type("₹1,23,456.5")
    expect(spy).toHaveBeenLastCalledWith(12345650n)
  })

  it("never reports a float: every value is a bigint or null", () => {
    const spy = vi.fn()
    render(<Harness spy={spy} allowNegative />)
    for (const text of ["0.1", "0.2", "1,00,000.99", "12.345", "abc", "", "-7.5", "₹ 99.99"]) type(text)
    for (const [value] of spy.mock.calls) expect(value === null || typeof value === "bigint").toBe(true)
    expect(spy.mock.calls.map(([v]) => v)).toEqual([10n, 20n, 10000099n, null, null, null, -750n, 9999n])
  })

  it("flags more than 2 decimals at once", () => {
    const spy = vi.fn()
    render(<Harness spy={spy} />)
    type("12.345")
    expect(spy).toHaveBeenLastCalledWith(null)
    expect(field().getAttribute("aria-invalid")).toBe("true")
    expect(screen.getByText("Use at most 2 decimal places")).toBeTruthy()
    expect(field().getAttribute("aria-describedby")).toContain("amount-money-error")
  })

  it("rejects a negative amount unless allowed", () => {
    const spy = vi.fn()
    const { unmount } = render(<Harness spy={spy} />)
    type("-5")
    expect(spy).toHaveBeenLastCalledWith(null)
    expect(screen.getByText("Amount can't be negative")).toBeTruthy()
    unmount()

    render(<Harness spy={spy} allowNegative />)
    type("-5")
    expect(spy).toHaveBeenLastCalledWith(-500n)
  })

  it("rejects an amount over max", () => {
    const spy = vi.fn()
    render(<Harness spy={spy} max={100_00n} />)
    type("100.01")
    expect(spy).toHaveBeenLastCalledWith(null)
    expect(screen.getByText("Amount can't be more than ₹100.00")).toBeTruthy()
  })

  it("waits for blur before flagging text that isn't an amount", () => {
    const spy = vi.fn()
    render(<Harness spy={spy} />)
    type("12a")
    expect(field().getAttribute("aria-invalid")).toBeNull()
    fireEvent.blur(field())
    expect(field().getAttribute("aria-invalid")).toBe("true")
    expect(screen.getByText("Enter an amount like 1,250.50")).toBeTruthy()
  })

  it("regroups a valid amount on blur", () => {
    const spy = vi.fn()
    render(<Harness spy={spy} />)
    type("123456.5")
    fireEvent.blur(field())
    expect(field().value).toBe("1,23,456.50")
  })

  it("shows an initial value grouped", () => {
    render(<Harness spy={vi.fn()} initial={12345650n} />)
    expect(field().value).toBe("1,23,456.50")
  })

  it("works as a react-hook-form Controller field, including reset", async () => {
    const submitted = vi.fn()
    function Form() {
      const form = useForm<{ rate: Paise | null }>({ defaultValues: { rate: 5000n } })
      return (
        <form onSubmit={form.handleSubmit((data) => submitted(data))}>
          <label htmlFor="rate">Rate</label>
          <Controller
            control={form.control}
            name="rate"
            render={({ field: f }) => (
              <MoneyInput id="rate" name={f.name} value={f.value} onChange={f.onChange} onBlur={f.onBlur} ref={f.ref} />
            )}
          />
          <button type="button" onClick={() => form.reset({ rate: 100n })}>
            Reset
          </button>
          <button type="submit">Save</button>
        </form>
      )
    }
    render(<Form />)
    expect(field().value).toBe("50.00")
    fireEvent.click(screen.getByRole("button", { name: "Reset" }))
    expect(field().value).toBe("1.00")
    type("₹2,500")
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    await vi.waitFor(() => expect(submitted).toHaveBeenCalledWith({ rate: 250000n }))
  })
})
