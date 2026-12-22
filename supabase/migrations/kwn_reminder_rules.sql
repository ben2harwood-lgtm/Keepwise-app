-- Renewal reminders for contracts from 1 January 2027 (DMCC Act 2024 ss258-259). Apply after kws_plus_upgrade.sql,
-- with the notices code that calls kwn_due_renewals without monthly_gap_days.
--
-- Monthly: s258 counts six-month periods from the day after the contract was made, and the reminder goes before
-- the last renewal payment in each one: the 6th, 12th, 18th payment after the first, and so on. A contract made on
-- 1 June needs one before 1 December and one before 1 June. The old rule (175 days since the last reminder)
-- started at the first renewal and drifted onto the wrong payments.
-- Yearly is unchanged: once 30 to 8 days before each renewal and once in the last 7 days.
begin;

-- Which renewal payment this is, counted from the contract: 1 for the first. Rounding to whole average months keeps
-- short Februaries, leap years and a first payment captured just after midnight on the right number.
create function kwn_renewal_number(contract timestamptz, renews timestamptz) returns integer
language sql immutable set search_path = public, pg_temp as $$
  select round(extract(epoch from (renews - contract)) / 2629746)::integer;
$$;

-- The renewal date in a reminder's key ("<subscription>:<UTC time>").
create function kwn_renewal_key(sub uuid, renews timestamptz) returns text
language sql immutable set search_path = public, pg_temp as $$
  select sub::text || ':' || to_char(renews at time zone 'UTC', 'YYYYMMDD"T"HH24MISS');
$$;

-- True when the monthly renewal on this date needs a reminder: every sixth renewal, or the next payment after a
-- sixth one that went by with no reminder delivered for it or since (a late reminder is better than none).
create function kwn_monthly_reminder_needed(sub uuid, renews timestamptz, late_days integer) returns boolean
language sql stable set search_path = public, pg_temp as $$
  with c as (select kwn_contract_made(sub) as made), n as (select kwn_renewal_number(c.made, renews) as number from c)
  select n.number > 0 and (n.number % 6 = 0 or (n.number > 6 and not exists (
      select 1 from notice_sends s where s.kind = 'renewal_monthly' and s.key like sub::text || ':%' and s.delivered_at is not null
        -- A day's slack: the anchor is the contract time and the window is counted in UK days.
        and s.delivered_at >= c.made + make_interval(months => (n.number / 6) * 6, days => -late_days - 1))))
  from c, n;
$$;

drop function kwn_due_renewals(timestamptz, integer, integer, integer);
create function kwn_due_renewals(at timestamptz, early_days integer, late_days integer)
returns table (user_id uuid, email text, subscription_id uuid, plan text, renews_at timestamptz, kind text, key text,
  contract_made timestamptz, last_paid_pence integer, last_paid_at timestamptz, last_refunded boolean, anchor_at timestamptz)
language sql stable set search_path = public, pg_temp as $$
  with live as (
    select s.*, u.email from billing_subscriptions s join users u on u.id = s.user_id
    where s.status in ('active','trialing') and not s.cancel_at_period_end and s.ended_at is null
      and s.current_period_end > at and u.email is not null
  ), due as (
    select l.user_id, l.email, l.id, l.plan, l.access_starts, l.current_period_end, l.upgrade_invoice,
      case
        when l.plan = 'family-month' then
          case when kwn_days_before(l.current_period_end, at) <= late_days
            and kwn_monthly_reminder_needed(l.id, l.current_period_end, late_days) then 'renewal_monthly' end
        when kwn_days_before(l.current_period_end, at) <= late_days then 'renewal_late'
        when kwn_days_before(l.current_period_end, at) <= early_days then 'renewal_early'
      end as kind
    from live l
  )
  select d.user_id, d.email, d.id, d.plan, d.current_period_end, d.kind, kwn_renewal_key(d.id, d.current_period_end),
    kwn_contract_made(d.id), lp.amount_pence, lp.paid_at, lp.refunded,
    -- A short February does not move a monthly buyer's original billing day.
    case when d.plan = 'family-month' then d.access_starts
         when d.upgrade_invoice is not null then (select p.period_end from billing_payments p where p.invoice_id = d.upgrade_invoice)
         else coalesce((select min(p.period_end) from billing_payments p where p.subscription_id = d.id), d.current_period_end) end
  from due d
    -- The previous charge (the last renewal liability, refunded later or not), so the reminder can state it and
    -- any increase (DMCC Act 2024 Sch 23 paras 32-33).
    left join lateral (select p.amount_pence, p.paid_at, p.refunded from billing_payments p where p.subscription_id = d.id
      order by p.paid_at desc limit 1) lp on true
  where d.kind is not null and not kwn_notice_done(d.kind, kwn_renewal_key(d.id, d.current_period_end), at)
  order by d.current_period_end;
