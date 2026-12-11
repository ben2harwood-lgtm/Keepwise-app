-- KW-S2 (Astra, PR 78): the buyer's express request to start the membership straight away, inside the 14-day
-- cancellation period (Consumer Contracts Regulations 2013 reg 36). Checkout refuses to continue without the tick,
-- and records it here against the checkout before Stripe is reached, so every payment has its request on file.
-- Holds no personal data: the checkout, when, and which wording was shown (lib/checkout.ts START_NOW_WORDING_VERSION).
-- Kept with the checkout's payment record (an erased account's checkout keeps it, detached). Apply after
-- kws_subscriptions.sql. Rollback: drop function kws_note_start_now(uuid, text); drop table kws_start_requests.
begin;

create table kws_start_requests (
  intent_id uuid primary key references billing_intents(id) on delete cascade,
  requested_at timestamptz not null default now(),
  wording text not null check (wording ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
);
alter table kws_start_requests enable row level security;
revoke all on table kws_start_requests from public, anon, authenticated;
grant select on table kws_start_requests to service_role;

-- A checkout reused after a fresh tick keeps the latest request (the one made just before that payment step).
create function kws_note_start_now(intent uuid, wording text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists(select 1 from billing_intents i where i.id = intent and i.erased_at is null and not i.refunded) then
    raise exception 'checkout_unavailable';
  end if;
  insert into kws_start_requests(intent_id, requested_at, wording) values (intent, now(), wording)
    on conflict (intent_id) do update set requested_at = excluded.requested_at, wording = excluded.wording;
  return jsonb_build_object('noted', true);
end $$;
revoke all on function kws_note_start_now(uuid, text) from public, anon, authenticated;
grant execute on function kws_note_start_now(uuid, text) to service_role;

commit;
