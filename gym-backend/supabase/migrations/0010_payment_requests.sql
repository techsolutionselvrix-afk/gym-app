-- Manual UPI payments for the owner's GymSync app subscription.
-- Policy: service extends immediately on submission ("trust first"), and a
-- super admin verifies the UTR against the bank statement afterwards. A
-- rejected request rolls the subscription back to previous_ends_at.

do $$ begin
  create type payment_status as enum ('pending', 'verified', 'rejected');
exception when duplicate_object then null; end $$;

create table if not exists payment_requests (
  id               uuid primary key default uuid_generate_v4(),
  gym_id           uuid not null references gyms(id) on delete cascade,
  submitted_by     uuid references profiles(id) on delete set null,
  plan_id          text not null,
  amount_inr       integer not null check (amount_inr > 0),
  days             integer not null check (days > 0),
  utr              text not null,
  status           payment_status not null default 'pending',
  submitted_at     timestamptz not null default now(),
  reviewed_at      timestamptz,
  reviewed_by      uuid references profiles(id) on delete set null,
  review_note      text,
  -- Captured so a rejection can undo exactly what this request granted.
  previous_ends_at timestamptz,
  new_ends_at      timestamptz
);

-- A UTR identifies one real bank transaction, so it can never be reused.
create unique index if not exists uniq_payment_utr on payment_requests(lower(utr));
create index if not exists idx_payment_gym on payment_requests(gym_id, submitted_at desc);
create index if not exists idx_payment_status on payment_requests(status) where status = 'pending';

-- Only one open request per gym, so an owner can't stack unverified extensions.
create unique index if not exists uniq_one_pending_per_gym
  on payment_requests(gym_id) where status = 'pending';

alter table payment_requests enable row level security;

-- Owners read their own gym's history; super admins read everything.
-- Writes go through the service role only.
drop policy if exists "read own gym payments" on payment_requests;
create policy "read own gym payments" on payment_requests
for select to authenticated
using (
  exists (
    select 1 from profiles p
    where p.id = auth.uid()
      and (p.gym_id = payment_requests.gym_id or p.role = 'super_admin')
  )
);
