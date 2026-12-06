-- KW-S2 (wave 1, team 2): auto-renewing memberships, step 2. Design: docs/launch/SUBSCRIPTIONS.md.
-- Apply after kwe_account_erasure.sql, on disposable PostgreSQL first. Service-only records projected
-- from freshly retrieved, verified Stripe objects (the TypeScript adapter does the retrieval). No raw
-- payloads, no email, no browser-supplied ownership. Every RPC is service_role only.
begin;

-- One provider subscription per checkout intent; the intent fixes the adult (and auth subject).
create table billing_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete restrict,
  auth_subject uuid,
  intent_id uuid not null unique references billing_intents(id),
  provider_subscription text not null unique check (provider_subscription ~ '^sub_[A-Za-z0-9]{1,120}$'),
  plan text not null check (plan in ('founding','standard-year','standard-month')),
  status text not null check (status in ('incomplete','incomplete_expired','trialing','active','past_due','canceled','unpaid','paused')),
  access_starts timestamptz not null,
  current_period_end timestamptz not null,
  cancel_at_period_end boolean not null default false,
  ended_at timestamptz,
  status_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (current_period_end > access_starts)
);
-- A paid invoice is one paid period. The first invoice is never a renewal.
create table billing_payments (
  invoice_id text primary key check (invoice_id ~ '^in_[A-Za-z0-9]{1,120}$'),
  subscription_id uuid not null references billing_subscriptions(id),
  payment_id text not null unique check (payment_id ~ '^pi_[A-Za-z0-9_]{1,120}$'),
  amount_pence integer not null check (amount_pence between 100 and 100000),
  currency text not null check (currency = 'GBP'),
  renewal boolean not null,
  paid_at timestamptz not null,
  period_end timestamptz not null check (period_end > paid_at),
  refunded boolean not null default false,
  refunded_at timestamptz,
  check (refunded = (refunded_at is not null))
);
create unique index billing_one_first_payment on billing_payments(subscription_id) where not renewal;
create table billing_subscription_events (
  id text primary key check (id ~ '^evt_[A-Za-z0-9_]{1,120}$'),
  subscription_id uuid not null references billing_subscriptions(id),
  digest text not null check (digest ~ '^[a-f0-9]{64}$'),
  kind text not null check (kind in ('invoice_paid','invoice_refunded','subscription_state')),
  occurred_at timestamptz not null,
  received_at timestamptz not null default now()
);
alter table billing_subscriptions enable row level security;
alter table billing_payments enable row level security;
alter table billing_subscription_events enable row level security;

-- Bind a completed checkout's subscription to its intent. Idempotent for the same binding;
-- any other binding for the intent or the subscription fails closed.
create function kws_bind_subscription(intent uuid, provider_subscription text, plan text,
  access_starts timestamptz, period_end timestamptz, observed_at timestamptz) returns billing_subscriptions
language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents; s billing_subscriptions;
begin
  select * into strict i from billing_intents where id = intent for update;
  if i.user_id is null or i.refunded or i.retired_at is not null or i.session_id is null then raise exception 'intent_unbindable'; end if;
  select * into s from billing_subscriptions where intent_id = i.id or billing_subscriptions.provider_subscription = kws_bind_subscription.provider_subscription;
  if found then
    if s.intent_id <> i.id or s.provider_subscription <> kws_bind_subscription.provider_subscription or s.plan <> kws_bind_subscription.plan then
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

-- Apply one verified projection event. Same id + same digest is a no-op; same id + other digest fails.
-- State events apply only if not older than the stored state, so out-of-order delivery cannot revive
-- a cancelled subscription. A refund is terminal for its payment.
create function kws_apply_event(e jsonb, digest text) returns void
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
    -- kws_access_window. The intent's period is display only (its check needs exactly one year).
    if not (e->>'renewal')::boolean then
      update billing_intents set payment_id = e->>'paymentId',
        paid_at = coalesce(paid_at, (e->>'paidAt')::timestamptz),
        period_start = case when paid_at is null then s.access_starts else period_start end,
        period_end = case when paid_at is null then s.access_starts + interval '1 year' else period_end end
        where id = s.intent_id and (payment_id is null or payment_id = e->>'paymentId');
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

-- Access window for one adult, read by the server's session code: open from access_starts to the
-- latest unrefunded paid period end, cut short when the subscription ended or its first payment was
-- refunded. Returns no row when there is no paid, unrefunded first payment.
create function kws_access_window(adult uuid) returns table(access_starts timestamptz, access_ends timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select s.access_starts,
    least(max(p.period_end), coalesce(s.ended_at, 'infinity'::timestamptz))
  from billing_subscriptions s
  join billing_payments p on p.subscription_id = s.id and not p.refunded
  where s.user_id = adult
    and exists(select 1 from billing_payments f where f.subscription_id = s.id and not f.renewal and not f.refunded)
  group by s.id, s.access_starts, s.ended_at
  order by 2 desc
  limit 1
$$;

revoke all on billing_subscriptions, billing_payments, billing_subscription_events from public, anon, authenticated;
revoke all on function kws_bind_subscription(uuid,text,text,timestamptz,timestamptz,timestamptz),
  kws_apply_event(jsonb,text), kws_access_window(uuid) from public, anon, authenticated;
grant select, insert, update on billing_subscriptions, billing_payments, billing_subscription_events to service_role;
grant execute on function kws_bind_subscription(uuid,text,text,timestamptz,timestamptz,timestamptz),
  kws_apply_event(jsonb,text), kws_access_window(uuid) to service_role;
commit;
