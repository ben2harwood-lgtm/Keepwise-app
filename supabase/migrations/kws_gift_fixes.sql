-- Faults in gifts found by the outside checks of 26 December 2026. Apply after kwn_sending_fixes.sql, together with the gift
-- page and the notices code. Rollback: put back kws_gifts_for and kws_save_gift_confirmation from kws_gift_confirmation.sql and
-- kwn_due_gift_confirmations from kws_gift_email.sql, kws_gift_refund_work from kws_gift_refund.sql and kwn_due_acks from kwn_sending_fixes.sql.
begin;

-- 1. A download proves only that we started sending the file. The copy is kept here first, and nothing else changes: the gift
-- stays locked and refundable, and the email still goes. The buyer then says it arrived, and only then do its dates count.
alter table kws_gifts add column copy_at timestamptz, add column copy_release timestamptz, add column copy text,
  add constraint gift_draft_whole check (num_nonnulls(copy_at, copy_release, copy) in (0, 3));

drop function kws_save_gift_confirmation(uuid,uuid,text,timestamptz,timestamptz,text);
-- Its checks, and the branch for a gift used before confirmations existed, are as in kws_gift_confirmation.sql.
create function kws_gift_confirmation_downloaded(buyer uuid, intent uuid, mode text,
  saved_at timestamptz, release_at timestamptz, receipt text) returns jsonb
language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents; g kws_gifts; paid_day date; saved_day date;
begin
  select * into strict i from billing_intents where id = intent and user_id = buyer and tier = 'gift'
    and starts_with(session_id, 'cs_' || mode || '_') and paid_at is not null and retired_at is null for update;
  select * into strict g from kws_gifts where intent_id = intent for update;
  if g.confirmed_at is null and not i.refunded and g.refund_requested_at is null and g.redeemed_at is null then
    paid_day := (i.paid_at at time zone 'Europe/London')::date;
    saved_day := (saved_at at time zone 'Europe/London')::date;
    -- The same copy again on the same day, so two files never disagree. On a later day its dates start afresh.
    if g.copy is null or (g.copy_at at time zone 'Europe/London')::date is distinct from saved_day then
      if saved_at is null or saved_at < i.paid_at or saved_at > clock_timestamp()
         or release_at is null or not isfinite(release_at) or release_at < g.payment_until
         or (saved_day <= (paid_day + interval '1 year')::date
             and release_at < ((saved_day + 15)::timestamp at time zone 'Europe/London'))
         or nullif(trim(receipt), '') is null then raise exception 'gift_unavailable'; end if;
      update kws_gifts set copy_at = saved_at, copy_release = release_at, copy = receipt
        where intent_id = intent returning * into g;
    end if;
  elsif g.confirmed_at is null and g.redeemed_at is not null and saved_at is not null
        and saved_at >= i.paid_at and saved_at <= clock_timestamp() and nullif(trim(receipt), '') is not null then
    update kws_gifts set confirmed_at = saved_at, confirmation = receipt
      where intent_id = intent returning * into g;
  end if;
  -- After a cancellation, only a copy the buyer has said they hold. The app then writes the whole record itself.
  return jsonb_build_object('copy', coalesce(g.confirmation, case when g.refund_requested_at is null and not i.refunded then g.copy end),
    'cancelled_at', g.refund_requested_at, 'refunded', i.refunded);
end $$;

-- "I have it." The dates are the ones in the file. Repeating it changes nothing. False when no copy was downloaded first.
create function kws_gift_confirmation_saved(buyer uuid, intent uuid, mode text) returns boolean
language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents;
begin
  select * into strict i from billing_intents where id = intent and user_id = buyer and tier = 'gift'
    and starts_with(session_id, 'cs_' || mode || '_') and paid_at is not null and retired_at is null for update;
  update kws_gifts g set confirmed_at = g.copy_at, refund_until = greatest(g.copy_at, g.copy_release), confirmation = g.copy
    where g.intent_id = intent and g.confirmed_at is null and g.copy is not null and not i.refunded
      and g.refund_requested_at is null and g.redeemed_at is null;
  return found or exists (select 1 from kws_gifts g where g.intent_id = intent and g.confirmed_at is not null);
end $$;

