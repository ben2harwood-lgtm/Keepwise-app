-- KW-A8: the price lives in one place, lib/pricing.ts. Apply after kw005_billing_events.sql.
-- kw005 fixed the amounts inside the database (4900/2900), so a price change needed a database change
-- and the July numbers no longer matched the app. From here the app passes the amount when it creates
-- an intent (lib/checkout.ts). The database keeps only a sanity bound. Every later event is still
-- compared with the amount stored on the intent row (kw005_apply_event, unchanged).
begin;

-- Replace the fixed-amount rule with a sanity bound: a whole number of pence from 100 to 100000.
do $$ declare rule text;
begin
  select conname into strict rule from pg_constraint
    where conrelid = 'billing_intents'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%4900%';
  execute format('alter table billing_intents drop constraint %I', rule);
end $$;
alter table billing_intents add constraint billing_intents_amount_bound
  check (amount_pence between 100 and 100000);

-- Same function as kw005 with one more argument, the amount. The three-argument version goes, so
-- nothing can create an intent at the old fixed amounts.
drop function kw005_create_intent(uuid, text, text);
create function kw005_create_intent(subject uuid, package text, provider_price text, amount integer) returns billing_intents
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
    select * into i from billing_intents where user_id = u.id and tier = 'system';
    if found then
      -- An intent made at another price is never reused or re-priced without a deliberate step.
      if i.price_id <> provider_price or i.amount_pence <> amount or i.refunded then raise exception 'intent_recovery_required'; end if;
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
revoke all on function kw005_create_intent(uuid,text,text,integer) from public,anon,authenticated;
grant execute on function kw005_create_intent(uuid,text,text,integer) to service_role;
commit;
