# U12b — Settings › Workspace and Settings › Business and tax: screens

**Goal:** an Owner or Admin opens Settings from the sidebar and edits the workspace and the business behind it. The Workspace page covers name, time zone, working hours, handle, logo and brand colour, and Freelancer → Business conversion. The Business and tax page covers legal name, address, state, PIN, GST and defaults. Every section saves and reloads, errors show inline, unsaved edits aren't lost without a warning, and "Add business details" joins the setup checklist. Second of four prompts: U12a built the data and use cases. U12c adds payments, documents and portal defaults; U12d adds account and the danger zone.

**Read first:**
- mvp-plan unit U12 (Scope: Workspace, Business and tax; Rules; States; Acceptance) and its *As built* note, §3.5 (settings rows), §4.4 (sidebar).
- PG-01 §5 Step 3 (deferred fields; "Freelancers can switch to Business later"), PG-02 §6 (account menu: Settings).
- Pricing §3 (`branding.portal`), §6 (trials by type).
- `docs/specs/U12a-workspace-business-data.md` (*As built*: error codes, the two-call `updateWorkspace`, `createLogoUpload` → upload → `saveLogo`, handle limit, old-handle paths).
- `docs/specs/U11b-team-settings.md` (*As built*: action pattern with `loadMembership` and `refresh()`, `ConfirmDialog` controlled mode, the TM-04 empty state).
- `docs/specs/U10b-entitlements-api-plan-page.md` (`UpgradePrompt`, `loadPlan`), `docs/specs/U09b-dashboard-checklist.md`.
- `DESIGN.md` (§2 foundations, §4 page header and empty state, §6), and the prototype's settings CSS only: `.setw`, `.setn`, `.setc`, `.setf`, `.fset`, `.imgup`, `.imgv`, `.swl`, `.swc`, `.brprev`.
- Next 16 docs in `node_modules/next/dist/docs/`: `<Link>` `onNavigate` and "Blocking navigation" (`02-components/link.md`), server actions and `refresh()` under `cacheComponents`.

**Starting point:**
- `modules/settings/server.ts` exports `loadSettings`, `updateWorkspace`, `changeHandle`, `updateBusiness`, `createLogoUpload`, `saveLogo`, `removeLogo`, `updateBrandColor`, `convertToBusiness`. `index.ts` exports the schemas, `selectableStates`, `stateByCode`, `GST_RATES_BP`, `gstRateLabel`, `SUGGESTED_SAC_CODE`, `BRAND_COLORS`, `brandColorVar`, `LOGO_TYPES`, `LOGO_MAX_BYTES`, `formatWorkingHours`, `businessDetailsComplete`.
- `/settings/plan` (managers only) and `/settings/team` (staff; Members read-only) exist with no Settings navigation; the Plan page is reached from the sidebar plan card.
- `NAV_ITEMS` has Settings (`/settings`, managers, `available: false`). `SETUP_ITEMS["business-details"]` points to `/settings/business`, `available: false`.
- `FormField` lives in `app/auth/_components/`, so modules can't use it (U11b worked around this).
- There is no unsaved-changes guard anywhere yet.

**Build:**
- **Settings layout** `app/w/[handle]/(studio)/settings/layout.tsx`:
  - Two columns like the prototype's `.setw` (220px section nav card, content); on phones the nav becomes a horizontally scrolling row above the content.
  - Section nav (`modules/settings/components/settings-nav.tsx`), links with `aria-current="page"`, active item lilac. Group "Workspace": Workspace, Business and tax, Team (Business only), Plan. Only sections that exist are listed; U12c and U12d add theirs. A Member sees only Team (read-only, as U11b built it).
  - **`/settings`** (index): Owner and Admin redirect to `/settings/workspace`; anyone else gets the 404 until U12d adds Account.
