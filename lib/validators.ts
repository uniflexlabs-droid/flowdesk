import { z } from "zod"

// Indian formats (mvp-plan §2.8): GSTIN, PAN, IFSC, UPI ID, PIN code, mobile.
// Each has a pure check, a normaliser where the stored form differs from what
// people type, and a Zod schema for module schemas.ts files.

// --- GSTIN -----------------------------------------------------------------

const GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"

/**
 * GST state and UT codes: 01–38, plus 97 (Other Territory). 25 (Daman and Diu,
 * merged into 26 in 2020) stays valid for GSTINs issued before the merger.
 */
export const GST_STATE_CODES: ReadonlySet<string> = new Set([
  ...Array.from({ length: 38 }, (_, i) => String(i + 1).padStart(2, "0")),
  "97",
])

// 4th PAN character: the holder's type (P person, C company, H HUF, F firm,
// A AOP, T trust, B BOI, L local authority, J artificial juridical person, G government).
const PAN_RE = /^[A-Z]{3}[ABCFGHJLPT][A-Z]\d{4}[A-Z]$/
const GSTIN_RE = /^\d{2}[A-Z]{3}[ABCFGHJLPT][A-Z]\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

/** The check character for the first 14 characters of a GSTIN (mod-36). */
export function gstinCheckChar(first14: string): string {
  let sum = 0
  for (let i = 0; i < 14; i++) {
    const value = GSTIN_CHARS.indexOf(first14.charAt(i))
    if (value < 0) throw new RangeError("gstinCheckChar: invalid character")
    const product = value * (i % 2 === 0 ? 1 : 2)
    sum += Math.floor(product / 36) + (product % 36)
  }
  return GSTIN_CHARS.charAt((36 - (sum % 36)) % 36)
}

export const normalizeCode = (value: string) => value.replace(/\s+/g, "").toUpperCase()

export function isValidGstin(value: string): boolean {
  const gstin = normalizeCode(value)
  return GSTIN_RE.test(gstin) && GST_STATE_CODES.has(gstin.slice(0, 2)) && gstinCheckChar(gstin.slice(0, 14)) === gstin[14]
}

/** Two-digit state code of a valid GSTIN ("27" for Maharashtra). */
export function gstinStateCode(gstin: string): string {
  return normalizeCode(gstin).slice(0, 2)
}

/** True when the PAN embedded in a GSTIN is the given PAN. */
export function gstinMatchesPan(gstin: string, pan: string): boolean {
  return normalizeCode(gstin).slice(2, 12) === normalizeCode(pan)
}

// --- PAN, IFSC ---------------------------------------------------------------

export function isValidPan(value: string): boolean {
  return PAN_RE.test(normalizeCode(value))
}

// 4 letters (bank), 0, then 6 letters or digits (branch).
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/

export function isValidIfsc(value: string): boolean {
  return IFSC_RE.test(normalizeCode(value))
}

// --- UPI ID ------------------------------------------------------------------

// name@handle: the handle is the payment app or bank (okaxis, ybl, paytm …).
const UPI_RE = /^[a-z0-9][a-z0-9._-]{1,255}@[a-z][a-z0-9]{1,63}$/

export const normalizeUpi = (value: string) => value.trim().toLowerCase()

export function isValidUpi(value: string): boolean {
  return UPI_RE.test(normalizeUpi(value))
}

// --- PIN code ----------------------------------------------------------------

const PIN_RE = /^[1-9]\d{5}$/

export function isValidPin(value: string): boolean {
  return PIN_RE.test(value.replace(/\s+/g, ""))
}

// --- Mobile ------------------------------------------------------------------

/**
 * "+91 98765 43210", "098765-43210", "9876543210" → "+919876543210".
 * Null when it isn't an Indian mobile number (10 digits starting 6–9).
 */
export function normalizeIndianMobile(value: string): string | null {
  const compact = value.replace(/[\s()-]/g, "")
  const match = /^(?:\+91|91|0)?([6-9]\d{9})$/.exec(compact)
  return match ? `+91${match[1]}` : null
}

export function isValidIndianMobile(value: string): boolean {
  return normalizeIndianMobile(value) !== null
}

// --- Zod schemas -------------------------------------------------------------

export const gstinSchema = z
  .string()
  .transform(normalizeCode)
  .refine(isValidGstin, { message: "Enter a valid GSTIN, like 27AAPFU0939F1ZV" })

export const panSchema = z
  .string()
  .transform(normalizeCode)
  .refine(isValidPan, { message: "Enter a valid PAN, like AAPFU0939F" })

export const ifscSchema = z
  .string()
  .transform(normalizeCode)
  .refine(isValidIfsc, { message: "Enter a valid IFSC, like HDFC0001234" })

export const upiSchema = z
  .string()
  .transform(normalizeUpi)
  .refine(isValidUpi, { message: "Enter a valid UPI ID, like studio@okaxis" })

export const pinSchema = z
  .string()
  .transform((value) => value.replace(/\s+/g, ""))
  .refine(isValidPin, { message: "Enter a 6-digit PIN code" })

export const indianMobileSchema = z.string().transform((value, ctx) => {
  const normalized = normalizeIndianMobile(value)
  if (!normalized) {
    ctx.addIssue({ code: "custom", message: "Enter a 10-digit mobile number" })
    return z.NEVER
  }
  return normalized
})
