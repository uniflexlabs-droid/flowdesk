# U11a — Team and member invites: data, rules, use cases, email

**Goal:** Owners and Admins of a Business workspace can invite, resend, cancel, change access, remove members and transfer ownership, through server-side use cases that the database also enforces. The invite email goes out. First of two prompts; U11b builds Settings › Team and `/invite/[token]` on top.

**Read first:** mvp-plan unit U11, §2.6, §2.8–§2.10 (`Result`, error codes, audit), §3.2, §3.5 (team rows), §5.3. PG-02 §2, §5.1, §5.3, §5.4, §8 (invite rows), §9, §10. Pricing §3 (seats, next step at the cap). `docs/specs/U06a-identity-data.md` (invitations, `accept_invitation`), `docs/specs/U10a-entitlements-data.md` (`private.usage` counts pending member invites; seat check in `accept_invitation`), `docs/specs/U10b-entitlements-api-plan-page.md` (`assertWithinLimit`, `limitReachedFromDb`). `lib/rate-limit.ts`, `lib/jobs/client.ts` (`email/send`), `emails/`, `lib/analytics.ts`.

**Starting point:** `invitations` exists (U06a) with a hashed token, one pending invite per email and kind, `expires_at`, no `name` column, and no write grants for `authenticated`. `accept_invitation` is atomic, idempotent, checks the invited email and the seat limit (U10a). Only test fixtures create invites. `profiles` has no email, so nothing can list a member's email yet. No workspace deletion exists (U12).

