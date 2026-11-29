-- identity_and_workspaces
--
-- Tenant root (workspaces), membership with roles (workspace_members) and
-- per-person profiles. RLS is on for every table and denies by default.
--
-- Data API access: since Oct 2026 Supabase no longer grants new public tables to
-- anon/authenticated automatically, so every grant below is explicit and minimal.
-- anon gets nothing. authenticated may read (rows filtered by RLS) and update two
-- profile columns. Workspaces and memberships are written only by
-- public.create_workspace(), which runs as the function owner.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

create type public.workspace_kind as enum ('business', 'freelancer');
create type public.workspace_role as enum ('owner', 'admin', 'member', 'client');

-- ---------------------------------------------------------------------------
-- Private schema for security definer helpers.
-- Not listed in [api] schemas, so it is not reachable through the Data API.
-- authenticated needs USAGE so RLS policies can call the helpers.
-- ---------------------------------------------------------------------------

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  kind public.workspace_kind not null,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now()
);

comment on table public.workspaces is
  'Tenant root. Its id is the workspace_id used by every other tenant table.';

create index workspaces_created_by_idx on public.workspaces (created_by);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.workspace_role not null,
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

-- The primary key covers lookups by workspace; this covers "my workspaces".
create index workspace_members_user_id_idx on public.workspace_members (user_id);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text check (full_name is null or char_length(full_name) <= 200),
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 2048),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Exception to the "every table has workspace_id" rule: a profile belongs to a
-- person, and one person can belong to several workspaces (their own, plus any
-- they are invited to as team member or client). Visibility is still scoped by
-- shared workspace membership in the RLS policy below.
comment on table public.profiles is
  'One row per auth user. No workspace_id: a person can belong to several workspaces.';

-- ---------------------------------------------------------------------------
-- Helpers (security definer so policies can read memberships without
-- recursing into workspace_members RLS). Each one is scoped to auth.uid().
-- ---------------------------------------------------------------------------

create function private.is_workspace_member(
  ws uuid,
  roles public.workspace_role[] default null
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members m
    where m.workspace_id = ws
      and m.user_id = (select auth.uid())
      and (roles is null or m.role = any (roles))
  );
$$;

-- True when the caller and `other_user` share at least one workspace.
create function private.shares_workspace_with(other_user uuid)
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
  );
$$;

revoke execute on function private.is_workspace_member(uuid, public.workspace_role[]) from public, anon;
revoke execute on function private.shares_workspace_with(uuid) from public, anon;
grant execute on function private.is_workspace_member(uuid, public.workspace_role[]) to authenticated;
grant execute on function private.shares_workspace_with(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Profile on sign-up
-- ---------------------------------------------------------------------------

create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    -- Email sign-up sends full_name; Google sends name. Trimmed and capped so a
    -- long or blank value never blocks sign-up.
    left(
      coalesce(
        nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
        nullif(btrim(new.raw_user_meta_data ->> 'name'), '')
      ),
      200
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Users created before this migration (for example the test users) get a profile too.
insert into public.profiles (id, full_name)
select
  u.id,
  left(
    coalesce(
      nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(u.raw_user_meta_data ->> 'name'), '')
    ),
    200
  )
from auth.users u
on conflict (id) do nothing;

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function private.set_updated_at() from public, anon, authenticated;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- RPC: create a workspace with the caller as owner (one transaction)
-- ---------------------------------------------------------------------------

create function public.create_workspace(
  p_name text,
  p_kind public.workspace_kind
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_name text := btrim(p_name);
  v_id uuid;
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

  insert into public.workspaces (name, kind, created_by)
  values (v_name, p_kind, v_uid)
  returning id into v_id;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (v_id, v_uid, 'owner');

  return v_id;
end;
$$;

revoke execute on function public.create_workspace(text, public.workspace_kind) from public, anon;
grant execute on function public.create_workspace(text, public.workspace_kind) to authenticated;

-- ---------------------------------------------------------------------------
-- Grants (explicit; RLS then filters rows)
-- ---------------------------------------------------------------------------

revoke all on table public.workspaces, public.workspace_members, public.profiles from anon, authenticated;

grant select on table public.workspaces to authenticated;
grant select on table public.workspace_members to authenticated;
grant select on table public.profiles to authenticated;
grant update (full_name, avatar_url) on table public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security (deny by default; only the policies below allow access)
-- ---------------------------------------------------------------------------

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.profiles enable row level security;

-- workspaces: members can read. No insert/update/delete policies; creation is
-- only through create_workspace().
create policy "Members can view their workspaces"
  on public.workspaces
  for select
  to authenticated
  using (private.is_workspace_member(id));

-- workspace_members: visible to members of the same workspace. No write
-- policies yet (invites are a later task).
create policy "Members can view members of their workspaces"
  on public.workspace_members
  for select
  to authenticated
  using (private.is_workspace_member(workspace_id));

-- profiles: your own row, or people you share a workspace with.
create policy "Users can view own and co-member profiles"
  on public.profiles
  for select
  to authenticated
  using (
    id = (select auth.uid())
    or private.shares_workspace_with(id)
  );

-- profiles: update your own row only (column grants limit it to full_name, avatar_url).
create policy "Users can update own profile"
  on public.profiles
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
