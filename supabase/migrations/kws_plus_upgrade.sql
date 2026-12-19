-- Team 2 E4, after kws_family_plans.sql. One Stripe subscription, one original checkout.
begin;

-- Keep the intent's plan and payment intact for receipts and replays. Only the subscription changes tier.
alter table billing_subscriptions
  add column family_plan text check (family_plan in ('family-year','family-month')),
  add column family_invoice text references billing_payments(invoice_id),
  add column upgrade_request_id bigint references kws_start_requests(id),
  add column upgrade_retry boolean not null default false,
  add column upgrade_day date,
  add column upgrade_price text,
  add column upgrade_due integer check (upgrade_due between 100 and 100000),
  add column upgrade_invoice text unique references billing_payments(invoice_id),
  add column checkout_plan text generated always as (coalesce(family_plan, plan)) stored,
  add constraint upgrade_binding check (
    (family_plan is null and family_invoice is null and upgrade_invoice is null and upgrade_request_id is null)
    or (family_plan is not null and family_invoice is not null and upgrade_request_id is not null and upgrade_day is not null
      and upgrade_price is not null and upgrade_due is not null
      and (plan = family_plan or (plan = 'plus-year' and upgrade_invoice is not null)))),
  drop constraint billing_subscriptions_intent_id_plan_fkey,
  add foreign key (intent_id, checkout_plan) references billing_intents(id, plan);

-- Match lib/checkout.ts at the UK cutover. The original wording remains valid for
-- earlier records and is the only wording used for an upgrade.
create function kwn_start_wording_fits(wording text, paid timestamptz, checkout_plan text) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select case when (paid at time zone 'Europe/London')::date < date '2027-01-01' then
    wording = '2026-12-11.2' or case checkout_plan
      when 'family-year' then wording = '2026-12-13.1'
      when 'family-month' then wording = '2026-12-13.2'
      when 'plus-year' then wording = '2026-12-13.3'
      else false end
  else
    wording = '2027-01-01.1' or case checkout_plan
      when 'family-year' then wording = '2027-01-01.2'
      when 'family-month' then wording = '2027-01-01.3'
      when 'plus-year' then wording = '2027-01-01.4'
      else false end
  end;
$$;
revoke all on function kwn_start_wording_fits(text,timestamptz,text) from public, anon, authenticated;
grant execute on function kwn_start_wording_fits(text,timestamptz,text) to service_role;

-- Both gift forms use startNowWording(now), whose default is annual Family.
create or replace function kwn_start_wording_fits(wording text, paid timestamptz) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select kwn_start_wording_fits(wording, paid, 'family-year');
$$;

