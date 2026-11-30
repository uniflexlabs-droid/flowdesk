import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { DateDisplay } from "./date-display"

afterEach(cleanup)

describe("DateDisplay", () => {
  it("shows a date string as that day in a <time> element", () => {
    render(<DateDisplay date="2026-11-09" mono />)
    const el = screen.getByText("09 Nov 2026")
    expect(el.tagName).toBe("TIME")
    expect(el.getAttribute("datetime")).toBe("2026-11-09")
    expect(el.className).toContain("num")
  })

  it("shows an instant as the day it was in the workspace time zone", () => {
    // 18:30 UTC on 12 Nov is 00:00 IST on 13 Nov.
    render(<DateDisplay date={new Date("2026-11-12T18:30:00Z")} />)
    expect(screen.getByText("13 Nov 2026").getAttribute("datetime")).toBe("2026-11-13")
  })

  it("shows date and time with withTime", () => {
    render(<DateDisplay date={new Date("2026-11-09T09:00:00Z")} withTime />)
    expect(screen.getByText("09 Nov 2026, 14:30").getAttribute("datetime")).toBe("2026-11-09T09:00:00.000Z")
  })
})
