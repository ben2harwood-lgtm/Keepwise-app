-- KW-ASK1 Ask KeepWise. Optional internal test database only (like kw_circle.sql): NOT on the hosted install list.
-- Holds counts only. No question text, answer, passage, IP address, device or household data is ever stored.
--   kw_ask_usage: questions asked this month and last month per account, for the monthly cap. Erased with the account.
--   kw_ask_daily: questions and outcomes per day across ALL accounts (no account reference), for the cost cap.
-- Retention: usage rows older than last month and daily rows older than 35 days are deleted by kw_ask_prune, which
-- runs on every take (even when the caps refuse) and every outcome count, and can be called on its own by the server.
begin;
create table public.kw_ask_usage (
  user_id uuid not null references public.users(id) on delete cascade,
  month date not null check (month = date_trunc('month', month)::date),
  questions integer not null default 0 check (questions >= 0),
  primary key (user_id, month)
);
create index kw_ask_usage_month_idx on public.kw_ask_usage (month);
create table public.kw_ask_daily (
  day date primary key,
  questions integer not null default 0 check (questions >= 0),
  answered integer not null default 0 check (answered >= 0),
  declined integer not null default 0 check (declined >= 0),
  refused integer not null default 0 check (refused >= 0),
  emergency integer not null default 0 check (emergency >= 0)
);
alter table public.kw_ask_usage enable row level security;
alter table public.kw_ask_daily enable row level security;
revoke all on public.kw_ask_usage from public, anon, authenticated, service_role;
revoke all on public.kw_ask_daily from public, anon, authenticated, service_role;

-- Delete counts past retention. Safe to call at any time.
create function public.kw_ask_prune() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  this_month constant date := date_trunc('month', now() at time zone 'Europe/London')::date;
  today constant date := (now() at time zone 'Europe/London')::date;
begin
  delete from kw_ask_usage where month < (this_month - interval '1 month')::date;
  delete from kw_ask_daily where day < today - 35;
end $$;

-- Take one question for p_actor if both caps allow it. The caller is the server, after the flag, tester and
-- membership checks. Returns {"status":"ok","remaining":n} or {"status":"month"|"day"|"denied"}.
-- A cap of 0 or less, or a missing one, refuses (fails closed). Serialized so two requests cannot both take the last slot.
create function public.kw_ask_take(p_actor uuid, p_month_cap integer, p_day_allowance integer) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  this_month constant date := date_trunc('month', now() at time zone 'Europe/London')::date;
  today constant date := (now() at time zone 'Europe/London')::date;
  used integer;
  day_used integer;
begin
  if p_actor is null or not exists(select 1 from users where id = p_actor and auth_subject is not null)
    then return '{"status":"denied"}'; end if;
  lock table kw_ask_daily in share row exclusive mode;
  perform kw_ask_prune();
  if p_month_cap is null or p_month_cap <= 0 or p_month_cap > 30 then return '{"status":"month"}'; end if;
  if p_day_allowance is null or p_day_allowance <= 0 then return '{"status":"day"}'; end if;

  select coalesce(sum(questions), 0) into day_used from kw_ask_daily where day = today;
  if day_used >= p_day_allowance then return '{"status":"day"}'; end if;
  select coalesce(sum(questions), 0) into used from kw_ask_usage where user_id = p_actor and month = this_month;
  if used >= p_month_cap then return '{"status":"month"}'; end if;

  insert into kw_ask_usage(user_id, month, questions) values (p_actor, this_month, 1)
    on conflict (user_id, month) do update set questions = kw_ask_usage.questions + 1;
  insert into kw_ask_daily(day, questions) values (today, 1)
    on conflict (day) do update set questions = kw_ask_daily.questions + 1;
  return jsonb_build_object('status', 'ok', 'remaining', p_month_cap - used - 1);
end $$;

-- Count one outcome for today, with no account reference. Emergency routing and refusals before retrieval are
-- counted here only, never against a cap.
create function public.kw_ask_outcome(p_outcome text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  today constant date := (now() at time zone 'Europe/London')::date;
begin
  perform kw_ask_prune();
  if p_outcome is null or p_outcome not in ('answered', 'declined', 'refused', 'emergency') then return; end if;
  insert into kw_ask_daily(day) values (today) on conflict (day) do nothing;
  execute format('update kw_ask_daily set %1$I = %1$I + 1 where day = $1', p_outcome) using today;
end $$;

revoke all on function public.kw_ask_take(uuid,integer,integer) from public, anon, authenticated;
revoke all on function public.kw_ask_outcome(text) from public, anon, authenticated;
revoke all on function public.kw_ask_prune() from public, anon, authenticated;
grant execute on function public.kw_ask_take(uuid,integer,integer) to service_role;
grant execute on function public.kw_ask_outcome(text) to service_role;
grant execute on function public.kw_ask_prune() to service_role;
commit;