-- kws_gift renamed the original window. Keep its four-column wrapper intact.
create or replace function kws_subscription_window(adult uuid) returns table(access_starts timestamptz, access_ends timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select s.access_starts,
    least(max(p.period_end), coalesce(s.ended_at, 'infinity'::timestamptz))
  from billing_subscriptions s
  join billing_payments p on p.subscription_id = s.id and not p.refunded
  where s.user_id = adult
    and exists(select 1 from billing_payments f where f.subscription_id = s.id and not f.renewal and not f.refunded
      and kwn_confirmation_given(f.invoice_id)
      and exists(select 1 from kwn_start_request(s.intent_id, kwn_contract_made(s.id)) r
        where kwn_start_wording_fits(r.wording, kwn_contract_made(s.id), s.checkout_plan)))
  group by s.id, s.access_starts, s.ended_at
  order by 2 desc
  limit 1
$$;

-- The original checkout remains bound to the same intent and provider subscription after an upgrade.
create or replace function kws_bind_subscription(intent uuid, provider_subscription text, plan text,
  access_starts timestamptz, period_end timestamptz, observed_at timestamptz) returns billing_subscriptions
language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents; s billing_subscriptions;
begin
  perform 1 from users where id = (select b.user_id from billing_intents b where b.id = intent) for key share;
  select * into strict i from billing_intents where id = intent for update;
  if i.tier = 'gift' or i.user_id is null or i.refunded or i.retired_at is not null or i.session_id is null then raise exception 'intent_unbindable'; end if;
  select * into s from billing_subscriptions where intent_id = i.id or billing_subscriptions.provider_subscription = kws_bind_subscription.provider_subscription;
  if found then
    if s.intent_id <> i.id or s.provider_subscription is distinct from kws_bind_subscription.provider_subscription
      or s.checkout_plan is distinct from kws_bind_subscription.plan then
      raise exception 'subscription_conflict';
    end if;
    return s;
  end if;
  insert into billing_subscriptions(user_id, auth_subject, intent_id, provider_subscription, plan, status,
    access_starts, current_period_end, status_at)
    values (i.user_id, i.auth_subject, i.id, provider_subscription, plan, 'incomplete', access_starts, period_end, observed_at)
    returning * into s;
  return s;
end $$;

-- Return the inserted id alongside the existing checkout acknowledgement.
create or replace function kws_note_start_now(intent uuid, wording text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare request_id bigint;
begin
  if not exists(select 1 from billing_intents i where i.id = intent and i.erased_at is null and not i.refunded) then
    raise exception 'checkout_unavailable';
  end if;
  insert into kws_start_requests(intent_id, wording) values (intent, wording) returning id into request_id;
  return jsonb_build_object('noted', true, 'request_id', request_id);
end $$;

-- Record the quoted amount and the express request together before contacting Stripe to collect.
-- A request alone never changes access, the plan, or the paid period.
-- The immutable request id is the attempt id. Payment closes it permanently. An unpaid attempt
-- (including a decline or uncertain response) expires for resubmission after 30 minutes.
-- Expiry alone never discards the binding: a delayed webhook can still settle the attempt.
create function kws_prepare_upgrade(sub uuid, family text, quoted_day date, due integer, plus_price text, wording text)
returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare s billing_subscriptions; p billing_payments; request jsonb; prior kws_start_requests;
begin
  select * into strict s from billing_subscriptions where id = sub for update;
  select * into strict p from billing_payments where subscription_id = sub order by paid_at desc limit 1;
  if s.user_id is null or s.plan not in ('family-year','family-month') or s.upgrade_invoice is not null
    or s.status not in ('active','trialing') or s.ended_at is not null or s.cancel_at_period_end or s.current_period_end <= now()
    -- An accepted cancellation can precede Stripe's cancel_at_period_end flag.
    or exists(select 1 from notice_acknowledgements a where a.subscription_id = sub
      and a.action = 'cancel' and a.resumed_at is null and a.completed_at is null)
    or p.invoice_id is distinct from family or p.paid_at > now() or p.period_end <= now()
    or exists(select 1 from billing_payments where subscription_id = sub and refunded)
    or quoted_day is distinct from (now() at time zone 'Europe/London')::date
    or kwn_start_wording_fits(wording, now(), 'upgrade') is not true or plus_price !~ '^price_[A-Za-z0-9]+$' then
    raise exception 'upgrade_unavailable';
  end if;
  if s.upgrade_request_id is not null then
    select * into strict prior from kws_start_requests where id = s.upgrade_request_id and intent_id = s.intent_id;
  end if;
  if prior.requested_at > clock_timestamp() - interval '30 minutes' then
    -- Recheck checkout eligibility even though reuse does not call kws_note_start_now.
    if not exists(select 1 from billing_intents i where i.id = s.intent_id and i.erased_at is null and not i.refunded)
      or (s.family_invoice, s.upgrade_day, s.upgrade_due, s.upgrade_price, prior.wording)
        is distinct from (family, quoted_day, due, plus_price, wording) then
      raise exception 'upgrade_unavailable';
    end if;
  else
    request := kws_note_start_now(s.intent_id, wording);
    if (request->>'noted') is distinct from 'true' then raise exception 'upgrade_unavailable'; end if;
    update billing_subscriptions set family_plan = s.plan, family_invoice = family,
      upgrade_request_id = (request->>'request_id')::bigint, upgrade_retry = s.upgrade_request_id is not null,
      upgrade_day = quoted_day, upgrade_price = plus_price, upgrade_due = due where id = sub returning * into s;
  end if;
  return jsonb_build_object('attempt', s.upgrade_request_id::text, 'retry', s.upgrade_retry);
end $$;
revoke all on function kws_prepare_upgrade(uuid,text,date,integer,text,text) from public, anon, authenticated;
grant execute on function kws_prepare_upgrade(uuid,text,date,integer,text,text) to service_role;

-- Match the exact attempt first. The invoice clock only bounds the elapsed time for that request.
create function kws_upgrade_request(intent uuid, attempt text, created timestamptz)
returns table (wording text, requested_at timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select r.wording, r.requested_at
  from billing_subscriptions s join kws_start_requests r on r.id = s.upgrade_request_id and r.intent_id = s.intent_id
  where s.intent_id = intent and r.id::text = attempt
    and created - date_trunc('second', r.requested_at) between interval '0 seconds' and interval '3600 seconds';
$$;
revoke all on function kws_upgrade_request(uuid,text,timestamptz) from public, anon, authenticated;
grant execute on function kws_upgrade_request(uuid,text,timestamptz) to service_role;

-- Apply one verified projection event. Same id + same digest is a no-op; same id + other digest fails.
-- State events apply only if not older than the stored state, so out-of-order delivery cannot revive
-- a cancelled subscription. A refund is terminal for its payment.
create or replace function kws_apply_event(e jsonb, digest text) returns void
language plpgsql set search_path = public, pg_temp as $$
declare s billing_subscriptions; prior billing_subscription_events; occurred timestamptz; p billing_payments;
begin
  if e->>'version' <> '1' or e->>'id' !~ '^evt_[A-Za-z0-9_]{1,120}$'
    or e->>'kind' not in ('invoice_paid','invoice_refunded','subscription_state') then raise exception 'event_shape'; end if;
  occurred := (e->>'occurredAt')::timestamptz;
  if occurred > now() + interval '5 minutes' then raise exception 'event_time'; end if;
  select * into strict s from billing_subscriptions where provider_subscription = e->>'subscription' for update;
  perform 1 from users where id = s.user_id for update;
  select * into prior from billing_subscription_events where id = e->>'id';
  if found then
    if prior.digest <> digest or prior.subscription_id <> s.id then raise exception 'event_conflict'; end if;
    return;
  end if;
  insert into billing_subscription_events(id, subscription_id, digest, kind, occurred_at)
    values (e->>'id', s.id, digest, e->>'kind', occurred);

  if e->>'kind' = 'invoice_paid' then
    if e->>'currency' <> 'GBP' or (e->>'amountPence')::integer not between 100 and 100000
      or (e->>'paidAt')::timestamptz > occurred or (e->>'periodEnd')::timestamptz <= (e->>'paidAt')::timestamptz then
      raise exception 'event_binding';
    end if;
    select * into p from billing_payments where invoice_id = e->>'invoice';
    if found then
      if p.subscription_id <> s.id or p.payment_id <> e->>'paymentId' or p.amount_pence <> (e->>'amountPence')::integer
        or p.renewal <> (e->>'renewal')::boolean then raise exception 'payment_conflict'; end if;
    else
      insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end)
        values (e->>'invoice', s.id, e->>'paymentId', (e->>'amountPence')::integer, 'GBP', (e->>'renewal')::boolean,
          (e->>'paidAt')::timestamptz, (e->>'periodEnd')::timestamptz);
    end if;
    -- The upgrade is a subsequent invoice on the same contract. It never replaces the first payment.
    if e ? 'familyInvoice' or e ? 'upgradeAttempt' then
      if s.family_invoice is null or s.family_invoice is distinct from (e->>'familyInvoice')
        or s.upgrade_request_id::text is distinct from (e->>'upgradeAttempt')
        or s.upgrade_due is distinct from (e->>'amountPence')::integer or (e->>'renewal') is distinct from 'true'
        or (s.upgrade_invoice is not null and s.upgrade_invoice <> e->>'invoice') then
        raise exception 'upgrade_binding';
      end if;
      if s.upgrade_invoice is null then
        update billing_subscriptions set plan = 'plus-year', upgrade_invoice = e->>'invoice',
          current_period_end = (e->>'periodEnd')::timestamptz, status_at = greatest(status_at, occurred)
          where id = s.id;
      end if;
    end if;
    -- The first payment also confirms the originating checkout intent, so the account page, receipt and
    -- erasure (which read billing_intents) see a confirmed payment. No purchases row: access comes from
    -- kws_access_window.
    if not (e->>'renewal')::boolean then
      update billing_intents set payment_id = e->>'paymentId',
        paid_at = coalesce(paid_at, (e->>'paidAt')::timestamptz),
        period_start = case when paid_at is null then s.access_starts else period_start end,
        period_end = case when paid_at is null then (e->>'periodEnd')::timestamptz else period_end end
        where id = s.intent_id and amount_pence = (e->>'amountPence')::integer and (payment_id is null or payment_id = e->>'paymentId');
      if not found then raise exception 'payment_conflict'; end if;
    end if;
  elsif e->>'kind' = 'invoice_refunded' then
    select * into p from billing_payments where invoice_id = e->>'invoice' and subscription_id = s.id
      and payment_id = e->>'paymentId';
    if not found then raise exception 'payment_unknown'; end if;
    if p.refunded then return; end if;
    if p.invoice_id = s.upgrade_invoice then
      -- Use the original Family deadline at the full refund, never the new Plus deadline.
      -- Hold for retry if a notice arrived between calculating the right and taking the lock.
      select * into strict p from billing_payments where subscription_id = s.id and invoice_id = s.family_invoice for update;
      if p.invoice_id is distinct from (e#>>'{family,invoice}')
        or p.cancel_info_at is distinct from (e#>>'{family,cancelInfoAt}')::timestamptz then
        raise exception 'upgrade_binding';
      end if;
      -- Stripe is cancelled in either case. ended_at caps the access window and retention clock.
      -- A later cancellation delivery cannot overwrite a reinstatement (canceled is terminal).
      update billing_subscriptions set status = 'canceled', plan = s.family_plan, cancel_at_period_end = true,
        current_period_end = p.period_end,
        ended_at = case when (e#>>'{family,restore}')::boolean and not p.refunded and p.period_end > occurred
          then p.period_end else least(s.ended_at, occurred) end,
        status_at = greatest(status_at, occurred) where id = s.id;
    elsif p.invoice_id = s.family_invoice and s.upgrade_invoice is not null and s.plan = s.family_plan then
      -- A restored period can itself be refunded. Do not leave a future end date on the account.
      update billing_subscriptions set ended_at = least(ended_at, occurred) where id = s.id;
    end if;
    update billing_payments set refunded = true, refunded_at = coalesce(refunded_at, occurred)
      where invoice_id = e->>'invoice' and subscription_id = s.id and payment_id = e->>'paymentId';

    update billing_intents set refunded = true where id = s.intent_id and payment_id = e->>'paymentId';
  else
    if e->>'status' not in ('incomplete','incomplete_expired','trialing','active','past_due','canceled','unpaid','paused') then
      raise exception 'event_binding';
    end if;
    if occurred >= s.status_at and s.status <> 'canceled' then
      update billing_subscriptions set status = e->>'status',
        current_period_end = (e->>'periodEnd')::timestamptz,
        cancel_at_period_end = (e->>'cancelAtPeriodEnd')::boolean,
        ended_at = nullif(e->>'endedAt', '')::timestamptz,
        status_at = occurred
        where id = s.id;
    end if;
  end if;
end $$;

-- The upgrade starts a new paid period immediately. Its notice is the Plus confirmation,
-- not a cooling-off notice at the superseded Family renewal date.
create or replace view kwn_payment_dates with (security_invoker = true) as
  select p.*, kwn_contract_made(p.subscription_id) as contract_made,
    case when p.invoice_id = s.upgrade_invoice then p.paid_at else prev.renewed_at end as renewed_at,
    case when p.renewal and p.invoice_id is distinct from s.upgrade_invoice then kwn_dispatch('cooling_off',
      p.subscription_id::text || ':' || to_char(prev.renewed_at at time zone 'UTC', 'YYYYMMDD"T"HH24MISS'))
    else kwn_dispatch('purchase_confirmation', p.invoice_id) end as dispatched_at,
    case when s.upgrade_invoice is not null and (p.invoice_id = s.upgrade_invoice or p.period_end > family.period_end)
      then 'plus-year' else s.checkout_plan end as payment_plan
  from billing_payments p join billing_subscriptions s on s.id = p.subscription_id
  left join billing_payments family on family.invoice_id = s.family_invoice
  left join lateral (select max(q.period_end) as renewed_at from billing_payments q
    where q.subscription_id = p.subscription_id and q.period_end < p.period_end) prev on p.renewal;

-- Stripe renewal is canceled immediately, but a restored Family term stays open until ended_at.
create or replace function kwn_membership_state(sub uuid) returns text
language sql stable set search_path = public, pg_temp as $$
  select case
    when s.ended_at > now() then 'ending'
    when s.ended_at is not null or s.status in ('canceled', 'incomplete_expired', 'unpaid') then 'ended'
    when s.status in ('past_due', 'incomplete') then 'collecting'
    when s.cancel_at_period_end then 'ending'
    else 'renews' end
  from billing_subscriptions s where s.id = sub;
$$;

-- A fresh Plus term gets its own confirmation for the net payment. The first receipt keeps
-- the original plan even after the subscription has changed. Delivery is keyed by invoice.
drop function kwn_due_confirmations(timestamptz);
create function kwn_due_confirmations(at timestamptz)
returns table (user_id uuid, email text, subscription_id uuid, plan text, invoice_id text, amount_pence integer,
  paid_at timestamptz, renews_at timestamptz, key text, refunded boolean, start_wording text, start_requested_at timestamptz,
  cancel_info_at timestamptz, membership text, membership_until timestamptz,
  contract_made timestamptz, dispatched_at timestamptz, info_duty_met boolean, upgrade_family_end timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select s.user_id, u.email, s.id, p.payment_plan, p.invoice_id, p.amount_pence, p.paid_at, p.period_end, p.invoice_id,
    p.refunded, r.wording, r.requested_at, p.cancel_info_at,
    -- Only the refunded upgrade can report a return to Family. A cancelled renewal alone is not proof.
    case when p.refunded and p.invoice_id = s.upgrade_invoice and s.plan = s.family_plan
           and s.ended_at > p.refunded_at and s.ended_at > greatest(at, now()) then 'family_restored'
         when p.refunded and p.invoice_id = s.upgrade_invoice then 'ended'
         else kwn_membership_state(s.id) end,
    case when s.ended_at > now() then s.ended_at else s.current_period_end end,
    p.contract_made, p.dispatched_at, p.info_duty_met, family.period_end
  from kwn_payment_dates p join billing_subscriptions s on s.id = p.subscription_id join users u on u.id = s.user_id
    left join billing_payments family on p.invoice_id = s.upgrade_invoice
      and family.subscription_id = s.id and family.invoice_id = s.family_invoice
    left join lateral (
      select a.wording, a.requested_at from kws_start_requests a
        where p.invoice_id = s.upgrade_invoice and a.id = s.upgrade_request_id and a.intent_id = s.intent_id
      union all
      select c.wording, c.requested_at from kwn_start_request(s.intent_id, p.contract_made) c
        where p.invoice_id is distinct from s.upgrade_invoice
    ) r on true
  where (not p.renewal or p.invoice_id = s.upgrade_invoice) and p.paid_at <= at and u.email is not null
    and not kwn_notice_done('purchase_confirmation', p.invoice_id, at)
  order by p.paid_at;
$$;
revoke all on function kwn_due_confirmations(timestamptz) from public, anon, authenticated;
grant execute on function kwn_due_confirmations(timestamptz) to service_role;

create or replace function kwn_purchase_copy(adult uuid, invoice text)
returns table (invoice_id text, plan text, amount_pence integer, paid_at timestamptz, renews_at timestamptz,
  start_wording text, start_requested_at timestamptz, cancel_info_at timestamptz, refunded boolean,
  membership text, membership_until timestamptz,
  contract_made timestamptz, dispatched_at timestamptz, info_duty_met boolean)
language sql stable set search_path = public, pg_temp as $$
  select p.invoice_id, s.checkout_plan, p.amount_pence, p.paid_at, p.period_end, r.wording, r.requested_at, p.cancel_info_at, p.refunded,
    kwn_membership_state(s.id), case when s.ended_at > now() then s.ended_at else s.current_period_end end,
    p.contract_made, p.dispatched_at, p.info_duty_met
  from billing_subscriptions s join kwn_payment_dates p on p.subscription_id = s.id and not p.renewal
    left join lateral kwn_start_request(s.intent_id, p.contract_made) r on true
  where s.user_id = adult and (invoice is null or p.invoice_id = invoice)
  order by p.paid_at desc limit 1;
$$;

-- Do not send a renewal notice on the superseded Family end date. Any earlier, outstanding
-- Family renewal still belongs to its original plan.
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
    and not kwn_notice_done('cooling_off', s.id::text || ':' || to_char(r.renewed_at at time zone 'UTC', 'YYYYMMDD"T"HH24MISS'), at)
  order by r.renewed_at;
$$;

-- Anchor annual reminders to the Plus anniversary, not the old Family term.
create or replace function kwn_due_renewals(at timestamptz, early_days integer, late_days integer, monthly_gap_days integer)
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
          case when kwn_days_before(l.current_period_end, at) <= late_days then 'renewal_monthly' end
        when kwn_days_before(l.current_period_end, at) <= late_days then 'renewal_late'
        when kwn_days_before(l.current_period_end, at) <= early_days then 'renewal_early'
      end as kind
    from live l
  )
  select d.user_id, d.email, d.id, d.plan, d.current_period_end, d.kind,
    d.id::text || ':' || to_char(d.current_period_end at time zone 'UTC', 'YYYYMMDD"T"HH24MISS'),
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
  where d.kind is not null
    and not kwn_notice_done(d.kind, d.id::text || ':' || to_char(d.current_period_end at time zone 'UTC', 'YYYYMMDD"T"HH24MISS'), at)
    and (d.kind <> 'renewal_monthly' or not exists (select 1 from notice_sends n where n.user_id = d.user_id
      and n.kind = 'renewal_monthly' and n.state = 'sent' and n.delivered_at is not null and n.key like d.id::text || ':%'
      and n.sent_at > at - make_interval(days => monthly_gap_days)))
  order by d.current_period_end;
$$;

commit;
