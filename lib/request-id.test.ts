import { describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

import { REQUEST_ID_HEADER, isValidRequestId, newRequestId, resolveRequestId } from "@/lib/request-id"

// The proxy hands the request to updateSession, which needs Supabase; stub it
// with what it does to headers: forward the request headers, keep cookies.
vi.mock("@/lib/middleware", async () => {
  const { NextResponse } = await import("next/server")
  return {
    updateSession: vi.fn(async (request: NextRequest) => {
      const response = NextResponse.next({ request })
      response.headers.set("x-seen-request-id", request.headers.get(REQUEST_ID_HEADER) ?? "")
      return response
    }),
  }
})

const { proxy } = await import("@/proxy")

describe("request IDs", () => {
  it("creates UUIDs", () => {
    const id = newRequestId()
    expect(id).toMatch(/^[0-9a-f-]{36}$/)
    expect(newRequestId()).not.toBe(id)
    expect(isValidRequestId(id)).toBe(true)
  })

  it("keeps a valid incoming ID", () => {
    expect(resolveRequestId("lb-req_12345678")).toBe("lb-req_12345678")
  })

  it.each([null, undefined, "", "short", "has spaces in it", "inject\n{\"level\":\"x\"}", "x".repeat(65)])(
    "replaces the incoming value %j",
    (incoming) => {
      const id = resolveRequestId(incoming)
      expect(id).not.toBe(incoming)
      expect(isValidRequestId(id)).toBe(true)
    },
  )
})

describe("proxy", () => {
  it("sets an ID on the forwarded request and on the response", async () => {
    const response = await proxy(new NextRequest("http://localhost/w/acme/dashboard"))
    const id = response.headers.get(REQUEST_ID_HEADER)
    expect(isValidRequestId(id)).toBe(true)
    // The page saw the same ID the browser gets back.
    expect(response.headers.get("x-seen-request-id")).toBe(id)
  })

  it("keeps a valid incoming ID and replaces an unsafe one", async () => {
    const kept = await proxy(
      new NextRequest("http://localhost/", { headers: { [REQUEST_ID_HEADER]: "edge-abc-12345678" } }),
    )
    expect(kept.headers.get(REQUEST_ID_HEADER)).toBe("edge-abc-12345678")

    const replaced = await proxy(new NextRequest("http://localhost/", { headers: { [REQUEST_ID_HEADER]: "bad id" } }))
    expect(replaced.headers.get(REQUEST_ID_HEADER)).not.toBe("bad id")
  })
})
