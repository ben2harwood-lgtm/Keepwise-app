-- Roll-113 G02 J01-2 and G12 J01-2: one count for the whole site of sign-in codes tried and sign-in emails asked for. The count in
-- lib/edge-guard.ts is kept separately in each Worker, so it never added up.
-- The site sends only keyed hashes of the address and of the visitor's internet address (lib/auth/attempts.ts), never either one.
-- Codes: 10 tries an hour for an address and 30 for a visitor, counted before the code is checked. A right code gives them back.
-- The link in the email is not counted: it can't be guessed. The five emails an hour are counted for the address and the visitor
-- together, so nobody can use them up for somebody else. An adult whose codes were used up can always ask for their own email and open its link.
-- Emails: one in 70 seconds for an address, five an hour for one visitor asking for one address, 20 an hour for a visitor, and a
-- total a day for the whole site.
-- Old rows go at the next call for anybody, and at every run of the retention timer (kws_clear_short_records, kwe_r113_fixes.sql).
-- Apply after kwe_r113_fixes.sql and before deploying the sign-in code that calls it: without it nobody can sign in. Safe to run twice.
-- Rollback: deploy the earlier code, then drop the four functions and the table. Nothing else reads them.
begin;

create table if not exists kwl_signin_counts (
  key text primary key,
  uses integer not null,
  ends_at timestamptz not null
);
create index if not exists kwl_signin_counts_ends on kwl_signin_counts (ends_at);
alter table kwl_signin_counts enable row level security;
revoke all on kwl_signin_counts from public, anon, authenticated, service_role;

-- One use of a key, in one statement, so two at once can never share the last one. False once they are used up.
create or replace function kwl_signin_take(p_key text, p_most integer, p_span interval) returns boolean
language sql security definer set search_path = public, pg_temp as $$
  with taken as (
    insert into kwl_signin_counts as c (key, uses, ends_at) values (p_key, 1, now() + p_span)
    on conflict (key) do update set
      uses = case when c.ends_at <= now() then 1 else c.uses + 1 end,
      ends_at = case when c.ends_at <= now() then now() + p_span else c.ends_at end
    where c.ends_at <= now() or c.uses < p_most
    returning 1)
  select exists(select from taken)
$$;

create or replace function kwl_signin_clear() returns void
language sql security definer set search_path = public, pg_temp as $$
  -- One in use is skipped, so clearing never holds a sign-in up.
  delete from kwl_signin_counts where key in
    (select key from kwl_signin_counts where ends_at <= now() limit 500 for update skip locked)
$$;

-- The visitor always first: one who has used up their own can't go on to use up anybody else's.
-- p_kind: 'code' answers go or stop. 'email' answers go, wait (one has just gone to this address) or stop.
create or replace function kwl_signin_reserve(p_kind text, p_address text, p_visitor text, p_day_total integer) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_kind is null or p_kind not in ('code', 'email') or p_address is null or p_address !~ '^[0-9a-f]{64}$'
    or p_visitor !~ '^[0-9a-f]{64}$' or (p_kind = 'email' and (p_day_total is null or p_day_total < 1)) then
    raise exception 'signin_count_refused';
  end if;
  perform kwl_signin_clear();
  if p_kind = 'code' then
    if p_visitor is not null and not kwl_signin_take('code-visitor:' || p_visitor, 30, interval '1 hour') then return 'stop'; end if;
    return case when kwl_signin_take('code-address:' || p_address, 10, interval '1 hour') then 'go' else 'stop' end;
  end if;
  if p_visitor is not null and not kwl_signin_take('email-visitor:' || p_visitor, 20, interval '1 hour') then return 'stop'; end if;
  if not kwl_signin_take('email-wait:' || p_address, 1, interval '70 seconds') then return 'wait'; end if;
  if kwl_signin_take('email-address:' || p_address || ':' || coalesce(p_visitor, ''), 5, interval '1 hour')
    and kwl_signin_take('email-day', p_day_total, interval '1 day') then return 'go'; end if;
  -- No email goes, so the next try must not be told that one has just gone.
  delete from kwl_signin_counts where key = 'email-wait:' || p_address;
  return 'stop';
end $$;

-- 'code': the code was right. 'email': the sender refused, so the wait ends and the address gets its place back. The other counts stay.
create or replace function kwl_signin_give_back(p_kind text, p_address text, p_visitor text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_kind = 'code' then
    update kwl_signin_counts set uses = uses - 1 where key = 'code-visitor:' || p_visitor and uses > 0;
    delete from kwl_signin_counts where key = 'code-address:' || p_address;
  elsif p_kind = 'email' then
    delete from kwl_signin_counts where key = 'email-wait:' || p_address;
    update kwl_signin_counts set uses = uses - 1 where key = 'email-address:' || p_address || ':' || coalesce(p_visitor, '') and uses > 0;
  end if;
end $$;

revoke all on function kwl_signin_take(text, integer, interval), kwl_signin_clear(), kwl_signin_reserve(text, text, text, integer),
  kwl_signin_give_back(text, text, text) from public, anon, authenticated, service_role;
grant execute on function kwl_signin_clear(), kwl_signin_reserve(text, text, text, integer), kwl_signin_give_back(text, text, text) to service_role;

commit;
