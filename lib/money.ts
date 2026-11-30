// Money in integer paise (mvp-plan §2.15, CLAUDE.md rule 3). No floats here,
// not even for parsing or display: amounts are BigInt, and Intl formats an
// exact decimal string.
//
// Rounding is half away from zero (STATE.md, 2026-11-30): 12.5 → 13 and
// −12.5 → −13, so a credit note is exactly the negative of its invoice.

export type Paise = bigint

/** ₹10 crore per line (§2.15). */
export const MAX_LINE_PAISE: Paise = 10_000_000_000n
/** ₹100 crore per document (§2.15). */
export const MAX_DOCUMENT_PAISE: Paise = 100_000_000_000n

const abs = (value: bigint) => (value < 0n ? -value : value)

/** numerator / denominator, rounded half away from zero. */
export function roundDiv(numerator: bigint, denominator: bigint): bigint {
  if (denominator === 0n) throw new RangeError("roundDiv: division by zero")
  const negative = numerator < 0n !== denominator < 0n
  const n = abs(numerator)
  const d = abs(denominator)
  let quotient = n / d
  if ((n % d) * 2n >= d) quotient += 1n
  return negative ? -quotient : quotient
}

/** Line amount: quantity in thousandths × rate in paise, rounded (§2.15). */
export function mulRate(quantityMilli: bigint, ratePaise: Paise): Paise {
  return roundDiv(quantityMilli * ratePaise, 1000n)
}

/** A percentage in basis points of an amount, rounded (18% = 1800). */
export function percentOf(amount: Paise, basisPoints: bigint): Paise {
  return roundDiv(amount * basisPoints, 10_000n)
}

export function sumPaise(values: Iterable<Paise>): Paise {
  let total = 0n
  for (const value of values) total += value
  return total
}

/**
 * Paise from a database or JSON value. Supabase returns `bigint` columns as
 * numbers or strings; both must be whole.
 */
export function toPaise(value: number | string | bigint): Paise {
  if (typeof value === "bigint") return value
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) throw new RangeError("toPaise: not a whole, safe number of paise")
    return BigInt(value)
  }
  if (!/^-?\d+$/.test(value.trim())) throw new RangeError("toPaise: not a whole number of paise")
  return BigInt(value.trim())
}

const inrCurrency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/**
 * ₹1,23,456.50, with Indian grouping. Negative amounts as Intl writes them
 * ("-₹1,234.00"). `signed` also puts "+" on positive amounts, for ledger rows.
 */
export function formatINR(amount: Paise, options: { signed?: boolean } = {}): string {
  const sign = amount < 0n ? "-" : ""
  const a = abs(amount)
  const decimal = `${sign}${a / 100n}.${(a % 100n).toString().padStart(2, "0")}`
  // Intl formats a numeric string as an exact decimal, so no float is involved.
  const text = inrCurrency.format(decimal as Intl.StringNumericLiteral)
  return options.signed && amount > 0n ? `+${text}` : text
}

/**
 * The amount as a user would type it, without ₹: "1,23,456.50", "-12.00".
 * MoneyInput shows this after a value is entered.
 */
export function formatINRInput(amount: Paise): string {
  return formatINR(amount).replace("₹", "")
}

export type ParseINRError = "empty" | "invalid" | "too_many_decimals" | "negative" | "too_large"

export type ParseINRResult = { ok: true; paise: Paise } | { ok: false; error: ParseINRError }

/**
 * "₹1,23,456.50" → 12345650n. Accepts ₹, Rs, INR, spaces and commas, and up to
 * two decimals. Rejects anything else, negatives unless allowed, and amounts
 * above `max` (default ₹100 crore).
 */
export function parseINR(text: string, options: { allowNegative?: boolean; max?: Paise } = {}): ParseINRResult {
  const { allowNegative = false, max = MAX_DOCUMENT_PAISE } = options
  let s = text.replace(/\s+/g, "")
  if (s === "") return { ok: false, error: "empty" }

  let negative = false
  if (s.startsWith("-") || s.startsWith("−")) {
    negative = true
    s = s.slice(1)
  }
  s = s.replace(/^(₹|rs\.?|inr)/i, "")
  if (!negative && (s.startsWith("-") || s.startsWith("−"))) {
    negative = true
    s = s.slice(1)
  }

  const match = /^(\d(?:\d|,(?=\d))*|)(?:\.(\d*))?$/.exec(s)
  if (!match || (match[1] === "" && !match[2])) return { ok: false, error: "invalid" }
  const whole = (match[1] ?? "").replace(/,/g, "") || "0"
  const fraction = match[2] ?? ""
  if (fraction.length > 2) return { ok: false, error: "too_many_decimals" }

  const magnitude = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0") || "0")
  if (negative && magnitude !== 0n && !allowNegative) return { ok: false, error: "negative" }
  if (magnitude > max) return { ok: false, error: "too_large" }
  return { ok: true, paise: negative ? -magnitude : magnitude }
}
