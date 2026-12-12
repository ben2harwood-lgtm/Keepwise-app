-- KW-S2 (Astra, PR 78): the buyer's express request to start the membership straight away, inside the 14-day
-- cancellation period (Consumer Contracts Regulations 2013 reg 36). Checkout refuses to continue without the tick,
-- and records it here against the checkout before Stripe is reached, so every payment has its request on file.
-- Holds no personal data: the checkout, when, and which wording was shown (lib/checkout.ts START_NOW_WORDING_VERSION).
-- Kept with the checkout's payment record (an erased account's checkout keeps it, detached). Apply after
-- kws_subscriptions.sql. Rollback: drop function kws_note_cancel_info(text, timestamptz); alter table billing_payments drop
-- column cancel_info_at; drop function kws_note_start_now(uuid, text); drop table kws_start_requests.
begin;

-- One row per tick, never changed: a later retry (even after payment) adds a row and never overwrites the request
-- made before the payment.
create table kws_start_requests (
  id bigint generated always as identity primary key,
  intent_id uuid not null references billing_intents(id) on delete cascade,
  requested_at timestamptz not null default clock_timestamp(),
  wording text not null check (wording ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}(\.[0-9]+)?$')
);
create index kws_start_requests_intent on kws_start_requests(intent_id, requested_at);
alter table kws_start_requests enable row level security;
revoke all on table kws_start_requests from public, anon, authenticated;
grant select on table kws_start_requests to service_role;

create function kws_note_start_now(intent uuid, wording text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists(select 1 from billing_intents i where i.id = intent and i.erased_at is null and not i.refunded) then
    raise exception 'checkout_unavailable';
  end if;
  insert into kws_start_requests(intent_id, wording) values (intent, wording);
  return jsonb_build_object('noted', true);
end $$;
revoke all on function kws_note_start_now(uuid, text) from public, anon, authenticated;
grant execute on function kws_note_start_now(uuid, text) to service_role;

-- When each payment's cancellation information reached the buyer on a durable medium: the purchase confirmation
-- for a first payment, the post-renewal notice for a renewal (lib/notices calls kws_note_cancel_info once sent).
-- Until it is set, the account offers the refund for longer, as the law requires (lib/billing/subscription.ts
-- cancelEnds: up to 12 months). The first time sent is kept.
alter table billing_payments add column cancel_info_at timestamptz;
create function kws_note_cancel_info(invoice text, sent_at timestamptz) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if sent_at is null or sent_at > clock_timestamp() then raise exception 'invalid'; end if;
  update billing_payments set cancel_info_at = coalesce(cancel_info_at, sent_at) where invoice_id = invoice;
  if not found then raise exception 'unknown_payment'; end if;
  return jsonb_build_object('noted', true);
end $$;
revoke all on function kws_note_cancel_info(text, timestamptz) from public, anon, authenticated;
grant execute on function kws_note_cancel_info(text, timestamptz) to service_role;

commit;
