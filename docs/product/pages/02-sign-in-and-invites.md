# PG-02 — Sign-in, invites and workspace switching

| | |
|---|---|
| **Status** | Decisions applied; routes and names updated to match the repo |
| **Module** | Identity & Workspaces |
| **Design** | Sign-in screen, account menu (workspace list), Team › Invite a member, Client portal › Portal link — all in the Oct 24 design, with changes listed in §13 |
| **Depends on** | PG-01 (accounts, workspaces, Owner role), Supabase Auth, Resend |
| **Related** | mvp-plan U06, U08, U09, U11, U14 · pricing-and-entitlements.md (seats) |
| **Last updated** | 2026-11-29 |

## 1. Purpose

- One sign-in page for everyone: owners, admins, members and clients.
- Send each person to the right place after sign-in, based on their memberships, not on a choice they make on the sign-in page.
- Let business workspaces invite team members, and let any workspace give a client access to their portal.
- Let a person who belongs to more than one workspace switch between them.

## 2. Roles

Two separate ideas, never mixed:

**Access role** — decides what someone can do. Enforced by the server and the database. Stored in `workspace_members.role`.

| Access role | Who | Can do (summary) |
|---|---|---|
| **Owner** | The person who created the workspace. Exactly one per workspace | Everything, including deleting the workspace, transferring ownership and billing |
| **Admin** | Business workspaces only | Manage clients, scopes, invoices, team, approvals and portal access. Cannot delete the workspace or transfer ownership |
| **Member** | Business workspaces only | Work on tasks and projects they're assigned to |
| **Client** | External person linked to one client record | See and act on their own projects in the portal: sign scopes, approve work, view invoices, message the studio |

**Job title** — free text shown on a person's profile (Designer, Copywriter, Project manager). It grants nothing.

The full permission matrix is in mvp-plan §3.5.

## 3. Sign-in page (`/auth/login`)

- Methods: **Continue with Google**, **Email + password**, **Email me a sign-in link**. Same set as PG-01.
- **Forgot password?** → `/auth/forgot-password` → reset link by email → `/auth/update-password` → signed in.
- Link to `/auth/sign-up`: "New to FlowDesk? Create a workspace".
- **No Client/Workspace toggle.** Where a person lands depends on their memberships (§4).
- **No "Keep me signed in" checkbox.** A session stays signed in on that device until sign-out, or until it has been idle for 30 days (SI-AS-02).
- The demo-account note in the design is removed.

## 4. Where people land after sign-in

Checked in this order:

| # | Situation | Goes to |
|---|---|---|
| 1 | Arrived through an invite link | Invite acceptance (§5.3) |
| 2 | Arrived through a deep link (e.g. an invoice or task link) and has access to it | That page |
| 3 | Arrived through a deep link but has no access | Their usual landing page, with the message "You don't have access to that page" |
| 4 | Has at least one membership | Last-used workspace, or else their owned workspace, or else the first membership |
| 5 | No memberships at all | Workspace setup (`/onboarding`, PG-01) |

Landing page inside a workspace, by role:

| Role | Lands on |
|---|---|
| Owner, Admin, or Freelancer | Dashboard |
| Member | My work (Dashboard until mvp-plan U18 builds My work) |
| Client | My project (portal) |

## 5. Invites

### 5.1 Inviting a team member (Business workspaces only)

From **Team › Invite a member**. Owners and Admins can invite.

