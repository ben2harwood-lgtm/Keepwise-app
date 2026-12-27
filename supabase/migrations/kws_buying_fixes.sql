-- Two faults found by the outside check of 26 December 2026, before buying opens. Apply after kws_short_retention.sql.
-- Rollback: apply the kws_membership_over block of kws_rejoin.sql and the
-- kwn_request_cancellation block of kwe_deletion_queue.sql again.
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

-- As in kwe_deletion_queue.sql. The one change: a renewal that has started and is still being paid for can be ended now too,
-- not only one whose payment has failed.
create or replace function kwn_request_cancellation(adult uuid, sub uuid, kind text, channel text,
  sent_at timestamptz, invoice text, evidence text, allow_new boolean)
returns table (key text, notified_at timestamptz)
language plpgsql set search_path = public, pg_temp as $$
declare
  s billing_subscriptions;
  amount integer;
  period_end_at_notice timestamptz;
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
    select min(p.period_end) into period_end_at_notice from billing_payments p
      where p.subscription_id = sub and p.paid_at <= sent_at and p.period_end > sent_at;
  end if;
  if evidence is not null and exists (select from notice_acknowledgements a
    where a.subscription_id = sub and a.evidence_ref = evidence) then return; end if;

  return query insert into notice_acknowledgements as a
    (key, user_id, subscription_id, action, invoice_id, channel, evidence_ref, notified_at, ends_at, past_due, amount_pence, check_end)
    values (gen_random_uuid()::text, adult, sub, kind, invoice, channel, evidence, sent_at,
      case when kind = 'cancel' then coalesce(period_end_at_notice,s.current_period_end) else sent_at end,
      kind = 'cancel' and s.status = 'past_due' and period_end_at_notice is null, amount,
      period_end_at_notice is not null and period_end_at_notice < s.current_period_end)
    returning a.key, a.notified_at;
end $$;

revoke all on function kws_renewal_owed(uuid,timestamptz) from public, anon, authenticated;
grant execute on function kws_renewal_owed(uuid,timestamptz) to service_role;
commit;
