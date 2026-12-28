-- Faults found by the outside checks of 26 and 28 December 2026, before buying opens. Apply after kwe_delete_requests.sql.
-- Rollback: apply the kws_membership_over block of kws_rejoin.sql and the kwn_request_cancellation, kws_hold_refund,
-- kws_release_refund and kws_close_refund blocks of kwe_deletion_queue.sql again (drop the ones here first). Keep
-- kws_failed_refunds and the owed column: they say who is still owed money.
begin;

-- As in kws_rejoin.sql. The one change: a cancellation support still has to check (check_end) also blocks a new purchase.
create or replace function kws_membership_over(intent uuid) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select exists(select 1 from billing_intents i join billing_subscriptions s on s.intent_id = i.id and s.user_id = i.user_id
    where i.id = intent and i.tier = 'system' and i.paid_at is not null and not i.refunded and i.erased_at is null
      and s.status = 'canceled' and s.ended_at <= now()
      and not exists(select 1 from billing_payments p where p.subscription_id = s.id and p.refunded)
      and not exists(select 1 from notice_acknowledgements a where a.subscription_id = s.id
        and (a.check_end or (a.resumed_at is null and (a.action = 'refund' or a.completed_at is null)))))
$$;

-- True when Stripe has started a new period that no recorded payment covers, so its payment is due or being taken.
-- The same rule as renewalOwed in lib/billing/membership-account.ts.
create function kws_renewal_owed(sub uuid, at timestamptz) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select exists(select 1 from billing_subscriptions s
    join lateral (select max(p.period_end) as paid_until from billing_payments p where p.subscription_id = s.id and p.paid_at <= at) w on true
    where s.id = sub and s.ended_at is null and s.status in ('active','trialing') and w.paid_until <= at
      and (not s.cancel_at_period_end or s.current_period_end > w.paid_until))
$$;

-- As in kwe_deletion_queue.sql, with two changes. A renewal that has started and is still being paid for can be ended now
-- too, not only one whose payment has failed. A letter's end date comes from when each period really began
-- (kwn_period_edges, kwn_sending_fixes.sql), not only from the payments: one can be written before its own renewal is paid.
create or replace function kwn_request_cancellation(adult uuid, sub uuid, kind text, channel text,
  sent_at timestamptz, invoice text, evidence text, allow_new boolean)
returns table (key text, notified_at timestamptz)
language plpgsql set search_path = public, pg_temp as $$
declare
  s billing_subscriptions;
  amount integer;
  period_end_at_notice timestamptz;
  period_start_at_notice timestamptz;
  paid boolean := false;
  unsure boolean := false;
begin
  if sent_at is null or not isfinite(sent_at) or sent_at > clock_timestamp() + interval '1 minute'
    or channel is null or channel not in ('account','email','post')
    or (channel = 'account' and evidence is not null)
    or (channel <> 'account' and coalesce(evidence,'') !~ '^[A-Za-z0-9_-]{1,64}$')
    or kind is null or kind not in ('cancel','end-now','refund')
    or (kind = 'refund') <> (invoice is not null) then return; end if;
  select * into s from billing_subscriptions b where b.id = sub and b.user_id = adult for update;
  if not found then return; end if;
  return query select a.key, a.notified_at from notice_acknowledgements a
    where a.subscription_id = sub and a.user_id = adult and a.action = kind
      and a.invoice_id is not distinct from invoice and a.resumed_at is null;
  if found or allow_new is not true then return; end if;
  if kind = 'refund' then
    select p.amount_pence into amount from billing_payments p where p.subscription_id = sub
      and p.invoice_id = invoice and not p.refunded and p.paid_at <= sent_at;
    if not found then return; end if;
  elsif s.ended_at is not null
    or (kind = 'cancel' and s.status not in ('active','trialing','past_due'))
    or (kind = 'end-now' and s.status not in ('past_due','paused','unpaid','incomplete')
      and not kws_renewal_owed(s.id, sent_at)) then return;
  end if;
  -- A letter may arrive after another renewal. Preserve the end of the period the
  -- customer was in when they wrote, and flag any later collection for support.
  if kind = 'cancel' and channel <> 'account' then
    select exists(select from billing_payments p where p.subscription_id = sub and p.paid_at <= sent_at and p.period_end > sent_at) into paid;
    select min(e) filter (where e > sent_at), greatest(max(e) filter (where e <= sent_at), s.access_starts)
      into period_end_at_notice, period_start_at_notice from kwn_period_edges(sub) e;
    -- A gap longer than one period means a renewal is missing from our records, so support works out the date.
    unsure := period_end_at_notice is null or sent_at < s.access_starts or period_end_at_notice > period_start_at_notice
      + case when s.plan = 'family-month' then interval '1 month 2 days' else interval '1 year 2 days' end;
  end if;
  if evidence is not null and exists (select from notice_acknowledgements a
    where a.subscription_id = sub and a.evidence_ref = evidence) then return; end if;

  return query insert into notice_acknowledgements as a
    (key, user_id, subscription_id, action, invoice_id, channel, evidence_ref, notified_at, ends_at, past_due, amount_pence, check_end)
    values (gen_random_uuid()::text, adult, sub, kind, invoice, channel, evidence, sent_at,
      case when kind = 'cancel' then coalesce(period_end_at_notice,s.current_period_end) else sent_at end,
      kind = 'cancel' and s.status = 'past_due' and not paid, amount,
      unsure or coalesce(period_end_at_notice < s.current_period_end, false))
    returning a.key, a.notified_at;
