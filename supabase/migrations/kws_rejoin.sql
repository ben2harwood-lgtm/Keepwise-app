-- An adult whose membership is over can buy again with the same account. Apply after kws_renewal_grace.sql.
-- Until now the first paid checkout stayed the only one an account could ever have. Every payment, receipt and
-- subscription stays as it was: closed_at only says that this checkout no longer stands in the way of a new one.
-- A refunded membership still can't be bought again here (kw005_create_intent, unchanged).
-- Rollback: once anyone has bought again they have two paid checkouts, so billing_one_system can't go back to its old
-- form. Stop new purchases by making kws_can_rejoin return false, and leave the rest in place.
begin;

alter table billing_intents add column closed_at timestamptz,
  add constraint billing_intents_closed check (closed_at is null or (tier = 'system' and paid_at is not null));
drop index billing_one_system;
create unique index billing_one_system on billing_intents(user_id)
  where tier = 'system' and retired_at is null and closed_at is null;

-- The membership this checkout paid for is over: Stripe has cancelled it for good and its end has passed. A failed,
-- paused or unpaid subscription can still take money, so it is never over here. Nor is one with a refund, one with a
-- refund asked for and not yet recorded, or one whose cancellation is unfinished (an overdue invoice may still be open).
create function kws_membership_over(intent uuid) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select exists(select 1 from billing_intents i join billing_subscriptions s on s.intent_id = i.id and s.user_id = i.user_id
    where i.id = intent and i.tier = 'system' and i.paid_at is not null and not i.refunded and i.erased_at is null
      and s.status = 'canceled' and s.ended_at <= now()
      and not exists(select 1 from billing_payments p where p.subscription_id = s.id and p.refunded)
      and not exists(select 1 from notice_acknowledgements a where a.subscription_id = s.id and a.resumed_at is null
        and (a.action = 'refund' or a.completed_at is null)))
$$;

-- True when the adult has had a membership, it is over, and nothing else is running or paid for. An unpaid checkout for
-- the next one doesn't count against them. While the account is waiting to be deleted nothing can be bought: a new
-- membership would silently stop that deletion. The pages ask this too, so they never offer what checkout would refuse.
create function kws_can_rejoin(adult uuid) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select exists(select 1 from billing_intents i where i.user_id = adult and kws_membership_over(i.id))
    and not exists(select 1 from kwe_deletion_queue q where q.user_id = adult)
    and not exists(select 1 from purchases p where p.user_id = adult and p.tier = 'system')
    and not exists(select 1 from billing_intents i left join billing_subscriptions s on s.intent_id = i.id
      where i.user_id = adult and i.tier = 'system'
        and (i.refunded or ((i.paid_at is not null or i.payment_id is not null or s.id is not null) and not kws_membership_over(i.id))))
$$;
revoke all on function kws_membership_over(uuid), kws_can_rejoin(uuid) from public, anon, authenticated;
grant execute on function kws_membership_over(uuid), kws_can_rejoin(uuid) to service_role;

-- As in kws_gift.sql. The one change: a closed checkout is never handed back.
create or replace function kw005_create_intent(subject uuid, package text, provider_price text, amount integer) returns billing_intents
language plpgsql set search_path = public, pg_temp as $$
declare u users; i billing_intents; starts timestamptz;
begin
  select * into strict u from users where auth_subject = subject for update;
  if provider_price is null or provider_price !~ '^price_[A-Za-z0-9]+$' then raise exception 'invalid_price'; end if;
  if package not in ('system','stay-current','gift') then raise exception 'invalid_package'; end if;
  if amount is null or amount < 100 or amount > 100000 then raise exception 'invalid_amount'; end if;
  if package = 'gift' then
    select * into i from billing_intents where user_id = u.id and tier = 'gift'
      and paid_at is null and not refunded and retired_at is null;
    if found then return i; end if;
    starts := now();
  elsif package = 'system' then
    if exists(select 1 from purchases where user_id = u.id and tier = 'system' and status = 'paid') then
      raise exception 'already_paid';
    end if;
    if exists(select 1 from billing_intents where user_id = u.id and tier = 'system' and refunded) then
      raise exception 'intent_recovery_required';
    end if;
    select * into i from billing_intents where user_id = u.id and tier = 'system' and retired_at is null and closed_at is null;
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

-- As in kws_family_plans.sql, but a membership that is over is closed first. The adult's row is locked, so two
-- checkouts at once still share one.
create or replace function kws_create_intent(subject uuid, selected_plan text, provider_price text, amount integer, context_digest text)
returns billing_intents language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents; previous uuid; adult uuid;
begin
  if selected_plan is null or selected_plan not in ('family-year','family-month','plus-year') then
    raise exception 'invalid_plan';
  end if;
  if context_digest is not null and context_digest !~ '^[a-f0-9]{64}$' then raise exception 'invalid_context'; end if;
  select id into strict adult from users where auth_subject = subject for update;
  -- Only now, as the adult starts a new checkout, is a membership that is over set aside.
  if kws_can_rejoin(adult) then
    update billing_intents set closed_at = now()
      where user_id = adult and tier = 'system' and retired_at is null and closed_at is null and kws_membership_over(id);
  -- Asked every time, not only when closing: a refund asked for since, a queued deletion or a rollback also refuses an
  -- adult who had already started again.
  elsif exists(select 1 from billing_intents where user_id = adult and tier = 'system' and closed_at is not null and not refunded) then
    raise exception 'rejoin_unavailable';
  end if;
  select id into previous from billing_intents where user_id = adult and tier = 'system' and retired_at is null and closed_at is null;
  i := kw005_create_intent(subject, 'system', provider_price, amount);
  if previous is null then
    update billing_intents set plan = selected_plan, provider_context = context_digest,
      period_end = ((period_start at time zone 'Europe/London') +
        case when selected_plan = 'family-month' then interval '1 month' else interval '365 days' end) at time zone 'Europe/London'
      where id = i.id returning * into i;
  end if;
  return i;
end $$;
revoke all on function kw005_create_intent(uuid,text,text,integer), kws_create_intent(uuid,text,text,integer,text)
  from public, anon, authenticated;
grant execute on function kw005_create_intent(uuid,text,text,integer), kws_create_intent(uuid,text,text,integer,text) to service_role;

commit;
