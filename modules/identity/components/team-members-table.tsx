import { DateDisplay } from "@/components/flowdesk/date-display"
import { StatusPill } from "@/components/flowdesk/status-pill"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

import { MemberActions, type MemberRow } from "./member-actions"
import { ACCESS_PILLS, type TeamActions, type TeamViewer } from "./team-types"

// Settings › Team members (PG-02 §5.1, mvp-plan U11): name and email, job
// title, access, joined. Members see the list without actions (§3.5).

export type TeamMemberRow = MemberRow & { joinedAt: string }

export function TeamMembersTable({
  members,
  viewer,
  actions,
}: {
  members: readonly TeamMemberRow[]
  viewer: TeamViewer
  actions: Pick<TeamActions, "update" | "remove" | "transfer">
}) {
  return (
    <section aria-labelledby="team-members-title" className="grid gap-3">
      <h2 id="team-members-title" className="text-lg leading-6 font-bold tracking-[-0.03em] text-ink">
        Members
      </h2>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Job title</TableHead>
            <TableHead>Access</TableHead>
            <TableHead>Joined</TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map((member) => {
            const isYou = member.userId === viewer.userId
            return (
              <TableRow key={member.userId} data-testid="team-member-row">
                <TableCell>
                  <span className="grid min-w-0">
                    <span className="truncate font-semibold text-ink">
                      {member.name ?? member.email}
                      {isYou ? <span className="font-normal text-muted-foreground"> (you)</span> : null}
                    </span>
                    {member.name ? (
                      <span className="truncate text-xs leading-4 text-muted-foreground">{member.email}</span>
                    ) : null}
                  </span>
                </TableCell>
                <TableCell>{member.jobTitle ?? <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell>
                  <StatusPill state={member.role} map={ACCESS_PILLS} />
                </TableCell>
                <TableCell>
                  <DateDisplay date={new Date(member.joinedAt)} mono />
                </TableCell>
                <TableCell className="text-right">
                  <MemberActions member={member} viewer={viewer} actions={actions} />
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </section>
  )
}
