-- Gym join codes: how a self-signup member attaches to a gym.
-- Owner shares the code; member enters it once at onboarding.

create or replace function public.gen_join_code() returns text as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  -- no I/O/0/1
  out_code text := '';
  i int;
begin
  for i in 1..6 loop
    out_code := out_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return out_code;
end $$ language plpgsql volatile set search_path = public, pg_temp;

alter table gyms add column if not exists join_code text;

-- Backfill existing gyms with a unique code.
do $$
declare
  r record;
  candidate text;
begin
  for r in select id from gyms where join_code is null loop
    loop
      candidate := public.gen_join_code();
      exit when not exists (select 1 from gyms where join_code = candidate);
    end loop;
    update gyms set join_code = candidate where id = r.id;
  end loop;
end $$;

alter table gyms alter column join_code set default public.gen_join_code();
create unique index if not exists uniq_gyms_join_code on gyms(join_code);

-- A member needs to resolve a code to a gym BEFORE they belong to it, so the
-- normal "same gym" read policy can't apply. Resolution happens server-side
-- through the service role only — no client-facing policy is added here.
