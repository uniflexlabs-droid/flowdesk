-- u11_team_invites
--
-- Team management for Business workspaces (mvp-plan U11, work order
-- docs/specs/U11a-team-invites-data.md):
--   * invitations.name, the name the inviter typed (PG-02 §5.1)
--   * invite_member, resend_invitation, cancel_invitation: the only ways the
--     app writes invitations (no table grants for authenticated, ID-04)
--   * update_member, remove_member, transfer_ownership: the only ways the app
--     changes memberships after joining
--   * team_members: the team list with emails, which profiles don't hold
--   * peek_invitation: what the invite page may show before anyone signs in
--
-- Who may do what (mvp-plan §3.5, TM-01, TM-02, SI-D-05) is decided here, in
-- each function, so a direct request gets the same answer as the screens.
-- Errors: 42501 not allowed · 53400 no free seat · 23505 already a member or
-- already owns a workspace · P0002 no such invite or member · 22023 bad input.
-- Every change writes its audit entry in the same transaction (§2.10).

-- ---------------------------------------------------------------------------
-- invitations.name
-- ---------------------------------------------------------------------------

-- Nullable: client invites (U14) take the contact's name, and fixture rows
-- from earlier units have none. invite_member always sets it.
alter table public.invitations
  add column name text check (name is null or char_length(name) between 1 and 80);

-- ---------------------------------------------------------------------------
-- Shared helpers (private, not reachable through the API)
-- ---------------------------------------------------------------------------

-- A link token: 32 random bytes, base64url without padding (43 characters).
-- Returned to the caller once; only its SHA-256 is stored (PG-02 §9).
create function private.new_invite_token()
returns text
language sql
volatile
set search_path = ''
as $$
  select translate(rtrim(encode(extensions.gen_random_bytes(32), 'base64'), '='), '+/', '-_');
$$;

