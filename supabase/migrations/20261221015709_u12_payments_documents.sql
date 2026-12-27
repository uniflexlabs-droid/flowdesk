-- u12_payments_documents
--
-- Payments, document defaults and client portal defaults (mvp-plan U12, work
-- order docs/specs/U12c-payments-documents-portal.md):
--   * workspace_payment_details: UPI and bank details, one row per workspace,
--     made with it. Owner and Admin only (Q-10, founder 2026-12-21): every
--     staff member reads workspace_settings, and column grants can't tell
--     roles apart because all staff share `authenticated`. Clients see these
--     details on invoices through U28's trusted read, never through this table.
--   * workspace_settings gains the document defaults (number prefixes, payment
--     terms, payment schedule, terms, invoice footer, reminders) and the
--     portal defaults new clients start from (U13).
--
-- Errors: 53400 the plan doesn't include the feature.

-- ---------------------------------------------------------------------------
-- Validation helpers (private; immutable, so check constraints can use them)
-- ---------------------------------------------------------------------------

-- The default payment schedule: 1 to 6 items of label (1-60 characters),
-- percent_bp (whole basis points, 1-10000) and trigger, adding up to exactly
-- 100%. The same rules as modules/settings/domain/documents.ts. Milestone and
-- date triggers need a project, so a scope sets them (U26).
create function private.is_valid_payment_schedule(p_schedule jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_item jsonb;
  v_bp numeric;
  v_sum numeric := 0;
begin
  if p_schedule is null or jsonb_typeof(p_schedule) is distinct from 'array'
     or jsonb_array_length(p_schedule) not between 1 and 6 then
    return false;
  end if;
  for v_item in select e.value from jsonb_array_elements(p_schedule) e loop
    if jsonb_typeof(v_item) is distinct from 'object'
       or exists (select 1 from jsonb_object_keys(v_item) k where k not in ('label', 'percent_bp', 'trigger'))
       or jsonb_typeof(v_item -> 'label') is distinct from 'string'
       or char_length(btrim(v_item ->> 'label')) not between 1 and 60
       or jsonb_typeof(v_item -> 'percent_bp') is distinct from 'number'
       or (v_item ->> 'trigger') is null
       or (v_item ->> 'trigger') not in ('on_signing', 'manual') then
      return false;
    end if;
    v_bp := (v_item ->> 'percent_bp')::numeric;
    if v_bp <> trunc(v_bp) or v_bp not between 1 and 10000 then
      return false;
    end if;
    v_sum := v_sum + v_bp;
  end loop;
  return v_sum = 10000;
end;
$$;

-- True when no two values are the same: two series with one prefix would
-- print the same number on two documents.
create function private.all_distinct(p_values text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select count(*) = count(distinct v) from unnest(p_values) v;
$$;

revoke execute on function private.is_valid_payment_schedule(jsonb) from public, anon, authenticated, service_role;
revoke execute on function private.all_distinct(text[]) from public, anon, authenticated, service_role;
-- Check constraints run them as the caller; both are pure functions.
grant execute on function private.is_valid_payment_schedule(jsonb) to authenticated, service_role;
grant execute on function private.all_distinct(text[]) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- workspace_settings: document and portal defaults
-- ---------------------------------------------------------------------------

-- Prefixes only: the year and the four-digit counter are fixed
-- (PREFIX/26-27/0001, §3.7), and five characters keep a number within GST's
-- 16 until number 9,999. Changing a prefix affects documents issued
-- afterwards only (ST-03): issued numbers are stored on the document (U22).
alter table public.workspace_settings
  add column invoice_prefix text not null default 'INV' check (invoice_prefix ~ '^[A-Z0-9]{1,5}$'),
  add column retainer_prefix text not null default 'RET' check (retainer_prefix ~ '^[A-Z0-9]{1,5}$'),
  add column credit_note_prefix text not null default 'CN' check (credit_note_prefix ~ '^[A-Z0-9]{1,5}$'),
  add column receipt_prefix text not null default 'RCT' check (receipt_prefix ~ '^[A-Z0-9]{1,5}$'),
  add column quotation_prefix text not null default 'QT' check (quotation_prefix ~ '^[A-Z0-9]{1,5}$'),
  add column scope_prefix text not null default 'SOW' check (scope_prefix ~ '^[A-Z0-9]{1,5}$'),
  add column contract_prefix text not null default 'CTR' check (contract_prefix ~ '^[A-Z0-9]{1,5}$'),
  -- Days from the issue date to the due date (IV-05).
  add column payment_terms_days smallint not null default 15 check (payment_terms_days between 0 and 180),
  add column default_payment_schedule jsonb not null default
    '[{"label": "On signing", "percent_bp": 5000, "trigger": "on_signing"},
      {"label": "Before final files", "percent_bp": 5000, "trigger": "manual"}]'::jsonb
    check (private.is_valid_payment_schedule(default_payment_schedule)),
  -- Plain text until the rich-text editor arrives (U16; work order deviation).
  add column default_terms text check (default_terms is null or char_length(btrim(default_terms)) between 1 and 5000),
  add column invoice_footer text check (invoice_footer is null or char_length(btrim(invoice_footer)) between 1 and 300),
  -- On by default; the reminder job (U33) also checks invoices.reminders.
  add column payment_reminders_enabled boolean not null default true,
  -- What a new client's portal shows (U13 copies them to each client).
  -- Client-facing, so never gated (PR-BR-05).
  add column portal_show_invoices boolean not null default true,
  add column portal_show_progress boolean not null default true,
  add column portal_allow_messages boolean not null default true,
  add constraint workspace_settings_prefixes_distinct check (private.all_distinct(array[
    invoice_prefix, retainer_prefix, credit_note_prefix, receipt_prefix,
    quotation_prefix, scope_prefix, contract_prefix
  ]));

comment on table public.workspace_settings is
  'One row per workspace: business, tax, branding, working hours, document and portal defaults (U12). Staff read; Owner and Admin update.';

grant update (
  invoice_prefix, retainer_prefix, credit_note_prefix, receipt_prefix,
  quotation_prefix, scope_prefix, contract_prefix,
  payment_terms_days, default_payment_schedule, default_terms, invoice_footer,
  payment_reminders_enabled,
  portal_show_invoices, portal_show_progress, portal_allow_messages
) on table public.workspace_settings to authenticated;

-- Automatic reminders are a plan feature (invoices.reminders, rule 9). Turning
-- them on needs it; turning them off never does. The use case checks first;
-- this refuses a direct request the same way.
create function private.workspace_settings_reminders_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enabled boolean;
begin
  if new.payment_reminders_enabled and not old.payment_reminders_enabled then
    select e.enabled into v_enabled from private.entitlement(new.workspace_id, 'invoices.reminders') e;
    if not coalesce(v_enabled, false) then
      raise exception 'Your plan doesn''t include automatic payment reminders' using errcode = '53400';
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function private.workspace_settings_reminders_guard() from public, anon, authenticated, service_role;

create trigger workspace_settings_reminders_guard
  before update of payment_reminders_enabled on public.workspace_settings
  for each row execute function private.workspace_settings_reminders_guard();

-- ---------------------------------------------------------------------------
-- workspace_payment_details
-- ---------------------------------------------------------------------------

-- Keyed by workspace_id, like workspace_settings: exactly one row, made by the
-- trigger below.
create table public.workspace_payment_details (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,

  -- UPI: the QR on invoices pays this ID (SN-02, U28). Stored lower case.
  upi_id text check (upi_id is null or upi_id ~ '^[a-z0-9][a-z0-9._-]{1,255}@[a-z][a-z0-9]{1,63}$'),
  upi_payee_name text check (upi_payee_name is null or char_length(btrim(upi_payee_name)) between 1 and 100),

  -- Bank transfer. The branch is optional: the IFSC already names it.
  bank_account_name text check (bank_account_name is null or char_length(btrim(bank_account_name)) between 1 and 100),
  bank_account_number text check (bank_account_number is null or bank_account_number ~ '^[0-9]{9,18}$'),
  bank_ifsc text check (bank_ifsc is null or bank_ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  bank_name text check (bank_name is null or char_length(btrim(bank_name)) between 1 and 100),
  bank_branch text check (bank_branch is null or char_length(btrim(bank_branch)) between 1 and 100),

  -- What invoices print (U27, U28).
  show_upi_on_invoices boolean not null default true,
  show_bank_on_invoices boolean not null default true,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint workspace_payment_details_upi_pair
    check ((upi_id is null) = (upi_payee_name is null)),
  -- A transfer needs all four; half a bank account is worse than none.
  constraint workspace_payment_details_bank_complete
    check (
      (bank_account_name is null and bank_account_number is null and bank_ifsc is null
        and bank_name is null and bank_branch is null)
      or (bank_account_name is not null and bank_account_number is not null
        and bank_ifsc is not null and bank_name is not null)
    )
);

comment on table public.workspace_payment_details is
  'UPI and bank details, one row per workspace (U12). Owner and Admin only (Q-10); clients see them on invoices through a trusted read (U28).';

create trigger workspace_payment_details_set_updated_at
  before update on public.workspace_payment_details
  for each row execute function private.set_updated_at();

-- Changing where clients send money is what a fraudster would do with a
-- borrowed session, so every change is audited: which fields, never values.
create function private.workspace_payment_details_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fields text[];
begin
  select coalesce(array_agg(n.key order by n.key), '{}')
    into v_fields
    from jsonb_each(to_jsonb(new)) n
    join jsonb_each(to_jsonb(old)) o using (key)
   where n.key not in ('workspace_id', 'created_at', 'updated_at')
     and n.value is distinct from o.value;

  if cardinality(v_fields) > 0 then
    perform private.insert_audit(
      new.workspace_id, (select auth.uid()), 'payment_details_updated', 'workspace', new.workspace_id,
      jsonb_build_object('fields', to_jsonb(v_fields)), null
    );
  end if;
  return null;
end;
$$;

revoke execute on function private.workspace_payment_details_audit() from public, anon, authenticated, service_role;

create trigger workspace_payment_details_audit
  after update on public.workspace_payment_details
  for each row execute function private.workspace_payment_details_audit();

create function private.create_workspace_payment_details()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.workspace_payment_details (workspace_id) values (new.id)
  on conflict (workspace_id) do nothing;
  return new;
end;
$$;

revoke execute on function private.create_workspace_payment_details() from public, anon, authenticated, service_role;

create trigger workspaces_create_payment_details
  after insert on public.workspaces
  for each row execute function private.create_workspace_payment_details();

-- Workspaces made before this migration (DEV only) get their row now.
insert into public.workspace_payment_details (workspace_id)
select w.id from public.workspaces w
on conflict (workspace_id) do nothing;

alter table public.workspace_payment_details enable row level security;

revoke all on table public.workspace_payment_details from anon, authenticated, service_role;
grant select on table public.workspace_payment_details to authenticated;
-- No insert or delete: the trigger makes the row and the workspace's deletion
-- removes it. workspace_id and the timestamps can't be set through the API.
grant update (
  upi_id, upi_payee_name,
  bank_account_name, bank_account_number, bank_ifsc, bank_name, bank_branch,
  show_upi_on_invoices, show_bank_on_invoices
) on table public.workspace_payment_details to authenticated;
grant select, insert, update, delete on table public.workspace_payment_details to service_role;

-- Manager-only (§3.2): Members, clients and everyone else see no row.
create policy "Owner and Admin can view their workspace's payment details"
  on public.workspace_payment_details
  for select
  to authenticated
  using (private.is_manager(workspace_id));

create policy "Owner and Admin can change their workspace's payment details"
  on public.workspace_payment_details
  for update
  to authenticated
  using (private.is_manager(workspace_id))
  with check (private.is_manager(workspace_id));
