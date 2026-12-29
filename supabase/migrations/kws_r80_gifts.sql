-- Faults in gifts found by the outside check of 29 December 2026 (Astra roll-80 Q05). Apply after kwsync_set_recovery.sql,
-- together with the gift page. Both functions keep their arguments and grants.
-- Rollback: put both back from kws_gift_fixes.sql and take back the update grant.
begin;

-- 1. As in kws_gift_fixes.sql, with two changes. A second try the same evening can finish after midnight, so its later deadline
-- wins (J01-1). And our 14 days after the file hold for a gift of any age, not only in its first year (J01-2).
grant update on kws_gift_copies to service_role;
create or replace function kws_gift_confirmation_downloaded(buyer uuid, intent uuid, mode text,
  saved_at timestamptz, release_at timestamptz, receipt text) returns jsonb
language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents; g kws_gifts; saved_day date; kept text; kept_until timestamptz;
begin
  select * into strict i from billing_intents where id = intent and user_id = buyer and tier = 'gift'
    and starts_with(session_id, 'cs_' || mode || '_') and paid_at is not null and retired_at is null for update;
  select * into strict g from kws_gifts where intent_id = intent for update;
  if g.confirmed_at is null and not i.refunded and g.refund_requested_at is null and g.redeemed_at is null then
    saved_day := (saved_at at time zone 'Europe/London')::date;
    -- The same copy again on the same day. One asked for so late that it may arrive after midnight has a later deadline, so it
    -- takes the first one's place: a buyer never loses a day, and two files for one day never both count.
    select c.copy, c.release_at into kept, kept_until from kws_gift_copies c where c.intent_id = intent and c.day = saved_day;
    if kept is null or kept_until < release_at then
      if saved_at is null or saved_at < i.paid_at or saved_at > clock_timestamp()
         or release_at is null or not isfinite(release_at) or release_at < g.payment_until
         or release_at < ((saved_day + 15)::timestamp at time zone 'Europe/London')
         or nullif(trim(receipt), '') is null then raise exception 'gift_unavailable'; end if;
      insert into kws_gift_copies (intent_id, day, saved_at, release_at, copy) values (intent, saved_day, saved_at, release_at, receipt)
        on conflict on constraint kws_gift_copies_pkey do update set saved_at = excluded.saved_at, release_at = excluded.release_at, copy = excluded.copy;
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

-- 2. As in kws_gift_fixes.sql, but a request the server took in time is never thrown away for being slow to process (J01-4).
-- The server gives the time, never the browser.
create or replace function kws_refund_gift(buyer uuid, intent uuid, mode text, asked_at timestamptz default null) returns jsonb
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
  if t > clock_timestamp() + interval '1 minute' then raise exception 'gift_unavailable'; end if;
  update kws_gifts set code_hash = null, refund_requested_at = coalesce(refund_requested_at, t)
    where intent_id = intent and redeemed_at is null and i.paid_at <= t
      and (refund_requested_at is not null or t < refund_until) returning refund_requested_at into asked;
  if not found then raise exception 'gift_unavailable'; end if;
  insert into notice_acknowledgements(key, user_id, action, ends_at, past_due, amount_pence, channel, notified_at)
    values ('gift:' || i.id::text, buyer, 'refund', asked, false, i.amount_pence, 'account', asked)
    on conflict (key) do nothing;
  return jsonb_build_object('payment', i.payment_id, 'amount', i.amount_pence);
end $$;

commit;
