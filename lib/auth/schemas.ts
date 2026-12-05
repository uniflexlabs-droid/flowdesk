import { z } from "zod"

// Shared by react-hook-form (zodResolver) in the browser and re-parsed in every
// server action. Copy follows the state matrix in docs/prompts/01-auth-signin-signup.md.

export const MESSAGES = {
  emailRequired: "Enter your email",
  emailInvalid: "Enter a valid email, like name@company.in",
  emailTooLong: "Use an email of 254 characters or fewer",
  passwordRequired: "Enter your password",
  passwordWeak: "Use at least 8 characters with a letter and a number",
  passwordTooLong: "Use 72 characters or fewer",
  passwordsDiffer: "Passwords don't match",
  nameRequired: "Enter your name",
  nameLength: "Use 2 to 80 characters",
  workspaceRequired: "Enter a name for your workspace",
  workspaceLength: "Use 2 to 80 characters",
  kindRequired: "Choose business or freelancer",
  codeInvalid: "Enter the 6-digit code from the email",
} as const

/** Trimmed, lowercased, valid email of at most 254 characters. */
export const email = z
  .string({ error: MESSAGES.emailRequired })
  .trim()
  .toLowerCase()
  .min(1, { error: MESSAGES.emailRequired })
  .max(254, { error: MESSAGES.emailTooLong })
  .pipe(z.email({ error: MESSAGES.emailInvalid }))

/** Sign-in only checks presence: older passwords may predate the current rules. */
export const currentPassword = z
  .string({ error: MESSAGES.passwordRequired })
  .min(1, { error: MESSAGES.passwordRequired })
  .max(72, { error: MESSAGES.passwordTooLong })

/**
 * Sign-up and update: 8 to 72 characters with at least one letter and one number.
 * Matches the Supabase password settings, so the server never rejects what the
 * browser accepted. 72 is the bcrypt input limit.
 */
export const newPassword = z
  .string({ error: MESSAGES.passwordRequired })
  .min(1, { error: MESSAGES.passwordRequired })
  .min(8, { error: MESSAGES.passwordWeak })
  .max(72, { error: MESSAGES.passwordTooLong })
  .regex(/\p{L}/u, { error: MESSAGES.passwordWeak })
  .regex(/\p{N}/u, { error: MESSAGES.passwordWeak })

export const fullName = z
  .string({ error: MESSAGES.nameRequired })
  .trim()
  .min(1, { error: MESSAGES.nameRequired })
  .min(2, { error: MESSAGES.nameLength })
  .max(80, { error: MESSAGES.nameLength })

export const workspaceName = z
  .string({ error: MESSAGES.workspaceRequired })
  .trim()
  .min(1, { error: MESSAGES.workspaceRequired })
  .min(2, { error: MESSAGES.workspaceLength })
  .max(80, { error: MESSAGES.workspaceLength })

export const workspaceKind = z.enum(["business", "freelancer"], {
  error: MESSAGES.kindRequired,
})
export type WorkspaceKind = z.infer<typeof workspaceKind>

export const code = z
  .string({ error: MESSAGES.codeInvalid })
  .trim()
  .regex(/^\d{6}$/, { error: MESSAGES.codeInvalid })

/** Raw `next` value; always pass it through safeNext() before redirecting. */
export const next = z.string().max(2048).optional()

/** Cloudflare Turnstile token, present only when Turnstile is on. */
export const captchaToken = z.string().max(4096).optional()

// --- Form schemas ----------------------------------------------------------

export const signInSchema = z.object({ email, password: currentPassword, next })

/** Sign-up asks for the method only; name and workspace come on /onboarding (PG-01 §5). */
export const signUpSchema = z.object({ email, password: newPassword, next, captchaToken })

/** Magic link request and forgot password. */
export const emailOnlySchema = z.object({ email, next })

/** "Email me a sign-in link"; only the sign-up page may create an account. */
export const emailLinkSchema = emailOnlySchema.extend({ createUser: z.boolean().optional(), captchaToken })

export const verifyCodeSchema = z.object({ email, code, next })

export const updatePasswordSchema = z
  .object({
    password: newPassword,
    confirmPassword: z.string({ error: MESSAGES.passwordRequired }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    error: MESSAGES.passwordsDiffer,
    path: ["confirmPassword"],
  })

export const workspaceSchema = z.object({ kind: workspaceKind, workspaceName })

export const resendReason = z.enum(["signup", "link", "reset"])
export type ResendReason = z.infer<typeof resendReason>
export const resendSchema = z.object({ email, reason: resendReason, next })

export type SignInInput = z.input<typeof signInSchema>
export type SignInOutput = z.output<typeof signInSchema>
export type SignUpInput = z.input<typeof signUpSchema>
export type SignUpOutput = z.output<typeof signUpSchema>
export type EmailOnlyInput = z.input<typeof emailOnlySchema>
export type VerifyCodeInput = z.input<typeof verifyCodeSchema>
export type UpdatePasswordInput = z.input<typeof updatePasswordSchema>
export type WorkspaceInput = z.input<typeof workspaceSchema>

/** Flattens Zod issues into { field: firstMessage } for ActionResult.fieldErrors. */
export function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form"
    out[key] ??= issue.message
  }
  return out
}
