-- Renewals: access stays open while the renewal payment is being taken, and the renewal note waits for the first
-- attempt. Apply after kwn_reminder_rules.sql.
-- Rollback: apply only the kws_subscription_window and kwn_due_cooling_off blocks of kws_plus_upgrade.sql again.
-- Never put the earlier kwn_start_wording_fits back: access depends on the tick each buyer saw, so everyone who ticked
-- the newer wording would lose their membership.
begin;

-- Stripe starts the new period first and takes the payment afterwards, usually about an hour later and up to three days
-- later if its events to us are failing. A live, renewing membership therefore stays open for at most three days past
-- the last paid period. The first failed attempt makes it past_due, which closes it at once; a retry that succeeds adds
-- the new paid period and opens it again. An ended membership or any refund gets no extra time, and neither does a
-- renewal stopped before it was due. Cancelling once the new period has begun stops only later renewals: this one is
-- still being taken, so access stays open for it.
-- Until the paid period is over, access_ends is still its real end, so no page shows a later date.
-- The three days match RENEWAL_GRACE_DAYS in lib/billing/subscription.ts.
create or replace function kws_subscription_window(adult uuid) returns table(access_starts timestamptz, access_ends timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select w.starts, least(case when w.collecting and w.paid_until <= now() then w.paid_until + interval '3 days'
      else w.paid_until end, w.ended)
  from (
    select s.access_starts as starts, max(p.period_end) as paid_until, coalesce(s.ended_at, 'infinity'::timestamptz) as ended,
      s.status in ('active','trialing') and s.ended_at is null
        and (not s.cancel_at_period_end or s.current_period_end > max(p.period_end))
        and not exists(select 1 from billing_payments r where r.subscription_id = s.id and r.refunded) as collecting
    from billing_subscriptions s
    join billing_payments p on p.subscription_id = s.id and not p.refunded
      -- A refund ends the membership, so no later payment keeps it open while Stripe's report of the end is on its way.
      -- A refunded Plus upgrade is different: ended_at then says whether Family carries on (kws_plus_upgrade.sql).
      and not exists(select 1 from billing_payments r where r.subscription_id = s.id and r.refunded and r.period_end < p.period_end
        and r.invoice_id is distinct from s.upgrade_invoice)
    where s.user_id = adult
      and exists(select 1 from billing_payments f where f.subscription_id = s.id and not f.renewal and not f.refunded
        and kwn_confirmation_given(f.invoice_id)
        and exists(select 1 from kwn_start_request(s.intent_id, kwn_contract_made(s.id)) r
          where kwn_start_wording_fits(r.wording, kwn_contract_made(s.id), s.checkout_plan)))
    group by s.id) w
  order by 2 desc
  limit 1
$$;

-- The renewal note says whether the payment was taken, so it waits for the first attempt: paid, failed, or two hours
-- after the renewal. It must still go on the renewal day, so in the last half hour of that UK day it goes anyway.
create function kwn_renewal_note_ready(status text, invoice text, renewed timestamptz, at timestamptz) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select invoice is not null or status = 'past_due' or at >= renewed + interval '2 hours'
    or ((at + interval '30 minutes') at time zone 'Europe/London')::date > (renewed at time zone 'Europe/London')::date;
$$;
revoke all on function kwn_renewal_note_ready(text,text,timestamptz,timestamptz) from public, anon, authenticated;
grant execute on function kwn_renewal_note_ready(text,text,timestamptz,timestamptz) to service_role;

create or replace function kwn_due_cooling_off(at timestamptz, within_days integer)
returns table (user_id uuid, email text, subscription_id uuid, plan text, renewed_at timestamptz, period_end timestamptz,
  invoice_id text, amount_pence integer, paid_at timestamptz, key text, contract_made timestamptz, cancel_info_at timestamptz,
  dispatched_at timestamptz, info_duty_met boolean)
language sql stable set search_path = public, pg_temp as $$
  with renewals as (
    select distinct s.id as sub, prev.period_end as renewed_at
    -- Any earlier period, refunded or not: a refund ends the membership (Team 2), so one still live has renewed.
    from billing_subscriptions s join billing_payments prev on prev.subscription_id = s.id
    where prev.period_end <= at and prev.period_end > at - make_interval(days => within_days)
      and s.current_period_end > prev.period_end
      and (s.upgrade_invoice is null or prev.invoice_id <> s.family_invoice)
      -- Only while the membership is still live: once it has ended (cancelled in its 14 days, refunded and
      -- ended, or never collected) there is nothing left to cancel, and the notice would mislead.
      and s.status in ('active','trialing','past_due') and (s.ended_at is null or s.ended_at > at)
  )
  select s.user_id, u.email, s.id,
    case when np.period_end <= family.period_end then s.checkout_plan else s.plan end, r.renewed_at,
    coalesce(np.period_end, s.current_period_end), np.invoice_id, np.amount_pence, np.paid_at,
    s.id::text || ':' || to_char(r.renewed_at at time zone 'UTC', 'YYYYMMDD"T"HH24MISS'),
    kwn_contract_made(s.id), np.cancel_info_at,
    kwn_dispatch('cooling_off', s.id::text || ':' || to_char(r.renewed_at at time zone 'UTC', 'YYYYMMDD"T"HH24MISS')), np.info_duty_met
  from renewals r join billing_subscriptions s on s.id = r.sub join users u on u.id = s.user_id
    left join billing_payments family on family.invoice_id = s.family_invoice
    -- The payment for the period that starts at the renewal, once it is taken.
    left join lateral (select p.* from billing_payments p where p.subscription_id = s.id and p.renewal and p.period_end > r.renewed_at
      order by p.period_end limit 1) np on true
  -- A renewal payment already refunded means the member has cancelled it: no notice, rather than one that
  -- reads as if the payment were still being collected.
  where u.email is not null and np.refunded is not true
    and kwn_renewal_note_ready(s.status, np.invoice_id, r.renewed_at, at)
    and not kwn_notice_done('cooling_off', s.id::text || ':' || to_char(r.renewed_at at time zone 'UTC', 'YYYYMMDD"T"HH24MISS'), at)
  order by r.renewed_at;
$$;

-- The checkout tick now says when the membership really opens. The earlier wordings stay valid for whoever ticked them.
create or replace function kwn_start_wording_fits(wording text, paid timestamptz, checkout_plan text) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select case when (paid at time zone 'Europe/London')::date < date '2027-01-01' then
    wording = '2026-12-11.2' or case checkout_plan
      when 'family-year' then wording in ('2026-12-13.1', '2026-12-22.1')
      when 'family-month' then wording in ('2026-12-13.2', '2026-12-22.2')
      when 'plus-year' then wording in ('2026-12-13.3', '2026-12-22.3')
      else false end
  else
    wording = '2027-01-01.1' or case checkout_plan
      when 'family-year' then wording in ('2027-01-01.2', '2027-01-01.6')
      when 'family-month' then wording in ('2027-01-01.3', '2027-01-01.7')
      when 'plus-year' then wording in ('2027-01-01.4', '2027-01-01.8')
      else false end
  end;
$$;

commit;
