-- u06_identity_data
--
-- Finishes the identity model (mvp-plan U06, work order docs/specs/U06a-identity-data.md):
--   * role helpers in private (mvp-plan §3.2) that every later policy uses
--   * workspace handles: generated, never reserved, unique across current and
--     past handles, with private.reserved_handles and workspace_handle_history
--   * memberships carry client_id (client role) and job_title, with one Owner
--     per workspace and one owned workspace per account
--   * invitations, readable by managers, accepted only through accept_invitation
--   * create_workspace made idempotent and extended; set_last_workspace
--   * tighter visibility: clients see only their own membership and only staff
--     profiles, never other clients. Nothing is loosened.
--
-- Memberships and invitations still have no insert, update or delete grants
-- for anon or authenticated (ID-04): they change only through the security
-- definer functions below, or through the secret key in jobs and fixtures.

-- ---------------------------------------------------------------------------
-- Role helpers (private, security definer so policies can read memberships
-- without recursing into workspace_members' own policy). All scoped to auth.uid().
-- ---------------------------------------------------------------------------

create function private.my_role(ws uuid)
returns public.workspace_role
language sql
stable
security definer
set search_path = ''
as $$
  select m.role
  from public.workspace_members m
  where m.workspace_id = ws
    and m.user_id = (select auth.uid());
$$;

create function private.is_staff(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.my_role(ws) in ('owner', 'admin', 'member'), false);
$$;

create function private.is_manager(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.my_role(ws) in ('owner', 'admin'), false);
$$;

create function private.is_owner(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.my_role(ws) = 'owner', false);
$$;


-- ---------------------------------------------------------------------------
-- workspace_members: client link, job title, ownership rules
-- ---------------------------------------------------------------------------

-- client_id gets its foreign key when clients exist (U13). Until then the check
-- keeps the shape right: a client membership always names its client, staff never do.
alter table public.workspace_members
  add column client_id uuid,
  add column job_title text,
  add column updated_at timestamptz not null default now(),
  add constraint workspace_members_client_id_matches_role
    check ((role = 'client') = (client_id is not null)),
  add constraint workspace_members_job_title_length
    check (job_title is null or char_length(job_title) between 1 and 80);

-- Exactly one Owner per workspace (PG-02 §2), and one owned workspace per
-- account (SU-BR-08). The second index is also what makes create_workspace
-- safe against a double submit that slips past its lock.
create unique index workspace_members_one_owner_per_workspace
  on public.workspace_members (workspace_id) where role = 'owner';
create unique index workspace_members_one_owned_workspace_per_user
  on public.workspace_members (user_id) where role = 'owner';

create trigger workspace_members_set_updated_at
  before update on public.workspace_members
  for each row execute function private.set_updated_at();

-- For a client membership, the client record it belongs to; otherwise null.
create function private.my_client_id(ws uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.client_id
  from public.workspace_members m
  where m.workspace_id = ws
    and m.user_id = (select auth.uid())
    and m.role = 'client';
$$;

-- ---------------------------------------------------------------------------
-- Handles
-- ---------------------------------------------------------------------------

-- Words that can never be a workspace handle, so app routes and future public
-- URLs (storefront, help, status) stay free (mvp-plan §2.19 item 5). A global
-- list with no workspace_id: it lives in private, out of the Data API's reach,
-- and is the third recorded exception to hard rule 1 (founder, 2026-12-03).
create table private.reserved_handles (
  handle extensions.citext primary key
);

comment on table private.reserved_handles is
  'Handles no workspace may use. Global seed data; read only by private.generate_handle and the handle guard.';

insert into private.reserved_handles (handle) values
  ('admin'), ('api'), ('app'), ('store'), ('shop'), ('market'), ('marketplace'),
  ('www'), ('help'), ('support'), ('portal'), ('client'), ('clients'),
  ('w'), ('d'), ('p'), ('auth'), ('login'), ('logout'), ('signin'), ('signup'),
  ('sign-in'), ('sign-up'), ('onboarding'), ('invite'), ('invites'), ('settings'),
  ('styleguide'), ('dashboard'), ('static'), ('assets'), ('files'), ('mail'),
  ('email'), ('billing'), ('status'), ('blog'), ('docs'), ('pricing'), ('legal'),
  ('terms'), ('privacy'), ('security'), ('root'), ('system'), ('flowdesk'),
  ('uniflex'), ('workspace'), ('workspaces'), ('new'), ('null'), ('undefined');

alter table private.reserved_handles enable row level security;
revoke all on table private.reserved_handles from public, anon, authenticated, service_role;

-- Old handles keep redirecting to their workspace (U06b guard) and are never
-- handed to another workspace. Rows are written by the rename flow (U12).
create table public.workspace_handle_history (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  handle extensions.citext not null unique,
  created_at timestamptz not null default now()
);

create index workspace_handle_history_workspace_id_idx
  on public.workspace_handle_history (workspace_id);

-- First free handle for a name: lowercase letters and digits joined by single
-- hyphens, at most 40 characters, "workspace" when the name gives fewer than 3.
-- Reserved words, current handles and past handles are skipped by adding -2, -3 …
-- (ID-02). Two callers can still race for the same free handle;
-- create_workspace retries on the unique index.
create function private.generate_handle(p_name text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_base text;
  v_candidate text;
  v_suffix text;
  v_n integer := 1;
begin
  v_base := regexp_replace(lower(coalesce(p_name, '')), '[^a-z0-9]+', '-', 'g');
  v_base := rtrim(left(btrim(v_base, '-'), 40), '-');
  if char_length(v_base) < 3 then
    v_base := 'workspace';
  end if;

  v_candidate := v_base;
  -- With search_path = '', a bare = on citext would resolve to case-sensitive
  -- text equality and skip the citext indexes, so the operator is named.
  loop
    exit when not exists (select 1 from private.reserved_handles r where r.handle operator(extensions.=) v_candidate::extensions.citext)
      and not exists (select 1 from public.workspaces w where w.handle operator(extensions.=) v_candidate::extensions.citext)
      and not exists (select 1 from public.workspace_handle_history h where h.handle operator(extensions.=) v_candidate::extensions.citext);
    v_n := v_n + 1;
    v_suffix := '-' || v_n::text;
    v_candidate := rtrim(left(v_base, 40 - char_length(v_suffix)), '-') || v_suffix;
  end loop;

  return v_candidate;
end;
$$;

revoke execute on function private.generate_handle(text) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- workspaces: handle, setup fields, deletion dates
-- ---------------------------------------------------------------------------

alter table public.workspaces
  add column handle extensions.citext,
  add column team_size_band text,
  add column time_zone text not null default 'Asia/Kolkata',
  add column currency text not null default 'INR',
  add column deleted_at timestamptz,
  add column purge_after timestamptz,
  add column updated_at timestamptz not null default now();

-- Existing workspaces (DEV test data) get a handle, oldest first.
do $$
declare
  r record;
begin
  for r in select w.id, w.name from public.workspaces w order by w.created_at, w.id loop
    update public.workspaces set handle = private.generate_handle(r.name) where id = r.id;
  end loop;
end;
$$;

-- citext's ~ is case-insensitive, so the format check casts to text.
alter table public.workspaces
  alter column handle set not null,
  add constraint workspaces_handle_key unique (handle),
  add constraint workspaces_handle_format
    check (char_length(handle) between 3 and 40 and handle::text ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  -- Segmentation only, Business only (PG-01 Step 3); it never limits seats.
  add constraint workspaces_team_size_band_values
    check (team_size_band is null or (kind = 'business' and team_size_band in ('2-5', '6-10', '11-20', '21-50', '50+'))),
  add constraint workspaces_time_zone_length check (char_length(time_zone) between 1 and 64),
  -- India only in the MVP; foreign currency is post-MVP (A-08).
  add constraint workspaces_currency_inr check (currency = 'INR'),
  add constraint workspaces_purge_after_deleted check (purge_after is null or deleted_at is not null);

create trigger workspaces_set_updated_at
  before update on public.workspaces
  for each row execute function private.set_updated_at();

-- Last line of defence for U06-AC-02, whoever writes the row (functions, the
-- secret key, the dashboard): a handle is never reserved and never one that
-- another workspace used before.
create function private.workspaces_handle_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from private.reserved_handles r where r.handle operator(extensions.=) new.handle) then
    raise exception 'This handle is reserved' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.workspace_handle_history h
    where h.handle operator(extensions.=) new.handle and h.workspace_id <> new.id
  ) then
    raise exception 'This handle is taken' using errcode = '23505';
  end if;
  return new;
end;
$$;

revoke execute on function private.workspaces_handle_guard() from public, anon, authenticated, service_role;

create trigger workspaces_handle_guard
  before insert or update of handle on public.workspaces
  for each row execute function private.workspaces_handle_guard();

-- ---------------------------------------------------------------------------
-- profiles: last-used workspace (PG-02 §4 row 4)
-- ---------------------------------------------------------------------------

-- Not in the profiles update grant: it changes only through set_last_workspace,
-- which checks membership.
alter table public.profiles
  add column last_workspace_id uuid references public.workspaces (id) on delete set null;

create index profiles_last_workspace_id_idx on public.profiles (last_workspace_id);

-- ---------------------------------------------------------------------------
-- invitations
-- ---------------------------------------------------------------------------

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  kind text not null check (kind in ('member', 'client')),
  email extensions.citext not null
    check (char_length(email) between 3 and 320 and position('@' in email) > 1),
  role public.workspace_role not null,
  -- Foreign keys arrive with clients (U13) and contacts (U14).
  client_id uuid,
  contact_id uuid,
  job_title text check (job_title is null or char_length(job_title) between 1 and 80),
  -- SHA-256 (hex) of the token in the link. The raw token is never stored, so a
  -- database read can't be turned into a working invite link.
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  -- "Expired" is not a status: it is computed from expires_at (SI-BR-02).
  status text not null default 'pending' check (status in ('pending', 'accepted', 'cancelled')),
  invited_by uuid references auth.users (id) on delete set null,
  sent_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_by uuid references auth.users (id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A member invite makes an Admin or Member; a client invite makes a Client of one client record.
  constraint invitations_role_matches_kind check (
    (kind = 'member' and role in ('admin', 'member') and client_id is null and contact_id is null)
    or (kind = 'client' and role = 'client' and client_id is not null)
  ),
  constraint invitations_accepted_at_matches_status check ((status = 'accepted') = (accepted_at is not null))
);

-- One pending invite per email, kind and workspace (SI-BR-04): inviting again resends it.
create unique index invitations_one_pending_per_email
  on public.invitations (workspace_id, kind, email) where status = 'pending';
create index invitations_workspace_status_idx on public.invitations (workspace_id, status);
create index invitations_invited_by_idx on public.invitations (invited_by);
create index invitations_accepted_by_idx on public.invitations (accepted_by);

create trigger invitations_set_updated_at
  before update on public.invitations
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- create_workspace: extended and idempotent
-- ---------------------------------------------------------------------------

-- The two new arguments default to null so the existing callers (onboarding,
-- post-auth, fixtures) keep working until U07 passes them.
drop function public.create_workspace(text, public.workspace_kind);

create function public.create_workspace(
  p_name text,
  p_kind public.workspace_kind,
  p_team_size_band text default null,
  p_full_name text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_name text := btrim(p_name);
  v_full_name text := nullif(btrim(p_full_name), '');
  v_id uuid;
  v_attempt integer := 0;
  v_constraint text;
begin
  if v_uid is null then
    raise exception 'Sign in to create a workspace' using errcode = '28000';
  end if;
  -- Anonymous sign-ins (if ever enabled) carry the authenticated role too.
  if coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) then
    raise exception 'Anonymous users cannot create a workspace' using errcode = '42501';
  end if;

  if v_name is null or char_length(v_name) not between 2 and 80 then
    raise exception 'Workspace name must be 2 to 80 characters' using errcode = '22023';
  end if;
  if p_kind is null then
    raise exception 'Workspace kind is required' using errcode = '22023';
  end if;
  if p_team_size_band is not null
     and (p_kind <> 'business' or p_team_size_band not in ('2-5', '6-10', '11-20', '21-50', '50+')) then
    raise exception 'Team size is a Business choice: 2-5, 6-10, 11-20, 21-50 or 50+' using errcode = '22023';
  end if;
  if p_full_name is not null and (v_full_name is null or char_length(v_full_name) > 80) then
    raise exception 'Your name must be 1 to 80 characters' using errcode = '22023';
  end if;

  -- One caller at a time, so a double submit waits here and then finds the
  -- workspace the first call made (SU-AC-06, ID-01).
  perform pg_advisory_xact_lock(hashtextextended('create_workspace:' || v_uid::text, 0));

  select m.workspace_id into v_id
  from public.workspace_members m
  where m.user_id = v_uid and m.role = 'owner';
  if found then
    return v_id;
  end if;

  -- Another person can take the same free handle between generate_handle and
  -- the insert; the unique index catches it and the next try picks another.
  loop
    v_attempt := v_attempt + 1;
    begin
      insert into public.workspaces (name, kind, handle, team_size_band, created_by)
      values (v_name, p_kind, private.generate_handle(v_name), p_team_size_band, v_uid)
      returning id into v_id;
      exit;
    exception when unique_violation then
      get stacked diagnostics v_constraint = constraint_name;
      if v_constraint is distinct from 'workspaces_handle_key' or v_attempt >= 5 then
        raise;
      end if;
    end;
  end loop;

  -- The Owner role is set here, never from input (SU-BR-05).
  insert into public.workspace_members (workspace_id, user_id, role)
  values (v_id, v_uid, 'owner');

  if v_full_name is not null then
    update public.profiles set full_name = v_full_name where id = v_uid;
  end if;

  return v_id;
end;
$$;

revoke execute on function public.create_workspace(text, public.workspace_kind, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.create_workspace(text, public.workspace_kind, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- accept_invitation
-- ---------------------------------------------------------------------------

-- Joins the caller to the invite's workspace with the invite's role and client
-- (SI-BR-07), or returns the membership they already have. Every reason an
-- invite can't be used (unknown, cancelled, expired, already used by someone
-- else) gives the same P0002, so the error says nothing about other people's invites.
create function public.accept_invitation(p_token text)
returns table (workspace_id uuid, role public.workspace_role)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
  v_invite public.invitations%rowtype;
  v_email text;
  v_confirmed_at timestamptz;
  v_existing public.workspace_role;
begin
  if v_uid is null then
    raise exception 'Sign in to accept an invite' using errcode = '28000';
  end if;
  if coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) then
    raise exception 'Anonymous users cannot accept an invite' using errcode = '42501';
  end if;

  if p_token is null or char_length(p_token) not between 16 and 256 then
    raise exception 'This invite has expired or was cancelled' using errcode = 'P0002';
  end if;

  -- Locked, so a double click or a retry waits for the first call and then
  -- sees the invite already accepted (SI-AC-08).
  select i.* into v_invite
  from public.invitations i
  where i.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
  for update;

  if not found then
    raise exception 'This invite has expired or was cancelled' using errcode = 'P0002';
  end if;

  if v_invite.status = 'accepted' then
    -- A repeat by the person who accepted it returns their membership (SI-BR-05).
    if v_invite.accepted_by = v_uid then
      select m.role into v_existing
      from public.workspace_members m
      where m.workspace_id = v_invite.workspace_id and m.user_id = v_uid;
      if found then
        return query select v_invite.workspace_id, v_existing;
        return;
      end if;
    end if;
    raise exception 'This invite has expired or was cancelled' using errcode = 'P0002';
  end if;

  if v_invite.status <> 'pending' or v_invite.expires_at <= now() then
    raise exception 'This invite has expired or was cancelled' using errcode = 'P0002';
  end if;

  -- Only the invited address, confirmed, can use the invite (SI-BR-01).
  select u.email, u.email_confirmed_at into v_email, v_confirmed_at
  from auth.users u
  where u.id = v_uid;

  if v_confirmed_at is null or v_email is null
     or lower(v_email) <> lower(v_invite.email::text) then
    raise exception 'This invite is for a different email' using errcode = '42501';
  end if;

  -- Seat limits for member invites arrive with plans (U10, ID-03).

  select m.role into v_existing
  from public.workspace_members m
  where m.workspace_id = v_invite.workspace_id and m.user_id = v_uid;

  if not found then
    insert into public.workspace_members (workspace_id, user_id, role, client_id, job_title)
    values (v_invite.workspace_id, v_uid, v_invite.role, v_invite.client_id, v_invite.job_title);
    v_existing := v_invite.role;
  end if;

  -- Membership and acceptance together, or neither (SI-BR-06). An existing
  -- member keeps their role; the invite is closed so it stops counting as pending.
  update public.invitations
  set status = 'accepted', accepted_by = v_uid, accepted_at = now()
  where id = v_invite.id;

  return query select v_invite.workspace_id, v_existing;
end;
$$;

revoke execute on function public.accept_invitation(text) from public, anon, authenticated, service_role;
grant execute on function public.accept_invitation(text) to authenticated;

-- ---------------------------------------------------------------------------
-- set_last_workspace
-- ---------------------------------------------------------------------------

create function public.set_last_workspace(p_workspace_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Sign in first' using errcode = '28000';
  end if;
  if p_workspace_id is null or not private.is_workspace_member(p_workspace_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  update public.profiles set last_workspace_id = p_workspace_id where id = v_uid;
end;
$$;

revoke execute on function public.set_last_workspace(uuid) from public, anon, authenticated, service_role;
grant execute on function public.set_last_workspace(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Profile visibility: staff see every co-member; a client sees staff only
-- ---------------------------------------------------------------------------

-- True when the caller and `other_user` share a workspace in which at least one
-- of them is staff. Two clients of the same studio never see each other.
create function private.can_see_profile(other_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members mine
    join public.workspace_members theirs
      on theirs.workspace_id = mine.workspace_id
    where mine.user_id = (select auth.uid())
      and theirs.user_id = other_user
      and (mine.role <> 'client' or theirs.role <> 'client')
  );
$$;

drop policy "Users can view own and co-member profiles" on public.profiles;
drop function private.shares_workspace_with(uuid);

create policy "Users see their own profile and the people they work with"
  on public.profiles
  for select
  to authenticated
  using (
    id = (select auth.uid())
    or private.can_see_profile(id)
  );

-- ---------------------------------------------------------------------------
-- Grants (explicit; RLS then filters rows)
-- ---------------------------------------------------------------------------

revoke all on table public.workspace_handle_history, public.invitations from anon, authenticated, service_role;

grant select on table public.workspace_handle_history to authenticated;
grant select on table public.invitations to authenticated;
-- The secret key writes these in jobs, the U12 rename flow and test fixtures.
grant select, insert, update, delete on table public.workspace_handle_history to service_role;
grant select, insert, update, delete on table public.invitations to service_role;

revoke execute on function private.my_role(uuid) from public, anon;
revoke execute on function private.is_staff(uuid) from public, anon;
revoke execute on function private.is_manager(uuid) from public, anon;
revoke execute on function private.is_owner(uuid) from public, anon;
revoke execute on function private.my_client_id(uuid) from public, anon;
revoke execute on function private.can_see_profile(uuid) from public, anon;
grant execute on function private.my_role(uuid) to authenticated;
grant execute on function private.is_staff(uuid) to authenticated;
grant execute on function private.is_manager(uuid) to authenticated;
grant execute on function private.is_owner(uuid) to authenticated;
grant execute on function private.my_client_id(uuid) to authenticated;
grant execute on function private.can_see_profile(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.workspace_handle_history enable row level security;
alter table public.invitations enable row level security;

-- Any member, clients included, so an old link still finds the workspace.
create policy "Members can view their workspace's past handles"
  on public.workspace_handle_history
  for select
  to authenticated
  using (private.is_workspace_member(workspace_id));

-- Owner and Admin manage invites; Members and clients never see them.
create policy "Managers can view their workspace's invitations"
  on public.invitations
  for select
  to authenticated
  using (private.is_manager(workspace_id));

-- Your own membership always; staff see the team; managers also see client
-- memberships (portal access, U14). A client never sees anyone else's.
drop policy "Members can view members of their workspaces" on public.workspace_members;

create policy "People see their own membership, staff the team, managers everyone"
  on public.workspace_members
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or private.is_manager(workspace_id)
    or (role <> 'client' and private.is_staff(workspace_id))
  );
