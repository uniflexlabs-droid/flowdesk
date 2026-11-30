import "server-only"

import { headers } from "next/headers"

import { REQUEST_ID_HEADER, resolveRequestId } from "@/lib/request-id"

/** The current request's ID, as set by proxy.ts. Falls back to a fresh one. */
export async function getRequestId(): Promise<string> {
  const all = await headers()
  return resolveRequestId(all.get(REQUEST_ID_HEADER))
}