-- 2. As in kws_gift_confirmation.sql, with the day the emailed contract arrived: the law counts from that, not from a later file.
drop function kws_gifts_for(uuid,text);
create function kws_gifts_for(buyer uuid, mode text)
returns table(intent uuid, paid_at timestamptz, amount_pence integer, issued boolean, redeemed boolean,
  refunded boolean, pending boolean, refundable boolean, refund_until timestamptz, emailed_at timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select i.id, i.paid_at, i.amount_pence, g.code_hash is not null, g.redeemed_at is not null, i.refunded,
    g.refund_requested_at is not null and not i.refunded,
    not i.refunded and g.redeemed_at is null and now() < g.refund_until, nullif(g.refund_until, 'infinity'),
    (select n.delivered_at from notice_sends n where n.kind = 'gift_confirmation' and n.key = i.id::text)
  from billing_intents i join kws_gifts g on g.intent_id = i.id
  where i.user_id = buyer and i.tier = 'gift' and starts_with(i.session_id, 'cs_' || mode || '_')
  order by i.paid_at desc
$$;

-- 3. As in kws_gift_email.sql, but only for the kind of payment this site takes, so a test gift is never confirmed as a real
-- one. It also gives the day the gift was ordered, which can be the day before the money was taken.
drop function kwn_due_gift_confirmations(timestamptz);
create function kwn_due_gift_confirmations(at timestamptz, mode text)
returns table (user_id uuid, email text, key text, amount_pence integer, paid_at timestamptz, payment_until timestamptz, ordered_at timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select u.id, u.email, i.id::text, i.amount_pence, i.paid_at, g.payment_until,
    coalesce((select r.requested_at from kwn_start_request(i.id, i.paid_at) r), i.created_at)
  from billing_intents i join kws_gifts g on g.intent_id = i.id join users u on u.id = i.user_id
  where i.tier = 'gift' and starts_with(i.session_id, 'cs_' || mode || '_')
    and i.paid_at <= at and i.retired_at is null and not i.refunded and u.email is not null
    and g.confirmed_at is null and g.refund_requested_at is null and g.redeemed_at is null
    and not kwn_notice_done('gift_confirmation', i.id::text, at)
  order by i.paid_at, i.id;
$$;

-- 4. The same for a cancelled gift: a test one is never put to live Stripe, or in the way of a real refund. As in kws_gift_refund.sql.
drop function kws_gift_refund_work(timestamptz);
create function kws_gift_refund_work(at timestamptz, mode text)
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
  where starts_with(i.session_id, 'cs_' || mode || '_') and g.refund_requested_at is not null and i.payment_id is not null
    and ((not i.refunded and h.closed_at is null) or (a.key is not null and n.delivered_at is null))
  order by i.refunded, g.refund_requested_at;
$$;

-- Nor is its record emailed as a real one. As in kwn_sending_fixes.sql. Without a mode, only real gifts.
drop function kwn_due_acks(timestamptz,text);
create function kwn_due_acks(at timestamptz, only_key text, mode text default 'live')
returns table (key text, user_id uuid, email text, action text, ends_at timestamptz, past_due boolean, amount_pence integer,
  ended_on timestamptz, upgrade boolean, family_end timestamptz, family_kept boolean, later_payments boolean)
language sql stable set search_path = public, pg_temp as $$
  select a.key, a.user_id, u.email, a.action, a.ends_at, a.past_due, a.amount_pence,
    -- A refund ends the contract on the day it was asked for, unless it had already ended.
    least(s.ended_at, a.ends_at),
    coalesce(p.invoice_id = s.upgrade_invoice, false),
    -- Once Family carries on, its own cutoff. That moves earlier if the Family payment goes back too.
    case when p.refunded and s.plan = s.family_plan and s.ended_at > p.refunded_at then s.ended_at else family.period_end end,
    -- Null until the refund of a Plus upgrade is confirmed. Only then is it settled whether Family carries on.
    case when p.invoice_id = s.upgrade_invoice and p.refunded then coalesce(s.plan = s.family_plan and s.ended_at > p.refunded_at, false) end,
    coalesce(p.invoice_id is distinct from s.upgrade_invoice and exists (select 1 from billing_payments q
      where q.subscription_id = s.id and q.invoice_id <> p.invoice_id and q.paid_at >= p.paid_at), false)
  from notice_acknowledgements a join users u on u.id = a.user_id
  left join billing_subscriptions s on s.id = a.subscription_id and a.action = 'refund'
  left join billing_payments p on p.invoice_id = a.invoice_id
  left join billing_payments family on family.invoice_id = s.family_invoice
  left join notice_sends n on n.kind = 'acknowledgement' and n.key = a.key
  where (only_key is null or a.key = only_key) and u.email is not null
    and n.delivered_at is null and n.state is distinct from 'sent'
    and (a.key not like 'gift:%' or exists (select 1 from billing_intents i
      where a.key = 'gift:' || i.id::text and starts_with(i.session_id, 'cs_' || mode || '_')))
    -- Give the initial provider attempt a chance to confirm the live renewal date.
    and (only_key is not null or a.action <> 'cancel' or a.channel is distinct from 'account'
      or a.completed_at is not null or a.recorded_at <= at - interval '1 minute')
  order by a.recorded_at;
$$;

revoke all on function kws_gift_confirmation_downloaded(uuid,uuid,text,timestamptz,timestamptz,text),
  kws_gift_confirmation_saved(uuid,uuid,text), kws_gifts_for(uuid,text), kwn_due_gift_confirmations(timestamptz,text),
  kws_gift_refund_work(timestamptz,text), kwn_due_acks(timestamptz,text,text)
  from public, anon, authenticated;
grant execute on function kws_gift_confirmation_downloaded(uuid,uuid,text,timestamptz,timestamptz,text),
  kws_gift_confirmation_saved(uuid,uuid,text), kws_gifts_for(uuid,text), kwn_due_gift_confirmations(timestamptz,text),
  kws_gift_refund_work(timestamptz,text), kwn_due_acks(timestamptz,text,text)
  to service_role;
commit;
