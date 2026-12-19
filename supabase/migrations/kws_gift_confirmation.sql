-- After kws_plus_upgrade.sql. Keep one exclusive boundary for all four PR 87
-- operations (issue, replace, redeem and refund), including previously issued codes.
begin;
alter table kws_gifts
  add column payment_until timestamptz,
  add column confirmed_at timestamptz,
  add column confirmation text,
  add constraint gift_copy_pair check ((confirmed_at is null) = (confirmation is null));

-- An unconfirmed gift stays refundable and cannot be used. The original capture
-- deadline is a floor, never evidence of delivery. Preserve spent and cancelled rows.
-- A gift whose buyer has already erased their account (no user on the intent) can never
-- receive a confirmation, so it keeps its original deadline instead of waiting forever.
update kws_gifts g set payment_until = refund_until,
  refund_until = case when redeemed_at is null and refund_requested_at is null
    and exists (select 1 from billing_intents i where i.id = g.intent_id and i.user_id is not null)
    then 'infinity'::timestamptz else refund_until end;
alter table kws_gifts alter column payment_until set not null;

create function kws_hold_gift() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  new.payment_until := new.refund_until;
  new.refund_until := 'infinity';
  return new;
end $$;
revoke all on function kws_hold_gift() from public, anon, authenticated;
create trigger kws_hold_gift before insert on kws_gifts for each row execute function kws_hold_gift();

-- If the buyer later erases their account, an unconfirmed gift can no longer be confirmed.
-- Return it to its original deadline (never earlier than now) so the recipient can still use it.
create function kws_release_orphaned_gift() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  update kws_gifts set refund_until = greatest(payment_until, clock_timestamp())
    where intent_id = new.id and confirmed_at is null and redeemed_at is null
      and refund_requested_at is null and refund_until = 'infinity';
  return new;
end $$;
revoke all on function kws_release_orphaned_gift() from public, anon, authenticated;
create trigger kws_release_orphaned_gift after update of user_id on billing_intents
  for each row when (old.user_id is not null and new.user_id is null and new.tier = 'gift')
  execute function kws_release_orphaned_gift();

-- Expose no speculative release date while the copy is missing.
create or replace function kws_gifts_for(buyer uuid, mode text)
returns table(intent uuid, paid_at timestamptz, amount_pence integer, issued boolean, redeemed boolean,
  refunded boolean, pending boolean, refundable boolean, refund_until timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select i.id, i.paid_at, i.amount_pence, g.code_hash is not null, g.redeemed_at is not null, i.refunded,
    g.refund_requested_at is not null and not i.refunded,
    not i.refunded and g.redeemed_at is null and now() < g.refund_until, nullif(g.refund_until, 'infinity')
  from billing_intents i join kws_gifts g on g.intent_id = i.id
  where i.user_id = buyer and i.tier = 'gift' and starts_with(i.session_id, 'cs_' || mode || '_')
  order by i.paid_at desc
$$;

-- Server-rendered plain text and UK deadlines only. Serialize with refund and
-- redemption on the same intent. Retries return the original copy and dates.
create function kws_save_gift_confirmation(buyer uuid, intent uuid, mode text,
  saved_at timestamptz, release_at timestamptz, receipt text) returns jsonb
language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents; g kws_gifts; paid_day date; saved_day date;
begin
  select * into strict i from billing_intents where id = intent and user_id = buyer and tier = 'gift'
    and starts_with(session_id, 'cs_' || mode || '_') and paid_at is not null and retired_at is null for update;
  select * into strict g from kws_gifts where intent_id = intent for update;
  if g.confirmed_at is null and not i.refunded and g.refund_requested_at is null and g.redeemed_at is null then
    -- Check the receipt-based minimum independently during the correction
    -- period. The app calculates the longer UK working-day promise and cutoff.
    paid_day := (i.paid_at at time zone 'Europe/London')::date;
    saved_day := (saved_at at time zone 'Europe/London')::date;
    if saved_at is null or saved_at < i.paid_at or saved_at > clock_timestamp()
       or release_at is null or not isfinite(release_at) or release_at < g.payment_until
       or (saved_day <= (paid_day + interval '1 year')::date
           and release_at < ((saved_day + 15)::timestamp at time zone 'Europe/London'))
       or nullif(trim(receipt), '') is null then raise exception 'gift_unavailable'; end if;
    update kws_gifts set confirmed_at = saved_at, refund_until = greatest(saved_at, release_at), confirmation = receipt
      where intent_id = intent returning * into g;
  elsif g.confirmed_at is null and g.redeemed_at is not null and saved_at is not null
        and saved_at >= i.paid_at and saved_at <= clock_timestamp() and nullif(trim(receipt), '') is not null then
    -- A gift redeemed before this migration has no saved copy. Record the purchase copy only;
    -- redemption and every deadline stay exactly as they were.
    update kws_gifts set confirmed_at = saved_at, confirmation = receipt
      where intent_id = intent returning * into g;
  end if;
  return jsonb_build_object('copy', g.confirmation, 'cancelled_at', g.refund_requested_at, 'refunded', i.refunded);
end $$;
revoke all on function kws_save_gift_confirmation(uuid,uuid,text,timestamptz,timestamptz,text)
  from public, anon, authenticated;
grant execute on function kws_save_gift_confirmation(uuid,uuid,text,timestamptz,timestamptz,text) to service_role;
commit;
