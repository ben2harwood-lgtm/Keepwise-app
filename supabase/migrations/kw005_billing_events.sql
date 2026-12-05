-- KW-005 checkpoint: apply after schema.sql and kw002, on disposable PostgreSQL first.
-- NOT executed here. Service-only private records projected from verified native Stripe objects.
-- The server creates an intent from a freshly verified auth_subject -> users row,
-- creates ONE provider checkout using intent UUID as provider idempotency key,
-- verifies provider package/amount/currency, then binds session before redirect.
-- No email or caller-supplied user metadata is used. Never expose these RPCs to clients.
begin;
create table billing_intents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  auth_subject uuid not null,
  tier text not null check (tier in ('system','stay-current')),
  price_id text not null check (price_id ~ '^price_[A-Za-z0-9]+$'),
  session_id text unique,
  payment_id text unique,
  amount_pence integer not null,
  currency text not null default 'GBP' check (currency = 'GBP'),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  refunded boolean not null default false,
  period_start timestamptz not null,
  period_end timestamptz not null,
  lifecycle_at timestamptz,
  lifecycle_kind text,
  check ((tier = 'system' and amount_pence = 4900) or (tier = 'stay-current' and amount_pence = 2900)),
  check (period_end = period_start + interval '1 year')
);
-- One outstanding/base sale per adult, including refunded tombstones. A new base
-- purchase after refund needs an explicit future policy; cannot silently double-charge.
create unique index billing_one_system on billing_intents(user_id) where tier = 'system';
create unique index billing_one_period on billing_intents(user_id, period_start) where tier = 'stay-current';
create table billing_events (
  id text primary key,
  intent_id uuid not null references billing_intents(id),
  digest text not null check (digest ~ '^[a-f0-9]{64}$'),
  kind text not null,
  occurred_at timestamptz not null,
  received_at timestamptz not null default now(),
  reconciled_at timestamptz
);
alter table billing_intents enable row level security;
alter table billing_events enable row level security;
alter table purchases add column billing_intent_id uuid unique references billing_intents(id);
alter table subscriptions add column billing_user_id uuid unique references users(id);

create function kw005_create_intent(subject uuid, package text, provider_price text) returns billing_intents
language plpgsql set search_path = public, pg_temp as $$
declare u users; i billing_intents; starts timestamptz;
begin
  select * into strict u from users where auth_subject = subject for update;
  if provider_price is null or provider_price !~ '^price_[A-Za-z0-9]+$' then raise exception 'invalid_price'; end if;
  if package not in ('system','stay-current') then raise exception 'invalid_package'; end if;
  if package = 'system' then
    if exists(select 1 from purchases where user_id = u.id and tier = 'system' and status = 'paid') then
      raise exception 'already_paid';
    end if;
    select * into i from billing_intents where user_id = u.id and tier = 'system';
    if found then
      if i.price_id <> provider_price or i.refunded then raise exception 'intent_recovery_required'; end if;
      return i;
    end if;
    starts := now();
  else
    if not exists(select 1 from purchases where user_id = u.id and tier = 'system' and status = 'paid') then
      raise exception 'base_required';
    end if;
    -- Retry an outstanding renewal, never allocate another payment on retry.
    select * into i from billing_intents where user_id = u.id and tier = package
      and paid_at is null and not refunded order by period_start desc limit 1;
    if found then
      if i.price_id <> provider_price or i.refunded then raise exception 'intent_recovery_required'; end if;
      return i;
    end if;
    -- Early/overlapping renewal terms are not approved. Fail closed rather
    -- than invent stacking/cancellation semantics the access reader cannot express.
    if exists(select 1 from purchases where user_id=u.id and tier='system'
      and status='paid' and updates_until >= (now() at time zone 'UTC')::date)
      or exists(select 1 from subscriptions where user_id=u.id and status='active'
        and current_period_end > now()) then raise exception 'renewal_not_due'; end if;
    starts := now();
  end if;
  insert into billing_intents(user_id,auth_subject,tier,price_id,amount_pence,period_start,period_end)
    values(u.id,subject,package,provider_price,case when package='system' then 4900 else 2900 end,starts,starts+interval '1 year') returning * into i;
  return i;
end $$;

create function kw005_bind_session(intent uuid, provider_session text) returns void
language plpgsql set search_path = public, pg_temp as $$
begin
  if provider_session is null or provider_session !~ '^cs_test_[A-Za-z0-9_]{1,120}$' then raise exception 'invalid_session'; end if;
  update billing_intents set session_id = provider_session where id = intent
    and (session_id is null or session_id = provider_session);
  if not found then raise exception 'session_conflict'; end if;
end $$;

