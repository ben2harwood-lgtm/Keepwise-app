-- Apply after kws_gift_email.sql and before the code that calls kws_gift_refund_work and kws_retire_unstarted.
-- 1. A cancelled gift gets an emailed record, and a refund that failed at Stripe is found again and finished.
-- 2. A checkout that never reached Stripe can be set aside, so its buyer can start again.
-- Rollback: put back kws_refund_gift from kws_gift.sql and kw005_bind_session from kwa8b_billing_mode.sql.
begin;

-- As in kws_gift.sql, but the adult is locked first and the first accepted request also queues the buyer's record. It has no subscription,
-- so nothing here can touch a membership. The key names the purchase and can only be used once.
create or replace function kws_refund_gift(buyer uuid, intent uuid, mode text) returns jsonb
language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents; t timestamptz; asked timestamptz;
begin
  -- The adult first, as in kwe_erase_account: a deletion either sees this refund or has already finished.
  perform 1 from users where id = buyer for update;
  select * into strict i from billing_intents where id = intent and tier = 'gift' and user_id = buyer
    and starts_with(session_id, 'cs_' || mode || '_') and not refunded and payment_id is not null for update;
  -- Support is returning this one, or has (kwe_deletion_queue.sql).
  if exists(select from kws_refund_holds h where h.payment_id = i.payment_id
      and (h.closed_at is null or h.amount_pence >= i.amount_pence)) then raise exception 'gift_unavailable'; end if;
  t := clock_timestamp();
  update kws_gifts set code_hash = null, refund_requested_at = coalesce(refund_requested_at, t)
    where intent_id = intent and redeemed_at is null and i.paid_at <= t
      and (refund_requested_at is not null or t < refund_until) returning refund_requested_at into asked;
  if not found then raise exception 'gift_unavailable'; end if;
  insert into notice_acknowledgements(key, user_id, action, ends_at, past_due, amount_pence, channel, notified_at)
    values ('gift:' || i.id::text, buyer, 'refund', asked, false, i.amount_pence, 'account', asked)
    on conflict (key) do nothing;
  return jsonb_build_object('payment', i.payment_id, 'amount', i.amount_pence);
end $$;

-- Cancelled gifts whose refund Stripe has not confirmed (or support has not closed), or whose record has not arrived. A buyer who has since deleted
-- their account is still owed the money, so the refund never depends on one. Longest wait first.
create function kws_gift_refund_work(at timestamptz)
returns table (intent uuid, payment text, amount integer, requested_at timestamptz, refund_due boolean, ack_state text, retry_unconfirmed boolean)
language sql stable set search_path = public, pg_temp as $$
  select i.id, i.payment_id, i.amount_pence, g.refund_requested_at, not i.refunded and h.closed_at is null,
    case when a.key is null then 'none' when n.delivered_at is not null then 'delivered'
      when n.state = 'claimed' and n.claimed_at < at - interval '15 minutes' then 'unknown'
      else coalesce(n.state, 'queued') end,
    coalesce(n.ambiguous or n.attempts > 1, false)
  from kws_gifts g join billing_intents i on i.id = g.intent_id
  left join kws_refund_holds h on h.payment_id = i.payment_id and h.amount_pence >= i.amount_pence
  left join notice_acknowledgements a on a.key = 'gift:' || i.id::text
  left join notice_sends n on n.kind = 'acknowledgement' and n.key = a.key
  where g.refund_requested_at is not null and i.payment_id is not null
    and ((not i.refunded and h.closed_at is null) or (a.key is not null and n.delivered_at is null))
  order by i.refunded, g.refund_requested_at;
$$;

-- As in kwa8b_billing_mode.sql, but never for a checkout that has been set aside or whose buyer's account is gone. A buyer is only sent to Stripe once
-- this has saved the session, so a checkout set aside without one can never be paid.
create or replace function kw005_bind_session(intent uuid, provider_session text) returns void
language plpgsql set search_path = public, pg_temp as $$
begin
  if provider_session is null or provider_session !~ '^cs_(test|live)_[A-Za-z0-9_]{1,120}$' then raise exception 'invalid_session'; end if;
  update billing_intents set session_id = provider_session where id = intent and retired_at is null and erased_at is null
    and (session_id is null or session_id = provider_session);
  if not found then raise exception 'session_conflict'; end if;
end $$;

-- kwa8b_retire_intent needs a session to prove unpaid. This one is only for a checkout that never got that far.
create function kws_retire_unstarted(intent uuid) returns void
language plpgsql set search_path = public, pg_temp as $$
begin
  perform 1 from users where id = (select user_id from billing_intents where id = intent) for update;
  update billing_intents set retired_at = now() where id = intent and retired_at is null and session_id is null
    and paid_at is null and payment_id is null and not refunded and erased_at is null
    and created_at < now() - interval '15 minutes';
  if not found then raise exception 'intent_recovery_required'; end if;
end $$;

revoke all on function kws_refund_gift(uuid,uuid,text), kws_gift_refund_work(timestamptz), kw005_bind_session(uuid,text),
  kws_retire_unstarted(uuid) from public, anon, authenticated;
grant execute on function kws_refund_gift(uuid,uuid,text), kws_gift_refund_work(timestamptz), kw005_bind_session(uuid,text),
  kws_retire_unstarted(uuid) to service_role;
commit;
