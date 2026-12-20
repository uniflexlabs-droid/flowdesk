-- u12_workspace_settings
--
-- Workspace, business and tax settings (mvp-plan U12, work order
-- docs/specs/U12a-workspace-business-data.md):
--   * india_states: GST state and UT codes, global seed data (fifth recorded
--     exception to hard rule 1: no workspace_id, read-only)
--   * workspace_settings: one row per workspace, made with it; staff read it,
--     Owner and Admin change it (ST-01); GSTIN rules checked here too (ST-02)
--   * update_workspace, change_workspace_handle, convert_to_business: the only
--     ways the app changes a workspace row (authenticated has no update grant)
--   * the public `branding` bucket for logos, writable by Owner and Admin only
--
-- Errors: 42501 not allowed · 23505 handle taken · 22023 bad input ·
-- 53400 the plan doesn't include the feature.
-- U12c adds payment and document columns to workspace_settings in its own
-- migration.

-- ---------------------------------------------------------------------------
-- india_states
-- ---------------------------------------------------------------------------

-- The GST state codes lib/validators.ts accepts (GST_STATE_CODES). Codes for
-- states that no longer exist stay, so old GSTINs still validate, but the
-- state picker doesn't offer them (selectable = false).
create table public.india_states (
  code text primary key check (code ~ '^[0-9]{2}$'),
  name text not null unique check (char_length(name) between 2 and 80),
  is_union_territory boolean not null default false,
  selectable boolean not null default true
);

comment on table public.india_states is
  'GST state and UT codes. Global seed data without workspace_id (recorded exception to hard rule 1); read-only through the API.';

insert into public.india_states (code, name, is_union_territory, selectable) values
  ('01', 'Jammu and Kashmir', true, true),
  ('02', 'Himachal Pradesh', false, true),
  ('03', 'Punjab', false, true),
  ('04', 'Chandigarh', true, true),
  ('05', 'Uttarakhand', false, true),
  ('06', 'Haryana', false, true),
  ('07', 'Delhi', true, true),
  ('08', 'Rajasthan', false, true),
  ('09', 'Uttar Pradesh', false, true),
  ('10', 'Bihar', false, true),
  ('11', 'Sikkim', false, true),
  ('12', 'Arunachal Pradesh', false, true),
  ('13', 'Nagaland', false, true),
  ('14', 'Manipur', false, true),
  ('15', 'Mizoram', false, true),
  ('16', 'Tripura', false, true),
  ('17', 'Meghalaya', false, true),
  ('18', 'Assam', false, true),
  ('19', 'West Bengal', false, true),
  ('20', 'Jharkhand', false, true),
  ('21', 'Odisha', false, true),
  ('22', 'Chhattisgarh', false, true),
  ('23', 'Madhya Pradesh', false, true),
  ('24', 'Gujarat', false, true),
  -- Merged into 26 in 2020; GSTINs issued before keep 25.
  ('25', 'Daman and Diu (before 2020)', true, false),
  ('26', 'Dadra and Nagar Haveli and Daman and Diu', true, true),
  ('27', 'Maharashtra', false, true),
  -- Andhra Pradesh before the 2014 split; today's registrations use 37.
  ('28', 'Andhra Pradesh (before 2014)', false, false),
  ('29', 'Karnataka', false, true),
  ('30', 'Goa', false, true),
  ('31', 'Lakshadweep', true, true),
  ('32', 'Kerala', false, true),
  ('33', 'Tamil Nadu', false, true),
  ('34', 'Puducherry', true, true),
  ('35', 'Andaman and Nicobar Islands', true, true),
  ('36', 'Telangana', false, true),
  ('37', 'Andhra Pradesh', false, true),
  ('38', 'Ladakh', true, true),
  ('97', 'Other Territory', true, true);

alter table public.india_states enable row level security;

revoke all on table public.india_states from anon, authenticated, service_role;
grant select on table public.india_states to authenticated, service_role;

