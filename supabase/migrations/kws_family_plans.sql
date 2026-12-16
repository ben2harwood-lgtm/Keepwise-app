-- Team 2 E1. Apply after kws_retention_followup.sql. Keep the original amounts and one-off purchases.
begin;

-- A plan rename cannot change a Stripe price or repair an old monthly intent's year-long period.
-- Keep payment writes out between this check and the plan changes.
lock table billing_subscriptions, billing_intents, billing_payments in share mode;
do $$
declare paid_subscriptions bigint; paid_intents bigint;
begin
  -- A bound checkout can still be waiting for its first invoice.paid.
  if exists (select 1 from billing_subscriptions where plan = 'founding') then
    raise exception 'Cannot migrate founding subscriptions';
  end if;
  -- Intents have no plan yet. Treat every system intent at the old founding price as a possible match.
  if exists (select 1 from billing_intents where tier = 'system' and amount_pence = 7900) then
    raise exception 'Cannot migrate possible founding checkout intents';
  end if;

  select count(*) filter (where exists (select 1 from billing_payments p where p.subscription_id = s.id)),
         count(i.paid_at)
    into paid_subscriptions, paid_intents
    from billing_subscriptions s join billing_intents i on i.id = s.intent_id
    where s.plan in ('standard-month', 'standard-year');
  if paid_subscriptions > 0 or paid_intents > 0 then
    raise exception 'Cannot migrate paid standard-month or standard-year rows: billing_subscriptions=%, billing_intents=%',
      paid_subscriptions, paid_intents;
  end if;
end $$;

alter table billing_intents
  add column plan text check (plan is null or (plan in ('family-year','family-month','plus-year') and tier = 'system')),
  add column entitlement_tier text generated always as
    (case when plan = 'plus-year' then 'plus' when plan is not null then 'family' end) stored,
  add unique (id, plan);
alter table billing_subscriptions drop constraint billing_subscriptions_plan_check;
update billing_subscriptions set plan = case when plan = 'standard-month' then 'family-month' else 'family-year' end;
update billing_intents i set plan = s.plan from billing_subscriptions s where s.intent_id = i.id;
alter table billing_subscriptions
  add constraint billing_subscriptions_plan_check check (plan in ('family-year','family-month','plus-year')),
  add column entitlement_tier text generated always as
    (case when plan = 'plus-year' then 'plus' else 'family' end) stored,
  add foreign key (intent_id, plan) references billing_intents(id, plan);

-- The verified first invoice sets the paid period. Keep the exact year rule on legacy one-offs.
do $$ declare rule text;
begin
  select conname into strict rule from pg_constraint where conrelid = 'billing_intents'::regclass
    and contype = 'c' and pg_get_constraintdef(oid) like '%period_end%period_start%1 year%';
  execute format('alter table billing_intents drop constraint %I', rule);
end $$;
alter table billing_intents add constraint billing_intents_paid_period check (
  case
    -- The invoice sets the end. Capture can follow the start of the provider's 28–31 day cycle.
    when plan = 'family-month' and paid_at is not null then
      period_end - period_start > interval '27 days' and period_end - period_start <= interval '31 days'
    -- Existing purchases and pre-migration intents have an exact calendar year.
    when period_end = period_start + interval '1 year' then true
    when plan = 'family-month' then (period_end at time zone 'Europe/London')::date =
      ((period_start at time zone 'Europe/London') + interval '1 month')::date
    else plan is not null and (period_end at time zone 'Europe/London')::date =
      (period_start at time zone 'Europe/London')::date + 365
  end
);

-- Reuse the existing allocation lock and checks. Never assign a new plan or context to a previous opportunity.
create function kws_create_intent(subject uuid, selected_plan text, provider_price text, amount integer, context_digest text)
returns billing_intents language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents; previous uuid; adult uuid;
begin
  if selected_plan is null or selected_plan not in ('family-year','family-month','plus-year') then
    raise exception 'invalid_plan';
  end if;
  if context_digest is not null and context_digest !~ '^[a-f0-9]{64}$' then raise exception 'invalid_context'; end if;
  select id into strict adult from users where auth_subject = subject for update;
  select id into previous from billing_intents where user_id = adult and tier = 'system' and retired_at is null;
  i := kw005_create_intent(subject, 'system', provider_price, amount);
  if previous is null then
    update billing_intents set plan = selected_plan, provider_context = context_digest,
      period_end = ((period_start at time zone 'Europe/London') +
        case when selected_plan = 'family-month' then interval '1 month' else interval '365 days' end) at time zone 'Europe/London'
      where id = i.id returning * into i;
  end if;
  return i;
end $$;
revoke all on function kws_create_intent(uuid,text,text,integer,text) from public, anon, authenticated;
grant execute on function kws_create_intent(uuid,text,text,integer,text) to service_role;

-- Activation can predate checkout completion. Fill the binding's placeholder in the
-- same transaction, without replacing a newer state or reviving a cancelled subscription.
create function kws_bind_subscription(intent uuid, provider_subscription text, plan text,
  access_starts timestamptz, period_end timestamptz, observed_at timestamptz, contract_made timestamptz, running_status text)
returns billing_subscriptions language plpgsql set search_path = public, pg_temp as $$
declare s billing_subscriptions;
begin
  if running_status is null or running_status not in ('active','trialing') then raise exception 'invalid_status'; end if;
  s := kws_bind_subscription(intent, provider_subscription, plan, access_starts, period_end, observed_at, contract_made);
  if s.status = 'incomplete' then
    update billing_subscriptions set status = running_status, status_at = observed_at
      where id = s.id and status = 'incomplete' and status_at <= observed_at;
    select * into strict s from billing_subscriptions where id = s.id;
  end if;
  return s;
end $$;
revoke all on function kws_bind_subscription(uuid,text,text,timestamptz,timestamptz,timestamptz,timestamptz,text)
  from public, anon, authenticated;
grant execute on function kws_bind_subscription(uuid,text,text,timestamptz,timestamptz,timestamptz,timestamptz,text) to service_role;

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
    update billing_payments set refunded = true, refunded_at = coalesce(refunded_at, occurred)
      where invoice_id = e->>'invoice' and subscription_id = s.id and payment_id = e->>'paymentId';
    if not found then raise exception 'payment_unknown'; end if;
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

-- Keep the existing notice windows and delivery history for the new plan IDs.
create or replace function kwn_due_renewals(at timestamptz, early_days integer, late_days integer, monthly_gap_days integer)
returns table (user_id uuid, email text, subscription_id uuid, plan text, renews_at timestamptz, kind text, key text,
  contract_made timestamptz, last_paid_pence integer, last_paid_at timestamptz, last_refunded boolean, anchor_at timestamptz)
language sql stable set search_path = public, pg_temp as $$
  with live as (
    select s.*, u.email from billing_subscriptions s join users u on u.id = s.user_id
    where s.status in ('active','trialing') and not s.cancel_at_period_end and s.ended_at is null
      and s.current_period_end > at and u.email is not null
  ), due as (
    select l.user_id, l.email, l.id, l.plan, l.access_starts, l.current_period_end,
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
