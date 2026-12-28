-- Faults in gifts found by the outside checks of 26 December 2026. Apply after kwn_sending_fixes.sql, together with the gift
-- page and the notices code. Rollback: put back kws_access_window and kws_household_cover from kw_founding_families.sql,
-- kws_issue_gift and kw005_apply_event from kws_gift.sql, kws_refund_gift from kws_gift_refund.sql, kws_gifts_for,
-- kws_release_orphaned_gift and kws_save_gift_confirmation from kws_gift_confirmation.sql and
-- kwn_due_gift_confirmations from kws_gift_email.sql, kws_gift_refund_work from kws_gift_refund.sql and kwn_due_acks from kwn_sending_fixes.sql.
begin;

-- 1. A download proves only that we started sending the file. The copy is kept here first, and nothing else changes: the gift
-- stays locked and refundable, and the email still goes. The buyer then says which file arrived, by the UK day printed in it,
-- and only then do that file's dates count. A later download that breaks off never changes an earlier file (Astra Q07 J01-1).
create table kws_gift_copies (
  intent_id uuid not null references kws_gifts(intent_id) on delete cascade,
  day date not null,
  saved_at timestamptz not null,
  release_at timestamptz not null,
  copy text not null,
  primary key (intent_id, day)
);
alter table kws_gift_copies enable row level security;
revoke all on kws_gift_copies from public, anon, authenticated;
grant select, insert, delete on kws_gift_copies to service_role;

drop function kws_save_gift_confirmation(uuid,uuid,text,timestamptz,timestamptz,text);
-- Its checks, and the branch for a gift used before confirmations existed, are as in kws_gift_confirmation.sql.
create function kws_gift_confirmation_downloaded(buyer uuid, intent uuid, mode text,
  saved_at timestamptz, release_at timestamptz, receipt text) returns jsonb
language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents; g kws_gifts; paid_day date; saved_day date; kept text;
begin
  select * into strict i from billing_intents where id = intent and user_id = buyer and tier = 'gift'
    and starts_with(session_id, 'cs_' || mode || '_') and paid_at is not null and retired_at is null for update;
  select * into strict g from kws_gifts where intent_id = intent for update;
  if g.confirmed_at is null and not i.refunded and g.refund_requested_at is null and g.redeemed_at is null then
    paid_day := (i.paid_at at time zone 'Europe/London')::date;
    saved_day := (saved_at at time zone 'Europe/London')::date;
    -- The same copy again on the same day, so two files never show different dates for one day.
    select c.copy into kept from kws_gift_copies c where c.intent_id = intent and c.day = saved_day;
    if kept is null then
      if saved_at is null or saved_at < i.paid_at or saved_at > clock_timestamp()
         or release_at is null or not isfinite(release_at) or release_at < g.payment_until
         or (saved_day <= (paid_day + interval '1 year')::date
             and release_at < ((saved_day + 15)::timestamp at time zone 'Europe/London'))
         or nullif(trim(receipt), '') is null then raise exception 'gift_unavailable'; end if;
      insert into kws_gift_copies (intent_id, day, saved_at, release_at, copy) values (intent, saved_day, saved_at, release_at, receipt);
      kept := receipt;
    end if;
  elsif g.confirmed_at is null and g.redeemed_at is not null and saved_at is not null
        and saved_at >= i.paid_at and saved_at <= clock_timestamp() and nullif(trim(receipt), '') is not null then
    update kws_gifts set confirmed_at = saved_at, confirmation = receipt
      where intent_id = intent returning * into g;
  end if;
  -- After a cancellation, only a copy the buyer has said they hold. The app then writes the whole record itself.
  return jsonb_build_object('copy', coalesce(g.confirmation, kept),
    'cancelled_at', g.refund_requested_at, 'refunded', i.refunded);
end $$;