create policy "Signed-in users can read the state list"
  on public.india_states
  for select
  to authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- Validation helpers (private; immutable, so check constraints can use them)
-- ---------------------------------------------------------------------------

-- Format and mod-36 check character, the same algorithm as
-- lib/validators.ts (gstinCheckChar). The state part is checked against
-- india_states by the foreign key on workspace_settings.state_code.
create function private.is_valid_gstin(p_gstin text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_chars constant text := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  v_sum integer := 0;
  v_value integer;
  v_product integer;
begin
  if p_gstin is null or p_gstin !~ '^[0-9]{2}[A-Z]{3}[ABCFGHJLPT][A-Z][0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$' then
    return false;
  end if;
  for i in 0..13 loop
    v_value := strpos(v_chars, substr(p_gstin, i + 1, 1)) - 1;
    v_product := v_value * (case when i % 2 = 0 then 1 else 2 end);
    v_sum := v_sum + (v_product / 36) + (v_product % 36);
  end loop;
  return substr(v_chars, ((36 - (v_sum % 36)) % 36) + 1, 1) = substr(p_gstin, 15, 1);
end;
$$;

-- The workspace a `branding` bucket path belongs to, or null when the path
-- isn't `<workspace_id>/branding/<file>.<png|jpg|webp>`.
create function private.branding_workspace_id(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/branding/[A-Za-z0-9_-]{1,64}\.(png|jpg|webp)$'
      then split_part(p_name, '/', 1)::uuid
  end;
$$;

revoke execute on function private.is_valid_gstin(text) from public, anon, authenticated, service_role;
revoke execute on function private.branding_workspace_id(text) from public, anon, authenticated, service_role;
-- Check constraints and storage policies run them as the caller. Both are pure
-- functions of their argument, so granting them reveals nothing.
grant execute on function private.is_valid_gstin(text) to authenticated, service_role;
grant execute on function private.branding_workspace_id(text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- workspace_settings
-- ---------------------------------------------------------------------------

-- Keyed by workspace_id: exactly one row per workspace, made by the trigger
-- below, so there is no separate id.
create table public.workspace_settings (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,

  -- Business and tax. The display name is workspaces.name; documents print
  -- legal_name (work order, assumptions).
  legal_name text check (legal_name is null or char_length(btrim(legal_name)) between 1 and 200),
  address_line1 text check (address_line1 is null or char_length(btrim(address_line1)) between 1 and 200),
  address_line2 text check (address_line2 is null or char_length(btrim(address_line2)) between 1 and 200),
  city text check (city is null or char_length(btrim(city)) between 1 and 100),
  state_code text references public.india_states (code) on delete restrict,
  pin_code text check (pin_code is null or pin_code ~ '^[1-9][0-9]{5}$'),
  gst_registered boolean not null default false,
  gstin text,
  pan text check (pan is null or pan ~ '^[A-Z]{3}[ABCFGHJLPT][A-Z][0-9]{4}[A-Z]$'),
  -- Services Accounting Codes are 6 digits starting 99.
  default_sac_code text check (default_sac_code is null or default_sac_code ~ '^99[0-9]{4}$'),
  -- GST slabs offered (domain/business.ts GST_RATES_BP); the CA confirms them (A-13).
  default_gst_rate_bp integer not null default 1800 check (default_gst_rate_bp in (0, 500, 1800, 4000)),

  -- Branding. The portal applies the colour from U14.
  logo_path text,
  brand_color text check (brand_color is null or brand_color in ('ink', 'violet', 'orchid', 'lime', 'sky', 'amber', 'coral', 'mist')),

  -- Working hours, used for task time (A-04, U19). ISO weekdays, 1 = Monday.
  working_days smallint[] not null default '{1,2,3,4,5,6}',
  work_starts_at time not null default '10:00',
  work_ends_at time not null default '19:00',

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Registered means a GSTIN is held; not registered means none (ST-02).
  constraint workspace_settings_gstin_when_registered
    check ((gst_registered and gstin is not null) or (not gst_registered and gstin is null)),
  -- A GSTIN is valid and its first two digits are the chosen state (ST-02, U12-AC-01).
  constraint workspace_settings_gstin_valid
    check (gstin is null or (private.is_valid_gstin(gstin) and state_code is not null and left(gstin, 2) = state_code)),
  -- The PAN inside a GSTIN (characters 3 to 12) is the business's PAN.
  constraint workspace_settings_pan_matches_gstin
    check (gstin is null or pan is null or substr(gstin, 3, 10) = pan),
  -- `is not distinct from`, not `=`: a path that isn't a branding path gives
  -- null, and a check that is null passes.
  constraint workspace_settings_logo_path_own
    check (logo_path is null or private.branding_workspace_id(logo_path) is not distinct from workspace_id),
  constraint workspace_settings_working_days
    check (cardinality(working_days) between 1 and 7 and working_days <@ '{1,2,3,4,5,6,7}'::smallint[]),
  constraint workspace_settings_working_hours_order
    check (work_starts_at < work_ends_at)
);

comment on table public.workspace_settings is
  'One row per workspace: business, tax, branding and working hours (U12). Staff read; Owner and Admin update.';

create index workspace_settings_state_code_idx on public.workspace_settings (state_code);

create trigger workspace_settings_set_updated_at
  before update on public.workspace_settings
  for each row execute function private.set_updated_at();

-- Brand colour is a plan feature (branding.portal, rule 9). The use case
-- checks first; this refuses a direct request the same way.
create function private.workspace_settings_brand_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enabled boolean;
begin
  if new.brand_color is not null and new.brand_color is distinct from old.brand_color then
    select e.enabled into v_enabled from private.entitlement(new.workspace_id, 'branding.portal') e;
    if not coalesce(v_enabled, false) then
      raise exception 'Your plan doesn''t include portal branding' using errcode = '53400';
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function private.workspace_settings_brand_guard() from public, anon, authenticated, service_role;

create trigger workspace_settings_brand_guard
  before update of brand_color on public.workspace_settings
  for each row execute function private.workspace_settings_brand_guard();

-- Every workspace gets its row when it is made, with the defaults above.
create function private.create_workspace_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.workspace_settings (workspace_id) values (new.id)
  on conflict (workspace_id) do nothing;
  return new;
end;
$$;

revoke execute on function private.create_workspace_settings() from public, anon, authenticated, service_role;

create trigger workspaces_create_settings
  after insert on public.workspaces
  for each row execute function private.create_workspace_settings();

-- Workspaces made before this migration (DEV only) get their row now.
insert into public.workspace_settings (workspace_id)
select w.id from public.workspaces w
on conflict (workspace_id) do nothing;

alter table public.workspace_settings enable row level security;

revoke all on table public.workspace_settings from anon, authenticated, service_role;
grant select on table public.workspace_settings to authenticated;
-- Column-level: workspace_id, created_at and updated_at can't be set by anyone
-- through the API. No insert or delete: the trigger makes the row and the
-- workspace's deletion removes it.
grant update (
  legal_name, address_line1, address_line2, city, state_code, pin_code,
  gst_registered, gstin, pan, default_sac_code, default_gst_rate_bp,
  logo_path, brand_color, working_days, work_starts_at, work_ends_at
) on table public.workspace_settings to authenticated;
grant select, insert, update, delete on table public.workspace_settings to service_role;

-- Staff read: Members need working hours for task time (A-04). Clients never.
create policy "Staff can view their workspace's settings"
  on public.workspace_settings
  for select
  to authenticated
  using (private.is_staff(workspace_id));

create policy "Owner and Admin can change their workspace's settings"
  on public.workspace_settings
  for update
  to authenticated
  using (private.is_manager(workspace_id))
  with check (private.is_manager(workspace_id));

-- ---------------------------------------------------------------------------
-- update_workspace
-- ---------------------------------------------------------------------------

-- Name and time zone (Settings › Workspace). Owner or Admin (ST-01).
create function public.update_workspace(p_workspace_id uuid, p_name text, p_time_zone text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(p_name);
begin
  perform private.require_manager(p_workspace_id);

  if v_name is null or char_length(v_name) not between 2 and 60 then
    raise exception 'Workspace name must be 2 to 60 characters' using errcode = '22023';
  end if;
  if p_time_zone is null or not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p_time_zone) then
    raise exception 'Pick a time zone from the list' using errcode = '22023';
  end if;

  update public.workspaces
     set name = v_name, time_zone = p_time_zone
   where id = p_workspace_id and deleted_at is null;
end;
$$;

-- ---------------------------------------------------------------------------
-- change_workspace_handle
-- ---------------------------------------------------------------------------

-- Moves the workspace to a new handle and keeps the old one as a redirect that
-- no other workspace can take (ST-04, U12-AC-02). Moving back to one of the
-- workspace's own old handles takes it out of the history. Returns the handle.
create function public.change_workspace_handle(p_workspace_id uuid, p_handle text, p_request_id text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_new text := lower(btrim(p_handle));
  v_old text;
begin
  perform private.require_manager(p_workspace_id);

  if v_new is null or char_length(v_new) not between 3 and 40 or v_new !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'Use 3 to 40 lowercase letters, numbers and single hyphens' using errcode = '22023';
  end if;

  select w.handle::text into v_old
    from public.workspaces w
   where w.id = p_workspace_id and w.deleted_at is null
   for update;
  if not found then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_old = v_new then
    return v_new;
  end if;

  if exists (select 1 from private.reserved_handles r where r.handle operator(extensions.=) v_new::extensions.citext) then
    raise exception 'This handle is reserved' using errcode = '22023';
  end if;
  if exists (
       select 1 from public.workspaces w
        where w.handle operator(extensions.=) v_new::extensions.citext and w.id <> p_workspace_id
     )
     or exists (
       select 1 from public.workspace_handle_history h
        where h.handle operator(extensions.=) v_new::extensions.citext and h.workspace_id <> p_workspace_id
     ) then
    raise exception 'This handle is taken' using errcode = '23505';
  end if;

  delete from public.workspace_handle_history h
   where h.workspace_id = p_workspace_id and h.handle operator(extensions.=) v_new::extensions.citext;
  insert into public.workspace_handle_history (workspace_id, handle)
  values (p_workspace_id, v_old::extensions.citext);
  update public.workspaces set handle = v_new::extensions.citext where id = p_workspace_id;

  perform private.insert_audit(
    p_workspace_id, v_uid, 'workspace_handle_changed', 'workspace', p_workspace_id,
    jsonb_build_object('from', v_old, 'to', v_new), p_request_id
  );
  return v_new;
end;
$$;

-- ---------------------------------------------------------------------------
-- convert_to_business
-- ---------------------------------------------------------------------------

-- Freelancer → Business, one way (ST-05). A workspace trialling the Freelancer
-- trial plan moves to the Business trial plan with the same end date, so it
-- can invite a team without the trial getting longer (founder, 2026-12-20).
-- Free stays Free (it serves both kinds); a paid plan stays until U46.
-- Plans are found by trial_for_kind, never by name (rule 9).
-- Returns whether the trial moved.
create function public.convert_to_business(p_workspace_id uuid, p_request_id text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_kind public.workspace_kind;
  v_sub_id uuid;
  v_sub_status text;
  v_trial_ends timestamptz;
  v_trial_kind public.workspace_kind;
  v_version uuid;
  v_plan_key text;
  v_new_sub uuid;
  v_moved boolean := false;
begin
  if private.require_manager(p_workspace_id) <> 'owner' then
    raise exception 'Only the Owner can switch to Business' using errcode = '42501';
  end if;

  select w.kind into v_kind
    from public.workspaces w
   where w.id = p_workspace_id and w.deleted_at is null
   for update;
  if not found then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_kind = 'business' then
    raise exception 'This workspace is already a Business workspace' using errcode = '22023';
  end if;

  update public.workspaces set kind = 'business' where id = p_workspace_id;

  select s.id, s.status, s.trial_ends_at, p.trial_for_kind
    into v_sub_id, v_sub_status, v_trial_ends, v_trial_kind
    from public.subscriptions s
    join private.plan_versions v on v.id = s.plan_version_id
    join private.plans p on p.id = v.plan_id
   where s.workspace_id = p_workspace_id and s.ended_at is null
   for update of s;

  if found and v_sub_status = 'trialing' and v_trial_kind = 'freelancer' then
    select v.id, p.key into v_version, v_plan_key
      from private.plans p
      join private.plan_versions v on v.plan_id = p.id and v.is_current
     where p.trial_for_kind = 'business';
    if not found then
      raise exception 'No trial plan for Business workspaces' using errcode = 'P0001';
    end if;

    update public.subscriptions s set ended_at = greatest(now(), s.started_at) where s.id = v_sub_id;
    insert into public.subscriptions (workspace_id, plan_version_id, status, trial_ends_at, started_at)
    values (p_workspace_id, v_version, 'trialing', v_trial_ends, now())
    returning id into v_new_sub;

    perform private.insert_audit(
      p_workspace_id, v_uid, 'subscription_changed', 'subscription', v_new_sub,
      jsonb_build_object('plan', v_plan_key, 'status', 'trialing', 'previous_subscription_id', v_sub_id,
                         'reason', 'workspace_converted'),
      p_request_id
    );
    v_moved := true;
  end if;

  perform private.insert_audit(
    p_workspace_id, v_uid, 'workspace_converted', 'workspace', p_workspace_id,
    jsonb_build_object('from', 'freelancer', 'to', 'business', 'trial_moved', v_moved), p_request_id
  );
  return v_moved;
end;
$$;

-- ---------------------------------------------------------------------------
-- Logos: the public `branding` bucket
-- ---------------------------------------------------------------------------

-- Public read: logos go on PDFs, emails and the portal, where signed URLs
-- would expire, and a logo isn't secret. Only `<workspace_id>/branding/` lives
-- here; private files get their own bucket (U34). No SVG: it can carry script.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('branding', 'branding', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Owner and Admin write their own workspace's folder only. Select is needed
-- for upsert and remove through the API (the public URL doesn't use it).
create policy "Managers can view their workspace's branding files"
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'branding' and private.is_manager(private.branding_workspace_id(name)));

create policy "Managers can upload their workspace's branding files"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'branding' and private.is_manager(private.branding_workspace_id(name)));

create policy "Managers can replace their workspace's branding files"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'branding' and private.is_manager(private.branding_workspace_id(name)))
  with check (bucket_id = 'branding' and private.is_manager(private.branding_workspace_id(name)));

create policy "Managers can delete their workspace's branding files"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'branding' and private.is_manager(private.branding_workspace_id(name)));

-- ---------------------------------------------------------------------------
-- Grants (Supabase grants new public functions to every API role by default)
-- ---------------------------------------------------------------------------

revoke execute on function public.update_workspace(uuid, text, text) from public, anon, authenticated, service_role;
revoke execute on function public.change_workspace_handle(uuid, text, text) from public, anon, authenticated, service_role;
revoke execute on function public.convert_to_business(uuid, text) from public, anon, authenticated, service_role;

grant execute on function public.update_workspace(uuid, text, text) to authenticated;
grant execute on function public.change_workspace_handle(uuid, text, text) to authenticated;
grant execute on function public.convert_to_business(uuid, text) to authenticated;
