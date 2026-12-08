-- u10_entitlements
--
-- Plans and limits as data (mvp-plan U10, work order docs/specs/U10a-entitlements-data.md,
-- pricing-and-entitlements.md §3–§7):
--   * a catalogue of features, plans, plan versions and plan feature values in
--     schema private: global data with no workspace_id, unreachable through the
--     Data API, read only by the functions below (fourth recorded exception to
--     hard rule 1, founder 2026-12-08)
--   * per-workspace subscriptions, add-ons and overrides in public, with RLS:
--     Owner and Admin read, nobody writes through the API
--   * private.effective_entitlements / private.entitlement: the one place the
--     rule "plan version + add-ons + overrides" lives (PR-BR-01, PR-BR-02)
--   * private.usage: live counts, never stored (EN-03)
--   * a 14-day trial on every new workspace (EN-01), lapse_expired_trials for
--     the daily job (EN-02), and the seat check in accept_invitation (ID-03)
--
-- Plan identity in logic comes only from data flags (plans.trial_for_kind,
-- plans.is_fallback), never from a plan's key, name or price (PR-BR-03).

-- ---------------------------------------------------------------------------
-- Catalogue (private)
-- ---------------------------------------------------------------------------

-- Every gate and limit a plan can set. `flag` features are on or off; `limit`
-- features also carry a number, in `unit`: count, gb (storage limits are in GB,
-- usage in bytes) or bp (basis points, for a future marketplace fee).
create table private.features (
  key text primary key
    check (key ~ '^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$' and char_length(key) <= 64),
  kind text not null check (kind in ('flag', 'limit')),
  unit text check (unit in ('count', 'gb', 'bp')),
  description text not null,
  constraint features_unit_matches_kind
    check ((kind = 'flag' and unit is null) or (kind = 'limit' and unit is not null))
);

-- A plan is a name and its role. `key` is for data and analytics only; logic
-- asks the two role columns instead.
create table private.plans (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z][a-z0-9_]*$'),
  name text not null check (char_length(name) between 1 and 40),
  sort_order integer not null,
  -- The plan a new workspace of this kind trials (EN-01).
  trial_for_kind public.workspace_kind unique,
  -- Where a lapsed workspace goes (EN-02). Exactly one plan (index below).
  is_fallback boolean not null default false
);

create unique index plans_one_fallback on private.plans (is_fallback) where is_fallback;

-- Prices per version. Customers stay on their version (PR-BR-06): once a
-- subscription uses a version its prices are fixed (trigger below); a price
-- change is a new version, made current.
create table private.plan_versions (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references private.plans (id) on delete restrict,
  version integer not null check (version > 0),
  monthly_price_paise bigint not null check (monthly_price_paise >= 0),
  -- The yearly total; null where the plan has no annual price (Free).
  annual_price_paise bigint check (annual_price_paise >= 0),
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  unique (plan_id, version)
);

create unique index plan_versions_one_current on private.plan_versions (plan_id) where is_current;

-- A version's value for each feature. Values may change on a live version
-- (PR-BR-06: a feature can be switched on for existing customers; U10-AC-01).
-- limit_value null means unlimited; a disabled limit carries 0.
create table private.plan_features (
  plan_version_id uuid not null references private.plan_versions (id) on delete cascade,
  feature_key text not null references private.features (key) on delete restrict,
  enabled boolean not null,
  limit_value bigint check (limit_value >= 0),
  primary key (plan_version_id, feature_key)
);

create index plan_features_feature_key_idx on private.plan_features (feature_key);

alter table private.features enable row level security;
alter table private.plans enable row level security;
alter table private.plan_versions enable row level security;
alter table private.plan_features enable row level security;
revoke all on table private.features, private.plans, private.plan_versions, private.plan_features
  from public, anon, authenticated, service_role;

-- A flag never carries a number; a limit row matches its feature's kind.
create function private.plan_features_check_kind()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_kind text;
begin
  select f.kind into v_kind from private.features f where f.key = new.feature_key;
  if v_kind = 'flag' and new.limit_value is not null then
    raise exception 'Flag feature % takes no limit', new.feature_key using errcode = '22023';
  end if;
  return new;
end;
$$;

revoke execute on function private.plan_features_check_kind() from public, anon, authenticated, service_role;