-- "I have it." `day` is the UK day printed in the file, and the dates are the ones in that file. Repeating it changes nothing.
-- False when no file was downloaded that day.
create function kws_gift_confirmation_saved(buyer uuid, intent uuid, mode text, day date) returns boolean
language plpgsql set search_path = public, pg_temp as $$
#variable_conflict use_variable
declare i billing_intents;
begin
  select * into strict i from billing_intents b where b.id = intent and b.user_id = buyer and b.tier = 'gift'
    and starts_with(b.session_id, 'cs_' || mode || '_') and b.paid_at is not null and b.retired_at is null for update;
  update kws_gifts g set confirmed_at = c.saved_at, refund_until = greatest(c.saved_at, c.release_at), confirmation = c.copy
    from kws_gift_copies c where g.intent_id = intent and c.intent_id = g.intent_id and c.day = day
      and g.confirmed_at is null and not i.refunded and g.refund_requested_at is null and g.redeemed_at is null;
  if found then delete from kws_gift_copies c where c.intent_id = intent; return true; end if;
  return exists (select 1 from kws_gifts g where g.intent_id = intent and g.confirmed_at is not null);
end $$;

-- 2. Names one code, so an old page or a request sent twice can't replace a code it never knew about (Astra Q07 J01-6).
alter table kws_gifts add column code_version integer not null default 0;

-- As in kws_gift.sql, but only for the code the page was showing. Each new code gets the next number.
drop function kws_issue_gift(uuid,uuid,text,text,boolean);
create function kws_issue_gift(buyer uuid, intent uuid, mode text, digest text, replacing boolean, version integer) returns void
language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents;
begin
  select * into strict i from billing_intents where id = intent and tier = 'gift' and user_id = buyer
    and starts_with(session_id, 'cs_' || mode || '_') and not refunded and retired_at is null
    and paid_at <= clock_timestamp() for update;
  if digest is null or not exists(select 1 from kwn_start_request(i.id, i.paid_at) r
      where kwn_start_wording_fits(r.wording, i.paid_at)) then raise exception 'gift_unavailable'; end if;
  update kws_gifts set code_hash = digest, code_version = code_version + 1 where intent_id = intent and redeemed_at is null
    and refund_requested_at is null and clock_timestamp() >= refund_until and (code_hash is not null) = replacing
    and code_version = version;
  if not found then raise exception 'gift_unavailable'; end if;
end $$;

-- As in kws_gift_confirmation.sql, with the day the emailed contract arrived, the days of the files not yet confirmed, and
-- the number of the current code.
drop function kws_gifts_for(uuid,text);
create function kws_gifts_for(buyer uuid, mode text)
returns table(intent uuid, paid_at timestamptz, amount_pence integer, issued boolean, redeemed boolean,
  refunded boolean, pending boolean, refundable boolean, refund_until timestamptz, emailed_at timestamptz,
  ordered_at timestamptz, copy_days date[], code_version integer)
language sql stable set search_path = public, pg_temp as $$
  select i.id, i.paid_at, i.amount_pence, g.code_hash is not null, g.redeemed_at is not null, i.refunded,
    g.refund_requested_at is not null and not i.refunded,
    not i.refunded and g.redeemed_at is null and now() < g.refund_until, nullif(g.refund_until, 'infinity'),
    (select n.delivered_at from notice_sends n where n.kind = 'gift_confirmation' and n.key = i.id::text),
    coalesce((select r.requested_at from kwn_start_request(i.id, i.paid_at) r), i.created_at),
    array(select c.day from kws_gift_copies c where c.intent_id = i.id order by c.day), g.code_version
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

