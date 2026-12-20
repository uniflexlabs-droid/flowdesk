# U11b — Settings › Team: members, invites and the invite sheet

**Goal:** an Owner or Admin of a Business workspace sees the team and its seats, invites people, manages pending invites, changes access, removes members and transfers ownership, all from Settings › Team. Second of three prompts: U11a built the use cases. U11c builds `/invite/[token]` and sign-in with the invited email locked.

**Why a third prompt:** the team page and the invite page together come to about 35 files, well over the ~20 limit for one prompt (build-slice §3). They split cleanly: this prompt only *sends* invites, and U11c *accepts* them. Recorded in `STATE.md`.

**Read first:** mvp-plan unit U11, §3.5 (team rows), §4.4. PG-02 §2, §5.1, §5.4, §6, §13 (Team row). Pricing §3 (seats, next step at the cap). `DESIGN.md` (tables, sheet, pills, empty states, page header) and the prototype's `VR.team` CSS only. `docs/specs/U11a-team-invites-data.md` (*As built*: error codes, "Copy link" = resend without email, `EXTERNAL` when the email can't be queued). `docs/specs/U10b-entitlements-api-plan-page.md` (`/settings/plan`, `loadPlan`, `UpgradePrompt`). `docs/specs/U09b-dashboard-checklist.md`. The Next 16 docs on server actions and refreshing data under `cacheComponents` (`node_modules/next/dist/docs/`).

**Starting point:** `modules/identity/server.ts` already exports `loadTeam`, `inviteMember`, `resendInvite`, `cancelInvite`, `updateMember`, `removeMember`, `transferOwnership`. `domain/invitations.ts` has `canManage` (TM-01 matrix) and `maskEmail`. `inviteMemberSchema` is in `schemas.ts`. There's no Settings navigation yet (U12): `/settings/plan` is reached from the plan card. `SETUP_ITEMS["invite-team"]` is listed with `available: false`. `ConfirmDialog` supports type-to-confirm (`confirmText`).

**Build:**
- **Route `app/w/[handle]/(studio)/settings/team/page.tsx`**, data behind `<Suspense>` like the Plan page. It uses `loadShell`, so non-members get the 404 (SI-BR-10). Clients never reach the studio layout.
  - **Header:** `PageHeader` with eyebrow "Settings", title "Team" and description "3 of 5 seats used." ("3 seats used." when unlimited). Pending invites count toward the seats (TM-03). On the right, an **Invite member** button for the Owner and Admins.
  - **No seat left (TM-03):** the Invite button is replaced by a note: "All 5 seats are in use." For the Owner, "Contact us during beta to add a seat." with a link to Plan. For an Admin, "Ask the owner to add a seat."
  - **Freelancer workspace (TM-04, SI-AC-12):** no Invite button and no invites section. An `EmptyState` says "Switch to Business to add your team". Its link to the conversion setting waits for U12 (see deviations).
  - **Members table** (`Table`): Name with email below, Job title, Access (`StatusPill`: Owner, Admin, Member), Joined (`DateDisplay`, mono). The signed-in person's row says "You". A row action menu (`DropdownMenu`) shows only the actions `canManage` allows; the database still decides:
    - **Change access** (Admin ↔ Member): Owner only (TM-01).
    - **Edit job title:** a small dialog. The Owner can edit Admins' and Members' titles; an Admin can edit Members' titles only.
    - **Make owner:** Owner only, on an Admin's row. `ConfirmDialog` with type-to-confirm on the person's name (their email if they have no name). The copy says the Owner becomes an Admin (TM-02).
    - **Remove:** a `ConfirmDialog` saying "They lose access straight away." Never on the Owner or your own row.
  - Members (the Member role) see the table read-only (§3.5 "R (list)"): no actions, no invites section, no Invite button.
  - **Pending invites** (Owner and Admin): Name with email below, Access, Sent, and status. A Pending pill reads "Expires 27 Dec 2026"; expired invites get an Expired pill. Actions:
    - **Resend:** toast "Invite sent again."
    - **Copy new link:** copies the link to the clipboard. Toast: "New link copied. The emailed link no longer works."
    - **Cancel invite:** confirm first.
    - An Admin gets no actions on an Admin invite (TM-01).
    - Empty state: "No pending invites."
  - **Invite sheet** (`Sheet`), with react-hook-form and `inviteMemberSchema`:
    - Fields: Name, Work email, Job title (optional), Access. Access is Member or Admin, default Member, with a one-line description of each. The Admin choice appears only for the Owner (SI-D-05).
    - Button: "Send invite". On success: the sheet closes, the toast says "Invite sent to sana@x.com.", and the invites list updates.
    - If the address already has a pending invite, it is sent again (`resent`) and the toast says so.
    - Errors: `CONFLICT` goes on the email field ("Already in this workspace"). `LIMIT_REACHED` and `RATE_LIMITED` show as a form alert with the use case's message. `EXTERNAL` shows "Saved, but we couldn't send it. Try again."
  - `?invite=1` opens the sheet on load, for the account-menu link.