create trigger plan_features_check_kind
  before insert or update on private.plan_features
  for each row execute function private.plan_features_check_kind();

-- ---------------------------------------------------------------------------
-- Seed: pricing-and-entitlements.md §3 and §4, draft values (A-10). Changing
-- them later is a data change. Post-MVP keys and the mvp-plan §2.19 item 4
-- reserved keys are seeded switched off on every plan.
-- ---------------------------------------------------------------------------

insert into private.features (key, kind, unit, description) values
  ('clients.active_limit', 'limit', 'count', 'Active clients (open project, unsigned scope or unpaid invoice)'),
  ('portal', 'flag', null, 'Client portal'),
  ('branding.remove', 'flag', null, 'Portal and documents without "Made with FlowDesk"'),
  ('branding.portal', 'flag', null, 'Portal in the studio''s logo and colours'),
  ('catalog', 'flag', null, 'Service catalog'),
  ('quotes', 'flag', null, 'Quotations'),
  ('price_cards', 'flag', null, 'Price cards'),
  ('scopes', 'flag', null, 'Contracts and scopes of work with e-signature'),
  ('leads', 'flag', null, 'Leads'),
  ('invoices', 'flag', null, 'GST invoices, credit notes, payments, expenses'),
  ('invoices.reminders', 'flag', null, 'Automatic payment reminders'),
  ('invoices.recurring', 'flag', null, 'Recurring retainer invoices'),
  ('integrations.razorpay', 'flag', null, 'Razorpay payment link on invoices (post-MVP)'),
  ('integrations.tally', 'flag', null, 'Tally export (post-MVP)'),
  ('tasks', 'flag', null, 'Projects, milestones, tasks, task timer'),
  ('calendar', 'flag', null, 'Calendar view'),
  ('chat', 'flag', null, 'Project messages with clients'),
  ('docs', 'flag', null, 'Docs hub and files'),
  ('forms.limit', 'limit', 'count', 'Forms (post-MVP)'),
  ('portfolio', 'flag', null, 'Portfolio (post-MVP)'),
  ('integrations.google', 'flag', null, 'Google Meet links (post-MVP)'),
  ('seats.included', 'limit', 'count', 'Seats: Owner, Admins and Members'),
  ('roles.admin', 'flag', null, 'Admin role'),
  ('approvals', 'flag', null, 'Approval step before clients see work'),
  ('audit_log', 'flag', null, 'Activity and audit log viewer'),
  ('custom_fields.limit', 'limit', 'count', 'Custom fields'),
  ('chat.team', 'flag', null, 'Team chat (post-MVP)'),
  ('integrations.slack', 'flag', null, 'Slack notifications (post-MVP)'),
  ('workload', 'flag', null, 'Workload view (post-MVP)'),
  ('ai.credits', 'limit', 'count', 'Flo AI credits per month (post-MVP)'),
  ('notify.email', 'flag', null, 'Email notifications'),
  ('notify.whatsapp', 'limit', 'count', 'WhatsApp messages per month (post-MVP)'),
  ('storage.gb', 'limit', 'gb', 'File storage'),
  ('support.priority', 'flag', null, 'Priority support'),
  ('marketplace', 'flag', null, 'Marketplace (reserved, §2.19)'),
  ('marketplace.fee_rate', 'limit', 'bp', 'Marketplace fee rate (reserved, §2.19)'),
  ('deals', 'flag', null, 'Deals (reserved, §2.19)');

insert into private.plans (key, name, sort_order, trial_for_kind, is_fallback) values
  ('free', 'Free', 1, null, true),
  ('solo', 'Solo', 2, 'freelancer', false),
  ('studio', 'Studio', 3, 'business', false),
  ('agency', 'Agency', 4, null, false);

insert into private.plan_versions (plan_id, version, monthly_price_paise, annual_price_paise, is_current)
select p.id, 1, v.monthly, v.annual, true
from private.plans p
join (values
  ('free', 0::bigint, null::bigint),
  ('solo', 49900, 478800),
  ('studio', 199900, 1918800),
  ('agency', 599900, 5758800)
) as v (plan_key, monthly, annual) on v.plan_key = p.key;