-- 5. As in kws_gift_refund.sql, but judged by when the buyer's request reached us, not by when these locks were free: asked for
-- a minute before the deadline is in time, however long we take (Astra Q07 J01-4).
drop function kws_refund_gift(uuid,uuid,text);
create function kws_refund_gift(buyer uuid, intent uuid, mode text, asked_at timestamptz default null) returns jsonb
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
  -- When the request reached us. The server gives it, never the browser. Waiting here can't make a request late.
  t := coalesce(asked_at, clock_timestamp());
  if t > clock_timestamp() + interval '1 minute' or t < clock_timestamp() - interval '15 minutes' then raise exception 'gift_unavailable'; end if;
  update kws_gifts set code_hash = null, refund_requested_at = coalesce(refund_requested_at, t)
    where intent_id = intent and redeemed_at is null and i.paid_at <= t
      and (refund_requested_at is not null or t < refund_until) returning refund_requested_at into asked;
  if not found then raise exception 'gift_unavailable'; end if;
  insert into notice_acknowledgements(key, user_id, action, ends_at, past_due, amount_pence, channel, notified_at)
    values ('gift:' || i.id::text, buyer, 'refund', asked, false, i.amount_pence, 'account', asked)
    on conflict (key) do nothing;
  return jsonb_build_object('payment', i.payment_id, 'amount', i.amount_pence);
end $$;

