-- u04_database_foundations
--
-- Shared database pieces every later unit leans on (mvp-plan U04):
--   * extensions used by later units (case-insensitive emails, trigram search, digests)
--   * audit_log, append-only, written only through write_audit / write_audit_system
--   * rate_limits and rate_limit_hit(), the Postgres-backed limiter behind lib/rate-limit.ts
--   * tables_without_rls(), which tests/rls/rls-enabled.test.ts uses to fail db:test
--     whenever a table in public has row-level security off
--
-- Helpers stay in schema private (Q-02). Functions the app or tests call through
-- the Data API must live in public, so those sit there with execute granted only
-- to the role that needs it. Supabase's default privileges grant every new table
-- and function in public to anon, authenticated and service_role, so each grant
-- below is revoked first and then given back explicitly.

-- ---------------------------------------------------------------------------
-- Extensions (schema extensions, never public)
-- ---------------------------------------------------------------------------

create extension if not exists citext with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- audit_log
-- ---------------------------------------------------------------------------

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  -- Who did it; null for jobs and webhooks. No foreign key on purpose: the row
  -- must outlive the person, and "on delete set null" would be an update, which
  -- this table refuses.
  actor_id uuid,
  -- object_action in snake_case, the same shape as analytics events.
  action text not null
    check (char_length(action) <= 64 and action ~ '^[a-z][a-z0-9]*(_[a-z0-9]+)+$'),
  entity_type text not null
    check (char_length(entity_type) <= 64 and entity_type ~ '^[a-z][a-z0-9_]*$'),
  entity_id uuid,
  summary jsonb not null default '{}'::jsonb
    check (jsonb_typeof(summary) = 'object' and pg_column_size(summary) <= 8192),
  request_id text check (request_id is null or char_length(request_id) <= 128),
  created_at timestamptz not null default now()
);

comment on table public.audit_log is
  'Append-only record of who changed what. Written only through write_audit (staff) and write_audit_system (jobs). No read policy until U45.';

-- The Activity page (U45) lists a workspace's entries newest first.
create index audit_log_workspace_created_idx on public.audit_log (workspace_id, created_at desc);

-- Nobody reads or writes the table directly. service_role keeps select so
-- tests and later jobs can check entries; it gets no insert, update, delete or
-- truncate, so even jobs go through write_audit_system.
revoke all on table public.audit_log from anon, authenticated, service_role;
grant select on table public.audit_log to service_role;

alter table public.audit_log enable row level security;
-- No policies: deny by default for anon and authenticated. Reads arrive in U45.

-- Append-only, also for the table owner and the dashboard: updates and
-- truncates always fail, and a delete only succeeds when the workspace itself
-- is gone (the "on delete cascade" from workspaces). Security definer so the
-- workspace check is never hidden by the caller's row-level security.
create function private.audit_log_append_only()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE'
     and not exists (select 1 from public.workspaces w where w.id = old.workspace_id) then
    return old;
  end if;
  raise exception 'audit_log is append-only (% refused)', lower(tg_op) using errcode = '42501';
end;
$$;

revoke execute on function private.audit_log_append_only() from public, anon, authenticated;

create trigger audit_log_no_update_or_delete
  before update or delete on public.audit_log
  for each row execute function private.audit_log_append_only();

create trigger audit_log_no_truncate
  before truncate on public.audit_log
  for each statement execute function private.audit_log_append_only();