create function private.invite_token_hash(p_token text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(extensions.digest(p_token, 'sha256'), 'hex');
$$;

-- Refuses the caller unless they're signed in, not anonymous, and Owner or
-- Admin of the workspace. Returns their role.
create function private.require_manager(p_workspace_id uuid)
returns public.workspace_role
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role public.workspace_role;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in to continue' using errcode = '28000';
  end if;
  if coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  v_role := private.my_role(p_workspace_id);
  if v_role is null or v_role not in ('owner', 'admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return v_role;
end;
$$;

-- Takes the workspace's seat lock (shared with accept_invitation) and raises
-- 53400 unless one more seat fits: staff plus pending, unexpired member
-- invites, against the plan's effective seats (TM-03).
create function private.assert_seat_free(p_workspace_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enabled boolean;
  v_limit bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended('seats:' || p_workspace_id::text, 0));
  select e.enabled, e.limit_value into v_enabled, v_limit
    from private.entitlement(p_workspace_id, 'seats.included') e;
  if not coalesce(v_enabled, false)
     or (v_limit is not null and private.usage(p_workspace_id, 'seats.included') + 1 > v_limit) then
    raise exception 'This workspace has no free seats' using errcode = '53400';
  end if;
end;
$$;

revoke execute on function private.new_invite_token() from public, anon, authenticated;
revoke execute on function private.invite_token_hash(text) from public, anon, authenticated;
revoke execute on function private.require_manager(uuid) from public, anon, authenticated;
revoke execute on function private.assert_seat_free(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- invite_member
-- ---------------------------------------------------------------------------

-- Invites one email to a Business workspace as Member or Admin. If that email
-- already has a pending invite, it is resent instead (SI-BR-04): new token,
-- expiry reset, details replaced. Returns the raw token once, for the email
-- or the copied link.
create function public.invite_member(
  p_workspace_id uuid,
  p_email text,
  p_name text,
  p_job_title text,
  p_role public.workspace_role,
  p_request_id text default null
)
returns table (
  invitation_id uuid,
  token text,
  resent boolean,
  expires_at timestamptz,
  workspace_name text,
  inviter_name text
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
  v_actor public.workspace_role;
  v_kind public.workspace_kind;
  v_email text := lower(btrim(p_email));
  v_name text := nullif(btrim(p_name), '');
  v_job_title text := nullif(btrim(p_job_title), '');
  v_existing public.invitations%rowtype;
  v_token text := private.new_invite_token();
  v_id uuid;
  v_expires timestamptz := now() + interval '7 days';
  v_resent boolean := false;
begin
  v_actor := private.require_manager(p_workspace_id);

  if v_email is null or char_length(v_email) not between 3 and 320 or position('@' in v_email) <= 1 then
    raise exception 'Enter a valid email' using errcode = '22023';
  end if;
  if v_name is null or char_length(v_name) > 80 then
    raise exception 'Name must be 1 to 80 characters' using errcode = '22023';
  end if;
  if v_job_title is not null and char_length(v_job_title) > 80 then
    raise exception 'Job title must be at most 80 characters' using errcode = '22023';
  end if;
  if p_role is null or p_role not in ('admin', 'member') then
    raise exception 'Access must be Member or Admin' using errcode = '22023';
  end if;

  select w.kind into v_kind from public.workspaces w where w.id = p_workspace_id;
  -- Freelancer workspaces have no team (SI-AC-12, TM-04).
  if v_kind is distinct from 'business' then
    raise exception 'Switch to Business to add your team' using errcode = '42501';
  end if;

  -- Only the Owner makes Admins (SI-D-05, TM-01).
  if p_role = 'admin' and v_actor <> 'owner' then
    raise exception 'Only the Owner can invite an Admin' using errcode = '42501';
  end if;

  -- SI-BR-08
  if exists (
    select 1
    from public.workspace_members m
    join auth.users u on u.id = m.user_id
    where m.workspace_id = p_workspace_id and lower(u.email) = v_email
  ) then
    raise exception 'Already in this workspace' using errcode = '23505';
  end if;

  select i.* into v_existing
  from public.invitations i
  where i.workspace_id = p_workspace_id and i.kind = 'member'
    and i.email = v_email::extensions.citext and i.status = 'pending'
  for update;

  if found then
    -- An Admin can't touch an invite that makes an Admin (TM-01).
    if v_existing.role = 'admin' and v_actor <> 'owner' then
      raise exception 'Only the Owner can change an Admin invite' using errcode = '42501';
    end if;
    -- A live pending invite already holds its seat; an expired one doesn't.
    if v_existing.expires_at <= now() then
      perform private.assert_seat_free(p_workspace_id);
    end if;
    update public.invitations
    set token_hash = private.invite_token_hash(v_token),
        name = v_name,
        job_title = v_job_title,
        role = p_role,
        invited_by = v_uid,
        sent_at = now(),
        expires_at = v_expires
    where id = v_existing.id;
    v_id := v_existing.id;
    v_resent := true;
  else
    perform private.assert_seat_free(p_workspace_id);
    insert into public.invitations
      (workspace_id, kind, email, role, name, job_title, token_hash, invited_by, sent_at, expires_at)
    values
      (p_workspace_id, 'member', v_email, p_role, v_name, v_job_title,
       private.invite_token_hash(v_token), v_uid, now(), v_expires)
    returning id into v_id;
  end if;

  perform private.insert_audit(
    p_workspace_id, v_uid,
    case when v_resent then 'invitation_resent' else 'invitation_created' end,
    'invitation', v_id, jsonb_build_object('kind', 'member', 'role', p_role), p_request_id
  );

  return query
  select v_id, v_token, v_resent, v_expires, w.name,
         (select p.full_name from public.profiles p where p.id = v_uid)
  from public.workspaces w
  where w.id = p_workspace_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- resend_invitation
-- ---------------------------------------------------------------------------

-- New link for a pending invite: the old link stops working and the expiry
-- resets (SI-BR-03). The app emails it (resend) or shows it ("Copy new link",
-- founder 2026-12-20); the database can't tell them apart and needn't.
create function public.resend_invitation(p_invitation_id uuid, p_request_id text default null)
returns table (
  invitation_id uuid,
  token text,
  expires_at timestamptz,
  email text,
  name text,
  role public.workspace_role,
  kind text,
  workspace_name text,
  inviter_name text
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
  v_actor public.workspace_role;
  v_invite public.invitations%rowtype;
  v_token text := private.new_invite_token();
  v_expires timestamptz := now() + interval '7 days';
begin
  select i.* into v_invite from public.invitations i where i.id = p_invitation_id;
  if not found then
    raise exception 'Invite not found' using errcode = 'P0002';
  end if;
  v_actor := private.require_manager(v_invite.workspace_id);

  -- Locked only after the role check, so outsiders can't hold the row.
  select i.* into v_invite from public.invitations i where i.id = p_invitation_id for update;
  if v_invite.status <> 'pending' then
    raise exception 'Invite not found' using errcode = 'P0002';
  end if;
  if v_invite.role = 'admin' and v_actor <> 'owner' then
    raise exception 'Only the Owner can change an Admin invite' using errcode = '42501';
  end if;
  if v_invite.kind = 'member' and v_invite.expires_at <= now() then
    perform private.assert_seat_free(v_invite.workspace_id);
  end if;

  update public.invitations
  set token_hash = private.invite_token_hash(v_token),
      invited_by = v_uid,
      sent_at = now(),
      expires_at = v_expires
  where id = v_invite.id;

  perform private.insert_audit(
    v_invite.workspace_id, v_uid, 'invitation_resent', 'invitation', v_invite.id,
    jsonb_build_object('kind', v_invite.kind, 'role', v_invite.role), p_request_id
  );

  return query
  select v_invite.id, v_token, v_expires, v_invite.email::text, v_invite.name, v_invite.role,
         v_invite.kind, w.name, (select p.full_name from public.profiles p where p.id = v_uid)
  from public.workspaces w
  where w.id = v_invite.workspace_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- cancel_invitation
-- ---------------------------------------------------------------------------

-- Pending → cancelled; the link stops working and the seat frees up. Running
-- it again on a cancelled invite changes nothing.
create function public.cancel_invitation(p_invitation_id uuid, p_request_id text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_actor public.workspace_role;
  v_invite public.invitations%rowtype;
begin
  select i.* into v_invite from public.invitations i where i.id = p_invitation_id;
  if not found then
    raise exception 'Invite not found' using errcode = 'P0002';
  end if;
  v_actor := private.require_manager(v_invite.workspace_id);

  select i.* into v_invite from public.invitations i where i.id = p_invitation_id for update;
  if v_invite.role = 'admin' and v_actor <> 'owner' then
    raise exception 'Only the Owner can change an Admin invite' using errcode = '42501';
  end if;
  if v_invite.status = 'cancelled' then
    return;
  end if;
  if v_invite.status <> 'pending' then
    raise exception 'Invite not found' using errcode = 'P0002';
  end if;

  update public.invitations set status = 'cancelled' where id = v_invite.id;

  perform private.insert_audit(
    v_invite.workspace_id, v_uid, 'invitation_cancelled', 'invitation', v_invite.id,
    jsonb_build_object('kind', v_invite.kind, 'role', v_invite.role), p_request_id
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- update_member
-- ---------------------------------------------------------------------------

-- Changes a team member's access and job title. The Owner is never changed
-- here (TM-02). Admin ↔ Member only by the Owner; Admins edit Members' job
-- titles only (TM-01). Client memberships are managed as portal access (U14).
create function public.update_member(
  p_workspace_id uuid,
  p_user_id uuid,
  p_role public.workspace_role,
  p_job_title text,
  p_request_id text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_actor public.workspace_role;
  v_target public.workspace_role;
  v_job_title text := nullif(btrim(p_job_title), '');
begin
  v_actor := private.require_manager(p_workspace_id);

  if p_role is null or p_role not in ('admin', 'member') then
    raise exception 'Access must be Member or Admin' using errcode = '22023';
  end if;
  if v_job_title is not null and char_length(v_job_title) > 80 then
    raise exception 'Job title must be at most 80 characters' using errcode = '22023';
  end if;

  select m.role into v_target
  from public.workspace_members m
  where m.workspace_id = p_workspace_id and m.user_id = p_user_id
  for update;
  if not found or v_target = 'client' then
    raise exception 'Member not found' using errcode = 'P0002';
  end if;
  if v_target = 'owner' or p_user_id = v_uid then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_actor <> 'owner' and (v_target = 'admin' or p_role = 'admin') then
    raise exception 'Only the Owner can change Admin access' using errcode = '42501';
  end if;

  update public.workspace_members
  set role = p_role, job_title = v_job_title
  where workspace_id = p_workspace_id and user_id = p_user_id;

  perform private.insert_audit(
    p_workspace_id, v_uid, 'member_updated', 'workspace_member', p_user_id,
    jsonb_build_object('from_role', v_target, 'to_role', p_role), p_request_id
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- remove_member
-- ---------------------------------------------------------------------------

-- Removes a team member. They lose access on their next request, because every
-- guard reads the membership (SI-BR-10). Never the Owner, never yourself; an
-- Admin removes Members only (TM-01, TM-02). Returns the removed role.
create function public.remove_member(p_workspace_id uuid, p_user_id uuid, p_request_id text default null)
returns public.workspace_role
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_actor public.workspace_role;
  v_target public.workspace_role;
begin
  v_actor := private.require_manager(p_workspace_id);

  select m.role into v_target
  from public.workspace_members m
  where m.workspace_id = p_workspace_id and m.user_id = p_user_id
  for update;
  if not found or v_target = 'client' then
    raise exception 'Member not found' using errcode = 'P0002';
  end if;
  if v_target = 'owner' then
    raise exception 'The Owner can''t be removed' using errcode = '42501';
  end if;
  if p_user_id = v_uid then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_actor <> 'owner' and v_target = 'admin' then
    raise exception 'Only the Owner can remove an Admin' using errcode = '42501';
  end if;

  delete from public.workspace_members
  where workspace_id = p_workspace_id and user_id = p_user_id;

  perform private.insert_audit(
    p_workspace_id, v_uid, 'member_removed', 'workspace_member', p_user_id,
    jsonb_build_object('role', v_target), p_request_id
  );

  return v_target;
end;
$$;

-- ---------------------------------------------------------------------------
-- transfer_ownership
-- ---------------------------------------------------------------------------

-- Makes an existing Admin the Owner; the old Owner becomes Admin (TM-02).
-- One owned workspace per account (SU-BR-08): an Admin who owns another
-- workspace can't take this one. The old Owner is demoted first so the
-- one-Owner index holds at every step.
create function public.transfer_ownership(p_workspace_id uuid, p_new_owner_id uuid, p_request_id text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_target public.workspace_role;
begin
  if private.require_manager(p_workspace_id) <> 'owner' then
    raise exception 'Only the Owner can transfer ownership' using errcode = '42501';
  end if;

  select m.role into v_target
  from public.workspace_members m
  where m.workspace_id = p_workspace_id and m.user_id = p_new_owner_id
  for update;
  if not found or v_target <> 'admin' then
    raise exception 'Ownership can only go to an Admin' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.workspace_members m
    where m.user_id = p_new_owner_id and m.role = 'owner'
  ) then
    raise exception 'This person already owns a workspace' using errcode = '23505';
  end if;

  update public.workspace_members set role = 'admin'
  where workspace_id = p_workspace_id and user_id = v_uid;
  update public.workspace_members set role = 'owner'
  where workspace_id = p_workspace_id and user_id = p_new_owner_id;

  perform private.insert_audit(
    p_workspace_id, v_uid, 'ownership_transferred', 'workspace', p_workspace_id,
    jsonb_build_object('from_user_id', v_uid, 'to_user_id', p_new_owner_id), p_request_id
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- team_members
-- ---------------------------------------------------------------------------

-- The team (Owner, Admins, Members) with their sign-in emails, for staff of
-- the workspace only (§3.5: Members read the list). Clients and outsiders get
-- no rows. Emails come from auth.users, which the API never exposes.
create function public.team_members(p_workspace_id uuid)
returns table (
  user_id uuid,
  full_name text,
  email text,
  job_title text,
  role public.workspace_role,
  joined_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id, p.full_name, u.email::text, m.job_title, m.role, m.created_at
  from public.workspace_members m
  join auth.users u on u.id = m.user_id
  left join public.profiles p on p.id = m.user_id
  where m.workspace_id = p_workspace_id
    and m.role in ('owner', 'admin', 'member')
    and private.is_staff(p_workspace_id)
  order by case m.role when 'owner' then 0 when 'admin' then 1 else 2 end,
           lower(coalesce(p.full_name, u.email::text));
$$;

-- ---------------------------------------------------------------------------
-- peek_invitation
-- ---------------------------------------------------------------------------

-- What /invite/[token] may show, signed in or not (PG-02 §5.3). Anyone holding
-- a live token may see who it's for: that is how the page prefills and locks
-- the email. An accepted invite says only that (SI-BR-05: the page offers
-- sign-in). Unknown, cancelled and expired look the same (PG-02 §8).
-- The caller rate-limits by IP.
create function public.peek_invitation(p_token text)
returns table (
  state text,
  kind text,
  role public.workspace_role,
  email text,
  workspace_name text,
  workspace_handle text,
  inviter_name text,
  sent_at timestamptz,
  expires_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_invite public.invitations%rowtype;
begin
  if p_token is not null and char_length(p_token) between 16 and 256 then
    select i.* into v_invite
    from public.invitations i
    where i.token_hash = private.invite_token_hash(p_token);
  end if;

  if v_invite.id is null
     or v_invite.status = 'cancelled'
     or (v_invite.status = 'pending' and v_invite.expires_at <= now()) then
    return query select 'unusable'::text, null::text, null::public.workspace_role, null::text,
      null::text, null::text, null::text, null::timestamptz, null::timestamptz;
    return;
  end if;

  if v_invite.status = 'accepted' then
    return query select 'accepted'::text, null::text, null::public.workspace_role, null::text,
      null::text, null::text, null::text, null::timestamptz, null::timestamptz;
    return;
  end if;

  return query
  select 'pending'::text, v_invite.kind, v_invite.role, v_invite.email::text, w.name,
         w.handle::text, (select p.full_name from public.profiles p where p.id = v_invite.invited_by),
         v_invite.sent_at, v_invite.expires_at
  from public.workspaces w
  where w.id = v_invite.workspace_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants (Supabase grants new public functions to every API role by default)
-- ---------------------------------------------------------------------------

revoke execute on function public.invite_member(uuid, text, text, text, public.workspace_role, text)
  from public, anon, authenticated, service_role;
revoke execute on function public.resend_invitation(uuid, text) from public, anon, authenticated, service_role;
revoke execute on function public.cancel_invitation(uuid, text) from public, anon, authenticated, service_role;
revoke execute on function public.update_member(uuid, uuid, public.workspace_role, text, text)
  from public, anon, authenticated, service_role;
revoke execute on function public.remove_member(uuid, uuid, text) from public, anon, authenticated, service_role;
revoke execute on function public.transfer_ownership(uuid, uuid, text) from public, anon, authenticated, service_role;
revoke execute on function public.team_members(uuid) from public, anon, authenticated, service_role;
revoke execute on function public.peek_invitation(text) from public, anon, authenticated, service_role;

grant execute on function public.invite_member(uuid, text, text, text, public.workspace_role, text) to authenticated;
grant execute on function public.resend_invitation(uuid, text) to authenticated;
grant execute on function public.cancel_invitation(uuid, text) to authenticated;
grant execute on function public.update_member(uuid, uuid, public.workspace_role, text, text) to authenticated;
grant execute on function public.remove_member(uuid, uuid, text) to authenticated;
grant execute on function public.transfer_ownership(uuid, uuid, text) to authenticated;
grant execute on function public.team_members(uuid) to authenticated;
grant execute on function public.peek_invitation(text) to anon, authenticated;