-- One row per feature, values in plan order Free, Solo, Studio, Agency.
-- For limits: a number, 'unlimited', or 'off'. For flags: 'on' or 'off'.
with matrix (feature_key, free, solo, studio, agency) as (values
  ('clients.active_limit', '2', 'unlimited', 'unlimited', 'unlimited'),
  ('portal', 'on', 'on', 'on', 'on'),
  ('branding.remove', 'off', 'on', 'on', 'on'),
  ('branding.portal', 'off', 'on', 'on', 'on'),
  ('catalog', 'on', 'on', 'on', 'on'),
  ('quotes', 'on', 'on', 'on', 'on'),
  ('price_cards', 'on', 'on', 'on', 'on'),
  ('scopes', 'on', 'on', 'on', 'on'),
  ('leads', 'off', 'on', 'on', 'on'),
  ('invoices', 'on', 'on', 'on', 'on'),
  ('invoices.reminders', 'off', 'on', 'on', 'on'),
  ('invoices.recurring', 'off', 'on', 'on', 'on'),
  ('integrations.razorpay', 'off', 'off', 'off', 'off'),
  ('integrations.tally', 'off', 'off', 'off', 'off'),
  ('tasks', 'on', 'on', 'on', 'on'),
  ('calendar', 'on', 'on', 'on', 'on'),
  ('chat', 'on', 'on', 'on', 'on'),
  ('docs', 'on', 'on', 'on', 'on'),
  ('forms.limit', 'off', 'off', 'off', 'off'),
  ('portfolio', 'off', 'off', 'off', 'off'),
  ('integrations.google', 'off', 'off', 'off', 'off'),
  ('seats.included', '1', '1', '5', '15'),
  ('roles.admin', 'off', 'off', 'on', 'on'),
  ('approvals', 'off', 'off', 'on', 'on'),
  ('audit_log', 'off', 'off', 'off', 'on'),
  ('custom_fields.limit', 'off', 'off', 'off', 'unlimited'),
  ('chat.team', 'off', 'off', 'off', 'off'),
  ('integrations.slack', 'off', 'off', 'off', 'off'),
  ('workload', 'off', 'off', 'off', 'off'),
  ('ai.credits', 'off', 'off', 'off', 'off'),
  ('notify.email', 'on', 'on', 'on', 'on'),
  ('notify.whatsapp', 'off', 'off', 'off', 'off'),
  ('storage.gb', '1', '10', '50', '150'),
  ('support.priority', 'off', 'off', 'off', 'on'),
  ('marketplace', 'off', 'off', 'off', 'off'),
  ('marketplace.fee_rate', 'off', 'off', 'off', 'off'),
  ('deals', 'off', 'off', 'off', 'off')
),
cells as (
  select feature_key, 'free' as plan_key, free as cell from matrix
  union all select feature_key, 'solo', solo from matrix
  union all select feature_key, 'studio', studio from matrix
  union all select feature_key, 'agency', agency from matrix
)
insert into private.plan_features (plan_version_id, feature_key, enabled, limit_value)
select v.id, c.feature_key,
  c.cell <> 'off',
  case
    when f.kind = 'flag' then null
    when c.cell = 'off' then 0
    when c.cell = 'unlimited' then null
    else c.cell::bigint
  end
from cells c
join private.features f on f.key = c.feature_key
join private.plans p on p.key = c.plan_key
join private.plan_versions v on v.plan_id = p.id and v.is_current;

-- ---------------------------------------------------------------------------
-- Per-workspace tables (public, RLS)
-- ---------------------------------------------------------------------------

-- A workspace's plan over time. One open row (ended_at is null) per workspace;
-- a change ends it and opens another, so the history stays.
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  plan_version_id uuid not null references private.plan_versions (id) on delete restrict,
  status text not null check (status in ('trialing', 'active', 'past_due', 'free')),
  trial_ends_at timestamptz,
  current_period_start timestamptz,
  current_period_end timestamptz,
  founding_member boolean not null default false,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint subscriptions_trial_has_end check (status <> 'trialing' or trial_ends_at is not null),
  constraint subscriptions_ended_after_start check (ended_at is null or ended_at >= started_at)
);