end $$;

revoke all on function kws_renewal_owed(uuid,timestamptz) from public, anon, authenticated;
grant execute on function kws_renewal_owed(uuid,timestamptz) to service_role;

-- A payment Stripe had already refunded in full when we heard of it. Both are recorded or neither is, so it never opens anything.
create function kws_apply_refunded_payment(paid jsonb, refund jsonb, digest text) returns void
language plpgsql set search_path = public, pg_temp as $$
begin
  if paid->>'kind' is distinct from 'invoice_paid' or refund->>'kind' is distinct from 'invoice_refunded'
    or paid->>'invoice' is distinct from refund->>'invoice' or paid->>'subscription' is distinct from refund->>'subscription' then
    raise exception 'event_binding';
  end if;
  perform kws_apply_event(paid, digest);
  perform kws_apply_event(refund, digest);
end $$;
revoke all on function kws_apply_refunded_payment(jsonb,jsonb,text) from public, anon, authenticated;
grant execute on function kws_apply_refunded_payment(jsonb,jsonb,text) to service_role;

-- kws_refund_holds has one row for each payment: what is still owed on it. Stripe allows several refunds of one payment, so
-- each one that fails is kept here as well. Closing or returning the payment settles them all.
create table kws_failed_refunds (
  refund_id text primary key check (refund_id ~ '^re_[A-Za-z0-9_]{1,120}$'),
  payment_id text not null check (payment_id ~ '^pi_[A-Za-z0-9_]{1,120}$'),
  amount_pence integer not null check (amount_pence > 0),
  failed_at timestamptz not null default now(),
  settled_at timestamptz
);
create index kws_failed_refunds_payment on kws_failed_refunds(payment_id);
alter table kws_failed_refunds enable row level security;
revoke all on kws_failed_refunds from public, anon, authenticated, service_role;
grant select on kws_failed_refunds to service_role;
insert into kws_failed_refunds(refund_id, payment_id, amount_pence, failed_at, settled_at)
  select h.refund_id, h.payment_id, h.amount_pence, h.held_at, h.closed_at from kws_refund_holds h where h.refund_id is not null;
-- True while the notices job is still returning the whole payment by itself. False: a person has to look.
alter table kws_refund_holds add column owed boolean not null default false;

