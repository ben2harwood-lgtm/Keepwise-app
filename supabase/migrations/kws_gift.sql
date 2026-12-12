-- Apply after kwn_confirmation.sql. Gifts share the kw005 financial ledger and
-- provider proofs. Neither the buyer nor the recipient gets a subscription.
begin;
alter table billing_intents drop constraint billing_intents_tier_check;
alter table billing_intents add constraint billing_intents_tier_check check (tier in ('system','stay-current','gift'));
create unique index billing_one_open_gift on billing_intents(user_id)
  where tier = 'gift' and paid_at is null and retired_at is null and not refunded;

-- Erasure detaches the buyer via the intent. Erasing the recipient leaves the
-- redemption timestamp as a tombstone. No recipient contact details are needed.
create table kws_gifts (
  intent_id uuid primary key references billing_intents(id),
  code_hash text unique check (code_hash ~ '^[a-f0-9]{64}$'),
  recipient_id uuid references users(id) on delete set null,
  redeemed_at timestamptz,
  start_wording text,
  refund_until timestamptz not null,
  refund_requested_at timestamptz,
  check ((redeemed_at is null) = (start_wording is null)),
  check (recipient_id is null or redeemed_at is not null),
  check (redeemed_at is null or (code_hash is null and refund_requested_at is null)),
  check (refund_requested_at is null or (code_hash is null and refund_requested_at < refund_until))
);
create index kws_gift_recipient on kws_gifts(recipient_id);
alter table kws_gifts enable row level security;
revoke all on kws_gifts from public, anon, authenticated;
grant select, insert, update on kws_gifts to service_role;

-- Same retirement proof as kwa8d, now also for an unpaid gift.
create or replace function kwa8b_retire_intent(intent uuid, provider_session text) returns void
language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents;
begin
  perform 1 from users where id = (select user_id from billing_intents where id = intent) for update;
  select * into strict i from billing_intents where id = intent for update;
  if i.tier not in ('system','stay-current','gift') or i.session_id is null or provider_session is null or i.session_id <> provider_session
    or i.paid_at is not null or i.payment_id is not null or i.refunded
    or not exists(select 1 from users where id = i.user_id and auth_subject = i.auth_subject)
    or (i.tier = 'system' and exists(select 1 from purchases where user_id = i.user_id and tier = 'system')) then
    raise exception 'intent_recovery_required';
  end if;
  update billing_intents set retired_at = coalesce(retired_at, now()) where id = intent;
end $$;

-- As in kwa8d, keep one outstanding session under the adult lock. A paid gift never blocks another.
create or replace function kw005_create_intent(subject uuid, package text, provider_price text, amount integer) returns billing_intents
language plpgsql set search_path = public, pg_temp as $$
declare u users; i billing_intents; starts timestamptz;
begin
  select * into strict u from users where auth_subject = subject for update;
  if provider_price is null or provider_price !~ '^price_[A-Za-z0-9]+$' then raise exception 'invalid_price'; end if;
  if package not in ('system','stay-current','gift') then raise exception 'invalid_package'; end if;
  if amount is null or amount < 100 or amount > 100000 then raise exception 'invalid_amount'; end if;
  if package = 'gift' then
    select * into i from billing_intents where user_id = u.id and tier = 'gift'
      and paid_at is null and not refunded and retired_at is null;
    if found then return i; end if;
    starts := now();
  elsif package = 'system' then
    if exists(select 1 from purchases where user_id = u.id and tier = 'system' and status = 'paid') then
      raise exception 'already_paid';
    end if;
    if exists(select 1 from billing_intents where user_id = u.id and tier = 'system' and refunded) then
      raise exception 'intent_recovery_required';
    end if;
    select * into i from billing_intents where user_id = u.id and tier = 'system' and retired_at is null;
    if found then
      return i;
    end if;
    starts := now();
  else
    if not exists(select 1 from purchases where user_id = u.id and tier = 'system' and status = 'paid') then
      raise exception 'base_required';
    end if;
    select * into i from billing_intents where user_id = u.id and tier = package
      and paid_at is null and not refunded and retired_at is null order by period_start desc limit 1;
    if found then
      return i;
    end if;
    if exists(select 1 from purchases where user_id=u.id and tier='system'
      and status='paid' and updates_until >= (now() at time zone 'UTC')::date)
      or exists(select 1 from subscriptions where user_id=u.id and status='active'
        and current_period_end > now()) then raise exception 'renewal_not_due'; end if;
    starts := now();
  end if;
  insert into billing_intents(user_id,auth_subject,tier,price_id,amount_pence,period_start,period_end)
    values(u.id,subject,package,provider_price,amount,starts,starts+interval '1 year') returning * into i;
  return i;
