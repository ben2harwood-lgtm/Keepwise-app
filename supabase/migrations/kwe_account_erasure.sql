-- KW-ERASE. Apply after kwa8d_membership_renewal.sql. No provider calls in SQL.
begin;
alter table billing_intents alter column user_id drop not null;
alter table billing_intents alter column auth_subject drop not null;
alter table billing_intents drop constraint billing_intents_user_id_fkey;
alter table billing_intents add constraint billing_intents_user_id_fkey
  foreign key (user_id) references users(id) on delete restrict;
alter table billing_intents add column erased_at timestamptz;
alter table billing_intents add constraint billing_erased_identity check (
  (erased_at is null and user_id is not null and auth_subject is not null) or
  (erased_at is not null and user_id is null and auth_subject is null and provider_context is null));

-- Temporary provider-deletion work, separate from retained payment records. Only a
-- opaque server-issued receipt's SHA-256 is stored. Completion removes the provider subject.
-- A completed receipt contains no account identifier and permits harmless POST retries.
create table kwe_erasure_jobs (
  receipt_hash text primary key check (receipt_hash ~ '^[a-f0-9]{64}$'),
  subject uuid unique,
  created_at timestamptz not null default now()
);
alter table kwe_erasure_jobs enable row level security;
revoke all on kwe_erasure_jobs from public,anon,authenticated;
grant select,insert,update,delete on kwe_erasure_jobs to service_role;

-- A provider outage must not allow a fresh sign-in to recreate the erased account.
create function kwe_block_pending_identity() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if exists(select 1 from kwe_erasure_jobs where subject=new.auth_subject) then
    raise exception 'erasure_pending';
  end if;
  return new;
end $$;
create trigger kwe_pending_identity before insert or update of auth_subject on users
  for each row execute function kwe_block_pending_identity();

create function kwe_erase_account(subject uuid, receipt_hash text, terminal_proofs jsonb default '[]'::jsonb) returns void
language plpgsql set search_path = public, pg_temp as $$
#variable_conflict use_variable
declare u users; i billing_intents; proof_session text;
begin
  if subject is null or receipt_hash is null or receipt_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'invalid_erasure';
  end if;
  -- Matches allocation, retirement and event processing lock order.
  select * into u from users where auth_subject=subject for update;
  if not found then
    if exists(select 1 from kwe_erasure_jobs j where j.receipt_hash=kwe_erase_account.receipt_hash) then return; end if;
    raise exception 'erasure_unavailable';
  end if;
  -- The server supplies fresh read-only provider proofs, never browser values.
  -- Recheck every outstanding intent under the user lock, including any allocated
  -- during provider verification. Retirement rolls back too if any intent holds.
  for i in select * from billing_intents where user_id=u.id
    and paid_at is null and not refunded and retired_at is null for update loop
    select p->>'provider_session' into proof_session from jsonb_array_elements(terminal_proofs) p
      where p->>'intent'=i.id::text;
    if i.session_id is null or proof_session is null or proof_session <> i.session_id then
      raise exception 'payment_in_progress';
    end if;
    begin
      perform kwa8b_retire_intent(i.id,proof_session);
    exception when others then
      raise exception 'payment_in_progress';
    end;
  end loop;
  insert into kwe_erasure_jobs(receipt_hash,subject) values(receipt_hash,subject);
  update billing_intents set user_id=null,auth_subject=null,provider_context=null,erased_at=now()
    where user_id=u.id;
  -- Legacy purchases may predate intents; retain only their financial columns too.
  update purchases set user_id=null where user_id=u.id;
  delete from subscriptions where user_id=u.id or billing_user_id=u.id;
  delete from events where user_id=u.id;
  delete from users where id=u.id;
end $$;
alter table purchases alter column user_id drop not null;
alter table purchases drop constraint purchases_user_id_fkey;
alter table purchases add constraint purchases_user_id_fkey foreign key(user_id) references users(id) on delete restrict;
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

revoke all on function kwe_erase_account(uuid,text,jsonb),kwe_block_pending_identity()
  from public,anon,authenticated;
grant execute on function kwe_erase_account(uuid,text,jsonb) to service_role;
-- Reconciled with kwa8e (fresh hosted projects grant no table privileges by default): the erasure
-- function runs as service_role, so it needs exactly the deletes it performs.
grant delete on public.users, public.subscriptions to service_role;
grant select, delete on public.events to service_role;
commit;
