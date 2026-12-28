-- G3. Apply after kwn_confirmation and kws_retention_cover, before the new webhook and notices job.
begin;
alter table billing_subscriptions add column contract_made timestamptz;
-- A known determination about the original information duty takes precedence over
-- the timing of the first compliant notice (e.g. a later duplicate confirmation).
alter table billing_payments add column info_duty_met boolean;

-- Keep the existing binding's ownership checks, lock order and idempotency.
create function kws_bind_subscription(intent uuid, provider_subscription text, plan text,
  access_starts timestamptz, period_end timestamptz, observed_at timestamptz, contract_made timestamptz)
returns billing_subscriptions language plpgsql set search_path = public, pg_temp as $$
declare s billing_subscriptions;
begin
  if contract_made is null or contract_made > observed_at then raise exception 'contract_time'; end if;
  s := kws_bind_subscription(intent, provider_subscription, plan, access_starts, period_end, observed_at);
  if s.contract_made is null then
    update billing_subscriptions set contract_made = kws_bind_subscription.contract_made where id = s.id returning * into s;
  elsif s.contract_made <> contract_made then
    raise exception 'subscription_conflict';
  end if;
  return s;
end $$;

-- Only pre-migration records lack an order timestamp. Preserve their previous cohort.
create or replace function kwn_contract_made(sub uuid) returns timestamptz
language sql stable set search_path = public, pg_temp as $$
  select coalesce(s.contract_made, p.paid_at, s.created_at) from billing_subscriptions s
    left join billing_payments p on p.subscription_id = s.id and not p.renewal
    where s.id = sub;
$$;

-- Keep provider acceptance, signed dispatch, delivery and failure per attempt. A retry
-- changes notice_sends.basis_at, so retain the date used to compose each version.
alter table notice_deliveries add column dispatched_at timestamptz, add column basis_at timestamptz;
alter table notice_events_waiting drop constraint notice_events_waiting_event_check;
alter table notice_events_waiting add check (event in ('sent','delivered','bounced'));

create or replace function kwn_finish(send uuid, outcome text, provider text, at timestamptz) returns void
language plpgsql set search_path = public, pg_temp as $$
declare what text; send_key text; basis timestamptz;
begin
  if outcome not in ('sent','failed','unknown') then raise exception 'outcome'; end if;
  update notice_sends set state = outcome,
    sent_at = case when outcome = 'sent' then at end, provider_id = case when outcome = 'sent' then provider end,
    ambiguous = ambiguous or outcome = 'unknown'
  where id = send and state = 'claimed' returning kind, key, coalesce(basis_at, at) into what, send_key, basis;
  if not found then raise exception 'not_claimed'; end if;
  -- Accepted by the provider only: delivery (and with it cancel_info_at) comes from kwn_delivery_event.
  if outcome = 'sent' then
    insert into notice_deliveries (provider_id, send_id, accepted_at, basis_at) values (provider, send, at, basis) on conflict (provider_id) do nothing;
    -- Events that arrived first: delivered before bounced, as the provider sends them.
    perform kwn_delivery_event(w.provider_id, w.event, w.at) from notice_events_waiting w
      where w.provider_id = provider order by (w.event = 'bounced');
    delete from notice_events_waiting where provider_id = provider;
  end if;
end $$;

create or replace function kwn_delivery_event(provider text, event text, at timestamptz) returns boolean
language plpgsql set search_path = public, pg_temp as $$
declare send uuid; what text; send_key text;
begin
  if event not in ('sent', 'delivered', 'bounced') then raise exception 'event'; end if;
  -- One at a time with recording this email's receipt (kwn_finish, kwn_late_receipts.sql), so no event waits unread.
  perform pg_advisory_xact_lock(hashtextextended('kwn:' || provider, 0));
  select d.send_id, n.kind, n.key into send, what, send_key from notice_deliveries d join notice_sends n on n.id = d.send_id
    where d.provider_id = provider;
  if not found then
    -- Not recorded yet (or not ours): keep it for kwn_finish, for a week.
    delete from notice_events_waiting where received_at < now() - interval '7 days';
    insert into notice_events_waiting (provider_id, event, at) values (provider, event, at) on conflict do nothing;
    return false;
  end if;
  if event = 'sent' then
    update notice_deliveries set dispatched_at = coalesce(dispatched_at, at) where provider_id = provider;
  elsif event = 'delivered' then
    update notice_deliveries set delivered_at = coalesce(delivered_at, at) where provider_id = provider;
    update notice_sends set delivered_at = least(coalesce(delivered_at, at), at) where id = send;
    if what = 'purchase_confirmation' then
      update billing_payments set cancel_info_at = coalesce(cancel_info_at, at) where invoice_id = send_key;
    elsif what = 'cooling_off' then
      -- Key is "<subscription>:<renewal date>": the renewal payment for the period starting then, if taken yet
      -- (one taken later picks the time up from kwn_payment_notice_time).
      update billing_payments p set cancel_info_at = coalesce(p.cancel_info_at, at)
      where p.invoice_id = (select q.invoice_id from billing_payments q
        where q.subscription_id::text = split_part(send_key, ':', 1) and q.renewal and not q.refunded
          and q.period_end > (to_timestamp(split_part(send_key, ':', 2), 'YYYYMMDD"T"HH24MISS')::timestamp at time zone 'UTC')
        order by q.period_end limit 1);
    end if;
  else
    update notice_deliveries set bounced_at = coalesce(bounced_at, at) where provider_id = provider;
    update notice_sends set state = 'failed', sent_at = null, ambiguous = false
      where id = send and state = 'sent' and delivered_at is null and provider_id = provider;
  end if;
  return true;
