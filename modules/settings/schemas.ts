import { z } from "zod"

import { WORKSPACE_NAME_MAX, WORKSPACE_NAME_MIN } from "@/modules/identity"
import {
  gstinMatchesPan,
  gstinSchema,
  gstinStateCode,
  ifscSchema,
  panSchema,
  pinSchema,
  upiSchema,
} from "@/lib/validators"

import { BRAND_COLORS, LOGO_MAX_BYTES, LOGO_TYPES, type LogoType } from "./domain/branding"
import { ADDRESS_LINE_MAX, CITY_MAX, GST_RATES_BP, LEGAL_NAME_MAX } from "./domain/business"
import {
  DOCUMENT_SERIES,
  INVOICE_FOOTER_MAX,
  PAYMENT_TERMS_MAX_DAYS,
  PREFIX_MAX,
  PREFIX_RE,
  SCHEDULE_LABEL_MAX,
  SCHEDULE_MAX_ITEMS,
  SCHEDULE_TOTAL_BP,
  SCHEDULE_TRIGGERS,
  TERMS_MAX,
  duplicatePrefixes,
  normalizePrefix,
  scheduleTotalBp,
  type DocumentSeriesKey,
} from "./domain/documents"
import { ACCOUNT_NUMBER_RE, BANK_TEXT_MAX, PAYEE_NAME_MAX, normalizeAccountNumber } from "./domain/payments"
import { stateByCode } from "./domain/states"
import { TIME_RE, WEEKDAYS, normalizeWorkingDays, startsBeforeEnds, type Weekday } from "./domain/working-hours"

// Settings sections (mvp-plan U12): Workspace, Business and tax, and from
// U12c Payments, Documents and Client portal. The same
// schemas drive the forms (U12b) and the use cases (§2.8). Unknown keys
// (workspaceId, role) are dropped, so they never reach the database. The
// database repeats every rule as a check (u12_workspace_settings).

export const SETTINGS_MESSAGES = {
  workspaceName: `Use ${WORKSPACE_NAME_MIN} to ${WORKSPACE_NAME_MAX} characters`,
  timeZone: "Pick a time zone from the list",
  workingDays: "Pick at least one working day",
  time: "Enter a time like 10:00",
  endsAfterStarts: "End time must be after the start time",
  handle: "Use 3 to 40 lowercase letters, numbers and single hyphens",
  legalName: `Use ${LEGAL_NAME_MAX} characters or fewer`,
  addressLine: `Use ${ADDRESS_LINE_MAX} characters or fewer`,
  city: `Use ${CITY_MAX} characters or fewer`,
  state: "Pick your state",
  gstinRequired: "Enter your GSTIN, or turn off GST registration",
  panMismatch: "This PAN doesn't match the one in your GSTIN",
  sac: "Enter a 6-digit SAC code starting with 99",
  gstRate: "Pick one of the GST rates",
  brandColor: "Pick one of the colours",
  logoType: "Upload a PNG, JPG or WebP image",
  logoSize: "Upload an image up to 2 MB",
} as const

/** ST-02, U12-AC-01: names the state the GSTIN belongs to. */
export function gstinStateMessage(gstin: string): string {
  const state = stateByCode(gstinStateCode(gstin))
  return state
    ? `This GSTIN is for ${state.name}. Pick that state or check the number.`
    : "This GSTIN's state code doesn't match your state. Check the number."
}

/** Blank → null; otherwise trimmed and checked by `schema`. */
function optionalText(max: number, message: string) {
  return z
    .string()
    .trim()
    .max(max, { error: message })
    .transform((value) => (value === "" ? null : value))
    .nullish()
    .transform((value) => value ?? null)
}

function optionalCode<T extends z.ZodType<string, string>>(schema: T) {
  return z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : value))
    .pipe(schema.nullable())
    .nullish()
    .transform((value) => value ?? null)
}

// --- Workspace -----------------------------------------------------------------

export function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-IN", { timeZone: value })
    return true
  } catch {
    return false
  }
}

