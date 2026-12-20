-- Store-review sign-in lockout (lib/auth/reviewer.ts). The fixed review code is the only code that is not issued by the
-- sign-in provider, so wrong guesses at it are counted here and the review sign-in fails closed after five.
-- Apply before deploying the code that calls these functions. Safe to run twice.
begin;

create table if not exists kws_reviewer_lock (
  id boolean primary key default true check (id),
  failures integer not null default 0,
  locked_until timestamptz
);
alter table kws_reviewer_lock enable row level security;
revoke all on kws_reviewer_lock from public, anon, authenticated, service_role;

-- Retire the separate check and failure calls if an earlier draft was installed.
drop function if exists kws_reviewer_locked(), kws_reviewer_failed(), kws_reviewer_reset();
alter table kws_reviewer_lock add column if not exists attempt_no bigint not null default 0;

-- The upsert checks the current row under lock. A blocked request writes nothing and returns NULL.
-- The fifth reservation starts the six-hour lock but still gets its own comparison.
create or replace function kws_reviewer_reserve() returns bigint
language sql security definer set search_path = public, pg_temp as $$
  insert into kws_reviewer_lock as counter (id, failures, attempt_no) values (true, 1, 1)
  on conflict (id) do update set
    attempt_no = counter.attempt_no + 1,
    failures = case when counter.failures + 1 >= 5 then 0 else counter.failures + 1 end,
    locked_until = case when counter.failures + 1 >= 5 then now() + interval '6 hours' end
  where counter.locked_until is null or counter.locked_until <= now()
  returning attempt_no
$$;

-- A successful session clears only guesses through its reservation. A live lock represents
-- five outstanding guesses. Ignore late successes from before a reset or an expired lock.
create or replace function kws_reviewer_reset(p_attempt bigint) returns void
language sql security definer set search_path = public, pg_temp as $$
  update kws_reviewer_lock
  set failures = attempt_no - p_attempt, locked_until = null
  where id and p_attempt between 1 and attempt_no
    and attempt_no - p_attempt < case when locked_until > now() then 5 else failures end
$$;

revoke all on function kws_reviewer_reserve(), kws_reviewer_reset(bigint) from public, anon, authenticated;
grant execute on function kws_reviewer_reserve(), kws_reviewer_reset(bigint) to service_role;

commit;
