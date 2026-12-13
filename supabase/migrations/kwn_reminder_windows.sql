-- After kwn_confirmation and kwn_renewal_support. Keep evidence independently of
-- notice_sends: a missed run or exhausted quota may leave no send to investigate.
begin;

create table notice_missed_reminders (
  kind text not null check (kind in ('renewal_early','renewal_late','renewal_monthly')),
  key text not null,
  last_safe_day date not null,
  detected_at timestamptz not null,
  assessed_at timestamptz,
  primary key (kind, key)
);
alter table notice_missed_reminders enable row level security;
revoke all on notice_missed_reminders from public, anon, authenticated, service_role;
grant select, insert, update (assessed_at) on notice_missed_reminders to service_role;

-- DMCCA s258(1),(2),(5), full-price monthly plan. Project each liability from
-- the original UTC billing anchor, never from a clamped February or a delivery.
-- Compare UK days: a clock change can push a renewal past the period boundary.
create function kwn_monthly_required(anchor_at timestamptz, renewal_at timestamptz)
returns boolean language plpgsql immutable strict set search_path = public, pg_temp as $$
declare
  anchor_utc timestamp := anchor_at at time zone 'UTC';
  target date := (renewal_at at time zone 'Europe/London')::date;
  previous date := (anchor_at at time zone 'Europe/London')::date;
  period_end date;
  candidate date;
  next_day date;
  m integer := 1;
begin
  while previous < target loop
    -- The six months begin on the day after the last required liability (initially
    -- the contract). Select the last liability inside, or the first if none fit.
    -- Count from the following day. After 28 February in a common year,
    -- 1 March through 31 August is the next complete six-month period.
    period_end := ((previous + 1) + interval '6 months')::date;
    if extract(day from period_end) = extract(day from previous + 1) then
      period_end := period_end - 1;
    end if;
    candidate := ((anchor_utc + make_interval(months => m)) at time zone 'UTC' at time zone 'Europe/London')::date;
    loop
      m := m + 1;
      next_day := ((anchor_utc + make_interval(months => m)) at time zone 'UTC' at time zone 'Europe/London')::date;
      exit when next_day > period_end;
      candidate := next_day;
    end loop;
    previous := candidate;
  end loop;
  return previous = target and renewal_at > anchor_at;
end $$;

-- The due list and breach assessment use the same UK windows and ledger keys.
-- Include past liabilities only for assessment, so a job outage spanning renewal
-- is recoverable even after current_period_end advances or collection fails.
create function kwn_reminder_windows(early_days integer, late_days integer, retry_days integer, history boolean)
returns table (sub uuid, renews_at timestamptz, kind text, key text, first_day date, last_safe_day date)
language sql stable set search_path = public, pg_temp as $$
  with liabilities as (
    select s.id, s.plan, s.access_starts, s.current_period_end as renewal,
      case when s.cancel_at_period_end or s.ended_at is not null or s.status = 'canceled'
        then (coalesce(s.ended_at, s.status_at) at time zone 'Europe/London')::date end as stopped
    from billing_subscriptions s
    where s.user_id is not null and (s.status in ('active','trialing') or (history and s.status = 'canceled'))
    union all
    select distinct s.id, s.plan, s.access_starts, p.period_end, null::date
    from billing_subscriptions s join billing_payments p on p.subscription_id = s.id
    where history and s.user_id is not null and p.period_end < s.current_period_end
  )
  select l.id, l.renewal, w.kind,
    l.id::text || ':' || to_char(l.renewal at time zone 'UTC', 'YYYYMMDD"T"HH24MISS'),
    dates.first_day, dates.last_safe_day
  from liabilities l
  cross join lateral (values
    ('renewal_early', early_days, l.plan <> 'standard-month'),
    ('renewal_late', late_days, l.plan <> 'standard-month'),
    ('renewal_monthly', late_days, l.plan = 'standard-month')
  ) w(kind, days, applies)
  cross join lateral (select
    (l.renewal at time zone 'Europe/London')::date - w.days as first_day,
    (l.renewal at time zone 'Europe/London')::date - greatest(1, w.days - retry_days) as last_safe_day
  ) dates
  where w.applies and (l.stopped is null or (history and dates.last_safe_day < l.stopped))
    and (l.plan <> 'standard-month' or kwn_monthly_required(l.access_starts, l.renewal));
