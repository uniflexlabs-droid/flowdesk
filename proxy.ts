import type { NextRequest } from "next/server"

import { PATH_HEADER } from "@/lib/auth/handle-path"
import { updateSession } from "@/lib/middleware"
import { REQUEST_ID_HEADER, resolveRequestId } from "@/lib/request-id"

// Refreshes the Supabase session on every page request and applies the
// optimistic route rules in lib/middleware.ts. This is not the security
// boundary: pages, route handlers and server actions re-check with getClaims().
//
// It also gives every request an ID (mvp-plan §2.10). The ID is set on the
// request before updateSession runs, so the request headers forwarded by
// NextResponse.next({ request }) carry it to pages and actions
// (lib/request-id.server.ts), and it is echoed on the response.
export async function proxy(request: NextRequest) {
  const requestId = resolveRequestId(request.headers.get(REQUEST_ID_HEADER))
  request.headers.set(REQUEST_ID_HEADER, requestId)
  // The path and query, so a guard that finds an old workspace handle can
  // send the visitor to the same page under the new one (U12-AC-02). Always
  // overwritten: a value sent by the browser is never trusted.
  request.headers.set(PATH_HEADER, request.nextUrl.pathname + request.nextUrl.search)

  const response = await updateSession(request)
  response.headers.set(REQUEST_ID_HEADER, requestId)
  return response
}

export const config = {
  matcher: [
    // Everything except Next internals, the favicon, image files and the Inngest
    // route (called by Inngest with signed requests, never with a session; U05).
    "/((?!_next/static|_next/image|favicon.ico|api/inngest(?:/|$)|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)",
  ],
}
