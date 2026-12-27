import { APP_NAME } from "@/lib/brand"

// One-time messages passed through a redirect as ?notice=<key> and shown as a
// toast by app/auth/_components/auth-notice.tsx. Success unless NOTICE_TONES
// says otherwise.

export const NOTICES = {
  "email-confirmed": `Email confirmed. Welcome to ${APP_NAME}.`,
  "signed-in": "You're signed in",
  "password-updated": "Password updated",
  "signed-out": "Signed out",
  "workspace-ready": "Your workspace is ready",
  "email-changed": "Email updated",
  // U12e: the first of the two email-change links (double_confirm_changes).
  "email-change-half": "Link accepted. Open the link we sent to your other address too.",
  "google-linked": "Google linked",
  "google-mismatch": "That Google account uses a different email, so it wasn't linked.",
  "google-link-failed": "We couldn't link Google. Try again.",
  // PG-02 §4 row 3: a deep link the person can't open.
  "no-access": "You don't have access to that page",
} as const

export type NoticeKey = keyof typeof NOTICES
export type NoticeTone = "success" | "info"

const NOTICE_TONES: Partial<Record<NoticeKey, NoticeTone>> = {
  "no-access": "info",
  "email-change-half": "info",
  "google-mismatch": "info",
  "google-link-failed": "info",
}

export function noticeTone(key: NoticeKey): NoticeTone {
  return NOTICE_TONES[key] ?? "success"
}

export function isNoticeKey(value: unknown): value is NoticeKey {
  return typeof value === "string" && Object.hasOwn(NOTICES, value)
}

/** Adds ?notice=<key> to a same-origin path, keeping its query and hash. */
export function withNotice(path: string, notice: NoticeKey): string {
  const url = new URL(path, "http://flowdesk.invalid")
  url.searchParams.set("notice", notice)
  return `${url.pathname}${url.search}${url.hash}`
}