end $$;

-- Neither an attempted send nor a receipt proves compliant electronic dispatch.
-- Exclude failed or misdated attempts. Saving a durable copy also gives the information.
create function kwn_dispatch(what text, send_key text) returns timestamptz
language sql stable set search_path = public, pg_temp as $$
  select least(
    (select min(d.dispatched_at) from notice_sends n join notice_deliveries d on d.send_id = n.id
      where n.kind = what and n.key = send_key and d.bounced_at is null
        and kwn_days_before(d.dispatched_at, d.basis_at) = 0),
    (select n.sent_at from notice_sends n where what = 'purchase_confirmation'
      and n.kind = 'purchase_confirmation_copy' and n.key = send_key and n.state = 'sent'));
$$;

-- The preceding paid period ends at the renewal liability, including when the
-- renewal notice went out before the card was successfully charged.
create view kwn_payment_dates with (security_invoker = true) as
  select p.*, kwn_contract_made(p.subscription_id) as contract_made, prev.renewed_at,
    case when p.renewal then kwn_dispatch('cooling_off',
      p.subscription_id::text || ':' || to_char(prev.renewed_at at time zone 'UTC', 'YYYYMMDD"T"HH24MISS'))
    else kwn_dispatch('purchase_confirmation', p.invoice_id) end as dispatched_at
  from billing_payments p
  left join lateral (select max(q.period_end) as renewed_at from billing_payments q
    where q.subscription_id = p.subscription_id and q.period_end < p.period_end) prev on p.renewal;
revoke all on kwn_payment_dates from public, anon, authenticated;
grant select on kwn_payment_dates to service_role;

drop function kwn_due_confirmations(timestamptz);
create function kwn_due_confirmations(at timestamptz)
returns table (user_id uuid, email text, subscription_id uuid, plan text, invoice_id text, amount_pence integer,
  paid_at timestamptz, renews_at timestamptz, key text, refunded boolean, start_wording text, start_requested_at timestamptz,
  cancel_info_at timestamptz, membership text, membership_until timestamptz,
  contract_made timestamptz, dispatched_at timestamptz, info_duty_met boolean)
language sql stable set search_path = public, pg_temp as $$
  select s.user_id, u.email, s.id, s.plan, p.invoice_id, p.amount_pence, p.paid_at, p.period_end, p.invoice_id,
    p.refunded, r.wording, r.requested_at, p.cancel_info_at,
    kwn_membership_state(s.id), s.current_period_end,
    p.contract_made, p.dispatched_at, p.info_duty_met
  from kwn_payment_dates p join billing_subscriptions s on s.id = p.subscription_id join users u on u.id = s.user_id
    left join lateral kwn_start_request(s.intent_id, p.contract_made) r on true
  where not p.renewal and p.paid_at <= at and u.email is not null
    and not kwn_notice_done('purchase_confirmation', p.invoice_id, at)
  order by p.paid_at;
$$;

drop function kwn_waiting_confirmation(uuid);
create function kwn_waiting_confirmation(adult uuid)
returns table (subscription_id uuid, plan text, invoice_id text, amount_pence integer, paid_at timestamptz,
  renews_at timestamptz, start_wording text, start_requested_at timestamptz, cancel_info_at timestamptz,
  contract_made timestamptz, dispatched_at timestamptz, info_duty_met boolean)
language sql stable set search_path = public, pg_temp as $$
  select s.id, s.plan, p.invoice_id, p.amount_pence, p.paid_at, p.period_end, r.wording, r.requested_at, p.cancel_info_at,
    p.contract_made, p.dispatched_at, p.info_duty_met
  from billing_subscriptions s join kwn_payment_dates p on p.subscription_id = s.id and not p.renewal and not p.refunded
    left join lateral kwn_start_request(s.intent_id, p.contract_made) r on true
  where s.user_id = adult and s.ended_at is null and not kwn_confirmation_given(p.invoice_id)
  order by p.paid_at desc limit 1;
