-- KW-A8D additive migration: membership renewal as a one-off repeat payment. Apply after kwa8b_billing_mode.sql.
-- The access period is an app setting (MEMBERSHIP_ACCESS_DAYS, lib/membership.ts); the database holds no end date
-- and still never renews anything by itself. Existing rows, events and functions' results for paid and refunded
-- records are unchanged.
-- 1. Fixes the KW-A8C renewal dead end: an abandoned (expired, unpaid) renewal checkout can be retired after the same
--    read-only provider proof as a first purchase, and a retired renewal is never handed back again.
-- 2. Adds kwa8d_create_renewal, used only while the access period is set, so a parent can renew before the end.
begin;

-- At most one actionable unpaid renewal per adult. User-row locks already serialise allocation; this is the backstop.
create unique index billing_one_open_renewal on billing_intents(user_id)
  where tier = 'stay-current' and paid_at is null and retired_at is null and not refunded;

-- Same checks as KW-A8B for a first purchase. A renewal may also be retired; it needs no "no purchase" rule because
-- a renewal always follows a paid base purchase.
create or replace function kwa8b_retire_intent(intent uuid, provider_session text) returns void
language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents;
begin
  perform 1 from users where id = (select user_id from billing_intents where id = intent) for update;
  select * into strict i from billing_intents where id = intent for update;
  if i.tier not in ('system','stay-current') or i.session_id is null or provider_session is null or i.session_id <> provider_session
    or i.paid_at is not null or i.payment_id is not null or i.refunded
    or not exists(select 1 from users where id = i.user_id and auth_subject = i.auth_subject)
    or (i.tier = 'system' and exists(select 1 from purchases where user_id = i.user_id and tier = 'system')) then
    raise exception 'intent_recovery_required';
  end if;
  update billing_intents set retired_at = coalesce(retired_at, now()) where id = intent;
end $$;

-- KW-A8B's function with one change in the renewal branch: a retired renewal is skipped, and the outstanding one is
-- returned with its original terms for provider reconciliation (as for a first purchase), never re-priced.
create or replace function kw005_create_intent(subject uuid, package text, provider_price text, amount integer) returns billing_intents
language plpgsql set search_path = public, pg_temp as $$
declare u users; i billing_intents; starts timestamptz;
begin
  select * into strict u from users where auth_subject = subject for update;
  if provider_price is null or provider_price !~ '^price_[A-Za-z0-9]+$' then raise exception 'invalid_price'; end if;
  if package not in ('system','stay-current') then raise exception 'invalid_package'; end if;
  if amount is null or amount < 100 or amount > 100000 then raise exception 'invalid_amount'; end if;
  if package = 'system' then
    if exists(select 1 from purchases where user_id = u.id and tier = 'system' and status = 'paid') then
      raise exception 'already_paid';
    end if;
    if exists(select 1 from billing_intents where user_id = u.id and tier = 'system' and refunded) then
      raise exception 'intent_recovery_required';
    end if;
    select * into i from billing_intents where user_id = u.id and tier = 'system' and retired_at is null;
    if found then
      return i;
    end if;
    starts := now();
  else
    if not exists(select 1 from purchases where user_id = u.id and tier = 'system' and status = 'paid') then
      raise exception 'base_required';
    end if;
    select * into i from billing_intents where user_id = u.id and tier = package
      and paid_at is null and not refunded and retired_at is null order by period_start desc limit 1;
    if found then
      return i;
    end if;
    if exists(select 1 from purchases where user_id=u.id and tier='system'
      and status='paid' and updates_until >= (now() at time zone 'UTC')::date)
      or exists(select 1 from subscriptions where user_id=u.id and status='active'
        and current_period_end > now()) then raise exception 'renewal_not_due'; end if;
    starts := now();
  end if;
  insert into billing_intents(user_id,auth_subject,tier,price_id,amount_pence,period_start,period_end)
    values(u.id,subject,package,provider_price,amount,starts,starts+interval '1 year') returning * into i;
  return i;
end $$;

-- Used by the app only while MEMBERSHIP_ACCESS_DAYS is set. The app decides whether renewal is open (ended or within
-- 30 days of the end); the database enforces who may renew and that a retry never allocates a second payment.
-- period_start/period_end on a renewal row are bookkeeping only; access is worked out from paid_at (lib/membership.ts).
create function kwa8d_create_renewal(subject uuid, provider_price text, amount integer, context_digest text)
returns billing_intents language plpgsql set search_path = public, pg_temp as $$
declare u users; i billing_intents; starts timestamptz;
begin
  if context_digest is not null and context_digest !~ '^[a-f0-9]{64}$' then raise exception 'invalid_context'; end if;
  select * into strict u from users where auth_subject = subject for update;
  if provider_price is null or provider_price !~ '^price_[A-Za-z0-9]+$' then raise exception 'invalid_price'; end if;
  if amount is null or amount < 100 or amount > 100000 then raise exception 'invalid_amount'; end if;
  -- A refunded membership stays closed: it cannot be renewed or bought again here.
  if exists(select 1 from billing_intents where user_id = u.id and tier = 'system' and refunded)
    or exists(select 1 from purchases where user_id = u.id and tier = 'system' and status = 'refunded') then
    raise exception 'refunded';
  end if;
  if not exists(select 1 from purchases where user_id = u.id and tier = 'system' and status = 'paid') then
    raise exception 'base_required';
  end if;
  select * into i from billing_intents where user_id = u.id and tier = 'stay-current'
    and paid_at is null and not refunded and retired_at is null order by created_at desc limit 1;
  if found then
    return i;
  end if;
  starts := now();
  insert into billing_intents(user_id,auth_subject,tier,price_id,amount_pence,period_start,period_end,provider_context)
    values(u.id,subject,'stay-current',provider_price,amount,starts,starts+interval '1 year',context_digest) returning * into i;
  return i;
end $$;

-- CREATE OR REPLACE retains existing ACLs; state them explicitly for hosted audit.
revoke all on function kwa8b_retire_intent(uuid,text),kw005_create_intent(uuid,text,text,integer),
  kwa8d_create_renewal(uuid,text,integer,text) from public,anon,authenticated;
grant execute on function kwa8b_retire_intent(uuid,text),kw005_create_intent(uuid,text,text,integer),
  kwa8d_create_renewal(uuid,text,integer,text) to service_role;
commit;