-- Validates and inserts one entry. Called only by the two writers below, which
-- decide who the actor is; never reachable through the API.
create function private.insert_audit(
  p_workspace_id uuid,
  p_actor_id uuid,
  p_action text,
  p_entity_type text,
  p_entity_id uuid,
  p_summary jsonb,
  p_request_id text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_workspace_id is null then
    raise exception 'workspace_id is required' using errcode = '22023';
  end if;
  if p_action is null or char_length(p_action) > 64
     or p_action !~ '^[a-z][a-z0-9]*(_[a-z0-9]+)+$' then
    raise exception 'action must be object_action in snake_case' using errcode = '22023';
  end if;
  if p_entity_type is null or char_length(p_entity_type) > 64
     or p_entity_type !~ '^[a-z][a-z0-9_]*$' then
    raise exception 'entity_type must be snake_case' using errcode = '22023';
  end if;
  if p_summary is not null
     and (jsonb_typeof(p_summary) <> 'object' or pg_column_size(p_summary) > 8192) then
    raise exception 'summary must be a JSON object under 8 KB' using errcode = '22023';
  end if;
  if p_request_id is not null and char_length(p_request_id) > 128 then
    raise exception 'request_id is too long' using errcode = '22023';
  end if;

  insert into public.audit_log
    (workspace_id, actor_id, action, entity_type, entity_id, summary, request_id)
  values
    (p_workspace_id, p_actor_id, p_action, p_entity_type, p_entity_id,
     coalesce(p_summary, '{}'::jsonb), p_request_id)
  returning id into v_id;

  return v_id;
end;
$$;

revoke execute on function private.insert_audit(uuid, uuid, text, text, uuid, jsonb, text)
  from public, anon, authenticated;

-- Staff (Owner, Admin, Member) record what they did in their workspace. The
-- actor is always the caller; there is no parameter to name anyone else.
-- Clients, outsiders and anonymous callers are refused with 42501.
create function public.write_audit(
  p_workspace_id uuid,
  p_action text,
  p_entity_type text,
  p_entity_id uuid default null,
  p_summary jsonb default '{}'::jsonb,
  p_request_id text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Sign in to write audit entries' using errcode = '28000';
  end if;
  if coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) then
    raise exception 'Anonymous users cannot write audit entries' using errcode = '42501';
  end if;
  if not private.is_workspace_member(
    p_workspace_id,
    array['owner', 'admin', 'member']::public.workspace_role[]
  ) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  return private.insert_audit(
    p_workspace_id, v_uid, p_action, p_entity_type, p_entity_id, p_summary, p_request_id
  );
end;
$$;

revoke execute on function public.write_audit(uuid, text, text, uuid, jsonb, text)
  from public, anon, authenticated, service_role;
grant execute on function public.write_audit(uuid, text, text, uuid, jsonb, text) to authenticated;

-- Jobs and webhooks (secret-key client): no signed-in person, so the actor is null.
create function public.write_audit_system(
  p_workspace_id uuid,
  p_action text,
  p_entity_type text,
  p_entity_id uuid default null,
  p_summary jsonb default '{}'::jsonb,
  p_request_id text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.workspaces w where w.id = p_workspace_id) then
    raise exception 'Workspace not found' using errcode = '22023';
  end if;
  return private.insert_audit(
    p_workspace_id, null, p_action, p_entity_type, p_entity_id, p_summary, p_request_id
  );
end;
$$;

revoke execute on function public.write_audit_system(uuid, text, text, uuid, jsonb, text)
  from public, anon, authenticated, service_role;
grant execute on function public.write_audit_system(uuid, text, text, uuid, jsonb, text) to service_role;

-- ---------------------------------------------------------------------------
-- rate_limits
-- ---------------------------------------------------------------------------

-- Second recorded exception to "every table has workspace_id" (after profiles):
-- limits apply before anyone has a workspace (sign-in links, password resets,
-- public form posts), so a key isn't tied to a tenant. RLS is on with no
-- policies, anon and authenticated have no grants, and only service_role
-- reaches it, through rate_limit_hit().
create table public.rate_limits (
  -- SHA-256 hex of "<limit name>:<subject>", so no raw email or IP is stored (§2.10).
  key text primary key check (key ~ '^[0-9a-f]{64}$'),
  window_start timestamptz not null default now(),
  hits integer not null default 1 check (hits >= 1)
);

comment on table public.rate_limits is
  'Fixed-window counters for lib/rate-limit.ts. Keys are hashed. No workspace_id: limits run before a workspace exists.';

revoke all on table public.rate_limits from anon, authenticated, service_role;
-- delete is for the expired-row sweep job (follow-up once Inngest lands in U05).
grant select, insert, update, delete on table public.rate_limits to service_role;

alter table public.rate_limits enable row level security;
-- No policies: deny by default.

-- Records one hit and returns whether it is allowed. One atomic upsert, so two
-- concurrent hits can never both take the last slot. An expired window starts
-- again at this hit. hits stops growing just past the limit so it can't overflow.
create function public.rate_limit_hit(
  p_key text,
  p_window_seconds integer,
  p_max_hits integer
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_hits integer;
begin
  if p_key is null or p_key !~ '^[0-9a-f]{64}$' then
    raise exception 'key must be a SHA-256 hex digest' using errcode = '22023';
  end if;
  if p_window_seconds is null or p_window_seconds not between 1 and 86400 then
    raise exception 'window_seconds must be 1 to 86400' using errcode = '22023';
  end if;
  if p_max_hits is null or p_max_hits < 1 then
    raise exception 'max_hits must be at least 1' using errcode = '22023';
  end if;

  insert into public.rate_limits as r (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update
    set window_start = case
          when r.window_start <= now() - make_interval(secs => p_window_seconds) then now()
          else r.window_start
        end,
        hits = case
          when r.window_start <= now() - make_interval(secs => p_window_seconds) then 1
          else least(r.hits, p_max_hits) + 1
        end
  returning r.hits into v_hits;

  return v_hits <= p_max_hits;
end;
$$;

revoke execute on function public.rate_limit_hit(text, integer, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.rate_limit_hit(text, integer, integer) to service_role;

-- ---------------------------------------------------------------------------
-- RLS guard for tests
-- ---------------------------------------------------------------------------

-- Tables (and partitioned tables) in public with row-level security off.
-- tests/rls/rls-enabled.test.ts expects an empty list (U04-AC-01).
create function public.tables_without_rls()
returns setof text
language sql
stable
security invoker
set search_path = ''
as $$
  select c.relname::text
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind in ('r', 'p')
    and not c.relrowsecurity
  order by 1;
$$;

revoke execute on function public.tables_without_rls() from public, anon, authenticated, service_role;
grant execute on function public.tables_without_rls() to service_role;
