import { act, cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { ShellProvider, ShellRequestId, useShell, useShellRequestId } from "./shell-context"

afterEach(cleanup)

function RequestIdReader() {
  return <p data-testid="request-id">{useShellRequestId() ?? "none"}</p>
}

function ShellReader({ onRender }: { onRender: () => void }) {
  useShell()
  onRender()
  return null
}

describe("shell context", () => {
  it("hands the request ID to the error page's hook", () => {
    render(
      <ShellProvider>
        <ShellRequestId id="req-1" />
        <RequestIdReader />
      </ShellProvider>,
    )
    expect(screen.getByTestId("request-id").textContent).toBe("req-1")
  })

  // Q-11: a context change while a page streams makes React render pending
  // boundaries on the client. Handing over the request ID must not change it.
  it("doesn't re-render context readers when the request ID arrives", () => {
    const onRender = vi.fn()
    const { rerender } = render(
      <ShellProvider>
        <ShellReader onRender={onRender} />
      </ShellProvider>,
    )
    const before = onRender.mock.calls.length
    act(() => {
      rerender(
        <ShellProvider>
          <ShellReader onRender={onRender} />
          <ShellRequestId id="req-2" />
        </ShellProvider>,
      )
    })
    // The rerender itself renders the reader once; the request ID adds nothing.
    expect(onRender.mock.calls.length - before).toBe(1)
  })

  it("knows no request ID outside the shell", () => {
    render(<RequestIdReader />)
    expect(screen.getByTestId("request-id").textContent).toBe("none")
  })
})
