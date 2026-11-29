import { useState } from "react"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { SegmentedControl } from "./segmented-control"

afterEach(cleanup)

type View = "list" | "board" | "calendar"

const options = [
  { value: "list", label: "List" },
  { value: "board", label: "Board" },
  { value: "calendar", label: "Calendar" },
] as const

function Harness({ onChange, disabled }: { onChange?: (value: View) => void; disabled?: boolean }) {
  const [value, setValue] = useState<View>("list")
  return (
    <SegmentedControl<View>
      label="View"
      value={value}
      options={options}
      disabled={disabled}
      onChange={(next) => {
        setValue(next)
        onChange?.(next)
      }}
    />
  )
}

// Arrow-key movement needs real layout (Base UI composite navigation), so it is
// checked in a browser: tests/e2e/ui/segmented-control.spec.ts.
describe("SegmentedControl", () => {
  it("is a named radio group with the current option checked", () => {
    render(<Harness />)
    expect(screen.getByRole("radiogroup", { name: "View" })).toBeTruthy()
    expect(screen.getByRole("radio", { name: "List" }).getAttribute("aria-checked")).toBe("true")
    expect(screen.getByRole("radio", { name: "Board" }).getAttribute("aria-checked")).toBe("false")
  })

  it("changes value on click", () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    fireEvent.click(screen.getByRole("radio", { name: "Board" }))
    expect(onChange).toHaveBeenCalledWith("board")
    expect(screen.getByRole("radio", { name: "Board" }).getAttribute("aria-checked")).toBe("true")
  })

  it("ignores clicks when disabled", () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} disabled />)
    fireEvent.click(screen.getByRole("radio", { name: "Board" }))
    expect(onChange).not.toHaveBeenCalled()
  })
})
