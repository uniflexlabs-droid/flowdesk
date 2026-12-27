// Settings › Account (mvp-plan U12, U12e): a person's own name, photo, email
// and ways to sign in. Account settings are the user's own (ST-01).

/** Photo types the `avatars` bucket takes (u12_account). No SVG: it can carry script. */
export const AVATAR_TYPES = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
} as const
export type AvatarType = keyof typeof AVATAR_TYPES

export const AVATAR_MAX_BYTES = 1024 * 1024

export const AVATARS_BUCKET = "avatars"

/** A photo path in the person's own folder: `<user_id>/<file>.<ext>`, as the database checks. */
export function isOwnAvatarPath(path: string, userId: string): boolean {
  return new RegExp(`^${userId}/[A-Za-z0-9_-]{1,64}\\.(png|jpg|webp)$`).test(path)
}

/**
 * The ways a person can sign in, as the Account page shows them. An email link
 * or code always works. Whether a password is set can't be told: Auth stores a
 * random one for accounts made with an email link, so the page always offers a
 * change (with the current password) and a reset link (U12e).
 */
export type SignInMethods = {
  /** The linked Google account's email, or null when Google isn't linked. */
  googleEmail: string | null
  /** The Google identity's ID, for unlinking. */
  googleIdentityId: string | null
  /** How many identities the account has: Auth refuses to unlink the last one. */
  identityCount: number
}

type IdentityLike = { provider: string; identity_id?: string; identity_data?: Record<string, unknown> | null }

export function signInMethodsFrom(identities: readonly IdentityLike[]): SignInMethods {
  const google = identities.find((identity) => identity.provider === "google")
  const email = google?.identity_data?.email
  return {
    googleEmail: typeof email === "string" ? email : null,
    googleIdentityId: google?.identity_id ?? null,
    identityCount: identities.length,
  }
}

/**
 * One email is one account (PG-01 §3): Google is linked only when its email is
 * the account's own. Compared without case, as Auth stores emails lowercased.
 */
export function googleEmailMatches(accountEmail: string | null | undefined, googleEmail: string | null): boolean {
  if (!accountEmail || !googleEmail) return false
  return accountEmail.trim().toLowerCase() === googleEmail.trim().toLowerCase()
}

/** Up to two initials for an avatar without a photo: "Asha Rao" → "AR"; the email's first letter otherwise. */
export function initials(fullName: string | null | undefined, email?: string | null): string {
  const words = (fullName ?? "").trim().split(/\s+/).filter(Boolean)
  const first = words[0]?.[0]
  const last = words.length > 1 ? words[words.length - 1]?.[0] : undefined
  if (first) return `${first}${last ?? ""}`.toUpperCase()
  return (email?.trim()[0] ?? "?").toUpperCase()
}