create function kw005_apply_event(e jsonb, digest text) returns void
language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents; prior billing_events; occurred timestamptz; finish timestamptz; replayed boolean := false;
begin
  -- User row serializes different intents for one adult, not merely duplicate event IDs.
  perform 1 from users where id = (select user_id from billing_intents where id = (e->>'intentId')::uuid) for update;
  select * into strict i from billing_intents where id = (e->>'intentId')::uuid for update;
  select * into prior from billing_events where id = e->>'id';
  if found then
    if prior.digest <> digest or prior.intent_id <> i.id then raise exception 'event_conflict'; end if;
    -- Fresh provider retrieval may strengthen a previous failed/paid projection.
    -- A duplicate identity cannot downgrade a refund or extend an already paid term.
    if prior.kind = 'refunded' or e->>'kind' not in ('paid','refunded')
      or (prior.kind = 'paid' and e->>'kind' = 'paid') then return; end if;
    replayed := true;
  end if;
  occurred := (e->>'occurredAt')::timestamptz;
  if not coalesce((e->>'version' = '1' and e->>'currency' = i.currency
    and (e->>'amountPence')::integer = i.amount_pence and e->>'tier' = i.tier
    and e->>'sessionId' = i.session_id and (e->>'paymentId' ~ '^pi_[A-Za-z0-9_]{1,120}$'
      or (e->>'paymentId' is null and e->>'kind' in ('failed','abandoned')))
    and (e->>'kind' not in ('paid','refunded') or ((e->>'capturedAt')::timestamptz >= i.created_at - interval '5 minutes'
      and (e->>'capturedAt')::timestamptz <= occurred))
    and e->>'id' ~ '^evt_[A-Za-z0-9_]{1,120}$'
    and e->>'kind' in ('paid','refunded','failed','abandoned','canceled','reactivated')
    and occurred >= i.created_at - interval '5 minutes' and occurred <= now() + interval '5 minutes'
    and exists(select 1 from users where id=i.user_id and auth_subject=i.auth_subject)), false)
    then raise exception 'event_binding'; end if;
  if i.payment_id is not null and i.payment_id <> e->>'paymentId' then raise exception 'payment_conflict'; end if;
  -- Atomic with financial writes. Only a minimal digest/IDs/times retained, no raw payload.
  if replayed then
    update billing_events set kind=e->>'kind',occurred_at=occurred,reconciled_at=now() where id=e->>'id';
  else
    insert into billing_events(id,intent_id,digest,kind,occurred_at,received_at)
      values(e->>'id',i.id,digest,e->>'kind',occurred,now());
  end if;
  update billing_intents set payment_id=case when e->>'kind' in ('paid','refunded') then e->>'paymentId' else payment_id end,
    refunded = refunded or e->>'kind' = 'refunded',
    paid_at = case when e->>'kind' in ('paid','refunded') then coalesce(paid_at,(e->>'capturedAt')::timestamptz) else paid_at end,
    period_start = case when paid_at is null and e->>'kind' in ('paid','refunded') then (e->>'capturedAt')::timestamptz else period_start end,
    period_end = case when paid_at is null and e->>'kind' in ('paid','refunded') then (e->>'capturedAt')::timestamptz+interval '1 year' else period_end end
    where id=i.id returning * into i;
  -- Refund is terminal irrespective of arrival/time. Failure/abandon never grants access.
  -- occurredAt is adapter-verified capture/refund time; receipt time never extends access.
  if i.tier = 'system' and (i.paid_at is not null or i.refunded) then
    insert into purchases(user_id,tier,stripe_session_id,stripe_payment_intent,amount_pence,status,purchased_at,updates_until,billing_intent_id)
      values(i.user_id,'system',i.session_id,i.payment_id,i.amount_pence,
        case when i.refunded then 'refunded' else 'paid' end,coalesce(i.paid_at,occurred),
        (i.period_end at time zone 'UTC')::date - 1,i.id)
      on conflict(billing_intent_id) do update set status=excluded.status,
        purchased_at=excluded.purchased_at,updates_until=excluded.updates_until;
  end if;
  -- Cancel/reactivate change renewal intention only; never erase paid-through updates,
  -- create a payment, revive a refund or mutate household plans. Auto-renew is NOT enabled.
  if e->>'kind' in ('canceled','reactivated') then
    update billing_intents set lifecycle_at=occurred,lifecycle_kind=e->>'kind'
      where id=i.id and (lifecycle_at is null or lifecycle_at < occurred
        or (lifecycle_at = occurred and e->>'kind' = 'canceled'));
  end if;
  select max(period_end) into finish from billing_intents
    where user_id=i.user_id and tier='stay-current' and paid_at is not null and not refunded;
  insert into subscriptions(user_id,status,current_period_end,billing_user_id)
    values(i.user_id,case when finish > now() then 'active' else 'canceled' end,finish,i.user_id)
    on conflict(billing_user_id) do update set status=excluded.status,current_period_end=excluded.current_period_end;
end $$;
revoke all on billing_intents,billing_events from public,anon,authenticated;
revoke all on function kw005_create_intent(uuid,text,text),kw005_bind_session(uuid,text),kw005_apply_event(jsonb,text) from public,anon,authenticated;
grant select,insert,update on billing_intents,billing_events to service_role;
grant execute on function kw005_create_intent(uuid,text,text),kw005_bind_session(uuid,text),kw005_apply_event(jsonb,text) to service_role;
commit;
