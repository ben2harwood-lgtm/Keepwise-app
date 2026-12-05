-- KW-A8B additive migration. Existing event reconciliation and financial rows remain intact.
begin;
alter table billing_intents add column retired_at timestamptz;
-- Opaque request identity; SQL does not interpret payment modes. Legacy rows stay unknown.
alter table billing_intents add column provider_context text check (provider_context ~ '^[a-f0-9]{64}$');
-- Retired opportunities remain addressable forever. Only one actionable base per adult.
drop index billing_one_system;
create unique index billing_one_system on billing_intents(user_id) where tier = 'system' and retired_at is null;

create or replace function kw005_bind_session(intent uuid, provider_session text) returns void
language plpgsql set search_path = public, pg_temp as $$
begin
  if provider_session is null or provider_session !~ '^cs_(test|live)_[A-Za-z0-9_]{1,120}$' then raise exception 'invalid_session'; end if;
  update billing_intents set session_id = provider_session where id = intent
    and (session_id is null or session_id = provider_session);
  if not found then raise exception 'session_conflict'; end if;
end $$;

-- Service adapter must first freshly verify expired + unpaid, with no payment intent
-- or a canceled payment intent with zero received. Null local session alone never qualifies.
-- Lock order matches kw005_apply_event and kw005_create_intent.
create function kwa8b_retire_intent(intent uuid, provider_session text) returns void
language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents;
begin
  perform 1 from users where id = (select user_id from billing_intents where id = intent) for update;
  select * into strict i from billing_intents where id = intent for update;
  if i.tier <> 'system' or i.session_id is null or provider_session is null or i.session_id <> provider_session
    or i.paid_at is not null or i.payment_id is not null or i.refunded
    or not exists(select 1 from users where id = i.user_id and auth_subject = i.auth_subject)
    or exists(select 1 from purchases where user_id = i.user_id and tier = 'system') then
    raise exception 'intent_recovery_required';
  end if;
  update billing_intents set retired_at = coalesce(retired_at, now()) where id = intent;
end $$;
revoke all on function kwa8b_retire_intent(uuid,text) from public,anon,authenticated;
grant execute on function kwa8b_retire_intent(uuid,text) to service_role;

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
      -- Return the original terms for provider reconciliation; never re-price this row.
      return i;
    end if;
    starts := now();
  else
    if not exists(select 1 from purchases where user_id = u.id and tier = 'system' and status = 'paid') then
      raise exception 'base_required';
    end if;
    select * into i from billing_intents where user_id = u.id and tier = package
      and paid_at is null and not refunded order by period_start desc limit 1;
    if found then
      if i.price_id <> provider_price or i.amount_pence <> amount or i.refunded then raise exception 'intent_recovery_required'; end if;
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
-- Serialize allocation and attach context only to a newly allocated intent, BEFORE any
-- external create. Never infer the request context of a legacy unbound opportunity.
create function kwa8b_create_intent(subject uuid, package text, provider_price text, amount integer, context_digest text)
returns billing_intents language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents; existing uuid[];
begin
  if context_digest is null or context_digest !~ '^[a-f0-9]{64}$' then raise exception 'invalid_context'; end if;
  perform 1 from users where auth_subject = subject for update;
  select array_agg(id) into existing from billing_intents where user_id = (select id from users where auth_subject = subject);
  i := kw005_create_intent(subject, package, provider_price, amount);
  if not (i.id = any(coalesce(existing, array[]::uuid[]))) then
    update billing_intents set provider_context = context_digest where id = i.id returning * into i;
  end if;
  return i;
end $$;
revoke all on function kwa8b_create_intent(uuid,text,text,integer,text) from public,anon,authenticated;
grant execute on function kwa8b_create_intent(uuid,text,text,integer,text) to service_role;

-- CREATE OR REPLACE retains existing ACLs; state them explicitly for hosted audit.
revoke all on function kw005_create_intent(uuid,text,text,integer),kw005_bind_session(uuid,text) from public,anon,authenticated;
grant execute on function kw005_create_intent(uuid,text,text,integer),kw005_bind_session(uuid,text) to service_role;
commit;
