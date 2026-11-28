-- Security hardening: close escalation paths, harden SECURITY DEFINER funcs,
-- re-install the auth.users trigger + backfill, lock down profile columns.

-- =========================================================================
-- 1. SECURITY DEFINER functions: pin search_path and revoke anon EXECUTE.
--    Without SET search_path, a malicious caller could shadow `profiles`
--    in their own schema and trick the definer into reading the wrong table.
-- =========================================================================

create or replace function public.auth_role() returns user_role as $$
  select role from public.profiles where id = auth.uid();
$$ language sql stable security definer set search_path = public, pg_temp;

create or replace function public.auth_gym_id() returns uuid as $$
  select gym_id from public.profiles where id = auth.uid();
$$ language sql stable security definer set search_path = public, pg_temp;

create or replace function public.is_super_admin() returns boolean as $$
  select coalesce(public.auth_role() = 'super_admin', false);
$$ language sql stable security definer set search_path = public, pg_temp;

revoke execute on function public.auth_role()      from public, anon;
revoke execute on function public.auth_gym_id()    from public, anon;
revoke execute on function public.is_super_admin() from public, anon;
grant  execute on function public.auth_role()      to authenticated, service_role;
grant  execute on function public.auth_gym_id()    to authenticated, service_role;
grant  execute on function public.is_super_admin() to authenticated, service_role;

-- =========================================================================
-- 2. Prevent members from escalating role / moving between gyms.
--    The RLS WITH CHECK alone doesn't block column-level changes, so we
--    (a) revoke UPDATE on the sensitive columns from authenticated, and
--    (b) add a trigger that re-blocks it even if someone re-grants it.
--    The server (service_role) bypasses both and can still change them.
-- =========================================================================

revoke update (role, gym_id) on public.profiles from authenticated, anon;

create or replace function public.profiles_guard_escalation() returns trigger as $$
begin
  -- service_role bypasses this entirely (trigger runs as invoker).
  if auth.role() = 'service_role' then
    return new;
  end if;
  -- Super admins may re-assign anyone.
  if public.is_super_admin() then
    return new;
  end if;
  -- Owners/members cannot change their own role or gym_id.
  if new.role is distinct from old.role then
    raise exception 'role may not be changed from the client';
  end if;
  if new.gym_id is distinct from old.gym_id then
    raise exception 'gym_id may not be changed from the client';
  end if;
  return new;
end $$ language plpgsql security definer set search_path = public, pg_temp;

drop trigger if exists profiles_guard_escalation on public.profiles;
create trigger profiles_guard_escalation
  before update on public.profiles
  for each row execute function public.profiles_guard_escalation();

-- =========================================================================
-- 3. Insert / delete policies on profiles.
--    Insert from the client is blocked (no policy, no grant). Only the
--    server (service_role) or the auth trigger may insert new rows.
--    Delete: block from the client; admins remove members server-side.
-- =========================================================================

drop policy if exists "profiles no client insert" on public.profiles;
drop policy if exists "profiles no client delete" on public.profiles;

-- Harden column-level grants: clients may only self-update safe fields.
revoke insert, delete on public.profiles from authenticated, anon;

-- =========================================================================
-- 4. Re-install the auth.users -> profiles trigger (harden search_path),
--    then backfill any orphaned auth users that have no profile yet.
-- =========================================================================

create or replace function public.handle_new_user() returns trigger as $$
declare
  v_gender public.gender_kind;
begin
  if new.raw_user_meta_data->>'gender' in ('male','female','other','prefer_not_to_say') then
    v_gender := (new.raw_user_meta_data->>'gender')::public.gender_kind;
  else
    v_gender := null;
  end if;

  begin
    insert into public.profiles (id, email, full_name, phone, gender, role)
    values (
      new.id,
      new.email,
      coalesce(new.raw_user_meta_data->>'full_name', ''),
      coalesce(new.raw_user_meta_data->>'phone', null),
      v_gender,
      'member'::public.user_role
    )
    on conflict (id) do nothing;
  exception when others then
    raise warning 'handle_new_user profile insert failed for %: %', new.id, sqlerrm;
  end;

  return new;
end $$ language plpgsql security definer set search_path = public, pg_temp;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill: create a profile row for every auth user that doesn't have one.
insert into public.profiles (id, email, full_name, phone, role)
select
  u.id,
  u.email,
  coalesce(u.raw_user_meta_data->>'full_name', ''),
  coalesce(u.raw_user_meta_data->>'phone', null),
  'member'::public.user_role
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null;

-- =========================================================================
-- 5. Delete policy on gym_holidays (admins can already remove their own via
--    the backend /holidays delete, but add an RLS delete so the policy and
--    the API agree).
-- =========================================================================

drop policy if exists "delete own gym holidays" on public.gym_holidays;
create policy "delete own gym holidays" on public.gym_holidays
for delete to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
      and p.gym_id = gym_holidays.gym_id
  )
);
