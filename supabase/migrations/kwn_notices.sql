-- Team 12 (notices and email). Apply after kws_retention.sql (last in SQL_FILES). Design: docs/notices/NOTICES.md.
-- Two service-only tables: a member's email choices, and a send ledger so no notice goes twice.
-- No email address is stored here: the job reads users.email at send time. Both tables cascade
-- when kwe_erase_account deletes the users row. Every function is service_role only and reads
-- billing tables without locks (it never writes them).
begin;

-- Opt-in emails only. Renewal reminders and the renewal cooling-off notice are not choices:
-- the law requires them while a membership renews (Team 2 rule c).
create table notice_choices (
  user_id uuid primary key references users(id) on delete cascade,
  checkin_since timestamptz,
  radar_since timestamptz,
  updated_at timestamptz not null default now()
);

create table notice_sends (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  kind text not null check (kind in ('renewal_early','renewal_late','renewal_monthly','cooling_off','checkin','radar')),
  -- Subscription id and period, invoice id, or quarter / week: never personal data.
  key text not null check (key ~ '^[A-Za-z0-9_:.-]{1,160}$'),
  -- failed: the provider answered and did not send, so a retry is always safe.
  -- unknown: we can't tell whether it sent (no answer, timeout, crash); a retry is safe only inside the
  -- provider's idempotency window, because the retry reuses this row's id as the idempotency key.
  state text not null check (state in ('claimed','sent','failed','unknown')),
  attempts integer not null default 1 check (attempts between 1 and 10),
  claimed_at timestamptz not null,
  first_claimed_at timestamptz not null,
  -- Set once any attempt had an unknown outcome; from then on retries stay inside the window.
  ambiguous boolean not null default false,
  sent_at timestamptz,
  provider_id text check (provider_id ~ '^[A-Za-z0-9_-]{1,120}$'),
  unique (kind, key),
  check ((state = 'sent') = (sent_at is not null))
);
create index notice_sends_user_kind on notice_sends(user_id, kind, claimed_at);
alter table notice_choices enable row level security;
alter table notice_sends enable row level security;

-- True while the adult has a membership that is open now (auto-renewing, or an older one-off purchase).
-- A founding membership bought before 18 Jan 2027 is not open until its access starts.
create function kwn_member_open(adult uuid, at timestamptz) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select exists (select 1 from billing_subscriptions s where s.user_id = adult and s.status in ('active','trialing')
                   and s.ended_at is null and s.access_starts <= at and s.current_period_end > at)
      or exists (select 1 from purchases p where p.user_id = adult and p.status = 'paid'
                   and p.updates_until is not null and p.updates_until >= (at at time zone 'Europe/London')::date);
$$;

-- Turn the two opt-in emails on or off for one adult. Turning one on keeps its first opt-in time.
create function kwn_set_choices(adult uuid, checkin boolean, radar boolean, at timestamptz) returns notice_choices
language plpgsql set search_path = public, pg_temp as $$
declare c notice_choices;
begin
  if not exists (select 1 from users where id = adult) then raise exception 'no_adult'; end if;
  insert into notice_choices as n (user_id, checkin_since, radar_since, updated_at)
    values (adult, case when checkin then at end, case when radar then at end, at)
  on conflict (user_id) do update set
    checkin_since = case when checkin then coalesce(n.checkin_since, at) end,
    radar_since = case when radar then coalesce(n.radar_since, at) end,
    updated_at = at
  returning * into c;
  return c;
end $$;

-- One-click unsubscribe from one opt-in email. Unknown adults are ignored (the link may be old).
create function kwn_unsubscribe(adult uuid, what text, at timestamptz) returns void
language plpgsql set search_path = public, pg_temp as $$
begin
  if what not in ('checkin','radar') then raise exception 'kind'; end if;
  update notice_choices set
    checkin_since = case when what = 'checkin' then null else checkin_since end,
    radar_since = case when what = 'radar' then null else radar_since end,
    updated_at = at
  where user_id = adult;