- **Settings › Workspace** `settings/workspace/page.tsx` (Owner and Admin; others get the 404, U12-AC-03). `PageHeader`: eyebrow "Settings", title "Workspace", sub "How your workspace is named, when your team works, and how you look to clients." Cards, top to bottom:
  - **Workspace** (one form, one Save; `workspaceSchema` → `updateWorkspace`):
    - Business name ("Name you work under" for a Freelancer), 2–60, hint "How you appear across FlowDesk and to clients."
    - Time zone: `Combobox` over `Intl.supportedValuesOf("timeZone")`, labelled like "Asia/Kolkata (UTC+05:30)". Default stays `Asia/Kolkata`.
    - Working days: seven toggle buttons Mon–Sun (`aria-pressed`), at least one.
    - Starts and Ends: time inputs (`Input type="time"`, 30-minute steps), end after start.
    - Footer note under the hours: `formatWorkingHours` ("Mon–Sat, 10:00–19:00") and "Task time counts these hours only."
  - **Workspace link** (handle): shows the current address in mono (`<site>/w/acme`). "Change" opens a `Dialog` with the handle field (`handleSchema`) and the copy "Old links keep working and send people to the new address. Your old handle stays reserved for this workspace." On success: toast "Workspace link changed.", then `router.replace` to the same page under the new handle. Errors: `CONFLICT` on the field ("This handle is taken"), `RATE_LIMITED` as a form alert.
  - **Logo** (`logo-upload.tsx`, saves on its own, no Save button): the `.imgup` layout (72px square preview, title, hint "PNG, JPEG or WebP, up to 2 MB. A square logo on a plain background works best.", Upload / Change and Remove). Flow: check type and size in the browser (`logoUploadSchema`), `createLogoUploadAction` → upload to the signed URL with `XMLHttpRequest` showing `Progress` → `saveLogoAction`. Upload failure shows "Upload failed. Try again." with a retry; nothing is saved until `saveLogo` succeeds. Remove asks to confirm.
  - **Brand colour** (`brand-color-picker.tsx`, saves on click): the eight presets as `.swc` swatches (`role="radiogroup"`, names from `brandColorLabel`, colours from `brandColorVar`, no hex), plus "None". A small preview of the portal header (`.brprev`) with the logo and workspace name. Without `branding.portal`: the swatches are disabled and an `UpgradePrompt` sits above them (rule 9: `canBrand` from the loader, never a plan name). The note says "Used in your client portal." (U14 applies it).
  - **Switch to Business** (Freelancer workspaces only; the Owner sees the button, an Admin sees "Only the owner can switch the workspace to Business."): what changes ("Add your team, with roles and seats. New projects ask for review before tasks are done. You can't switch back."), the trial line when it applies ("Your trial moves to the Business trial and still ends on 03 Jan 2027." when the workspace is trialing, read from the studio's `loadPlan`; no line otherwise), and a `ConfirmDialog` with type-to-confirm on the workspace name. On success: toast "You're on a Business workspace now.", refresh; the card disappears and Team appears in the nav.
- **Settings › Business and tax** `settings/business/page.tsx` (Owner and Admin; others get the 404). `PageHeader`: eyebrow "Settings", title "Business and tax", sub "Printed on your quotations and invoices." One form, `businessSchema` → `updateBusiness`:
  - Legal name (hint "Printed on invoices."), Address line 1, Address line 2, City, State (`Select` over `selectableStates()`, labelled "Karnataka (29)"), PIN code (mono).
  - "I'm registered for GST" `Switch`. On: GSTIN (mono, upper-cased as typed). Off: the note "Not registered, so invoices go out without GST. This is usual below ₹20 lakh turnover. Check with your CA."
  - PAN (mono, optional), Default SAC code (mono, hint "998391 covers specialty design services."), Default GST rate (`Select` over `GST_RATES_BP` with `gstRateLabel`, default 18%).
  - ST-02 errors land on the GSTIN field with the schema's message ("This GSTIN is for Karnataka. Pick that state or check the number."). A server `VALIDATION` without a field shows as a form alert.
- **Shared form pieces:**
  - Move `FormField` and `FieldMessage` from `app/auth/_components/form-field.tsx` to `components/flowdesk/form-field.tsx` (auth imports the new path; no behaviour change), so modules can use them.
  - Sections use the existing `Card` with the `.setc` paddings and a `.setf` footer (Save button, then the error if any). No new card component. Each form's Save is disabled until something changes and while saving; success toasts "Changes saved."
- **Unsaved-changes guard** (U12 States), `components/flowdesk/navigation-guard.tsx`:
  - A `NavigationGuardProvider` in the studio layout, as in Next's "Blocking navigation" guide, and a `useUnsavedChanges(isDirty)` hook that registers a dirty form.
  - While a form is dirty: `beforeunload` covers reload and closing the tab; in-app links (sidebar, mobile nav, account menu, settings nav, breadcrumb) pass `onNavigate`, which stops the navigation and opens a `ConfirmDialog` "Leave without saving? Your changes on this page will be lost." (Stay / Leave). Leave navigates with `router.push`.
  - Known gap: the browser's back button inside the app isn't caught (Next has no API for it). With `cacheComponents` the page is kept in an Activity, so going back usually still shows the edits.
- **Server actions** `settings/workspace/actions.ts` and `settings/business/actions.ts`: `updateWorkspaceAction`, `changeHandleAction`, `createLogoUploadAction`, `saveLogoAction`, `removeLogoAction`, `updateBrandColorAction`, `convertToBusinessAction`, `updateBusinessAction`. Each one (rule 12): Zod-parse, `loadMembership` from the handle (`NOT_FOUND` if not staff), Owner/Admin check (Owner for conversion), one use case, `Result`, `refresh()` on success. The browser never sends a workspace ID or role.
- **Components** in `modules/settings/components/`: `settings-nav.tsx`, `workspace-form.tsx`, `handle-dialog.tsx`, `logo-upload.tsx`, `brand-color-picker.tsx`, `convert-to-business.tsx`, `business-form.tsx`.
- **Navigation and entry points:**
  - `NAV_ITEMS` Settings → `available: true` (managers). The breadcrumb follows from it.
  - Account menu: "Settings" for Owner and Admin (PG-02 §6), linking to `/settings`.
  - The sidebar plan card keeps its link to `/settings/plan`.
  - U11b's Freelancer Team empty state gets its link: "Switch to Business in Settings" → `/settings/workspace#switch-to-business`.
- **Setup checklist:** `business-details` → `available: true`, with its done check in `SETUP_CHECKS`: the workspace's settings row passes `businessDetailsComplete`. The check reads through a settings use case (`businessDetailsDone` in `modules/settings/server.ts`), so identity doesn't read the settings table itself (rule 5).
- **Analytics:** none new (`settings_updated` and `workspace_converted` fire in the use cases).

**Rules to enforce:** ST-01 (pages and actions for Owner and Admin; conversion Owner only), ST-02 (inline message), ST-04 (copy and redirect after change), ST-05 (one way, said before confirming). Rule 9 for brand colour.

**Hard constraints:**
- Rule 2: user-scoped client only; the logo goes straight from the browser to the signed upload URL.
- Rule 4: the browser validates for messages only; the use cases and database decide.
- Rule 5: pages import `modules/settings/server` and `index`; identity reaches settings through `server.ts` only.
- Rule 9: `canBrand` from entitlements, never a plan name.
- Rule 12: every action follows the five steps.
- Rules 7, 8, 11: no new dependency (`Intl.supportedValuesOf`, `XMLHttpRequest`).
- UI: `DESIGN.md` tokens and variants only; no `dark:`, hex, pixel radii or emoji; Lucide at `strokeWidth={1.8}`; mono for handle, GSTIN, PAN, PIN, SAC and times; dates like `03 Jan 2027`; sentence case.

**Assumptions** (followed unless you say otherwise):
- **Separate URLs per section** (`/settings/workspace`, `/settings/business`, …) with a shared section nav, not the prototype's single page with tabs. The checklist already links `/settings/business`, and each section has its own role rules.
- **Logo and brand colour live on the Workspace page**, as the plan lists them (the prototype puts the logo under Business details and the colour under Branding).
- **Logo and colour save immediately**; the text forms use Save. A file upload can't sit in an unsaved form, and one click on a swatch is its own change.
- **Team stays open to Members** (read-only list, §3.5, built in U11b). U12-AC-03's "any workspace settings URL" is read as every Settings page except Team; Plan already 404s for Members.
- **Fields the prototype shows but the plan doesn't** (business type, what you do, billing email, phone, website) aren't built.

**Deviations from the plan:**
- **U12 has four prompts** (recorded in `STATE.md` on 2026-12-20).
- **Back button not guarded** (see the guard above).

**Not in this prompt:**
- U12c: Payments, Documents (prefixes, next-number preview, U12-AC-04), Client portal defaults, "Add payment details".
- U12d: Account (name, avatar, email, sign-in methods, sign out other devices, delete account), the danger zone (U12-AC-05), the Settings index for Members.
- U14: the portal using the logo and colour. U22 and U27: documents using the business details.

**Acceptance (this prompt):**
- U12-AC-01 end to end: a GSTIN with a bad check character, and one for another state, are refused on the Business page with the message.
- U12-AC-02 end to end: after a handle change, an old deep link (`/w/<old>/settings/business`) opens the same page under the new handle.
- U12-AC-03 end to end: a Member opening `/settings`, `/settings/workspace`, `/settings/business` or `/settings/plan` gets the 404, and the Settings item isn't in their sidebar.

**Tests to write and run:**
- **Component** (`modules/settings/components/*.test.tsx`):
  - Workspace form: name limits, no working days, end before start, Save disabled until dirty.
  - Business form: GSTIN field shown only when registered, the ST-02 message on the GSTIN field, the not-registered note.
  - Brand colour: disabled with the upgrade prompt without `canBrand`; one click calls the action.
  - Logo upload: refuses a wrong type and a file over 2 MB before uploading; shows progress and the failure state (mocked `XMLHttpRequest`).
  - Convert card: Owner sees the button, Admin the note, type-to-confirm needed.
  - Settings nav: Team only for Business, active item marked.
- **Component** `components/flowdesk/navigation-guard.test.tsx`: a dirty form stops a link and shows the dialog; Stay keeps the page; Leave navigates; a clean form doesn't block; `beforeunload` registered only while dirty.
- **Unit:** the `business-details` done check in `load-setup-checklist.test.ts`; nav visibility of Settings by role.
- **End-to-end** `tests/e2e/settings/settings.spec.ts`:
  - Workspace: change name, time zone and working hours; reload; values kept; the sidebar shows the new name.
  - Handle change, then the old deep link redirects (U12-AC-02); a taken handle shows "This handle is taken".
  - Logo upload (PNG fixture), replace, remove; the preview updates.
  - Brand colour locked without `branding.portal`; picks and reloads with a plan override fixture.
  - Business: fill everything, save, reload; the checklist's "Add business details" goes from open to done.
  - U12-AC-01: bad check character and wrong state each show the message and don't save.
  - Convert a Freelancer workspace: confirm, Team appears in the nav, the card is gone.
  - Unsaved guard: edit, click a sidebar link, Stay, then Leave.
  - U12-AC-03 as a Member.
  - axe on both pages, the handle dialog and the convert dialog; both pages at 360 px.
- Existing suites still pass after the `FormField` move (auth component and e2e tests).

**Size:** about 20 source files (layout, index, 2 pages, 2 actions files, 7 components, form-field move, navigation guard, nav and checklist flips, account menu, team empty state), plus tests. At the limit; if it grows past it while building, the guard and the convert card move to U12c and I'll say so.

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test && pnpm test:e2e -- tests/e2e/settings tests/e2e/team tests/e2e/shell tests/e2e/auth
plus a runtime check of `/w/<handle>/settings/workspace` and `/settings/business` with `pnpm dev` as Owner, Admin and Member.

**Report back:** files changed · migrations added (none expected) · test results (passed / failed / not run) · deviations from the plan · follow-ups.

---

**Approved 2026-12-21 (founder, "go").**

**As built (2026-12-21):**
- **As drafted:** Settings layout and section nav, `/settings` index, Workspace and Business and tax pages, eight server actions, the seven components, the account menu's Settings link, the Settings sidebar item, "Add business details" with its done check (`businessDetailsDone` in `modules/settings/server.ts`), and the Freelancer team state's link to the switch. No migration.
- **Unsaved-changes guard without a provider:** `UnsavedChangesGuard` (`components/flowdesk/navigation-guard.tsx`) is rendered by each dirty form. It listens for clicks on the document in the capture phase, so it catches every same-site link, including ones in other modules (plan card, breadcrumb), before Next's `<Link>` sees them; no link component had to change. Reload and close use `beforeunload`. The back button isn't caught (as drafted).
- **Section list in `domain/sections.ts`** (`visibleSettingsSections`, `settingsLandingSlug`), so its role and kind rules are unit-tested. Time-zone choices in `domain/time-zones.ts`: the runtime's list with current spellings (Chrome still says `Asia/Calcutta`), labelled with the UTC offset.
- **Small shared pieces:** `SectionCard` and `settings-types.ts` (action types, `applyServerErrors`) in `modules/settings/components/`; the actions' access check and the page skeleton in `app/w/[handle]/(studio)/settings/_lib/`. `FormField` gained `inputClassName`, `maxLength` and `step`.
- **Fixes found by axe:** the Settings group label uses the muted colour (dim failed contrast on the white card), the hidden logo file input has a label, and the `Select` primitive's placeholder is muted instead of dim: unlike an input's placeholder it is real text, so it must pass contrast. This changes every Select's placeholder colour (`components/ui/select.tsx`).
- **Test changes outside the unit:** the dashboard, shell and team specs expect the Settings item and the second checklist item; the team spec checks "Invite your team" is ticked instead of the checklist disappearing (Add business details is still open). The unit tests for navigation and the checklist changed the same way.
- **The trial includes `branding.portal`,** so the branding e2e turns it off with an override to see the locked state.
- **Next keeps the previous page in an Activity:** after a handle change the page under the old handle stays in the DOM, hidden. The e2e reads only the visible address.
- **Size:** 21 new source files plus about 10 changed, one over the ~20 limit; the guard and convert card stayed in.
- **Not run separately:** a `pnpm dev` runtime check. The e2e suite drove both pages as Owner, Admin, Member and Freelancer on a production build at both sizes.
- **Pre-existing flake (not U12b):** `tests/e2e/auth/onboarding.spec.ts:57` at 360px sometimes finds two "Your name" inputs (one server-rendered, one client-rendered). It fails on `main`'s code too (3 of 6 runs locally); CI's one retry hides it.
