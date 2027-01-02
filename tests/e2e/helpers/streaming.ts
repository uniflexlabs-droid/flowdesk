import { expect, test as base, type TestInfo } from "@playwright/test"

// Q-11 probe: how each streamed section of a page reached the screen.
//
// React streams a Suspense boundary's content as a hidden `<div id="S:n">` and
// an inline `$RC("B:n","S:n")` call. `$RC` queues it; `$RV` reveals the queue a
// frame or a throttle later (up to ~300 ms), moving the content into the
// placeholder `<template id="B:n">` and removing the hidden div. If React's
// client renders the boundary itself before that (an update reached it while
// its content was still pending), it deletes the placeholder: the page then
// holds a visible client copy and, until `$RV` runs, the hidden server copy.
// That is the duplicate Q-11 saw, and it logs nothing in production.
//
// The probe wraps React's inline `$RC`, `$RV` and `$RX` (a boundary the server
// gave up on) and reports every call to the test. A boundary whose placeholder
// is gone when its content arrives or is revealed was client-rendered. Each
// test gets the record (and the browser console) as an attachment, and fails
// if any boundary was client-rendered.

type StreamEvent = {
  /** Milliseconds since the document's navigation start. */
  t: number
  url: string
  kind: "queued" | "revealed" | "client-rendered" | "server-error"
  boundary: string
  /** Where client-rendered was seen: when the content arrived, or when its reveal ran. */
  at?: "arrival" | "reveal"
  /** Milliseconds between `$RC` queueing the boundary and `$RV` running. */
  waited?: number
  /** A short label for the content: its first test ID, heading or label. */
  content?: string
}

type ConsoleEntry = { type: string; text: string; url: string }

// Runs in the page before any of its scripts (serialized by Playwright).
function installProbe() {
  const w = window as unknown as Record<string, unknown> & {
    __q11Report?: (event: unknown) => void
  }
  const report = (event: Record<string, unknown>) => {
    const send = w.__q11Report
    if (send) void send({ ...event, t: Math.round(performance.now()), url: location.pathname })
  }
  const queuedAt = new Map<string, number>()

  // A label for a hidden segment, so the report names the section without text content.
  const describe = (segment: Element | null): string | undefined => {
    if (!segment) return undefined
    const marked = segment.querySelector("[data-testid], h1, h2, label, [aria-label]")
    if (!marked) return segment.firstElementChild?.tagName.toLowerCase()
    const testId = marked.getAttribute("data-testid")
    if (testId) return `testid:${testId}`
    const aria = marked.getAttribute("aria-label")
    if (aria) return `aria:${aria.slice(0, 40)}`
    return `${marked.tagName.toLowerCase()}:${(marked.textContent ?? "").trim().slice(0, 40)}`
  }

  const wrap = (name: string, make: (original: (...args: unknown[]) => unknown) => (...args: unknown[]) => unknown) => {
    let wrapped: unknown
    Object.defineProperty(window, name, {
      configurable: true,
      get: () => wrapped,
      set: (original: unknown) => {
        wrapped = typeof original === "function" ? make(original as (...args: unknown[]) => unknown) : original
      },
    })
  }

  // $RC(boundaryId, segmentId): content for a boundary has arrived.
  wrap("$RC", (original) => (boundaryId, segmentId) => {
    const segment = document.getElementById(String(segmentId))
    const placeholder = document.getElementById(String(boundaryId))
    if (segment) {
      if (placeholder) {
        queuedAt.set(String(boundaryId), performance.now())
        report({ kind: "queued", boundary: boundaryId, content: describe(segment) })
      } else {
        // React's script drops the segment: the client already rendered this boundary.
        report({ kind: "client-rendered", at: "arrival", boundary: boundaryId, content: describe(segment) })
      }
    }
    return original(boundaryId, segmentId)
  })

  // $RV(queue): reveals [placeholder, segment, placeholder, segment, …].
  wrap("$RV", (original) => (queue) => {
    const pairs = Array.isArray(queue) ? (queue as Element[]) : []
    for (let i = 0; i < pairs.length; i += 2) {
      const placeholder = pairs[i]
      const segment = pairs[i + 1] ?? null
      const boundary = placeholder?.id ?? "?"
      const since = queuedAt.get(boundary)
      const waited = since === undefined ? undefined : Math.round(performance.now() - since)
      report({
        kind: placeholder?.isConnected ? "revealed" : "client-rendered",
        at: placeholder?.isConnected ? undefined : "reveal",
        boundary,
        waited,
        content: describe(segment),
      })
    }
    return original(queue)
  })

  // $RX(boundaryId, digest, …): the server couldn't render it; the client will.
  wrap("$RX", (original) => (boundaryId, ...rest) => {
    report({ kind: "server-error", boundary: boundaryId })
    return original(boundaryId, ...rest)
  })
}

