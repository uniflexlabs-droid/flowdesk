-- U12e: Settings › Account (mvp-plan U12 Scope: Account, ST-01).
--
--   * profiles.avatar_url becomes avatar_path: the photo's path in the new
--     `avatars` bucket, checked to be the person's own folder. Nothing wrote
--     the column before (it was always null), so only its name and meaning
--     change; the update grant follows the column.
--   * the public `avatars` bucket: one folder per person, `<user_id>/`, written
--     only by that person. No table, so no workspace_id: a photo belongs to a
--     person, like their profile (recorded exception to hard rule 1).
--   * verify_my_password: checks the caller's current password before a
--     change, without starting a second session, 10 tries per 15 minutes.

-- ---------------------------------------------------------------------------
-- Avatars: path helper and bucket
-- ---------------------------------------------------------------------------

-- The person an `avatars` path belongs to, or null when the path isn't
-- `<user_id>/<file>.<png|jpg|webp>`.
create function private.avatar_user_id(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[A-Za-z0-9_-]{1,64}\.(png|jpg|webp)$'
      then split_part(p_name, '/', 1)::uuid
  end;
$$;

revoke execute on function private.avatar_user_id(text) from public, anon, authenticated, service_role;
-- Check constraints and storage policies run it as the caller. A pure function
-- of its argument, so granting it reveals nothing.
grant execute on function private.avatar_user_id(text) to authenticated, service_role;

-- Public read: avatars show to the team and to clients in the portal, emails
-- and PDFs later, where signed URLs would expire. File names are random per
-- upload, so a replaced photo's URL changes. No SVG: it can carry script.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Each person writes their own folder only. Select is needed for upsert and
-- remove through the API (the public URL doesn't use it).
create policy "People can view their own avatar files"
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'avatars' and private.avatar_user_id(name) = (select auth.uid()));

create policy "People can upload their own avatar files"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'avatars' and private.avatar_user_id(name) = (select auth.uid()));

create policy "People can replace their own avatar files"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'avatars' and private.avatar_user_id(name) = (select auth.uid()))
  with check (bucket_id = 'avatars' and private.avatar_user_id(name) = (select auth.uid()));

create policy "People can delete their own avatar files"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'avatars' and private.avatar_user_id(name) = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- profiles.avatar_path
-- ---------------------------------------------------------------------------

alter table public.profiles rename column avatar_url to avatar_path;
alter table public.profiles drop constraint profiles_avatar_url_check;

-- `is not distinct from`, not `=`: a path that isn't an avatars path gives
-- null, and a check that is null would pass.
alter table public.profiles
  add constraint profiles_avatar_path_own
    check (avatar_path is null or private.avatar_user_id(avatar_path) is not distinct from id);

comment on column public.profiles.avatar_path is
  'The photo''s path in the public avatars bucket, always in the person''s own folder (U12e).';

-- ---------------------------------------------------------------------------
-- verify_my_password
-- ---------------------------------------------------------------------------

-- Changing a password asks for the current one (prototype, Security). Auth
-- stores a random password for accounts made with an email link or by the
-- admin API, so there is no telling who "has" one: anyone who doesn't know it
-- uses the reset link instead (Settings › Account). A
-- password sign-in would check it too, but would start a second session and
-- count against Auth's per-IP limits for everyone (Q-07). The limit sits here,
-- not in the app, so calling the function directly gets no more tries:
-- 10 per 15 minutes per person, as for sign-in (lib/auth/rate-limits.ts).
create function public.verify_my_password(p_password text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_hash text;
begin
  if v_uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if p_password is null or char_length(p_password) not between 1 and 72 then
    raise exception 'Enter your current password' using errcode = '22023';
  end if;

  if not public.rate_limit_hit(
    encode(extensions.digest('verify_password:' || v_uid::text, 'sha256'), 'hex'),
    900,
    10
  ) then
    raise exception 'Too many attempts' using errcode = 'P0429';
  end if;

  select u.encrypted_password into v_hash from auth.users u where u.id = v_uid;
  if coalesce(v_hash, '') = '' then
    return false;
  end if;
  return extensions.crypt(p_password, v_hash) = v_hash;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants (Supabase grants new public functions to every API role by default)
-- ---------------------------------------------------------------------------

revoke execute on function public.verify_my_password(text) from public, anon, authenticated, service_role;
grant execute on function public.verify_my_password(text) to authenticated;