create unique index subscriptions_one_open on public.subscriptions (workspace_id) where ended_at is null;
create index subscriptions_workspace_id_idx on public.subscriptions (workspace_id);
create index subscriptions_plan_version_id_idx on public.subscriptions (plan_version_id);
-- The daily lapse job's scan.
create index subscriptions_open_trials_idx on public.subscriptions (trial_ends_at)
  where status = 'trialing' and ended_at is null;

create trigger subscriptions_set_updated_at
  before update on public.subscriptions
  for each row execute function private.set_updated_at();

-- Extra seats, storage packs and credit packs: each adds `quantity` to a
-- finite limit while active (pricing §5). Bought in U46; granted by hand before.
create table public.addons (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  feature_key text not null references private.features (key) on delete restrict,
  quantity bigint not null check (quantity > 0),
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  source text not null check (source in ('purchase', 'grant')),
  created_at timestamptz not null default now(),
  constraint addons_expires_after_start check (expires_at is null or expires_at > starts_at)
);

create index addons_workspace_id_idx on public.addons (workspace_id, feature_key);
create index addons_feature_key_idx on public.addons (feature_key);

-- A per-workspace exception set by support, with a reason. It replaces the
-- value it sets (enabled, limit or both) until it expires; a null field leaves
-- that part alone. One per workspace and feature.
create table public.entitlement_overrides (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  feature_key text not null references private.features (key) on delete restrict,
  enabled boolean,
  limit_value bigint check (limit_value >= 0),
  reason text not null check (char_length(btrim(reason)) between 3 and 500),
  expires_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (workspace_id, feature_key),
  constraint entitlement_overrides_sets_something check (enabled is not null or limit_value is not null)
);

create index entitlement_overrides_feature_key_idx on public.entitlement_overrides (feature_key);
create index entitlement_overrides_created_by_idx on public.entitlement_overrides (created_by);

-- Add-ons only make sense on limits; an override's number only on a limit.
create function private.check_entitlement_row_kind()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text;
begin
  select f.kind into v_kind from private.features f where f.key = new.feature_key;
  -- Nested, because PL/pgSQL resolves every field in a condition: addons has
  -- no limit_value column.
  if tg_table_name = 'addons' then
    if v_kind <> 'limit' then
      raise exception 'Add-ons apply to limits only, not %', new.feature_key using errcode = '22023';
    end if;
  elsif v_kind = 'flag' then
    if new.limit_value is not null then
      raise exception 'Flag feature % takes no limit', new.feature_key using errcode = '22023';
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function private.check_entitlement_row_kind() from public, anon, authenticated, service_role;

create trigger addons_check_kind
  before insert or update on public.addons
  for each row execute function private.check_entitlement_row_kind();

create trigger entitlement_overrides_check_kind
  before insert or update on public.entitlement_overrides
  for each row execute function private.check_entitlement_row_kind();

alter table public.subscriptions enable row level security;
alter table public.addons enable row level security;
alter table public.entitlement_overrides enable row level security;

revoke all on table public.subscriptions, public.addons, public.entitlement_overrides
  from anon, authenticated, service_role;
grant select on table public.subscriptions, public.addons, public.entitlement_overrides to authenticated;
grant select, insert, update, delete on table public.subscriptions, public.addons, public.entitlement_overrides
  to service_role;

-- Owner and Admin see what their workspace is on (Settings › Plan, U10b).
-- Members and clients don't; they get answers through workspace_entitlements.
create policy "Managers can view their workspace's subscriptions"
  on public.subscriptions for select to authenticated
  using (private.is_manager(workspace_id));

create policy "Managers can view their workspace's add-ons"
  on public.addons for select to authenticated
  using (private.is_manager(workspace_id));

create policy "Managers can view their workspace's overrides"
  on public.entitlement_overrides for select to authenticated
  using (private.is_manager(workspace_id));

-- A used version's prices never change (PR-BR-06).
create function private.plan_versions_lock_prices()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.monthly_price_paise is distinct from old.monthly_price_paise
      or new.annual_price_paise is distinct from old.annual_price_paise
      or new.plan_id is distinct from old.plan_id)
     and exists (select 1 from public.subscriptions s where s.plan_version_id = old.id) then
    raise exception 'Plan version % is in use; make a new version to change its price', old.id
      using errcode = '55000';
  end if;
  return new;
end;
$$;

revoke execute on function private.plan_versions_lock_prices() from public, anon, authenticated, service_role;

