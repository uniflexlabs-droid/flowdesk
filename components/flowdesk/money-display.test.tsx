import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { MoneyDisplay } from "./money-display"

afterEach(cleanup)

describe("MoneyDisplay", () => {
  it("shows paise as rupees with Indian grouping, in mono", () => {
    render(<MoneyDisplay paise={12345650n} />)
    expect(screen.getByText("₹1,23,456.50").className).toContain("num")
  })

  it("shows negatives and, when signed, a plus on positives", () => {
    render(
      <>
        <MoneyDisplay paise={-123405n} />
        <MoneyDisplay paise={500n} signed />
      </>
    )
    expect(screen.getByText("-₹1,234.05")).toBeTruthy()
    expect(screen.getByText("+₹5.00")).toBeTruthy()
  })

  it("uses the bad tone for overdue amounts", () => {
    render(<MoneyDisplay paise={100n} tone="bad" />)
    expect(screen.getByText("₹1.00").className).toContain("text-bad-ink")
  })
})