- **Server actions** `app/w/[handle]/(studio)/settings/team/actions.ts`, one for each use case:
  - The actions: `inviteMemberAction`, `resendInviteAction`, `copyInviteLinkAction`, `cancelInviteAction`, `updateMemberAction`, `removeMemberAction`, `transferOwnershipAction`.
  - Each one (rule 12): Zod-parses the input, resolves the workspace from the handle through `requireMember`, checks the role, calls one use case, returns a `Result`, and refreshes the page data on success.
  - The browser sends only IDs and form fields, never a role of its own or a workspace ID.
- **Components** in `modules/identity/components/`: `team-members-table.tsx`, `pending-invites-table.tsx`, `invite-member-sheet.tsx`, `member-actions.tsx` (the row menu and its dialogs), `seat-note.tsx`.
- **Account menu:** "Invite members" for the Owner and Admins in Business workspaces (PG-02 §6), linking to `/settings/team?invite=1`. Settings itself waits for U12.
- **Setup checklist:** set `invite-team` to `available: true` and add its done check to `SETUP_CHECKS`. It is done when the workspace has a staff member other than the Owner, or a pending invite. Business only (already `kinds: ["business"]`). This is the first item that ever shows, so the checklist card appears for new Business workspaces from now on.
- **Analytics:** none new. `invite_sent` and `member_removed` are already tracked in the use cases.

**Rules to enforce:** TM-01, TM-02, TM-03, TM-04, SI-D-05, SI-BR-03, SI-BR-04, SI-BR-08, SI-BR-10 (on screen; the database rules are already in U11a).

**Hard constraints:**
- Rule 2: user-scoped client only.
- Rule 4: roles and seats come from `domain/` and the database; the UI hides, it never decides.
- Rule 5: the page imports `modules/identity/server` and `index` only.
- Rule 9: seats checked by `seats.included`, never by plan name.
- Rule 12: every action follows the five steps.
- Rules 7, 8, 11: no new dependency. The clipboard uses `navigator.clipboard`.
- UI: `DESIGN.md` tokens and variants only. No `dark:`, hex, pixel radii or emoji. Lucide icons at `strokeWidth={1.8}`. Dates like `27 Dec 2026`. Sentence case.

**Deviations from the plan:**
- **U11 splits in three** (a, b, c), not two. See "Why a third prompt".
- **Seat cap's next step:** PG-02 §5.1 shows "Add a seat" for the Owner, or "Move to Agency" at Studio's 10-seat cap. Buying seats and changing plans are U46, so until then both show "Contact us during beta to add a seat." plus the link to Plan, as the Plan page already does (U10b decision). Telling "Studio at its cap" apart needs U46's catalogue data, and the copy must not test plan names (rule 9).
- **TM-04 link:** the Freelancer → Business conversion setting is U12. Until then the empty state shows the sentence with no link, and U12 adds the link.
- **Who can do what table** in the prototype isn't in the plan's scope, so it isn't built here.
- **Members' workload cards** (open, in review, late tasks) in the prototype wait for tasks (U19 and later).

**Not in this prompt:** `/invite/[token]` and every PG-02 §5.3 state, sign-in and sign-up with the invited email locked, the new invitee's name, and the full invite → accept end-to-end test (U11c). The Settings navigation and Freelancer → Business conversion (U12). Buying seats (U46). Client portal invites (U14). Leaving a workspace (not in the MVP).

**Acceptance (this prompt):** SI-AC-05 (UI: an Admin's sheet has no Admin choice), SI-AC-12, U11-AC-01 (UI half; the direct-request half passed in U11a), U11-AC-02 (on screen: full seats replace the Invite button, and the action returns `LIMIT_REACHED`), SI-AC-10 (end-to-end: a removed member's next request is the 404). U11c covers SI-AC-06, 07, 08 and 11 end to end.