$$;

drop function kwn_due_renewals(timestamptz, integer, integer, integer);
create function kwn_due_renewals(at timestamptz, early_days integer, late_days integer, retry_days integer)
returns table (user_id uuid, email text, subscription_id uuid, plan text, renews_at timestamptz, kind text, key text,
  contract_made timestamptz, last_paid_pence integer, last_paid_at timestamptz, last_refunded boolean, anchor_at timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select s.user_id, u.email, s.id, s.plan, w.renews_at, w.kind, w.key, kwn_contract_made(s.id),
    lp.amount_pence, lp.paid_at, lp.refunded,
    case when s.plan = 'standard-month' then s.access_starts
      else coalesce((select min(p.period_end) from billing_payments p where p.subscription_id = s.id), w.renews_at) end
  from kwn_reminder_windows(early_days, late_days, retry_days, false) w
    join billing_subscriptions s on s.id = w.sub join users u on u.id = s.user_id
    left join lateral (select p.amount_pence, p.paid_at, p.refunded from billing_payments p
      where p.subscription_id = s.id order by p.paid_at desc limit 1) lp on true
  where (at at time zone 'Europe/London')::date between w.first_day and w.last_safe_day
    and u.email is not null and not kwn_notice_done(w.kind, w.key, at)
  order by w.renews_at;
$$;

-- Keep the existing retry/bounce checks. Unconfirmed deliveries need intervention
-- on the penultimate day even if there was no attempt. Late delivery cannot erase a miss.
alter function kwn_renewal_support(timestamptz, integer) rename to kwn_unresolved_sends;
create function kwn_renewal_support(at timestamptz, lease_minutes integer, record_misses boolean default false,
  early_days integer default 30, late_days integer default 7, retry_days integer default 4)
returns table (kind text, unresolved bigint, at_risk bigint, missed bigint)
language sql set search_path = public, pg_temp as $$
  with pending as (
    select w.kind, w.key, w.last_safe_day, w.last_safe_day < (at at time zone 'Europe/London')::date as expired
    from kwn_reminder_windows(early_days, late_days, retry_days, true) w
    left join notice_sends n on n.kind = w.kind and n.key = w.key
    where w.last_safe_day <= (at at time zone 'Europe/London')::date + 1
      and (n.delivered_at is null or (n.delivered_at at time zone 'Europe/London')::date not between w.first_day and w.last_safe_day)
      and not exists (select 1 from notice_missed_reminders m where m.kind = w.kind and m.key = w.key)
  ), recorded as (
    insert into notice_missed_reminders (kind, key, last_safe_day, detected_at)
    select p.kind, p.key, p.last_safe_day, at from pending p where record_misses and p.expired
    on conflict (kind, key) do nothing
  ), assessment as (
    -- This statement's snapshot predates the insert. Count new misses in both modes.
    select p.kind, p.expired from pending p
    union all
    select m.kind, true from notice_missed_reminders m where m.assessed_at is null
  ), totals as (
    select a.kind, count(*) filter (where not a.expired) as at_risk, count(*) filter (where a.expired) as missed
    from assessment a group by a.kind
  )
  select coalesce(t.kind, u.kind), coalesce(u.unresolved, 0), coalesce(t.at_risk, 0), coalesce(t.missed, 0)
  from totals t full join kwn_unresolved_sends(at, lease_minutes) u on u.kind = t.kind
  order by 1;
$$;

revoke all on function kwn_monthly_required(timestamptz,timestamptz), kwn_reminder_windows(integer,integer,integer,boolean),
  kwn_due_renewals(timestamptz,integer,integer,integer), kwn_renewal_support(timestamptz,integer,boolean,integer,integer,integer)
  from public, anon, authenticated;
grant execute on function kwn_monthly_required(timestamptz,timestamptz), kwn_reminder_windows(integer,integer,integer,boolean),
  kwn_due_renewals(timestamptz,integer,integer,integer), kwn_renewal_support(timestamptz,integer,boolean,integer,integer,integer)
  to service_role;
commit;