-- As in kwe_deletion_queue.sql, but a second failed refund adds to what is owed instead of being ignored, up to the whole
-- payment. A refund that was settled earlier never opens the record again.
drop function kws_hold_refund(text,text,integer,boolean);
create function kws_hold_refund(payment text, refund text, amount integer, gave_up boolean, whole integer default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare outstanding integer; told boolean := false;
begin
  if gave_up is not true and kws_gift_refund_open(payment) then return; end if;
  -- One message at a time for a payment, so two failures at once are both counted.
  perform pg_advisory_xact_lock(hashtextextended('kws_refund:' || payment, 0));
  if refund is not null then
    insert into kws_failed_refunds(refund_id, payment_id, amount_pence) values (refund, payment, amount) on conflict (refund_id) do nothing;
    told := not found;
    if exists(select from kws_failed_refunds f where f.refund_id = refund and f.settled_at is not null) then return; end if;
    -- Stripe sends the same failure more than once. We have already asked for that money again, so it stays ours to finish.
    if told and gave_up is not true and exists(select from kws_refund_holds h where h.payment_id = payment and h.owed and h.closed_at is null) then return; end if;
  end if;
  select sum(f.amount_pence) into outstanding from kws_failed_refunds f where f.payment_id = payment and f.settled_at is null;
  outstanding := greatest(amount, least(coalesce(outstanding, 0), coalesce(whole, amount)));
  insert into kws_refund_holds as h (payment_id, refund_id, amount_pence) values (payment, refund, outstanding)
    on conflict (payment_id) do update set refund_id = coalesce(excluded.refund_id, h.refund_id), owed = false,
      amount_pence = case when h.closed_at is null then greatest(h.amount_pence, excluded.amount_pence) else excluded.amount_pence end,
      held_at = case when h.closed_at is null then h.held_at else now() end, closed_at = null, case_ref = null
      where h.closed_at is null or refund is not null or excluded.amount_pence > h.amount_pence;
end $$;

-- A payment our own rules return in full. On record before Stripe is asked, so it can't be forgotten.
create function kws_owe_refund(payment text, amount integer) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('kws_refund:' || payment, 0));
  insert into kws_refund_holds as h (payment_id, amount_pence, owed) values (payment, amount, true)
    on conflict (payment_id) do update set amount_pence = greatest(h.amount_pence, excluded.amount_pence), owed = true,
      held_at = case when h.closed_at is null then h.held_at else now() end, closed_at = null, case_ref = null
      where h.closed_at is null or excluded.amount_pence > h.amount_pence;
end $$;

-- Only once Stripe shows the whole payment returned.
create or replace function kws_release_refund(payment text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('kws_refund:' || payment, 0));
  update kws_failed_refunds set settled_at = now() where payment_id = payment and settled_at is null;
  delete from kws_refund_holds where payment_id = payment and closed_at is null;
end $$;

-- As in kwe_deletion_queue.sql. Closing the payment also settles each failed refund counted in it.
create or replace function kws_close_refund(payment text, case_ref text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  if kws_close_refund.case_ref is null then raise exception 'case_required'; end if;
  if not (exists(select from kws_refund_holds h where h.payment_id = payment) or kws_gift_refund_open(payment)
    or exists(select from billing_payments p join notice_acknowledgements a on a.subscription_id = p.subscription_id
      where p.payment_id = payment and not p.refunded and a.completed_at is null and a.resumed_at is null
        and (a.action = 'end-now' or a.invoice_id = p.invoice_id))) then
    raise exception 'refund_not_open';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('kws_refund:' || payment, 0));
  -- With nothing held yet, the whole payment is what was asked for.
  insert into kws_refund_holds as h (payment_id, amount_pence, closed_at, case_ref) values (payment,
      coalesce((select amount_pence from kws_refund_holds o where o.payment_id = payment),
        (select amount_pence from billing_payments p where p.payment_id = payment),
        (select amount_pence from billing_intents i where i.payment_id = payment)), now(), kws_close_refund.case_ref)
    on conflict (payment_id) do update set closed_at = excluded.closed_at, case_ref = excluded.case_ref where h.closed_at is null;
  if not found then raise exception 'refund_not_open'; end if;
  update kws_failed_refunds f set settled_at = now() where f.payment_id = payment and f.settled_at is null;
end $$;
revoke all on function kws_hold_refund(text,text,integer,boolean,integer), kws_owe_refund(text,integer), kws_release_refund(text),
  kws_close_refund(text,text) from public, anon, authenticated;
grant execute on function kws_hold_refund(text,text,integer,boolean,integer), kws_owe_refund(text,integer), kws_release_refund(text),
  kws_close_refund(text,text) to service_role;
commit;
