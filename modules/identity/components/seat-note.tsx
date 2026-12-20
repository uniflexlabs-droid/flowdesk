import Link from "next/link"

import type { TeamRole } from "../domain/invitations"

// TM-03, PG-02 §5.1: when every seat is used, invites stop and this takes the
// Invite button's place. "Add a seat" and plan changes are U46; during beta
// the Owner contacts us, as on the Plan page (U10b).

export function SeatNote({ limit, role, planHref }: { limit: number; role: TeamRole; planHref: string }) {
  return (
    <div data-testid="seat-note" className="grid max-w-[40ch] gap-1 text-sm leading-5">
      <p className="font-semibold text-ink">
        All <span className="num">{limit}</span> {limit === 1 ? "seat is" : "seats are"} in use.
      </p>
      {role === "owner" ? (
        <p className="text-muted-foreground">
          Contact us during beta to add a seat.{" "}
          <Link href={planHref} className="font-medium text-violet underline-offset-4 hover:underline">
            See your plan
          </Link>
        </p>
      ) : (
        <p className="text-muted-foreground">Ask the owner to add a seat.</p>
      )}
    </div>
  )
}

/** "3 of 5 seats used." or "3 seats used." when the plan has no limit. */
export function seatsText({ used, limit }: { used: number; limit: number | null }): string {
  if (limit === null) return `${used} ${used === 1 ? "seat" : "seats"} used.`
  return `${used} of ${limit} ${limit === 1 ? "seat" : "seats"} used.`
}