end $$;

-- Keep the kw005 verification and replay rules from kwe_account_erasure.
create or replace function kw005_apply_event(e jsonb, digest text) returns void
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
    and ((i.erased_at is not null and i.user_id is null and i.auth_subject is null)
      or exists(select 1 from users where id=i.user_id and auth_subject=i.auth_subject))), false)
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
  -- Gift periods on the intent are bookkeeping only. The recipient window
  -- starts at redemption. Never touch the buyer's purchases or subscriptions.
  if i.tier = 'gift' then
    if i.refunded then
      update kws_gifts set code_hash = null where intent_id = i.id;
    elsif e->>'kind' = 'paid' and i.retired_at is null and i.erased_at is null then
      -- The server calculates this from verified capture using commercialRefundEnds.
      if (e->>'giftRefundUntil')::timestamptz <= i.paid_at then raise exception 'gift_deadline'; end if;
      insert into kws_gifts(intent_id, refund_until) values (i.id, (e->>'giftRefundUntil')::timestamptz)
        on conflict (intent_id) do nothing;
    end if;
    return;
  end if;
  -- Erased intents keep financial state and events only; never recreate entitlements.
  if i.erased_at is not null then
    update purchases set status=case when i.refunded then 'refunded' else 'paid' end
      where billing_intent_id=i.id;
    return;
  end if;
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

-- The subscription binding path must reject even a directly supplied gift intent.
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

-- Only the buyer sees these references. Never return the hash or recipient identity.
create function kws_gifts_for(buyer uuid, mode text)
returns table(intent uuid, paid_at timestamptz, amount_pence integer, issued boolean, redeemed boolean,
  refunded boolean, pending boolean, refundable boolean)
language sql stable set search_path = public, pg_temp as $$
  select i.id, i.paid_at, i.amount_pence, g.code_hash is not null, g.redeemed_at is not null, i.refunded,
    g.refund_requested_at is not null and not i.refunded,
    not i.refunded and g.redeemed_at is null and now() < g.refund_until
  from billing_intents i join kws_gifts g on g.intent_id = i.id
  where i.user_id = buyer and i.tier = 'gift' and starts_with(i.session_id, 'cs_' || mode || '_')
  order by i.paid_at desc
$$;

-- A replacement invalidates the previous code. Require an explicit replacement
-- request, so replaying a first download cannot silently invalidate the gift.
create function kws_issue_gift(buyer uuid, intent uuid, mode text, digest text, replacing boolean) returns void
language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents;
begin
  select * into strict i from billing_intents where id = intent and tier = 'gift' and user_id = buyer
    and starts_with(session_id, 'cs_' || mode || '_') and not refunded and retired_at is null
    and paid_at <= clock_timestamp() for update;
  if digest is null or not exists(select 1 from kwn_start_request(i.id, i.paid_at) r
      where kwn_start_wording_fits(r.wording, i.paid_at)) then raise exception 'gift_unavailable'; end if;
  update kws_gifts set code_hash = digest where intent_id = intent and redeemed_at is null
    and refund_requested_at is null and (code_hash is not null) = replacing;
  if not found then raise exception 'gift_unavailable'; end if;
end $$;

