import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { Badge, type BadgeTone } from "./badge"

afterEach(cleanup)

// DESIGN.md 1.5: each tone's fill. DS-02: the label is always rendered as text.
const fills: Record<BadgeTone, string> = {
  neutral: "bg-surface-2",
  info: "bg-sky",
  good: "bg-lime",
  warn: "bg-amber",
  bad: "bg-coral",
  accent: "bg-lilac",
  ink: "bg-ink",
}

describe("Badge", () => {
  it.each(Object.entries(fills) as [BadgeTone, string][])("tone %s shows its label on %s", (tone, fill) => {
    render(<Badge tone={tone}>Overdue</Badge>)
    const badge = screen.getByText("Overdue")
    expect(badge.className).toContain(fill)
  })

  it("defaults to neutral", () => {
    render(<Badge>Draft</Badge>)
    expect(screen.getByText("Draft").className).toContain("bg-surface-2")
  })
})
