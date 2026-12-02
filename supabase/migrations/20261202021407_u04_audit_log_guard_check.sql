-- u04_audit_log_guard_check
--
-- Lets db:test prove the audit_log append-only trigger itself, not just the
-- missing grants. The secret-key client has no update or delete grant, so its
-- attempts stop at the grant before the trigger runs. This function runs as
-- the table owner, which has every privilege, so only the trigger can refuse.
--
-- It tries an update and a delete on one row, each in its own subtransaction.
-- If either succeeds (trigger missing or broken), the change is undone at once
-- and reported as 'allowed'. Nothing it does persists.

create function public.audit_log_guard_check(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_update text;
  v_delete text;
begin
  if not exists (select 1 from public.audit_log where id = p_id) then
    raise exception 'audit_log row not found' using errcode = '22023';
  end if;

  begin
    update public.audit_log set action = 'guard_checked' where id = p_id;
    -- Reached only if the update went through: undo it.
    raise exception 'undo' using errcode = 'U0001';
  exception
    when sqlstate 'U0001' then v_update := 'allowed';
    when insufficient_privilege then v_update := sqlerrm;
  end;

  begin
    delete from public.audit_log where id = p_id;
    raise exception 'undo' using errcode = 'U0001';
  exception
    when sqlstate 'U0001' then v_delete := 'allowed';
    when insufficient_privilege then v_delete := sqlerrm;
  end;

  return jsonb_build_object('update', v_update, 'delete', v_delete);
end;
$$;

revoke execute on function public.audit_log_guard_check(uuid) from public, anon, authenticated, service_role;
grant execute on function public.audit_log_guard_check(uuid) to service_role;