export const workspaceSchema = z
  .object({
    name: z
      .string({ error: SETTINGS_MESSAGES.workspaceName })
      .trim()
      .min(WORKSPACE_NAME_MIN, { error: SETTINGS_MESSAGES.workspaceName })
      .max(WORKSPACE_NAME_MAX, { error: SETTINGS_MESSAGES.workspaceName }),
    timeZone: z
      .string({ error: SETTINGS_MESSAGES.timeZone })
      .min(1, { error: SETTINGS_MESSAGES.timeZone })
      .max(64, { error: SETTINGS_MESSAGES.timeZone })
      .refine(isTimeZone, { error: SETTINGS_MESSAGES.timeZone }),
    workingDays: z
      .array(z.number().int(), { error: SETTINGS_MESSAGES.workingDays })
      .transform((days) => normalizeWorkingDays(days))
      .refine((days) => days.length > 0, { error: SETTINGS_MESSAGES.workingDays }),
    workStartsAt: z.string().regex(TIME_RE, { error: SETTINGS_MESSAGES.time }),
    workEndsAt: z.string().regex(TIME_RE, { error: SETTINGS_MESSAGES.time }),
  })
  .refine((value) => startsBeforeEnds(value.workStartsAt, value.workEndsAt), {
    path: ["workEndsAt"],
    error: SETTINGS_MESSAGES.endsAfterStarts,
  })

export type WorkspaceInput = z.input<typeof workspaceSchema>
export type WorkspaceSettings = z.output<typeof workspaceSchema>

export { WEEKDAYS, type Weekday }

// --- Handle ----------------------------------------------------------------------

export const HANDLE_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/

export const handleSchema = z.object({
  handle: z
    .string({ error: SETTINGS_MESSAGES.handle })
    .trim()
    .toLowerCase()
    .min(3, { error: SETTINGS_MESSAGES.handle })
    .max(40, { error: SETTINGS_MESSAGES.handle })
    .regex(HANDLE_RE, { error: SETTINGS_MESSAGES.handle }),
})

export type HandleInput = z.infer<typeof handleSchema>

// --- Business and tax ------------------------------------------------------------

const stateCodeSchema = z
  .string()
  .refine((code) => stateByCode(code)?.selectable === true, { error: SETTINGS_MESSAGES.state })

export const businessSchema = z
  .object({
    legalName: optionalText(LEGAL_NAME_MAX, SETTINGS_MESSAGES.legalName),
    addressLine1: optionalText(ADDRESS_LINE_MAX, SETTINGS_MESSAGES.addressLine),
    addressLine2: optionalText(ADDRESS_LINE_MAX, SETTINGS_MESSAGES.addressLine),
    city: optionalText(CITY_MAX, SETTINGS_MESSAGES.city),
    stateCode: optionalCode(stateCodeSchema),
    pinCode: optionalCode(pinSchema),
    gstRegistered: z.boolean(),
    gstin: optionalCode(gstinSchema),
    pan: optionalCode(panSchema),
    defaultSacCode: optionalCode(z.string().regex(/^99\d{4}$/, { error: SETTINGS_MESSAGES.sac })),
    defaultGstRateBp: z
      .number({ error: SETTINGS_MESSAGES.gstRate })
      .refine((bp) => (GST_RATES_BP as readonly number[]).includes(bp), { error: SETTINGS_MESSAGES.gstRate }),
  })
  // Not registered: any GSTIN typed earlier is dropped, as the database requires.
  .transform((value) => (value.gstRegistered ? value : { ...value, gstin: null }))
  .superRefine((value, ctx) => {
    if (!value.gstRegistered) return
    if (!value.gstin) {
      ctx.addIssue({ code: "custom", path: ["gstin"], message: SETTINGS_MESSAGES.gstinRequired })
      return
    }
    if (!value.stateCode) {
      ctx.addIssue({ code: "custom", path: ["stateCode"], message: SETTINGS_MESSAGES.state })
    } else if (gstinStateCode(value.gstin) !== value.stateCode) {
      ctx.addIssue({ code: "custom", path: ["gstin"], message: gstinStateMessage(value.gstin) })
    }
    if (value.pan && !gstinMatchesPan(value.gstin, value.pan)) {
      ctx.addIssue({ code: "custom", path: ["pan"], message: SETTINGS_MESSAGES.panMismatch })
    }
  })

export type BusinessInput = z.input<typeof businessSchema>
export type BusinessSettings = z.output<typeof businessSchema>

// --- Branding --------------------------------------------------------------------

export const brandColorSchema = z.object({
  brandColor: z.enum(BRAND_COLORS, { error: SETTINGS_MESSAGES.brandColor }).nullable(),
})

export type BrandColorInput = z.infer<typeof brandColorSchema>

export const logoUploadSchema = z.object({
  contentType: z.enum(Object.keys(LOGO_TYPES) as [LogoType, ...LogoType[]], { error: SETTINGS_MESSAGES.logoType }),
  size: z
    .number()
    .int()
    .min(1, { error: SETTINGS_MESSAGES.logoSize })
    .max(LOGO_MAX_BYTES, { error: SETTINGS_MESSAGES.logoSize }),
})