$$;

drop function kwn_purchase_copy(uuid,text);
create function kwn_purchase_copy(adult uuid, invoice text)
returns table (invoice_id text, plan text, amount_pence integer, paid_at timestamptz, renews_at timestamptz,
  start_wording text, start_requested_at timestamptz, cancel_info_at timestamptz, refunded boolean,
  membership text, membership_until timestamptz,
  contract_made timestamptz, dispatched_at timestamptz, info_duty_met boolean)
language sql stable set search_path = public, pg_temp as $$
  select p.invoice_id, s.plan, p.amount_pence, p.paid_at, p.period_end, r.wording, r.requested_at, p.cancel_info_at, p.refunded,
    kwn_membership_state(s.id), s.current_period_end,
    p.contract_made, p.dispatched_at, p.info_duty_met
  from billing_subscriptions s join kwn_payment_dates p on p.subscription_id = s.id and not p.renewal
    left join lateral kwn_start_request(s.intent_id, p.contract_made) r on true
  where s.user_id = adult and (invoice is null or p.invoice_id = invoice)
  order by p.paid_at desc limit 1;
$$;

drop function kwn_due_cooling_off(timestamptz,integer);
create function kwn_due_cooling_off(at timestamptz, within_days integer)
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
      -- Only while the membership is still live: once it has ended (cancelled in its 14 days, refunded and
      -- ended, or never collected) there is nothing left to cancel, and the notice would mislead.
      and s.status in ('active','trialing','past_due') and (s.ended_at is null or s.ended_at > at)
  )
  select s.user_id, u.email, s.id, s.plan, r.renewed_at,
    coalesce(np.period_end, s.current_period_end), np.invoice_id, np.amount_pence, np.paid_at,
    s.id::text || ':' || to_char(r.renewed_at at time zone 'UTC', 'YYYYMMDD"T"HH24MISS'),
    kwn_contract_made(s.id), np.cancel_info_at,
    kwn_dispatch('cooling_off', s.id::text || ':' || to_char(r.renewed_at at time zone 'UTC', 'YYYYMMDD"T"HH24MISS')), np.info_duty_met
  from renewals r join billing_subscriptions s on s.id = r.sub join users u on u.id = s.user_id
    -- The payment for the period that starts at the renewal, once it is taken.
    left join lateral (select p.* from billing_payments p where p.subscription_id = s.id and p.renewal and p.period_end > r.renewed_at
      order by p.period_end limit 1) np on true
  -- A renewal payment already refunded means the member has cancelled it: no notice, rather than one that
  -- reads as if the payment were still being collected.
  where u.email is not null and np.refunded is not true
    and not kwn_notice_done('cooling_off', s.id::text || ':' || to_char(r.renewed_at at time zone 'UTC', 'YYYYMMDD"T"HH24MISS'), at)
  order by r.renewed_at;
$$;

create or replace function kws_access_window(adult uuid) returns table(access_starts timestamptz, access_ends timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select s.access_starts,
    least(max(p.period_end), coalesce(s.ended_at, 'infinity'::timestamptz))
  from billing_subscriptions s
  join billing_payments p on p.subscription_id = s.id and not p.refunded
  where s.user_id = adult
    and exists(select 1 from billing_payments f where f.subscription_id = s.id and not f.renewal and not f.refunded
      and kwn_confirmation_given(f.invoice_id)
      -- and the buyer's request to start straight away, ticked before the order (CCR regs 36 and 37)
      and exists(select 1 from kwn_start_request(s.intent_id, kwn_contract_made(s.id)) r where kwn_start_wording_fits(r.wording, kwn_contract_made(s.id))))
  group by s.id, s.access_starts, s.ended_at
  order by 2 desc
  limit 1
$$;

revoke all on function kws_bind_subscription(uuid,text,text,timestamptz,timestamptz,timestamptz,timestamptz),
  kwn_dispatch(text,text),
  kwn_due_confirmations(timestamptz),
  kwn_waiting_confirmation(uuid),
  kwn_purchase_copy(uuid,text),
  kwn_due_cooling_off(timestamptz,integer) from public, anon, authenticated;
grant execute on function kws_bind_subscription(uuid,text,text,timestamptz,timestamptz,timestamptz,timestamptz),
  kwn_dispatch(text,text),
  kwn_due_confirmations(timestamptz),
  kwn_waiting_confirmation(uuid),
  kwn_purchase_copy(uuid,text),
  kwn_due_cooling_off(timestamptz,integer) to service_role;
commit;