$$;

-- A renewal that came round without a delivered reminder it needed. Kept: a missed reminder gives the member a
-- right to cancel for 12 months (guidance s5), so support must be able to find it later. No personal data.
create table notice_missed (
  subscription_id uuid not null references billing_subscriptions(id) on delete cascade,
  kind text not null check (kind in ('renewal_early','renewal_late','renewal_monthly')),
  renewed_at timestamptz not null,
  noted_at timestamptz not null,
  alerted_at timestamptz,
  primary key (subscription_id, kind, renewed_at)
);
alter table notice_missed enable row level security;
revoke all on notice_missed from public, anon, authenticated;
grant select, insert, update (alerted_at) on notice_missed to service_role;

-- Records newly missed reminders and returns every one support has not been told about yet.
create function kwn_note_missed(at timestamptz, within_days integer)
returns table (kind text, key text, renewed_at timestamptz)
language plpgsql set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  insert into notice_missed (subscription_id, kind, renewed_at, noted_at)
  select r.sub, k.kind, r.renewed_at, at
  from (
    -- The same renewals the cooling-off notice covers, ended since or not: the reminder was owed beforehand.
    -- Judge each one by the plan it was on. Renewals before an upgrade to Plus belong to the original plan.
    select distinct s.id as sub, prev.period_end as renewed_at,
      case when prev.period_end <= family.period_end then s.checkout_plan else s.plan end as plan
    from billing_subscriptions s join billing_payments prev on prev.subscription_id = s.id
      left join billing_payments family on family.invoice_id = s.family_invoice
    where prev.period_end <= at and prev.period_end > at - make_interval(days => within_days)
      and s.current_period_end > prev.period_end
      and (s.upgrade_invoice is null or prev.invoice_id <> s.family_invoice)
      and (s.ended_at is null or s.ended_at > prev.period_end)
  ) r cross join lateral (
    select unnest(case
      when r.plan <> 'family-month' then array['renewal_early','renewal_late']
      when kwn_renewal_number(kwn_contract_made(r.sub), r.renewed_at) % 6 = 0 then array['renewal_monthly']
      else array[]::text[] end) as kind
  ) k
  where not exists (select 1 from notice_sends n where n.kind = k.kind and n.key = kwn_renewal_key(r.sub, r.renewed_at)
    and n.delivered_at < r.renewed_at)
  on conflict do nothing;
  return query select m.kind, kwn_renewal_key(m.subscription_id, m.renewed_at), m.renewed_at
    from notice_missed m where m.alerted_at is null order by m.renewed_at, m.kind limit 200;
end $$;

-- Only after the alert email was accepted. keys are "<kind> <key>".
create function kwn_missed_alerted(at timestamptz, keys text[]) returns integer
language plpgsql set search_path = public, pg_temp as $$
declare changed integer;
begin
  update notice_missed m set alerted_at = at where m.alerted_at is null
    and m.kind || ' ' || kwn_renewal_key(m.subscription_id, m.renewed_at) = any(keys);
  get diagnostics changed = row_count;
  return changed;
end $$;

revoke all on function kwn_renewal_number(timestamptz, timestamptz), kwn_renewal_key(uuid, timestamptz),
  kwn_monthly_reminder_needed(uuid, timestamptz, integer), kwn_due_renewals(timestamptz, integer, integer),
  kwn_note_missed(timestamptz, integer), kwn_missed_alerted(timestamptz, text[]) from public, anon, authenticated;
grant execute on function kwn_renewal_number(timestamptz, timestamptz), kwn_renewal_key(uuid, timestamptz),
  kwn_monthly_reminder_needed(uuid, timestamptz, integer), kwn_due_renewals(timestamptz, integer, integer),
  kwn_note_missed(timestamptz, integer), kwn_missed_alerted(timestamptz, text[]) to service_role;

commit;