export type LogoUploadInput = z.infer<typeof logoUploadSchema>

export const saveLogoSchema = z.object({
  path: z.string().min(1).max(200),
})

export type SaveLogoInput = z.infer<typeof saveLogoSchema>

// --- Payments (U12c) -------------------------------------------------------------

export const PAYMENT_MESSAGES = {
  payeeName: `Use ${PAYEE_NAME_MAX} characters or fewer`,
  payeeRequired: "Enter the name clients see when they pay",
  upiRequired: "Enter your UPI ID, or clear the payee name",
  accountName: `Use ${BANK_TEXT_MAX} characters or fewer`,
  accountNameRequired: "Enter the account holder's name",
  accountNumber: "Enter an account number of 9 to 18 digits",
  accountNumberRequired: "Enter the account number",
  accountNumberConfirm: "The account numbers don't match",
  ifscRequired: "Enter the IFSC",
  bankName: `Use ${BANK_TEXT_MAX} characters or fewer`,
  bankNameRequired: "Enter the bank's name",
} as const

const accountNumberSchema = z
  .string()
  .transform(normalizeAccountNumber)
  .refine((value) => ACCOUNT_NUMBER_RE.test(value), { error: PAYMENT_MESSAGES.accountNumber })

/**
 * Settings › Payments. A blank account number keeps the saved one (the
 * browser only ever has its last four digits); the use case asks for one when
 * none is saved. Clearing every bank field removes the bank account.
 */
export const paymentDetailsSchema = z
  .object({
    upiId: optionalCode(upiSchema),
    upiPayeeName: optionalText(PAYEE_NAME_MAX, PAYMENT_MESSAGES.payeeName),
    bankAccountName: optionalText(BANK_TEXT_MAX, PAYMENT_MESSAGES.accountName),
    bankAccountNumber: optionalCode(accountNumberSchema),
    bankAccountNumberConfirm: optionalCode(z.string().transform(normalizeAccountNumber)),
    bankIfsc: optionalCode(ifscSchema),
    bankName: optionalText(BANK_TEXT_MAX, PAYMENT_MESSAGES.bankName),
    bankBranch: optionalText(BANK_TEXT_MAX, PAYMENT_MESSAGES.bankName),
    showUpiOnInvoices: z.boolean(),
    showBankOnInvoices: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (value.upiId && !value.upiPayeeName) {
      ctx.addIssue({ code: "custom", path: ["upiPayeeName"], message: PAYMENT_MESSAGES.payeeRequired })
    }
    if (!value.upiId && value.upiPayeeName) {
      ctx.addIssue({ code: "custom", path: ["upiId"], message: PAYMENT_MESSAGES.upiRequired })
    }
    if (value.bankAccountNumber && value.bankAccountNumber !== value.bankAccountNumberConfirm) {
      ctx.addIssue({ code: "custom", path: ["bankAccountNumberConfirm"], message: PAYMENT_MESSAGES.accountNumberConfirm })
    }
    if (hasBankAccount(value)) {
      if (!value.bankAccountName) {
        ctx.addIssue({ code: "custom", path: ["bankAccountName"], message: PAYMENT_MESSAGES.accountNameRequired })
      }
      if (!value.bankIfsc) ctx.addIssue({ code: "custom", path: ["bankIfsc"], message: PAYMENT_MESSAGES.ifscRequired })
      if (!value.bankName) ctx.addIssue({ code: "custom", path: ["bankName"], message: PAYMENT_MESSAGES.bankNameRequired })
    }
  })

export type PaymentDetailsInput = z.input<typeof paymentDetailsSchema>
export type PaymentDetailsSettings = z.output<typeof paymentDetailsSchema>

/** Any bank field filled: the studio is keeping (or adding) a bank account. */
export function hasBankAccount(value: {
  bankAccountName: string | null
  bankAccountNumber: string | null
  bankIfsc: string | null
  bankName: string | null
  bankBranch: string | null
}): boolean {
  return [value.bankAccountName, value.bankAccountNumber, value.bankIfsc, value.bankName, value.bankBranch].some(
    (field) => field !== null,
  )
}

// --- Documents (U12c) ------------------------------------------------------------

