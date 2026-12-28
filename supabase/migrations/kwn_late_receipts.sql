-- KeepWise notices: one way to finish a send, and a late receipt is kept (R69 J01-6 and J01-7).
-- Apply after kwn_claim_token.sql. Pause the notices timer and let any run finish first, then deploy the notices code that
-- reads kwn_finish's answer. Older code that calls the four-argument kwn_finish is refused from here on: its send stays
-- claimed and is tried again after the lease.
-- Rollback: drop function kwn_finish(uuid,text,text,timestamptz,timestamptz), kwn_late_receipts(timestamptz); drop table
--   notice_late_receipts; then apply again kwn_finish from kwn_cancellation_dates.sql with its grants, and kwn_claim_token.sql.
begin;

-- An email the provider accepted after another run had taken its send over. Kept apart from notice_deliveries, so the newer
-- claim and its outcome stay as they are. Support can look the id up with the provider. No personal data: ids and a time only.
-- Kept for 30 days (kwn_late_receipts, below), and never longer than the send it belongs to.
create table notice_late_receipts (
  provider_id text primary key check (provider_id ~ '^[A-Za-z0-9_-]{1,120}$'),
  send_id uuid not null references notice_sends(id) on delete cascade,
  accepted_at timestamptz not null
);
create index notice_late_receipts_send on notice_late_receipts(send_id);
alter table notice_late_receipts enable row level security;
revoke all on notice_late_receipts from public, anon, authenticated;
grant select, insert, delete on notice_late_receipts to service_role;

-- The four-argument form finished whichever claim was newest, so it goes, and its body moves in here. `claimed` is the time
-- the caller gave kwn_claim, which names one claim. True when this claim's outcome is recorded. False when the claim has
-- moved on: nothing about the send changes, and only a receipt is kept. It must not raise, or the receipt would be undone.
drop function kwn_finish(uuid,text,text,timestamptz,timestamptz);
drop function kwn_finish(uuid,text,text,timestamptz);
create function kwn_finish(send uuid, outcome text, provider text, at timestamptz, claimed timestamptz) returns boolean
language plpgsql set search_path = public, pg_temp as $$
declare basis timestamptz; waiting record;
begin
  if outcome not in ('sent','failed','unknown') then raise exception 'outcome'; end if;
  -- One at a time with this email's delivery events (kwn_delivery_event, kwn_cancellation_dates.sql). An event is then
  -- either waiting and read below, or comes after and finds the send recorded (Astra Q11 J01-7).
  perform pg_advisory_xact_lock(hashtextextended('kwn:' || provider, 0));
  update notice_sends set state = outcome,
    sent_at = case when outcome = 'sent' then at end, provider_id = case when outcome = 'sent' then provider end,
    ambiguous = ambiguous or outcome = 'unknown'
  where id = send and state = 'claimed' and claimed_at = claimed returning coalesce(basis_at, at) into basis;
  if not found then
    -- This claim's own receipt told twice, because the first answer was lost: it is recorded.
    if outcome = 'sent' and exists (select 1 from notice_sends n where n.id = send and n.state = 'sent' and n.claimed_at = claimed
        and n.provider_id = provider) then return true; end if;
    -- The newer try may have had the same receipt: the provider answers a repeated key with the first email's id.
    if outcome = 'sent' then
      insert into notice_late_receipts (provider_id, send_id, accepted_at) select provider, n.id, at from notice_sends n
        where n.id = send and not exists (select 1 from notice_deliveries d where d.provider_id = provider)
        on conflict (provider_id) do nothing;
    end if;
    return false;
  end if;
  -- Accepted by the provider only: delivery (and with it cancel_info_at) comes from kwn_delivery_event.
  if outcome = 'sent' then
    insert into notice_deliveries (provider_id, send_id, accepted_at, basis_at) values (provider, send, at, basis) on conflict (provider_id) do nothing;
    delete from notice_late_receipts where provider_id = provider;
    -- Events that arrived first: delivered before bounced, as the provider sends them.
    -- Only the rows taken here are dropped.
    for waiting in with taken as (delete from notice_events_waiting w where w.provider_id = provider returning w.event, w.at)
        select t.event, t.at from taken t order by (t.event = 'bounced') loop
      perform kwn_delivery_event(provider, waiting.event, waiting.at);
    end loop;
  end if;
  return true;
end $$;

-- The daily run: clears receipts after 30 days, then lists those whose notice isn't known to have arrived.
create function kwn_late_receipts(at timestamptz) returns table (kind text, key text, provider_id text, accepted_at timestamptz)
language plpgsql set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  delete from notice_late_receipts r where r.accepted_at <= at - interval '30 days';
  return query select n.kind, n.key, r.provider_id, r.accepted_at from notice_late_receipts r join notice_sends n on n.id = r.send_id
    where n.delivered_at is null order by r.accepted_at limit 200;
end $$;

revoke all on function kwn_finish(uuid,text,text,timestamptz,timestamptz), kwn_late_receipts(timestamptz) from public, anon, authenticated;
grant execute on function kwn_finish(uuid,text,text,timestamptz,timestamptz), kwn_late_receipts(timestamptz) to service_role;
commit;