create trigger plan_versions_lock_prices
  before update on private.plan_versions
  for each row execute function private.plan_versions_lock_prices();

-- ---------------------------------------------------------------------------
-- Effective entitlements: the one place the rule lives (PR-BR-01, PR-BR-02)
-- ---------------------------------------------------------------------------

-- Every feature for a workspace at a moment:
--   1. the open subscription's plan version (no subscription: the fallback plan);
--   2. add-ons active at that moment add their quantity to a finite limit
--      (unlimited stays unlimited; a disabled feature stays disabled);
--   3. an unexpired override replaces the parts it sets.
-- A feature the version has no row for is off (limit 0).
create function private.effective_entitlements(p_workspace_id uuid, p_at timestamptz default now())
returns table (key text, kind text, unit text, enabled boolean, limit_value bigint)
language sql
stable
security definer
set search_path = ''
as $$
  with version as (
    select coalesce(
      (select s.plan_version_id
         from public.subscriptions s
        where s.workspace_id = p_workspace_id and s.ended_at is null),
      (select v.id
         from private.plan_versions v
         join private.plans p on p.id = v.plan_id
        where p.is_fallback and v.is_current)
    ) as id
  ),
  base as (
    select f.key, f.kind, f.unit,
           coalesce(pf.enabled, false) as enabled,
           case
             when f.kind = 'flag' then null
             when pf.feature_key is null then 0
             else pf.limit_value
           end as limit_value
      from private.features f
      left join private.plan_features pf
        on pf.feature_key = f.key and pf.plan_version_id = (select id from version)
  ),
  extra as (
    select a.feature_key, sum(a.quantity)::bigint as quantity
      from public.addons a
     where a.workspace_id = p_workspace_id
       and a.starts_at <= p_at
       and (a.expires_at is null or a.expires_at > p_at)
     group by a.feature_key
  ),
  overrides as (
    select o.feature_key, o.enabled, o.limit_value
      from public.entitlement_overrides o
     where o.workspace_id = p_workspace_id
       and (o.expires_at is null or o.expires_at > p_at)
  )
  select b.key, b.kind, b.unit,
         coalesce(o.enabled, b.enabled) as enabled,
         case
           when b.kind = 'flag' then null
           when o.limit_value is not null then o.limit_value
           when b.limit_value is null then null
           else b.limit_value + coalesce(e.quantity, 0)
         end as limit_value
    from base b
    left join extra e on e.feature_key = b.key
    left join overrides o on o.feature_key = b.key;
$$;

-- One feature. An unknown key is a programming error, so it is refused.
create function private.entitlement(p_workspace_id uuid, p_key text)
returns table (enabled boolean, limit_value bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from private.features f where f.key = p_key) then
    raise exception 'Unknown feature key %', p_key using errcode = '22023';
  end if;
  return query
    select e.enabled, e.limit_value
      from private.effective_entitlements(p_workspace_id) e
     where e.key = p_key;
end;
$$;

-- Live usage for a limit (EN-03), counted, never stored. Null for a limit
-- that has no counter yet. Storage is returned in bytes.
--   seats.included        staff memberships + pending, unexpired member invites
--   clients.active_limit  0 until U13 (clients) replaces this function
--   storage.gb            0 until U34 (files) replaces this function
--   custom_fields.limit   0 until U42 (custom fields) replaces this function
create function private.usage(p_workspace_id uuid, p_key text)
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_kind text;
begin
  select f.kind into v_kind from private.features f where f.key = p_key;
  if v_kind is null then
    raise exception 'Unknown feature key %', p_key using errcode = '22023';
  end if;
  if v_kind <> 'limit' then
    raise exception 'Feature % is not a limit', p_key using errcode = '22023';
  end if;

  return case p_key
    when 'seats.included' then
      (select count(*) from public.workspace_members m
        where m.workspace_id = p_workspace_id and m.role in ('owner', 'admin', 'member'))
      + (select count(*) from public.invitations i
          where i.workspace_id = p_workspace_id and i.kind = 'member'
            and i.status = 'pending' and i.expires_at > now())
    when 'clients.active_limit' then 0
    when 'storage.gb' then 0
    when 'custom_fields.limit' then 0
    else null
  end;
end;
$$;

