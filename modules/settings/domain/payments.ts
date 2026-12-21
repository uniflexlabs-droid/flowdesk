// Payment details rules (mvp-plan U12). Pure. The database repeats the shape
// rules as checks on workspace_payment_details (u12_payments_documents).

export const PAYEE_NAME_MAX = 100
export const BANK_TEXT_MAX = 100
export const ACCOUNT_NUMBER_RE = /^\d{9,18}$/

export const normalizeAccountNumber = (value: string) => value.replace(/[\s-]+/g, "")

/** "•••• 4321": the only form of a saved account number the browser gets. */
export function maskAccountNumber(accountNumber: string): string {
  return `•••• ${accountNumber.slice(-4)}`
}

/** The fields `paymentDetailsComplete` looks at. */
export type PaymentDetailsCore = {
  upiId: string | null
  bankAccountNumber: string | null
  bankIfsc: string | null
}

/**
 * Clients have a way to pay: a UPI ID, or a bank account (the database only
 * keeps a bank account with all its parts). "Add payment details" on the
 * setup checklist is done when this is true.
 */
export function paymentDetailsComplete(details: PaymentDetailsCore): boolean {
  return details.upiId !== null || (details.bankAccountNumber !== null && details.bankIfsc !== null)
}
