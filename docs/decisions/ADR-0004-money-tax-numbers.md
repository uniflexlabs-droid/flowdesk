# ADR-0004: Money, tax and number representation

**Status:** Accepted · 2026-11-29

## Context

GST invoices must be exact to the paisa and match the scope they came from. Floats can't guarantee that.

## Decision

- Money is integer **paise** in `bigint` columns ending `_paise`. Rates and percentages are basis points (`_bp`, 18% = 1800). Quantities are thousandths (`_milli`).
- Arithmetic uses BigInt, rounding half away from zero (12.5 → 13, −12.5 → −13, so a credit note is exactly the negative of its invoice; decided 2026-11-30), in `lib/money.ts` and the documents domain. GST is computed per line (CGST and SGST each at half the rate for the same state, IGST otherwise), then summed.
- Totals, balances and invoice status are computed on the server, never taken from the browser. Invoice status and overdue state are never stored. Cached totals that lists sort on are maintained only by triggers, and tests recompute them.
- Document numbers are assigned when issued, per workspace, series and financial year (1 April to 31 March), with no gaps.
- Display only at the edge: `Intl.NumberFormat("en-IN")` with ₹; dates like `12 Nov 2026`; "today" and "overdue" use the workspace time zone.

Detail: mvp-plan §2.15.

## Open

Where the GST and totals calculation runs (TypeScript `domain/` as mvp-plan §2.15 says, or Postgres functions as the earlier `CLAUDE.md` said) is open question Q-01 in `docs/STATE.md`, to settle before U22. A chartered accountant reviews invoice fields, numbering and rounding before real invoices are issued (A-13).
