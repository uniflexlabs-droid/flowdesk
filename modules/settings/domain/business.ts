// Business and tax rules (mvp-plan U12, ST-02). Pure: no Next.js, React or
// Supabase. The database repeats them as check constraints (u12_workspace_settings).

/**
 * GST slabs offered as the default rate, in basis points: 0%, 5%, 18%, 40%
 * (the slabs since September 2025). The CA confirms the list (A-13); the
 * database check `default_gst_rate_bp in (…)` must change with it.
 */
export const GST_RATES_BP = [0, 500, 1800, 4000] as const
export type GstRateBp = (typeof GST_RATES_BP)[number]

export const DEFAULT_GST_RATE_BP: GstRateBp = 1800

/** Suggested in the SAC field's hint: specialty design services. */
export const SUGGESTED_SAC_CODE = "998391"

export const LEGAL_NAME_MAX = 200
export const ADDRESS_LINE_MAX = 200
export const CITY_MAX = 100

export function gstRateLabel(bp: number): string {
  return `${bp / 100}%`
}

/** The fields `businessDetailsComplete` looks at. */
export type BusinessDetails = {
  legalName: string | null
  addressLine1: string | null
  city: string | null
  stateCode: string | null
  pinCode: string | null
  gstRegistered: boolean
  gstin: string | null
}

const filled = (value: string | null) => value !== null && value.trim().length > 0

/**
 * What a studio needs before it can issue an invoice (IV-02): legal name,
 * address, city, state and PIN, and a GSTIN when registered. The setup
 * checklist's "Add business details" is done when this is true (U12b).
 */
export function businessDetailsComplete(details: BusinessDetails): boolean {
  return (
    filled(details.legalName) &&
    filled(details.addressLine1) &&
    filled(details.city) &&
    filled(details.stateCode) &&
    filled(details.pinCode) &&
    (!details.gstRegistered || filled(details.gstin))
  )
}
