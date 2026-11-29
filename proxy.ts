import type { NextRequest } from "next/server"

import { updateSession } from "@/lib/middleware"

// Refreshes the Supabase session on every page request and applies the
// optimistic route rules in lib/middleware.ts. This is not the security
// boundary: pages, route handlers and server actions re-check with getClaims().
export async function proxy(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  matcher: [
    // Everything except Next internals, the favicon and image files.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)",
  ],
}