-- Lock the same intent as a refund or a replacement, then consume the hash
-- conditionally. A waiter must still match the current hash after the lock.
create function kws_redeem_gift(adult uuid, mode text, digest text, wording text) returns void
language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents; t timestamptz;
begin
  perform 1 from users where id = adult and auth_subject is not null for update;
  if not found then raise exception 'gift_unavailable'; end if;
  select * into strict i from billing_intents where id = (select intent_id from kws_gifts where code_hash = digest)
    and tier = 'gift' and starts_with(session_id, 'cs_' || mode || '_')
    and not refunded and paid_at is not null and retired_at is null for update;
  t := clock_timestamp();
  if kwn_start_wording_fits(wording, t) is not true or i.paid_at > t then raise exception 'gift_unavailable'; end if;
  update kws_gifts set code_hash = null, recipient_id = adult, redeemed_at = t, start_wording = wording
    where intent_id = i.id and code_hash = digest and redeemed_at is null and refund_requested_at is null;
  if not found then raise exception 'gift_unavailable'; end if;
end $$;

-- Reserve BEFORE contacting Stripe. An ambiguous response stays reserved, so
-- the buyer can retry with the same payment and idempotency key, even past day 14.
-- Only a verified kw005 event marks the financial record refunded.
create function kws_refund_gift(buyer uuid, intent uuid, mode text) returns jsonb
language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents; t timestamptz;
begin
  select * into strict i from billing_intents where id = intent and tier = 'gift' and user_id = buyer
    and starts_with(session_id, 'cs_' || mode || '_') and not refunded and payment_id is not null for update;
  t := clock_timestamp();
  update kws_gifts set code_hash = null, refund_requested_at = coalesce(refund_requested_at, t)
    where intent_id = intent and redeemed_at is null and i.paid_at <= t
      and (refund_requested_at is not null or t < refund_until);
  if not found then raise exception 'gift_unavailable'; end if;
  return jsonb_build_object('payment', i.payment_id, 'amount', i.amount_pence);
end $$;

revoke all on function kws_gifts_for(uuid,text), kws_issue_gift(uuid,uuid,text,text,boolean),
  kws_redeem_gift(uuid,text,text,text), kws_refund_gift(uuid,uuid,text) from public, anon, authenticated;
grant execute on function kws_gifts_for(uuid,text), kws_issue_gift(uuid,uuid,text,text,boolean),
  kws_redeem_gift(uuid,text,text,text), kws_refund_gift(uuid,uuid,text) to service_role;

-- Preserve kwn_confirmation's complete subscription checks. Include only open
-- gifts, so an expired gift alone never makes a non-payer a renewal customer.
alter function kws_access_window(uuid) rename to kws_subscription_window;
create function kws_access_window(adult uuid) returns table(access_starts timestamptz, access_ends timestamptz)
language sql stable set search_path = public, pg_temp set timezone = 'UTC' as $$
  select w.* from (
    select * from kws_subscription_window(adult)
    union all
    select g.redeemed_at, g.redeemed_at + interval '365 days'
    from kws_gifts g join billing_intents i on i.id = g.intent_id
    where g.recipient_id = adult and not i.refunded and g.redeemed_at + interval '365 days' > now()
  ) w order by (w.access_starts <= now() and w.access_ends > now()) desc, w.access_ends desc limit 1
$$;
revoke all on function kws_access_window(uuid) from public, anon, authenticated;
grant execute on function kws_access_window(uuid) to service_role;

-- Retention: the buyer's payment is not a perpetual legacy membership.
-- Count the recipient's actual cover (and their household's) for 24 months
-- after it ends. Retain the existing locks and other deletion rules.
create or replace function kws_membership_due(adult uuid) returns timestamptz
language sql stable set search_path = public, pg_temp set timezone = 'UTC' as $$
  select case
    when exists(select 1 from purchases p where p.user_id = adult) then null
    when exists(select 1 from subscriptions l where l.user_id = adult or l.billing_user_id = adult) then null
    when exists(select 1 from billing_intents i where i.user_id = adult and i.tier <> 'gift' and (i.paid_at is not null or i.refunded)
                  and not exists(select 1 from billing_subscriptions s where s.intent_id = i.id)) then null
    when not exists(select 1 from billing_subscriptions s join billing_payments p on p.subscription_id = s.id
                  where s.user_id = adult) then null
    when exists(select 1 from billing_subscriptions s where s.user_id = adult
                  and (s.ended_at is null or s.status not in ('canceled','incomplete_expired'))) then null
    else (select max(((s.ended_at at time zone 'UTC') + interval '24 months') at time zone 'UTC')
          from billing_subscriptions s where s.user_id = adult)
  end