-- A cancellation sent by email or post, for support to run by hand (docs/launch/SUBSCRIPTIONS.md, "A gift cancelled by email or
-- post"). It counts from when it was sent (regulation 32(5)), so it works after the gift has unlocked, and support decides
-- whether it was in time. The code closes, the refund starts on the next run and the buyer is sent their record. A gift already
-- used is not touched: the recipient keeps the year, and support returns the money at Stripe.
create function kws_cancel_gift_by_notice(intent uuid, sent_at timestamptz, by_channel text, evidence text) returns text
language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents; g kws_gifts; buyer uuid;
begin
  if by_channel is null or by_channel not in ('email','post') or nullif(trim(evidence), '') is null then raise exception 'gift_notice'; end if;
  select b.user_id into buyer from billing_intents b where b.id = intent;
  perform 1 from users where id = buyer for update;
  select * into strict i from billing_intents b where b.id = intent and b.tier = 'gift' and b.payment_id is not null and b.paid_at is not null for update;
  select * into strict g from kws_gifts x where x.intent_id = intent for update;
  if sent_at is null or sent_at < i.created_at or sent_at > clock_timestamp() then raise exception 'gift_notice_date'; end if;
  if i.refunded then return 'already refunded'; end if;
  if exists(select from kws_refund_holds h where h.payment_id = i.payment_id
      and (h.closed_at is null or h.amount_pence >= i.amount_pence)) then return 'a refund for this one needs support first, see kws_refund_holds'; end if;
  if g.redeemed_at is not null then return 'already used: refund it in Stripe and write to the buyer'; end if;
  if g.refund_requested_at is not null then return 'already cancelled'; end if;
  update kws_gifts x set code_hash = null, refund_requested_at = sent_at, refund_until = greatest(x.refund_until, sent_at + interval '1 second')
    where x.intent_id = intent;
  if i.user_id is null then return 'refund queued: no account, so write to the buyer yourself'; end if;
  insert into notice_acknowledgements(key, user_id, action, ends_at, past_due, amount_pence, channel, evidence_ref, notified_at)
    values ('gift:' || i.id::text, i.user_id, 'refund', sent_at, false, i.amount_pence, by_channel, trim(evidence), sent_at)
    on conflict (key) do nothing;
  return 'refund queued';
end $$;

-- 6. As in kws_gift.sql, but a refund that reaches us before its payment still leaves the buyer a record (Astra Q07 J01-5).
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
      -- Stripe can tell us of the refund before the payment. The buyer still gets a record of both.
      if i.retired_at is null and i.erased_at is null then
        insert into kws_gifts(intent_id, refund_until) values (i.id, coalesce((e->>'giftRefundUntil')::timestamptz, i.paid_at + interval '15 days'))
          on conflict (intent_id) do nothing;
      end if;
      update kws_gifts set code_hash = null where intent_id = i.id;
    elsif e->>'kind' = 'paid' and i.retired_at is null and i.erased_at is null then
      -- The server calculates this from verified capture using cancelDeadlines.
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

-- 7. A buyer who deletes their account, or whose account is removed after long disuse, may have paid for a gift whose code was
-- never downloaded. Nobody has that code and nobody can ask for one again, so the gift is cancelled and refunded. The notices
-- job sends the refund and needs no account for it. A code already downloaded still works (Astra Q07 J01-8).
create or replace function kws_release_orphaned_gift() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  update kws_gifts g set refund_requested_at = clock_timestamp(), refund_until = greatest(g.refund_until, clock_timestamp() + interval '1 second')
    where g.intent_id = new.id and g.code_hash is null and g.redeemed_at is null and g.refund_requested_at is null
      and new.paid_at is not null and new.payment_id is not null and not new.refunded
      and not exists(select from kws_refund_holds h where h.payment_id = new.payment_id
        and (h.closed_at is null or h.amount_pence >= new.amount_pence));
  -- An earlier file is no use to anyone now.
  delete from kws_gift_copies c where c.intent_id = new.id;
  return new;
end $$;

-- 8. A gift bought with a test card gives no access once this database has taken a real payment. The live site has a database of
-- its own (docs/launch/SUBSCRIPTIONS.md), so this only matters if the two are ever mixed (Astra Q07 J01-7).
create function kws_gift_counts(gift uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists(select 1 from billing_intents i where i.id = gift and (starts_with(i.session_id, 'cs_live_')
    or not exists(select 1 from billing_intents l where starts_with(l.session_id, 'cs_live_') and l.paid_at is not null)))
$$;

-- As in kw_founding_families.sql, with that rule. The erasure dates still count every gift, so nobody is deleted early.
create or replace function kws_access_window(adult uuid) returns table(access_starts timestamptz, access_ends timestamptz, via_gift boolean, subscription_ends timestamptz)
language sql stable set search_path = public, pg_temp set timezone = 'UTC' as $$
  with subscription as (select * from kws_subscription_window(adult))
  select w.*, (select s.access_ends from subscription s) from (
    select s.*, false from subscription s
    union all
    select g.redeemed_at, g.redeemed_at + interval '365 days', true
    from kws_gifts g
    where g.recipient_id = adult and g.redeemed_at + interval '365 days' > now() and kws_gift_counts(g.intent_id)
    union all
    select f.redeemed_at, f.ends_at, true
    from kw_founding_grants f
    where f.recipient_id = adult and f.revoked_at is null and f.ends_at > now()
  ) w order by (w.access_starts <= now() and w.access_ends > now()) desc, w.access_ends desc limit 1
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
    union all
    select l.starts, l.ends from kws_legacy_cover(co.user_id) l
    union all
    select g.redeemed_at, g.redeemed_at + interval '365 days'
    from kws_gifts g where g.recipient_id = co.user_id and kws_gift_counts(g.intent_id)
    union all
    select f.redeemed_at, least(f.ends_at, f.revoked_at)
    from kw_founding_grants f where f.recipient_id = co.user_id) w on true
  where w.starts <= at
$$;

revoke all on function kws_gift_confirmation_downloaded(uuid,uuid,text,timestamptz,timestamptz,text),
  kws_gift_confirmation_saved(uuid,uuid,text,date), kws_issue_gift(uuid,uuid,text,text,boolean,integer),
  kws_refund_gift(uuid,uuid,text,timestamptz), kws_cancel_gift_by_notice(uuid,timestamptz,text,text), kws_gift_counts(uuid), kws_gifts_for(uuid,text), kwn_due_gift_confirmations(timestamptz,text),
  kws_gift_refund_work(timestamptz,text), kwn_due_acks(timestamptz,text,text)
  from public, anon, authenticated;
grant execute on function kws_gift_confirmation_downloaded(uuid,uuid,text,timestamptz,timestamptz,text),
  kws_gift_confirmation_saved(uuid,uuid,text,date), kws_issue_gift(uuid,uuid,text,text,boolean,integer),
  kws_refund_gift(uuid,uuid,text,timestamptz), kws_cancel_gift_by_notice(uuid,timestamptz,text,text), kws_gift_counts(uuid), kws_gifts_for(uuid,text), kwn_due_gift_confirmations(timestamptz,text),
  kws_gift_refund_work(timestamptz,text), kwn_due_acks(timestamptz,text,text)
  to service_role;
commit;
