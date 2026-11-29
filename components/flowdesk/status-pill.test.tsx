import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { defineStatusMap, StatusPill } from "./status-pill"

afterEach(cleanup)

// A test table in the shape a module declares (DESIGN.md 1.5 invoice mapping).
const map = defineStatusMap({
  draft: { tone: "neutral", label: "Draft" },
  sent: { tone: "info", label: "Sent" },
  overdue: { tone: "bad", label: "Overdue" },
  paid: { tone: "good", label: "Paid" },
})

describe("StatusPill", () => {
  it.each([
    ["draft", "Draft", "bg-surface-2"],
    ["sent", "Sent", "bg-sky"],
    ["overdue", "Overdue", "bg-coral"],
    ["paid", "Paid", "bg-lime"],
  ] as const)("%s shows the label %s on %s", (state, label, fill) => {
    render(<StatusPill state={state} map={map} />)
    const pill = screen.getByText(label)
    expect(pill.className).toContain(fill)
    expect(pill.getAttribute("data-state")).toBe(state)
  })

  it("throws on a state that isn't in the table", () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    expect(() => render(<StatusPill state={"void" as "draft"} map={map} />)).toThrow(/no entry for state "void"/)
    vi.restoreAllMocks()
  })
})