$$;

create or replace function kws_inactive_due(adult uuid, at timestamptz) returns timestamptz
language sql stable security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
  select case
    when adult is null or at is null then null
    when exists(select 1 from purchases p where p.user_id = adult) then null
    when exists(select 1 from subscriptions l where l.user_id = adult or l.billing_user_id = adult) then null
    when exists(select 1 from billing_subscriptions s where s.user_id = adult) then null
    when exists(select 1 from billing_intents i where i.user_id = adult and i.tier <> 'gift' and (i.paid_at is not null or i.refunded)) then null
    else kws_seen_due(adult)
  end
$$;

create or replace function kws_household_cover(adult uuid, at timestamptz) returns timestamptz
language sql stable security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
  -- Every subscription of every co-member, with the same window rule as kws_access_window (open from access_starts
  -- to the latest unrefunded paid period end, cut short when it ended; only with a paid, unrefunded first payment),
  -- but per subscription, so neither a second payer nor the same payer's next subscription can hide this one.
  select max(least(w.ends, at))
  from (select distinct theirs.user_id
        from sync_devices mine
        join sync_devices theirs on theirs.household_id = mine.household_id and theirs.status = 'active'
          and theirs.user_id <> adult
        where mine.user_id = adult and mine.status = 'active') co
  join lateral (
    select s.access_starts as starts, least(max(p.period_end), coalesce(s.ended_at, 'infinity'::timestamptz)) as ends
    from billing_subscriptions s
    join billing_payments p on p.subscription_id = s.id and not p.refunded
    where s.user_id = co.user_id
      and exists(select 1 from billing_payments f where f.subscription_id = s.id and not f.renewal and not f.refunded)
    group by s.id, s.access_starts, s.ended_at
    -- Legacy one-off memberships (a paid, unrefunded checkout with no subscription, or a paid purchase) count as
    -- cover too, so their joiners are protected the same way, even though household access reads subscriptions only.
    -- Their access end depends on the MEMBERSHIP_ACCESS_DAYS setting (lib/membership.ts: unset = never ends), which
    -- the database cannot see, so they count as open until refunded, retired or deleted (noted by the triggers).
    union all
    select i.period_start, 'infinity'::timestamptz from billing_intents i
    where i.user_id = co.user_id and i.tier <> 'gift' and i.paid_at is not null and not i.refunded
      and not exists(select 1 from billing_subscriptions b where b.intent_id = i.id)
    union all
    select g.redeemed_at, g.redeemed_at + interval '365 days'
    from kws_gifts g join billing_intents i on i.id = g.intent_id
    where g.recipient_id = co.user_id and not i.refunded
    union all
    select p.purchased_at, 'infinity'::timestamptz from purchases p
    where p.user_id = co.user_id and p.status = 'paid' and p.purchased_at is not null) w on true
  where w.starts <= at
$$;

create or replace function kws_account_due(adult uuid, at timestamptz) returns timestamptz
language sql stable security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
  select case
    when adult is null or at is null then null
    when exists(select 1 from kws_household_window(adult) w where w.access_ends > at) then null
    when kws_household_cover(adult, at) >= at then null
    else (select case when d.own is null then null else greatest(d.own,
            (select max(g.redeemed_at + interval '365 days' + interval '24 months')
             from kws_gifts g where g.recipient_id = adult),
            (select ((a.last_sign_in_at at time zone 'UTC') + interval '24 months') at time zone 'UTC'
             from users u join auth.users a on a.id = u.auth_subject where u.id = adult),
            (select ((c.cover_ends at time zone 'UTC') + interval '24 months') at time zone 'UTC'
             from kws_cover_seen c where c.user_id = adult),
            ((kws_household_cover(adult, at) at time zone 'UTC') + interval '24 months') at time zone 'UTC') end
          from (select coalesce(kws_membership_due(adult), kws_inactive_due(adult, at)) as own) d)
  end
$$;

commit;
