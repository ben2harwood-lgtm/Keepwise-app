-- Store-review sign-in lockout, counted per reviewer account (lib/auth/reviewer.ts, Q06 J01-16). Replaces the single
-- counter in kws_reviewer_lock.sql: each account ("none", "expired", "active") has its own five guesses, so wrong codes at
-- one account never lock another. Same rule as before: the fifth reservation starts a six-hour lock and still gets its
-- own comparison; a right code clears only the guesses up to its own reservation.
-- Apply after kws_reviewer_lock.sql and before deploying the code that calls kws_reviewer_reserve(text). Safe to run twice.
-- Rollback: re-apply kws_reviewer_lock.sql and deploy the code before Q06 J01-16 (one counter for one address).
begin;

create table if not exists kws_reviewer_locks (
  slot text primary key check (slot in ('none','expired','active')),
  failures integer not null default 0,
  attempt_no bigint not null default 0,
  locked_until timestamptz
);
alter table kws_reviewer_locks enable row level security;
revoke all on kws_reviewer_locks from public, anon, authenticated, service_role;

-- The single counter's calls go: the code no longer uses them.
drop function if exists kws_reviewer_reserve(), kws_reviewer_reset(bigint);
drop table if exists kws_reviewer_lock;

-- An unknown slot is refused by the check constraint, so it can never reserve anything.
create or replace function kws_reviewer_reserve(p_slot text) returns bigint
language sql security definer set search_path = public, pg_temp as $$
  insert into kws_reviewer_locks as counter (slot, failures, attempt_no) values (p_slot, 1, 1)
  on conflict (slot) do update set
    attempt_no = counter.attempt_no + 1,
    failures = case when counter.failures + 1 >= 5 then 0 else counter.failures + 1 end,
    locked_until = case when counter.failures + 1 >= 5 then now() + interval '6 hours' end
  where counter.locked_until is null or counter.locked_until <= now()
  returning attempt_no
$$;

create or replace function kws_reviewer_reset(p_slot text, p_attempt bigint) returns void
language sql security definer set search_path = public, pg_temp as $$
  update kws_reviewer_locks
  set failures = attempt_no - p_attempt, locked_until = null
  where slot = p_slot and p_attempt between 1 and attempt_no
    and attempt_no - p_attempt < case when locked_until > now() then 5 else failures end
$$;

revoke all on function kws_reviewer_reserve(text), kws_reviewer_reset(text, bigint) from public, anon, authenticated;
grant execute on function kws_reviewer_reserve(text), kws_reviewer_reset(text, bigint) to service_role;

commit;
