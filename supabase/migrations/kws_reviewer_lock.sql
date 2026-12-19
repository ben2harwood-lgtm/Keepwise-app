-- Store-review sign-in lockout (lib/auth/reviewer.ts). The fixed review code is the only code that is not issued by the
-- sign-in provider, so wrong guesses at it are counted here and the review sign-in fails closed after five.
-- Apply before deploying the code that calls these functions. Safe to run twice.
create table if not exists kws_reviewer_lock (
  id boolean primary key default true check (id),
  failures integer not null default 0,
  locked_until timestamptz
);
alter table kws_reviewer_lock enable row level security;
revoke all on kws_reviewer_lock from public, anon, authenticated, service_role;

create or replace function kws_reviewer_locked() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select locked_until > now() from kws_reviewer_lock where id), false)
$$;

-- One wrong code. The fifth in a row locks the review sign-in for six hours (and clears the count).
create or replace function kws_reviewer_failed() returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into kws_reviewer_lock (id, failures) values (true, 1)
  on conflict (id) do update set
    failures = case when kws_reviewer_lock.failures + 1 >= 5 then 0 else kws_reviewer_lock.failures + 1 end,
    locked_until = case when kws_reviewer_lock.failures + 1 >= 5 then now() + interval '6 hours' else kws_reviewer_lock.locked_until end
$$;

-- A correct code (while not locked) clears the count.
create or replace function kws_reviewer_reset() returns void
language sql security definer set search_path = public, pg_temp as $$
  update kws_reviewer_lock set failures = 0 where id
$$;

revoke all on function kws_reviewer_locked(), kws_reviewer_failed(), kws_reviewer_reset() from public, anon, authenticated;
grant execute on function kws_reviewer_locked(), kws_reviewer_failed(), kws_reviewer_reset() to service_role;