function summarize(events: StreamEvent[]): string {
  return events
    .map((e) =>
      [e.t, e.url, e.kind, e.boundary, e.at, e.waited === undefined ? undefined : `waited ${e.waited}ms`, e.content]
        .filter((part) => part !== undefined)
        .join(" "),
    )
    .join("\n")
}

async function attachReport(testInfo: TestInfo, events: StreamEvent[], consoleEntries: ConsoleEntry[]) {
  await testInfo.attach("streamed-boundaries", { body: summarize(events) || "(none)", contentType: "text/plain" })
  if (consoleEntries.length > 0) {
    const body = consoleEntries.map((c) => `[${c.type}] ${c.url} ${c.text}`).join("\n")
    await testInfo.attach("browser-console", { body, contentType: "text/plain" })
  }
}

/**
 * The annotation a test adds to excuse client-rendered boundaries on its 404
 * pages only. A studio page that answers with the 404 after the sidebar began
 * streaming makes Next replace the studio tree with the not-found page on the
 * client; the pending sidebar is dropped, not shown twice (founder, Q-11).
 * Events are still recorded and attached. Only pages that end on the 404
 * heading are excused; anything else in the test still fails it.
 */
export const NOT_FOUND_AFTER_STREAMING = {
  type: "stream-probe",
  description: "Next drops pending sections when a page answers with the 404 after streaming (Q-11)",
} as const

const NOT_FOUND_HEADING = "Page not found"

export const test = base.extend<{ streamProbe: void }>({
  streamProbe: [
    async ({ context }, use, testInfo) => {
      const events: StreamEvent[] = []
      const consoleEntries: ConsoleEntry[] = []
      await context.exposeBinding("__q11Report", (_source, event: StreamEvent) => {
        events.push(event)
      })
      await context.addInitScript(installProbe)
      // Pathnames whose page ended on the 404 heading.
      const notFoundPaths = new Set<string>()
      const notFoundChecks: Promise<unknown>[] = []
      const excusesNotFound = testInfo.annotations.some((a) => a.type === NOT_FOUND_AFTER_STREAMING.type)
      const watch = (page: import("@playwright/test").Page) => {
        if (excusesNotFound) {
          page.on("domcontentloaded", () => {
            const path = new URL(page.url()).pathname
            notFoundChecks.push(
              page
                .waitForFunction(
                  (heading) => [...document.querySelectorAll("h1")].some((h) => h.textContent?.trim() === heading),
                  NOT_FOUND_HEADING,
                  { timeout: 5000 },
                )
                .then(() => notFoundPaths.add(path))
                .catch(() => {}),
            )
          })
        }
        page.on("console", (message) => {
          if (message.type() === "error" || message.type() === "warning") {
            consoleEntries.push({ type: message.type(), text: message.text().slice(0, 2000), url: page.url() })
          }
        })
        page.on("pageerror", (error) => {
          consoleEntries.push({ type: "pageerror", text: String(error.stack ?? error).slice(0, 2000), url: page.url() })
        })
      }
      context.pages().forEach(watch)
      context.on("page", watch)

      await use()

      await attachReport(testInfo, events, consoleEntries)
      await Promise.allSettled(notFoundChecks)
      const clientRendered = events.filter((e) => e.kind === "client-rendered" && !notFoundPaths.has(e.url))
      const excused = events.filter((e) => e.kind === "client-rendered" && notFoundPaths.has(e.url))
      if (excused.length > 0) {
        await testInfo.attach("streamed-boundaries-excused-404", { body: summarize(excused), contentType: "text/plain" })
      }
      if (clientRendered.length > 0) {
        // One line per test in CI's log, so a run can be read without the report.
        console.log(`[q11] ${testInfo.project.name} › ${testInfo.title}\n${summarize(clientRendered)}`)
      }
      expect(
        clientRendered,
        "a streamed section was rendered by the client before React revealed the server's copy (Q-11)",
      ).toEqual([])
    },
    { auto: true },
  ],
})

export { expect }