end $$;

-- Renewal reminders due now. Yearly plans: an early reminder from early_days before the renewal,
-- and a second from late_days before. Monthly plans: one reminder before a renewal, at most once
-- in any 6 months (monthly_gap_days). Skips renewals that are cancelled, ended or past due.
create function kwn_due_renewals(at timestamptz, early_days integer, late_days integer, monthly_gap_days integer)
returns table (user_id uuid, email text, subscription_id uuid, plan text, renews_at timestamptz, kind text, key text)
language sql stable set search_path = public, pg_temp as $$
  with live as (
    select s.*, u.email from billing_subscriptions s join users u on u.id = s.user_id
    where s.status in ('active','trialing') and not s.cancel_at_period_end and s.ended_at is null
      and s.current_period_end > at and u.email is not null
  ), due as (
    select l.user_id, l.email, l.id, l.plan, l.current_period_end,
      case
        when l.plan = 'standard-month' then
          case when at >= l.current_period_end - make_interval(days => late_days) then 'renewal_monthly' end
        when at >= l.current_period_end - make_interval(days => late_days) then 'renewal_late'
        when at >= l.current_period_end - make_interval(days => early_days) then 'renewal_early'
      end as kind
    from live l
  )
  select d.user_id, d.email, d.id, d.plan, d.current_period_end, d.kind,
    d.id::text || ':' || to_char(d.current_period_end at time zone 'UTC', 'YYYYMMDD"T"HH24MISS')
  from due d
  where d.kind is not null
    and not exists (select 1 from notice_sends n where n.kind = d.kind and n.state = 'sent'
      and n.key = d.id::text || ':' || to_char(d.current_period_end at time zone 'UTC', 'YYYYMMDD"T"HH24MISS'))
    and (d.kind <> 'renewal_monthly' or not exists (select 1 from notice_sends n where n.user_id = d.user_id
      and n.kind = 'renewal_monthly' and n.state = 'sent' and n.key like d.id::text || ':%'
      and n.sent_at > at - make_interval(days => monthly_gap_days)))
  order by d.current_period_end;
$$;

-- Renewal payments in the last within_days that have no cooling-off notice yet (s266: on the first
-- day of the renewal cooling-off period, or as soon as practicable after it).
create function kwn_due_cooling_off(at timestamptz, within_days integer)
returns table (user_id uuid, email text, subscription_id uuid, plan text, invoice_id text, amount_pence integer,
  paid_at timestamptz, period_end timestamptz, key text)
language sql stable set search_path = public, pg_temp as $$
  select s.user_id, u.email, s.id, s.plan, p.invoice_id, p.amount_pence, p.paid_at, p.period_end, p.invoice_id
  from billing_payments p join billing_subscriptions s on s.id = p.subscription_id join users u on u.id = s.user_id
  where p.renewal and not p.refunded and p.paid_at <= at and p.paid_at > at - make_interval(days => within_days)
    and s.ended_at is null and u.email is not null
    and not exists (select 1 from notice_sends n where n.kind = 'cooling_off' and n.key = p.invoice_id and n.state = 'sent')
  order by p.paid_at;
$$;

-- Opt-in emails due now: a check-in reminder once a quarter, a radar email once a week (only when
-- the job has an issue to send). Only for adults whose membership is open, and only for periods that
-- begin after they opted in, so turning one on never sends at once.
create function kwn_due_optin(at timestamptz, what text, period_start timestamptz, period_key text)
returns table (user_id uuid, email text, key text)
language sql stable set search_path = public, pg_temp as $$
  select c.user_id, u.email, c.user_id::text || ':' || period_key
  from notice_choices c join users u on u.id = c.user_id
  where what in ('checkin','radar') and u.email is not null and period_start <= at
    and (case what when 'checkin' then c.checkin_since else c.radar_since end) <= period_start
    and kwn_member_open(c.user_id, at)
    and not exists (select 1 from notice_sends n where n.kind = what and n.key = c.user_id::text || ':' || period_key
      and n.state = 'sent')
  order by c.user_id;
