-- U07b: workspace names are 2 to 60 characters (PG-01 §5 step 3).
--
-- The table and create_workspace allowed 80. New names are held to 60 here and
-- in the setup form's schema, so both say the same thing. Existing rows are not
-- checked or changed: the constraint is added `not valid`, which still applies
-- to every insert and to any update of a row's name from now on.

alter table public.workspaces
  add constraint workspaces_name_length_60
    check (char_length(name) between 2 and 60) not valid;

-- Same signature and body as U06, with the name limit at 60. `create or
-- replace` keeps the function's owner and grants; they are restated below so
-- this file reads on its own.
create or replace function public.create_workspace(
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

  if v_name is null or char_length(v_name) not between 2 and 60 then
    raise exception 'Workspace name must be 2 to 60 characters' using errcode = '22023';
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