export const DOCUMENT_MESSAGES = {
  prefix: `Use 1 to ${PREFIX_MAX} capital letters or digits`,
  prefixTaken: "Another series uses this prefix",
  paymentTerms: `Enter 0 to ${PAYMENT_TERMS_MAX_DAYS} days`,
  scheduleLabel: `Use 1 to ${SCHEDULE_LABEL_MAX} characters`,
  schedulePercent: "Enter a percentage above 0, up to 2 decimals",
  scheduleTotal: "The schedule must add up to 100%",
  scheduleItems: `Use 1 to ${SCHEDULE_MAX_ITEMS} payments`,
  terms: `Use ${TERMS_MAX.toLocaleString("en-IN")} characters or fewer`,
  footer: `Use ${INVOICE_FOOTER_MAX} characters or fewer`,
} as const

const prefixSchema = z
  .string({ error: DOCUMENT_MESSAGES.prefix })
  .transform(normalizePrefix)
  .refine((value) => PREFIX_RE.test(value), { error: DOCUMENT_MESSAGES.prefix })

const scheduleItemSchema = z.object({
  label: z
    .string({ error: DOCUMENT_MESSAGES.scheduleLabel })
    .trim()
    .min(1, { error: DOCUMENT_MESSAGES.scheduleLabel })
    .max(SCHEDULE_LABEL_MAX, { error: DOCUMENT_MESSAGES.scheduleLabel }),
  // Whole basis points: 2 decimals of a percent.
  percentBp: z
    .number({ error: DOCUMENT_MESSAGES.schedulePercent })
    .int({ error: DOCUMENT_MESSAGES.schedulePercent })
    .min(1, { error: DOCUMENT_MESSAGES.schedulePercent })
    .max(SCHEDULE_TOTAL_BP, { error: DOCUMENT_MESSAGES.schedulePercent }),
  trigger: z.enum(SCHEDULE_TRIGGERS),
})

/**
 * Settings › Documents. ST-03: these are defaults for documents issued from
 * now on; issued documents keep what they were issued with.
 */
export const documentDefaultsSchema = z
  .object({
    prefixes: z.object(
      Object.fromEntries(DOCUMENT_SERIES.map((series) => [series.key, prefixSchema])) as Record<
        DocumentSeriesKey,
        typeof prefixSchema
      >,
    ),
    paymentTermsDays: z.coerce
      .number({ error: DOCUMENT_MESSAGES.paymentTerms })
      .int({ error: DOCUMENT_MESSAGES.paymentTerms })
      .min(0, { error: DOCUMENT_MESSAGES.paymentTerms })
      .max(PAYMENT_TERMS_MAX_DAYS, { error: DOCUMENT_MESSAGES.paymentTerms }),
    paymentSchedule: z
      .array(scheduleItemSchema)
      .min(1, { error: DOCUMENT_MESSAGES.scheduleItems })
      .max(SCHEDULE_MAX_ITEMS, { error: DOCUMENT_MESSAGES.scheduleItems })
      .refine((items) => scheduleTotalBp(items) === SCHEDULE_TOTAL_BP, { error: DOCUMENT_MESSAGES.scheduleTotal }),
    defaultTerms: optionalText(TERMS_MAX, DOCUMENT_MESSAGES.terms),
    invoiceFooter: optionalText(INVOICE_FOOTER_MAX, DOCUMENT_MESSAGES.footer),
    /** Left out when the plan doesn't include reminders: the stored value stays. */
    paymentRemindersEnabled: z.boolean().optional(),
  })
  .superRefine((value, ctx) => {
    for (const key of duplicatePrefixes(value.prefixes)) {
      ctx.addIssue({ code: "custom", path: ["prefixes", key], message: DOCUMENT_MESSAGES.prefixTaken })
    }
  })

export type DocumentDefaultsInput = z.input<typeof documentDefaultsSchema>
export type DocumentDefaults = z.output<typeof documentDefaultsSchema>

// --- Client portal (U12c) --------------------------------------------------------

/** What new clients' portals show (U13 copies these). Never gated (PR-BR-05). */
export const portalDefaultsSchema = z.object({
  showInvoices: z.boolean(),
  showProgress: z.boolean(),
  allowMessages: z.boolean(),
})

export type PortalDefaults = z.infer<typeof portalDefaultsSchema>

// --- Delete workspace (U12d) -----------------------------------------------------

/** Type-to-confirm. The database compares it with the name, trimmed, and decides. */
export const deleteWorkspaceSchema = z.object({
  confirmName: z
    .string()
    .trim()
    .min(1, { error: "Type the workspace name to confirm." })
    .max(200, { error: "Type the workspace name exactly as shown." }),
})

export type DeleteWorkspaceInput = z.infer<typeof deleteWorkspaceSchema>