**Tests to write and run:**
- **Component** (`modules/identity/components/*.test.tsx`):
  - The invite sheet: field limits; Admin sees only Member; Owner sees both; each error code lands in the right place.
  - Member actions for each role: Owner on an Admin row, Owner on a Member row, Admin on an Admin row, Admin on a Member row, Member on any row, and nobody's menu on the Owner's or their own row.
  - Pending invite actions for each role.
  - The seat note (Owner, Admin, unlimited) and the Freelancer empty state.
- **Unit:** the `invite-team` done check in `load-setup-checklist.test.ts`, and `visibleSetupItems` showing it only to Business managers.
- **End-to-end** (`tests/e2e/team/team.spec.ts`):
  - The Owner invites a Member: the row appears and one email lands in the capture outbox.
  - Inviting the same email again resends it (still one row).
  - Copy new link, then cancel.
  - An Admin's sheet has no Admin choice.
  - The seat limit, set with a plan override fixture, shows the full note and hides Invite.
  - Change access Member → Admin.
  - Make owner with type-to-confirm: the old Owner's row now says Admin.
  - Remove a member (joined through the `accept_invitation` fixture): that member's next page load is the 404.
  - A Freelancer workspace shows the TM-04 state.
  - Account menu "Invite members" opens the sheet.
  - The checklist shows "Invite your team" for a new Business workspace and marks it done after an invite.
  - axe on the page, the open sheet and the transfer dialog.

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test && pnpm test:e2e -- tests/e2e/team tests/e2e/shell
plus a runtime check of `/w/<handle>/settings/team` with `pnpm dev` as Owner, Admin and Member.

**Report back:** files changed · migrations added (none expected) · test results (passed / failed / not run) · deviations from the plan · follow-ups.

**As built (2026-12-20):**
- **As drafted:** the page, the five components (plus `team-types.ts`: the actions' types and the Access and invite pill maps), seven server actions, "Invite members", and the checklist item with its done check. No migration. The sheet and the job-title dialog use their own small field markup, because `FormField` lives under `app/auth/` and modules don't import routes.
- **Server actions** resolve the workspace with `loadMembership` and return `NOT_FOUND` instead of calling `notFound()`, and they refresh the page with `refresh()` from `next/cache`.
- **Saved but not emailed:** an invite whose email can't be queued (`EXTERNAL`) is saved, so the page refreshes anyway. The sheet closes with "Invite saved, but we couldn't email … Use Resend or Copy new link." Found in the first e2e run.
- **`ConfirmDialog`** gained a controlled mode (`open`, `onOpenChange`, no trigger), so a row menu item can open it.
- **Phone fix:** on phones the account menu sits in the navigation sheet. "Invite members" now closes that sheet, as nav links do (`onNavigate`). Found by the phone e2e run.
- **End-to-end email (founder, 2026-12-20):** Playwright starts the Inngest dev server (the same pinned `inngest-cli` as `pnpm dev`, output silenced because it logs whole events). The test build runs with `INNGEST_DEV=1` and `EMAIL_TRANSPORT=capture`, so invite emails land in `tests/.outbox/`. `lib/jobs/client.ts` treats `INNGEST_DEV=1` as dev mode. The team spec removes its own captured emails afterwards.
- **Test changes outside the unit:**
  - The dashboard spec's link check opened each link with `page.request` and looked for "Page not found" in the HTML. Every page's HTML carries that text (Next's not-found boundary), so it now opens each link in the browser and looks for the 404 heading. The old check had no links to follow before this unit.
  - The unit test "links every available item only to a page that exists" now looks for the page file on disk, because Settings pages exist before the sidebar's Settings item (U12).
  - The "checklist is empty today" tests now expect "Invite your team" for Business Owners and Admins only.
- **Not run separately:** a `pnpm dev` runtime check. The e2e suite drove the page as Owner, Admin, Member and Freelancer on a production build at both sizes.
- **For U11c:** the emailed link uses `NEXT_PUBLIC_SITE_URL`, which is the `pnpm dev` port (3000) in local e2e runs, not 3100. U11c's accept tests should build the link from the token, or the test server should set the site URL.
