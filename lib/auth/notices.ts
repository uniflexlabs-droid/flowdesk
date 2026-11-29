import { APP_NAME } from "@/lib/brand"

// One-time success messages passed through a redirect as ?notice=<key> and shown
// as a toast by app/auth/_components/auth-notice.tsx.

export const NOTICES = {
  "email-confirmed": `Email confirmed. Welcome to ${APP_NAME}.`,
  "signed-in": "You're signed in",
  "password-updated": "Password updated",
  "signed-out": "Signed out",
  "workspace-ready": "Your workspace is ready",
  "email-changed": "Email updated",
} as const

export type NoticeKey = keyof typeof NOTICES

export function isNoticeKey(value: unknown): value is NoticeKey {
  return typeof value === "string" && Object.hasOwn(NOTICES, value)
}

/** Adds ?notice=<key> to a same-origin path, keeping its query and hash. */
export function withNotice(path: string, notice: NoticeKey): string {
  const url = new URL(path, "http://flowdesk.invalid")
  url.searchParams.set("notice", notice)
  return `${url.pathname}${url.search}${url.hash}`
}