| Field | Rules |
|---|---|
| Name | Required, 1–80 characters |
| Work email | Required, valid email |
| Job title | Optional free text (the design's "Role" dropdown, relabelled) |
| Access | Required: **Member** (default) or **Admin**. Only the Owner can choose Admin (SI-D-05) |

Freelancer workspaces have no team and cannot invite members. They must switch to Business first (PG-01, SU-BR-06).

Seat limits come from the workspace's plan (`seats.included` plus extra seats; see `pricing-and-entitlements.md`). The design's "seats left" counter stays. When no seats are left, "Invite a member" is replaced by "Add a seat" (Owner only) or, on Studio at its 10-seat cap, "Move to Agency". Pending invites count against seats, so a studio can't send more invites than it has seats.

### 5.2 Giving a client portal access

From the client's record. Owners and Admins can grant it.

- Portal access belongs to a contact's email. Several contacts of one client may have access (SI-AS-03).
- The studio can **send the invite by email** or **copy the portal link** to share another way, for example on WhatsApp. Both are the same invite with the same rules (§5.4).
- The client never sees workspace setup.
- After accepting, the client signs in normally (email link by default, Google if they prefer). The copied portal link keeps working as a shortcut: it opens sign-in with their email already filled in.
- What the client can see (invoices, progress, messages) is set per client. Scopes, contracts, shared documents and approvals are always visible.

### 5.3 Accepting an invite

```
Open invite link (/invite/[token])
   │
   ├─ link invalid / expired / cancelled ──► "This invite has expired or was cancelled.
   │                                          Ask <workspace> to send a new one."
   ├─ already a member of this workspace ───► go to their landing page
   │
   ├─ signed in as the invited email ───────► Accept screen ─► landing page for the role
   ├─ signed in as a different email ───────► "This invite is for a••••@x.com.
   │                                          Sign out and continue" (button)
   └─ not signed in
         ├─ account exists for invited email ─► sign in (email prefilled, locked) ─► Accept
         └─ no account ─────────────────────► create account for that email ─► Accept
                                               (no workspace setup step)
```

- **Accept screen** shows the workspace name and logo, who invited them, and their access role. One button: **Join <workspace>** (members) or **Open my project** (clients).
- **Methods for a new invitee:** email link (default), Google, or email + password. Google only counts if the Google account's email matches the invited email; otherwise: "This Google account uses a different email. Use the invited email instead."
- The invited email is confirmed by clicking the emailed link or completing the email-link sign-in. A copied link opened elsewhere still requires signing in as the invited email.

### 5.4 Invite rules

| ID | Rule |
|---|---|
| SI-BR-01 | An invite is for one email address and works only for an account with that email |
| SI-BR-02 | An invite expires 7 days after it was last sent |
| SI-BR-03 | Owners and Admins can resend an invite (new link, expiry reset; the old link stops working) or cancel it |
| SI-BR-04 | Only one pending invite per email per workspace. Inviting the same email again resends the existing one |
| SI-BR-05 | An invite link can be used once. After acceptance it opens sign-in instead |
| SI-BR-06 | Accepting creates the membership and marks the invite accepted together, or neither happens |
| SI-BR-07 | The access role comes from the stored invite, never from the link or the browser |
| SI-BR-08 | Inviting someone who is already a member is blocked: "Already in this workspace" |

## 6. Workspace switcher (account menu)

As in the design's account menu, with MVP changes:

- Lists every workspace the person belongs to, with their role. Client memberships show the studio's name and a client mark.
- Selecting one opens that workspace's landing page for their role and becomes the last-used workspace.
- **Hidden in the MVP:** "New workspace" (one owned workspace per account, SU-D-02) and "Add account" (SI-D-06).
- Also in the menu: Settings, Invite members (Owner and Admin, Business only), Log out.

## 7. Sign-out and losing access

| ID | Rule |
|---|---|
| SI-BR-09 | **Log out** ends the session on the current device. "Sign out of all devices" lives in Settings › Account |
| SI-BR-10 | When a member is removed, or a client's portal access is turned off, they lose access to that workspace on their next request, even if still signed in. Access is checked against current membership on every request, never cached in the session |
| SI-BR-11 | A person removed from their only workspace who owns none is sent to "You're not part of any workspace" with a link to create one (PG-01) |

## 8. States and errors

| Situation | Behaviour |
|---|---|
| Wrong email or password | "Email or password is incorrect." Same message whether or not the email exists |
| Many failed attempts | Temporary block with "Too many attempts. Try again in a few minutes, or use an email sign-in link." |
| Sign-in or reset link expired / used | "This link has expired." Button to send a new one |
| Email not yet confirmed (password account) | "Confirm your email first." Button to resend confirmation |
| Google sign-in cancelled or failed | Back to `/auth/login` with "Google sign-in didn't complete." |
| Invite expired, cancelled or unknown | See §5.3. The page never reveals which of the three it was |
| Workspace deleted while signed in | Removed from the switcher; landing rules (§4) re-run |
| Network error while accepting | "We couldn't join you to <workspace>. Nothing was saved — try again." Retrying never creates a second membership |

## 9. Security and privacy

- Invite links carry a long random token. Only a hashed form is stored.
- The invite's email is partly masked on the wrong-account screen.
- Rate limits on sign-in, reset, sign-in-link and invite requests (per IP and per email).
- Invites are visible only to Owners and Admins of that workspace. Accepting runs as a single trusted database function (`accept_invitation`).
- Clients can only ever read data linked to their own client record (mvp-plan §3.2).

## 10. Analytics events (IDs only)

| Event | Properties | Sent from |
|---|---|---|
| `signed_in` | method | Server |
| `invite_sent` | kind (member / client), access role, channel (email / copied link) | Server |
| `invite_accepted` | kind, access role, days since sent | Server |
| `workspace_switched` | role in target workspace | Client |

## 11. Acceptance criteria

| ID | Criterion |
|---|---|
| SI-AC-01 | Any user can sign in from one page with Google, email + password or an email link; there is no role toggle |
| SI-AC-02 | After sign-in, an Owner lands on Dashboard, a Member on My work, and a Client on My project |
| SI-AC-03 | A user with no memberships is sent to workspace setup |
| SI-AC-04 | A deep link opened while signed out returns the user to that page after sign-in, if they have access |
| SI-AC-05 | An Admin can invite a Member; only the Owner can invite an Admin |
| SI-AC-06 | An invite opened while signed in as a different email cannot be accepted by that account |
| SI-AC-07 | An invite older than 7 days cannot be accepted; a resent invite works and the earlier link does not |
| SI-AC-08 | Accepting an invite twice (double-click, retry, reused link) creates one membership |
| SI-AC-09 | A new client accepting a portal invite never sees workspace setup and lands on My project |
| SI-AC-10 | A removed member gets no data from that workspace on their next request, without signing out |
| SI-AC-11 | Changing the role in the request while accepting an invite has no effect |
| SI-AC-12 | Freelancer workspaces show no team invite option |

## 12. Tests required

- **Unit:** landing-page rules (§4); invite state rules (pending → accepted / expired / cancelled).
- **Database:** invite acceptance is atomic and idempotent; a Member cannot create invites; an Admin cannot create an Admin invite; a client can read only their own client's data; a removed member's queries return nothing.
- **End-to-end:** member invite → accept with a new account → lands on My work; client invite → email link → lands on My project; wrong-account acceptance is refused; switcher moves between two workspaces.

## 13. Design changes needed

| Screen | Change |
|---|---|
| Sign-in | Remove Client/Workspace toggle, role description, "Keep me signed in" and the demo note |
| Team › Invite a member | Relabel "Role" to "Job title"; add **Access** (Member / Admin); keep "seats left"; "Add a user" becomes "Add a seat" (Owner only) |
| Account menu | Hide "New workspace" and "Add account" for MVP |
| New screens | Accept invite; wrong account; invite expired; "not part of any workspace". (Reset password screens exist.) |

## 14. Decisions

| ID | Decision | Date |
|---|---|---|
| SI-D-01 | Business workspaces have three internal access roles: Owner, Admin, Member. Clients are a separate external role. Job title is separate free text | 2026-10-26 |
| SI-D-02 | Clients sign in by email link by default, with Google as an option. They never see workspace setup and only see their own projects | 2026-10-26 |
| SI-D-03 | Invites expire after 7 days, can be resent or cancelled by Owners and Admins, and work only for the invited email | 2026-10-26 |
| SI-D-04 | The workspace is part of every app URL (e.g. `/w/meraki-studio/invoices/011`), using a short handle generated from the workspace name and editable by the Owner | 2026-10-26 |
| SI-D-05 | Only the Owner can make someone an Admin. Only Owners and Admins can grant client portal access | 2026-10-26 |
| SI-D-06 | "Add account" (several accounts signed in at once) is not in the MVP | 2026-10-26 |

## 15. Assumptions

| ID | Assumption |
|---|---|
| SI-AS-01 | Seat limits follow `pricing-and-entitlements.md`, which is still a draft awaiting approval |
| SI-AS-02 | Sessions last until sign-out or 30 days of inactivity; no "Keep me signed in" option |
| SI-AS-03 | Several contacts of one client may have portal access (changed from "one contact" when contacts were added; mvp-plan U14, PT-01) |

## 16. Open questions

None for this page.