**Build:**
- **Migration `u11_team_invites`** (one; `new-migration` skill). Every function `security definer`, `search_path = ''`, execute granted to `authenticated` only, each writing its audit row in the same transaction:
  - `invitations.name` (1–80, nullable: client invites take the contact's name in U14).
  - `invite_member(p_workspace_id, p_email, p_name, p_job_title, p_role)` → `(invitation_id, token, resent)`. Owner or Admin; Business only (SI-AC-12); `admin` only by the Owner (SI-D-05, TM-01); blocked when the email already belongs to a member ("Already in this workspace", SI-BR-08); an existing pending invite for that email is resent instead (SI-BR-04: new token, expiry reset, its details updated, subject to the same role rule). A new invite takes the seat lock (`'seats:' || workspace_id`, as `accept_invitation`) and raises `53400` when staff plus pending invites already fill the seats (TM-03). The token is 32 random bytes made in the database, returned once; only its SHA-256 is stored.
  - `resend_invitation(p_invitation_id)` → `token`: new token, `sent_at` and `expires_at` reset, old link dead (SI-BR-03). Reviving an expired invite re-checks the seat. Admins can't resend an Admin invite (TM-01).
  - `cancel_invitation(p_invitation_id)`: pending → cancelled. Same role rule.
  - `update_member(p_workspace_id, p_user_id, p_role, p_job_title)`: Admin ↔ Member only by the Owner; Admins edit Members' job titles only; never touches the Owner (TM-01).
  - `remove_member(p_workspace_id, p_user_id)`: never the Owner (TM-02); Admins remove Members only; not yourself (leaving is not in the MVP scope). Access ends on the next request because guards read memberships every time (SI-BR-10, no change needed).
  - `transfer_ownership(p_workspace_id, p_new_owner_id)`: Owner only; the target must be an Admin of this workspace and must not own another workspace (SU-BR-08, enforced already by `workspace_members_one_owned_workspace_per_user`; the function gives a clear error first); old Owner becomes Admin, in that order so the one-Owner index holds (TM-02). Type-to-confirm is the UI's job (U11b).
  - `team_members(p_workspace_id)` → name, email, job title, role, joined: staff only (§3.5 "R (list)" for Members); reads the email from `auth.users` for staff of that workspace only, never clients.
  - `peek_invitation(p_token)` → workspace name and handle, inviter's name, kind, role, invited email, `usable`: for the invite page before and after sign-in (PG-02 §5.3). Granted to `anon` too. An unusable token (unknown, cancelled, expired, used) returns `usable = false` and nothing else (PG-02 §8). Rate limited by the caller.
- **`modules/identity/`** (about 14 files):
  - `domain/invitations.ts`: `inviteState(invite, now)` → pending / expired / accepted / cancelled (expired computed, never stored), `maskEmail("asha@x.com")` → `a•••@x.com`, `canManage(actorRole, targetRole, action)` (the TM-01 matrix, used to show or hide UI; the database decides).
  - `schemas.ts`: `inviteMemberSchema` (name 1–80, email, job title ≤ 80, access `member | admin`), and ids for the other actions.
  - `data/team.ts`: the RPC calls with the user-scoped client.
  - `application/`: `invite-member.ts` (role check, `rateLimit`, `assertWithinLimit("seats.included")`, RPC, queue the email, `invite_sent`), `resend-invite.ts`, `cancel-invite.ts`, `update-member.ts`, `remove-member.ts` (`member_removed`), `transfer-ownership.ts`, `load-team.ts` (members, pending invites with state, seats used and included), `preview-invite.ts`, `accept-invite.ts` (calls `accept_invitation`, `invite_accepted` with days since sent). Database errors map to `Result` codes: `42501` → FORBIDDEN, `53400` → LIMIT_REACHED (`limitReachedFromDb`), already a member → CONFLICT "Already in this workspace", `P0002` → NOT_FOUND with PG-02 §5.3's expired copy.
  - `server.ts` exports the use cases; `index.ts` the domain and schemas.
- **Invite email** `emails/member-invite.tsx`: "<inviter> invited you to <workspace> on FlowDesk", access role, the button to `/invite/<token>`, "This invite expires on 27 Dec 2026." Sent through `email/send` with an idempotency key per invite and send, so a retry never sends twice. The link uses the site URL (U05).
- **Rate limits** (`invite_send`): 20 per workspace per hour and 3 per invited email per hour; `invite_peek`: 30 per IP per 15 minutes (PG-02 §9). Numbers are a recommendation; tell me if you want others.
- **Analytics:** `invite_sent` (kind, role, channel), `invite_accepted` (kind, role, days since sent), `member_removed` (role). IDs only.

**Rules to enforce:** SI-BR-01 to SI-BR-08, SI-D-05, TM-01, TM-02, TM-03. TM-04 is U11b (screen copy), with the Business-only check here.

**Hard constraints:** rule 1 (no new table; the new column and functions keep `invitations` deny by default; no direct writes granted). Rule 2 (user-scoped client; the secret key only in test fixtures). Rule 4 (roles and seats decided in the database and in `domain/`, once). Rule 5. Rule 6 (new migration; `u06` and `u10` untouched). Rule 9 (`seats.included` by key). Rules 7, 8, 11 (no new dependency: tokens from `gen_random_bytes`, email through the existing `email/send`).

**Question before building (answered 2026-12-20: new link, as recommended, founder):** what does "Copy link" on a pending invite do? Only the token's hash is stored (U06a, PG-02 §9), so the existing link can't be shown again. **Recommended:** "Copy link" makes a new link the same way resend does, without sending an email: the earlier link stops working and the expiry resets. The button says "Copy new link", and a note says the emailed link stops working. The alternative is to store the token encrypted so the same link can be copied. That would need a key to manage, and anyone who can read the database could then make working invite links. `invite_sent` uses channel `copied_link` for this.

**Deviations from the plan:**
- **U11-AC-03** says the new Owner can delete the workspace. Deleting a workspace is U12's danger zone and doesn't exist yet. Here the test checks that ownership moves (`is_owner` true for the new Owner, false for the old one, and Owner-only functions follow it). U12 adds the delete assertion to the same test.
- **Invite page lookup before sign-in** (`peek_invitation`, open to `anon`) isn't named in the plan. PG-02 §5.3 needs it for "email prefilled, locked" and the wrong-account screen. It shows the invited email only to someone who holds the token.
- **Server actions** wait for U11b, with the screens that call them (rule 12 still applies there).

**Not in this prompt:** Settings › Team page, Invite sheet, `/invite/[token]` and its states, sign-in and sign-up with a locked email, the "Invite your team" checklist item and its done check, account-menu "Invite members" (U11b). Client portal invites (U14). Workspace deletion and Freelancer → Business conversion (U12). "Add a seat" purchase (U46).

**Acceptance (with U11b):** SI-AC-05, SI-AC-06, SI-AC-07, SI-AC-08, SI-AC-10, SI-AC-11, SI-AC-12 (database part), U11-AC-01, U11-AC-02, U11-AC-03 (transfer part).

**Tests to write and run:**
- Unit `modules/identity/domain/invitations.test.ts`: invite states at 7 days minus and plus a second; masking; the TM-01 matrix.
- Unit `modules/identity/schemas.test.ts` (extend): invite schema bounds.
- Email render test in `emails/index.test.ts` (extend).
- Database `tests/rls/team-invites.test.ts` (actor matrix: Owner, Admin, Member, Client, other workspace, anon): Members and Clients can't create, resend or cancel invites; an Admin can't invite an Admin, resend or cancel an Admin invite, promote, demote or remove an Admin (U11-AC-01); a Freelancer workspace can't invite; inviting a member's email is refused; a second invite to the same email resends (one pending row, old token dead); seat limit raises `53400` with pending invites counted (U11-AC-02); the Owner can't be removed; transfer only to an Admin who owns nothing else, old Owner becomes Admin (U11-AC-03 part); a removed member's next query returns no rows (SI-AC-10); `team_members` gives Members the list and Clients nothing; `peek_invitation` reveals nothing for a bad token; no direct insert or update on `invitations` for `authenticated`.
- Database `tests/rls/accept-invitation.test.ts` (extend): a resent invite's old token fails, the new one works (SI-AC-07); a role in the request has no effect (SI-AC-11).
- Integration `modules/identity/application/team.int.test.ts`: invite queues one email in the capture outbox with a working token; error mapping (FORBIDDEN, LIMIT_REACHED, CONFLICT, NOT_FOUND); rate limit returns RATE_LIMITED; `invite_sent`, `invite_accepted`, `member_removed` tracked.

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test
(no screens in this prompt, so no e2e; U11b runs them)

**Report back:** files changed · migration added · test results (passed / failed / not run) · deviations from the plan · follow-ups.

**As built (2026-12-20):**
- **Migration `20261220113945_u11_team_invites`** on DEV, as drafted. Helpers in `private`: `new_invite_token`, `invite_token_hash`, `require_manager`, `assert_seat_free`. Error codes: `42501` not allowed, `53400` no seat, `23505` already a member or already owns a workspace, `P0002` no such invite or member, `22023` bad input. Audit actions: `invitation_created`, `invitation_resent`, `invitation_cancelled`, `member_updated`, `member_removed`, `ownership_transferred`.
- **Seat check in TypeScript:** `inviteMember` doesn't call `assertWithinLimit` before the database. Re-inviting an address with a live pending invite needs no new seat, and only the database can tell. The database decides (`53400`), and `assertWithinLimit` then supplies the plan page's wording ("You've used all N seats…").
- **"Copy link"** is `resendInvite` with `channel: "copied_link"`. It returns the new link and sends no email. `invite_sent` carries `channel` and an extra `resent` flag.
- **Email failure:** if the invite is saved but the email can't be queued, `inviteMember` returns `EXTERNAL` ("Saved, but we couldn't send it. Try again."). The invite stays, and resending sends it.
- **Edges decided in the functions:** nobody updates or removes themselves or the Owner here. `remove_member` and `update_member` don't touch client memberships (portal access, U14). An Admin edits a Member's job title but not their access.
- **`acceptInvite`** peeks first to get `invite_accepted`'s properties, then accepts. Only the first acceptance is tracked. A full workspace gives `LIMIT_REACHED` with "This workspace has no free seats…", because the invitee can't read the plan.
- **No `docs/domains/identity.md`:** the repo has no `docs/domains/` folder yet. The rules are recorded in the plan's U11 *As built* note.
- Results: see `docs/STATE.md`, last verified state.