$$;

-- Claim one send before calling the email provider, so two runs never send the same notice.
-- Retries (up to 5 attempts in all) reuse the row id as the provider's idempotency key:
--   * after 'failed' (the provider answered and did not send): any later run;
--   * after 'unknown', or a claim left 'claimed' for more than lease_minutes (a crashed run): only until
--     window_hours after the first attempt, the provider's deduplication window. After that the row is
--     left for a person to check, because a retry could send a second copy.
-- Once an attempt was ambiguous, every later retry also stays inside the window.
-- Returns one row with the ledger id and the attempt number, or no row when not claimable.
create function kwn_claim(adult uuid, what text, send_key text, at timestamptz, lease_minutes integer, window_hours integer)
returns table (id uuid, attempt integer)
language plpgsql set search_path = public, pg_temp as $$
declare claimed uuid; tries integer;
begin
  insert into notice_sends (user_id, kind, key, state, claimed_at, first_claimed_at)
    values (adult, what, send_key, 'claimed', at, at)
  on conflict (kind, key) do nothing returning notice_sends.id, notice_sends.attempts into claimed, tries;
  if claimed is null then
    update notice_sends n set state = 'claimed', attempts = n.attempts + 1, claimed_at = at,
      ambiguous = n.ambiguous or n.state <> 'failed'
    where n.kind = what and n.key = send_key and n.user_id = adult and n.attempts < 5
      and (n.state in ('failed','unknown') or (n.state = 'claimed' and n.claimed_at < at - make_interval(mins => lease_minutes)))
      and ((n.state = 'failed' and not n.ambiguous) or at < n.first_claimed_at + make_interval(hours => window_hours))
    returning n.id, n.attempts into claimed, tries;
  end if;
  if claimed is not null then id := claimed; attempt := tries; return next; end if;
end $$;

-- Record the outcome of a claimed send: 'sent', 'failed' (provider said no) or 'unknown'.
create function kwn_finish(send uuid, outcome text, provider text, at timestamptz) returns void
language plpgsql set search_path = public, pg_temp as $$
begin
  if outcome not in ('sent','failed','unknown') then raise exception 'outcome'; end if;
  update notice_sends set state = outcome,
    sent_at = case when outcome = 'sent' then at end, provider_id = case when outcome = 'sent' then provider end,
    ambiguous = ambiguous or outcome = 'unknown'
  where id = send and state = 'claimed';
  if not found then raise exception 'not_claimed'; end if;
end $$;

revoke all on notice_choices, notice_sends from public, anon, authenticated;
grant select, insert, update on notice_choices, notice_sends to service_role;
revoke all on function kwn_member_open(uuid,timestamptz), kwn_set_choices(uuid,boolean,boolean,timestamptz),
  kwn_unsubscribe(uuid,text,timestamptz), kwn_due_renewals(timestamptz,integer,integer,integer),
  kwn_due_cooling_off(timestamptz,integer), kwn_due_optin(timestamptz,text,timestamptz,text),
  kwn_claim(uuid,text,text,timestamptz,integer,integer), kwn_finish(uuid,text,text,timestamptz) from public, anon, authenticated;
grant execute on function kwn_member_open(uuid,timestamptz), kwn_set_choices(uuid,boolean,boolean,timestamptz),
  kwn_unsubscribe(uuid,text,timestamptz), kwn_due_renewals(timestamptz,integer,integer,integer),
  kwn_due_cooling_off(timestamptz,integer), kwn_due_optin(timestamptz,text,timestamptz,text),
  kwn_claim(uuid,text,text,timestamptz,integer,integer), kwn_finish(uuid,text,text,timestamptz) to service_role;

commit;
