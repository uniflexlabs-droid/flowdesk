-- U12d: delete a workspace (mvp-plan U12 Danger zone, U12-AC-05, U11-AC-03).
--
--   * delete_workspace: the Owner, with the workspace name typed, ends every
--     membership and pending invite at once and marks the workspace deleted.
--     Nobody can open it from then on: every policy goes through membership.
--     The row and its data wait 30 days for the purge (founder, 2026-12-27).
--   * backstop triggers: no membership or invitation is ever added to a
--     deleted workspace, whoever writes it (functions, the secret key).
--   * purge_deleted_workspaces: the daily job's call. Deletes workspaces whose
--     30 days are up (every workspace_id row cascades, audit_log included) and
--     reserves their handles for good (ST-04).
--   * lapse_expired_trials skips deleted workspaces.

-- ---------------------------------------------------------------------------
-- workspaces.deleted_by
-- ---------------------------------------------------------------------------

-- Who deleted it, for support. No foreign key, like audit_log.actor_id: the
-- person may delete their account before the purge.
alter table public.workspaces
  add column deleted_by uuid,
  add constraint workspaces_deleted_by_deleted check (deleted_by is null or deleted_at is not null);

-- The purge job looks for due workspaces only.
create index workspaces_purge_after_idx
  on public.workspaces (purge_after)
  where deleted_at is not null;

-- ---------------------------------------------------------------------------
-- Backstops: nothing joins a deleted workspace
-- ---------------------------------------------------------------------------

create function private.refuse_deleted_workspace()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.workspaces w
    where w.id = new.workspace_id and w.deleted_at is not null
  ) then
    raise exception 'This workspace was deleted' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke execute on function private.refuse_deleted_workspace() from public, anon, authenticated, service_role;

create trigger workspace_members_refuse_deleted_workspace
  before insert on public.workspace_members
  for each row execute function private.refuse_deleted_workspace();

create trigger invitations_refuse_deleted_workspace
  before insert on public.invitations
  for each row execute function private.refuse_deleted_workspace();

-- ---------------------------------------------------------------------------
-- delete_workspace
-- ---------------------------------------------------------------------------

-- Owner only (ST-01 is narrower here than for other workspace settings). The
-- name must match exactly once trimmed, so a stray click can't delete. One
-- transaction: the audit entry, the invites, the memberships and the mark go
-- together or not at all. Pending invites are deleted so their links stop
-- working; accepted and cancelled ones stay as history until the purge.
create function public.delete_workspace(
  p_workspace_id uuid,
  p_confirm_name text,
  p_request_id text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_name text;
  v_staff bigint;
  v_clients bigint;
  v_invites bigint;
begin
  if private.require_manager(p_workspace_id) <> 'owner' then
    raise exception 'Only the Owner can delete the workspace' using errcode = '42501';
  end if;

  select w.name into v_name
  from public.workspaces w
  where w.id = p_workspace_id and w.deleted_at is null
  for update;
  if not found then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  if p_confirm_name is null or btrim(p_confirm_name) <> btrim(v_name) then
    raise exception 'Type the workspace name exactly as shown' using errcode = '22023';
  end if;

  select count(*) filter (where m.role in ('owner', 'admin', 'member')),
         count(*) filter (where m.role = 'client')
    into v_staff, v_clients
    from public.workspace_members m
   where m.workspace_id = p_workspace_id;

  with gone as (
    delete from public.invitations i
    where i.workspace_id = p_workspace_id and i.status = 'pending'
    returning 1
  )
  select count(*) into v_invites from gone;

  perform private.insert_audit(
    p_workspace_id, v_uid, 'workspace_deleted', 'workspace', p_workspace_id,
    jsonb_build_object('staff', v_staff, 'clients', v_clients, 'pending_invites', v_invites),
    p_request_id
  );

  update public.profiles set last_workspace_id = null
  where last_workspace_id = p_workspace_id;

  delete from public.workspace_members m where m.workspace_id = p_workspace_id;

  update public.workspaces
  set deleted_at = now(), purge_after = now() + interval '30 days', deleted_by = v_uid
  where id = p_workspace_id;
end;
$$;

revoke execute on function public.delete_workspace(uuid, text, text) from public, anon, authenticated, service_role;
grant execute on function public.delete_workspace(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- purge_deleted_workspaces
-- ---------------------------------------------------------------------------

-- Up to 50 due workspaces a run, oldest first; rows another run holds are
-- skipped. Their current and past handles go into reserved_handles first, so
-- an old portal or invite link can never lead to someone else's workspace.
-- Returns the purged IDs so the job can remove their Storage files. The
-- secret key only (the daily job).
create function public.purge_deleted_workspaces(p_now timestamptz default now())
returns table (workspace_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  r record;
begin
  if p_now is null then
    raise exception 'p_now is required' using errcode = '22023';
  end if;

  for r in
    select w.id, w.handle
      from public.workspaces w
     where w.deleted_at is not null and w.purge_after <= p_now
     order by w.purge_after
     limit 50
       for update skip locked
  loop
    insert into private.reserved_handles (handle)
    select r.handle
    union
    select h.handle from public.workspace_handle_history h where h.workspace_id = r.id
    on conflict do nothing;

    delete from public.workspaces w where w.id = r.id;

    return query select r.id;
  end loop;
end;
$$;

revoke execute on function public.purge_deleted_workspaces(timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.purge_deleted_workspaces(timestamptz) to service_role;

-- ---------------------------------------------------------------------------
-- lapse_expired_trials: skip deleted workspaces
-- ---------------------------------------------------------------------------

-- As in u10_entitlements, plus the deleted check: a deleted workspace has no
-- Owner to tell and is purged anyway.
create or replace function public.lapse_expired_trials(p_now timestamptz default now())
returns table (workspace_id uuid, owner_user_id uuid, moved_to_plan_key text, plan_name text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_version uuid;
  v_key text;
  v_name text;
  r record;
begin
  if p_now is null then
    raise exception 'p_now is required' using errcode = '22023';
  end if;

  select v.id, p.key, p.name into v_version, v_key, v_name
    from private.plans p
    join private.plan_versions v on v.plan_id = p.id and v.is_current
   where p.is_fallback;
  if not found then
    raise exception 'No fallback plan' using errcode = 'P0001';
  end if;

  for r in
    select s.id, s.workspace_id, s.plan_version_id
      from public.subscriptions s
     where s.status = 'trialing' and s.ended_at is null and s.trial_ends_at <= p_now
       and not exists (
         select 1 from public.workspaces w
          where w.id = s.workspace_id and w.deleted_at is not null
       )
     order by s.trial_ends_at
       for update skip locked
  loop
    update public.subscriptions set ended_at = greatest(p_now, started_at) where id = r.id;
    insert into public.subscriptions (workspace_id, plan_version_id, status, started_at)
    values (r.workspace_id, v_version, 'free', greatest(p_now, now()));

    perform private.insert_audit(
      r.workspace_id, null, 'subscription_lapsed', 'subscription', r.id,
      jsonb_build_object('from_status', 'trialing', 'moved_to', v_key), null
    );

    return query
      select r.workspace_id,
             (select m.user_id from public.workspace_members m
               where m.workspace_id = r.workspace_id and m.role = 'owner'),
             v_key, v_name;
  end loop;
end;
$$;

revoke execute on function public.lapse_expired_trials(timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.lapse_expired_trials(timestamptz) to service_role;