revoke execute on function private.effective_entitlements(uuid, timestamptz) from public, anon, authenticated, service_role;
revoke execute on function private.entitlement(uuid, text) from public, anon, authenticated, service_role;
revoke execute on function private.usage(uuid, text) from public, anon, authenticated, service_role;

-- What the app asks (U10b's can, remaining, assertWithinLimit and the plan
-- page): every feature with its effective value and, for limits, live usage.
-- Any staff member; clients are never gated (PR-BR-05), so they get nothing.
-- No plan name or price: code decides by feature key (hard rule 9).
create function public.workspace_entitlements(p_workspace_id uuid)
returns table (key text, kind text, unit text, enabled boolean, limit_value bigint, used bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in first' using errcode = '28000';
  end if;
  if not private.is_staff(p_workspace_id) then
    raise exception 'Not a member of this workspace' using errcode = '42501';
  end if;
  return query
    select e.key, e.kind, e.unit, e.enabled, e.limit_value,
           case when e.kind = 'limit' then private.usage(p_workspace_id, e.key) end
      from private.effective_entitlements(p_workspace_id) e
     order by e.key;
end;
$$;

revoke execute on function public.workspace_entitlements(uuid) from public, anon, authenticated, service_role;
grant execute on function public.workspace_entitlements(uuid) to authenticated;

-- The workspace's current plan for Settings › Plan (U10b) and analytics: plan
-- key and name for display, status and dates. Owner and Admin only, like the
-- subscriptions table.
create function public.workspace_plan(p_workspace_id uuid)
returns table (
  plan_key text,
  plan_name text,
  status text,
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  founding_member boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in first' using errcode = '28000';
  end if;
  if not private.is_manager(p_workspace_id) then
    raise exception 'Only the Owner and Admins can see the plan' using errcode = '42501';
  end if;
  return query
    select p.key, p.name, s.status, s.trial_ends_at, s.current_period_end, s.founding_member
      from public.subscriptions s
      join private.plan_versions v on v.id = s.plan_version_id
      join private.plans p on p.id = v.plan_id
     where s.workspace_id = p_workspace_id and s.ended_at is null;
end;
$$;

revoke execute on function public.workspace_plan(uuid) from public, anon, authenticated, service_role;
grant execute on function public.workspace_plan(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Trial (EN-01) and lapse (EN-02)
-- ---------------------------------------------------------------------------

-- Every new workspace trials the plan marked for its kind for 14 days. No
-- trial plan for the kind is a broken catalogue, so creation fails loudly.
create function private.start_trial()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.subscriptions (workspace_id, plan_version_id, status, trial_ends_at, started_at)
  select new.id, v.id, 'trialing', now() + interval '14 days', now()
    from private.plans p
    join private.plan_versions v on v.plan_id = p.id and v.is_current
   where p.trial_for_kind = new.kind;
  if not found then
    raise exception 'No trial plan for workspace kind %', new.kind using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke execute on function private.start_trial() from public, anon, authenticated, service_role;

create trigger workspaces_start_trial
  after insert on public.workspaces
  for each row execute function private.start_trial();

-- Workspaces made before this migration (DEV only) start their trial now.
-- Adds rows; changes none.
insert into public.subscriptions (workspace_id, plan_version_id, status, trial_ends_at, started_at)
select w.id, v.id, 'trialing', now() + interval '14 days', now()
  from public.workspaces w
  join private.plans p on p.trial_for_kind = w.kind
  join private.plan_versions v on v.plan_id = p.id and v.is_current
 where not exists (select 1 from public.subscriptions s where s.workspace_id = w.id);

-- Moves every trial that ended by p_now to the fallback plan, in one
-- transaction per call: ends the trial row, opens a `free` row, writes the
-- audit entry. Rows another run holds are skipped, and a moved trial is no
-- longer open, so a second run moves nothing. Returns what the job needs to
-- tell each Owner (U10-AC-03). The secret key only (the daily job).
create function public.lapse_expired_trials(p_now timestamptz default now())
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

-- Puts a workspace on a plan by key: ends the open subscription and opens one
-- on the plan's current version. For trusted callers only: the beta admin
-- script (EN-04, U10b) and test fixtures. Payments replace it in U46.
create function public.set_workspace_plan(
  p_workspace_id uuid,
  p_plan_key text,
  p_status text default 'active',
  p_trial_ends_at timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version uuid;
  v_old uuid;
  v_id uuid;
begin
  if not exists (select 1 from public.workspaces w where w.id = p_workspace_id) then
    raise exception 'Workspace not found' using errcode = '22023';
  end if;
  select v.id into v_version
    from private.plans p
    join private.plan_versions v on v.plan_id = p.id and v.is_current
   where p.key = p_plan_key;
  if not found then
    raise exception 'Unknown plan %', p_plan_key using errcode = '22023';
  end if;
  if p_status is null or p_status not in ('trialing', 'active', 'past_due', 'free') then
    raise exception 'Unknown status %', p_status using errcode = '22023';
  end if;

  update public.subscriptions s set ended_at = greatest(now(), s.started_at)
   where s.workspace_id = p_workspace_id and s.ended_at is null
  returning s.id into v_old;

  insert into public.subscriptions (workspace_id, plan_version_id, status, trial_ends_at, started_at)
  values (p_workspace_id, v_version, p_status, p_trial_ends_at, now())
  returning id into v_id;

  perform private.insert_audit(
    p_workspace_id, null, 'subscription_changed', 'subscription', v_id,
    jsonb_build_object('plan', p_plan_key, 'status', p_status, 'previous_subscription_id', v_old), null
  );
  return v_id;
end;
$$;

revoke execute on function public.set_workspace_plan(uuid, text, text, timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.set_workspace_plan(uuid, text, text, timestamptz) to service_role;

-- Changes a plan's value for one feature on its current version, for every
-- workspace on it (PR-BR-06 allows feature changes on a live version; prices
-- need a new version). The secret key only: operations and tests (U10-AC-01).
create function public.set_plan_feature(
  p_plan_key text,
  p_feature_key text,
  p_enabled boolean,
  p_limit_value bigint default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version uuid;
begin
  select v.id into v_version
    from private.plans p
    join private.plan_versions v on v.plan_id = p.id and v.is_current
   where p.key = p_plan_key;
  if not found then
    raise exception 'Unknown plan %', p_plan_key using errcode = '22023';
  end if;
  if not exists (select 1 from private.features f where f.key = p_feature_key) then
    raise exception 'Unknown feature key %', p_feature_key using errcode = '22023';
  end if;
  if p_enabled is null then
    raise exception 'p_enabled is required' using errcode = '22023';
  end if;

  insert into private.plan_features (plan_version_id, feature_key, enabled, limit_value)
  values (v_version, p_feature_key, p_enabled, p_limit_value)
  on conflict (plan_version_id, feature_key)
  do update set enabled = excluded.enabled, limit_value = excluded.limit_value;
end;
$$;

revoke execute on function public.set_plan_feature(text, text, boolean, bigint) from public, anon, authenticated, service_role;
grant execute on function public.set_plan_feature(text, text, boolean, bigint) to service_role;

-- ---------------------------------------------------------------------------
-- accept_invitation: seat check for member invites (ID-03)
-- ---------------------------------------------------------------------------

-- Same as U06, plus: a member invite is refused with 53400 when the
-- workspace's staff already fill its effective seats. The invite being
-- accepted is already counted as pending, so the check counts memberships
-- only. A workspace-level advisory lock stops two different invites from
-- taking the last seat together. Client invites never use a seat.
create or replace function public.accept_invitation(p_token text)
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
  v_seats_enabled boolean;
  v_seats bigint;
  v_staff bigint;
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

  select m.role into v_existing
  from public.workspace_members m
  where m.workspace_id = v_invite.workspace_id and m.user_id = v_uid;

  if not found then
    if v_invite.kind = 'member' then
      perform pg_advisory_xact_lock(hashtextextended('seats:' || v_invite.workspace_id::text, 0));
      select e.enabled, e.limit_value into v_seats_enabled, v_seats
        from private.entitlement(v_invite.workspace_id, 'seats.included') e;
      select count(*) into v_staff
        from public.workspace_members m
       where m.workspace_id = v_invite.workspace_id and m.role in ('owner', 'admin', 'member');
      if not coalesce(v_seats_enabled, false) or (v_seats is not null and v_staff >= v_seats) then
        raise exception 'This workspace has no free seats' using errcode = '53400';
      end if;
    end if;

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
