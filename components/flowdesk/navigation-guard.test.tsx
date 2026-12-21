import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { UnsavedChangesGuard, guardedHref } from "./navigation-guard"

const push = vi.fn()
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }))

afterEach(() => {
  cleanup()
  push.mockReset()
})

function Page({ dirty }: { dirty: boolean }) {
  return (
    <>
      <UnsavedChangesGuard when={dirty} />
      {/* A plain anchor: the guard listens on the document, so Next's <Link> behaves the same. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a
        href="/w/acme/clients"
        onClick={(event) => {
          // jsdom can't navigate; stop it so the test only sees the guard.
          event.preventDefault()
        }}
      >
        Clients
      </a>
    </>
  )
}

describe("UnsavedChangesGuard", () => {
  it("stops a link while the form is dirty and asks first; Stay keeps the page", async () => {
    render(<Page dirty />)
    fireEvent.click(screen.getByRole("link", { name: "Clients" }))
    expect(await screen.findByRole("alertdialog")).toBeTruthy()
    expect(screen.getByText("Leave without saving?")).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: "Stay" }))
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull())
    expect(push).not.toHaveBeenCalled()
  })

  it("navigates to the link on Leave", async () => {
    render(<Page dirty />)
    fireEvent.click(screen.getByRole("link", { name: "Clients" }))
    fireEvent.click(await screen.findByRole("button", { name: "Leave" }))
    await waitFor(() => expect(push).toHaveBeenCalledWith("/w/acme/clients"))
  })

  it("lets links through when nothing changed", () => {
    render(<Page dirty={false} />)
    fireEvent.click(screen.getByRole("link", { name: "Clients" }))
    expect(screen.queryByRole("alertdialog")).toBeNull()
  })

  it("asks the browser before a reload only while dirty", () => {
    const { rerender } = render(<Page dirty />)
    const dirtyEvent = new Event("beforeunload", { cancelable: true })
    window.dispatchEvent(dirtyEvent)
    expect(dirtyEvent.defaultPrevented).toBe(true)

    rerender(<Page dirty={false} />)
    const cleanEvent = new Event("beforeunload", { cancelable: true })
    window.dispatchEvent(cleanEvent)
    expect(cleanEvent.defaultPrevented).toBe(false)
  })
})

describe("guardedHref", () => {
  const origin = "https://app.test"

  function clickOn(href: string, init: MouseEventInit = {}, attrs: Record<string, string> = {}) {
    const anchor = document.createElement("a")
    anchor.href = href
    for (const [name, value] of Object.entries(attrs)) anchor.setAttribute(name, value)
    const span = document.createElement("span")
    anchor.append(span)
    document.body.append(anchor)
    const event = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init })
    Object.defineProperty(event, "target", { value: span })
    return event
  }

  it("returns the same-site path a click would open", () => {
    expect(guardedHref(clickOn(`${origin}/w/acme/clients?x=1#top`), origin, "/w/acme/settings")).toBe(
      "/w/acme/clients?x=1#top",
    )
  })

  it("ignores other sites, new tabs, downloads and modifier clicks", () => {
    expect(guardedHref(clickOn("https://elsewhere.test/"), origin, "/")).toBeNull()
    expect(guardedHref(clickOn(`${origin}/a`, {}, { target: "_blank" }), origin, "/")).toBeNull()
    expect(guardedHref(clickOn(`${origin}/a`, {}, { download: "" }), origin, "/")).toBeNull()
    expect(guardedHref(clickOn(`${origin}/a`, { metaKey: true }), origin, "/")).toBeNull()
    expect(guardedHref(clickOn(`${origin}/a`, { button: 1 }), origin, "/")).toBeNull()
  })

  it("ignores a link to the page you're on, hash included", () => {
    expect(guardedHref(clickOn(`${origin}/w/acme/settings#logo`), origin, "/w/acme/settings")).toBeNull()
  })
})
