-- 32. Explicit adult deletion requests. Apply after kw_plus_interest.sql.
begin;

create table kwe_deletion_queue (
  user_id uuid primary key references users(id) on delete cascade,
  subscription_id uuid not null references billing_subscriptions(id),
  due timestamptz not null
);
alter table kwe_deletion_queue enable row level security;
revoke all on kwe_deletion_queue from public, anon, authenticated, service_role;
grant select, delete on kwe_deletion_queue to service_role;

-- A refund that failed and won't be asked for again. Stripe's own ids only, nothing about a person. Support is told
-- until someone returns the money another way and closes it with a short case reference.
create table kws_refund_holds (
  payment_id text primary key check (payment_id ~ '^pi_[A-Za-z0-9_]{1,120}$'),
  refund_id text check (refund_id ~ '^re_[A-Za-z0-9_]{1,120}$'),
  -- The refund that failed, so closing a small one never settles the whole payment.
  amount_pence integer not null check (amount_pence > 0),
  held_at timestamptz not null default now(),
  closed_at timestamptz,
  case_ref text check (case_ref ~ '^[A-Za-z0-9_-]{1,64}$'),
  check ((closed_at is null) = (case_ref is null))
);
alter table kws_refund_holds enable row level security;
revoke all on kws_refund_holds from public, anon, authenticated, service_role;
grant select on kws_refund_holds to service_role;

create function kws_gift_refund_open(payment text) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select exists(select from billing_intents i join kws_gifts g on g.intent_id = i.id
    where i.payment_id = payment and g.refund_requested_at is not null and not i.refunded)
$$;

-- The notices job retries an unfinished gift refund by itself, so that is only held once it has given up.
-- A larger refund, or another one after the first was closed, is held afresh.
create function kws_hold_refund(payment text, refund text, amount integer, gave_up boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if gave_up is not true and kws_gift_refund_open(payment) then return; end if;
  insert into kws_refund_holds as h (payment_id, refund_id, amount_pence) values (payment, refund, amount)
    on conflict (payment_id) do update set refund_id = excluded.refund_id, amount_pence = excluded.amount_pence,
      held_at = now(), closed_at = null, case_ref = null
      where excluded.amount_pence > h.amount_pence
        or (h.closed_at is not null and excluded.refund_id is distinct from h.refund_id);
end $$;

create function kws_release_refund(payment text) returns void
language sql security definer set search_path = public, pg_temp as $$
  delete from kws_refund_holds where payment_id = payment and closed_at is null;
$$;

-- "Returned another way." Only for a refund that is held, or one the member or gift buyer is still waiting for.
create function kws_close_refund(payment text, case_ref text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  if kws_close_refund.case_ref is null then raise exception 'case_required'; end if;
  if not (exists(select from kws_refund_holds h where h.payment_id = payment) or kws_gift_refund_open(payment)
    or exists(select from billing_payments p join notice_acknowledgements a on a.subscription_id = p.subscription_id
      where p.payment_id = payment and not p.refunded and a.completed_at is null and a.resumed_at is null
        and (a.action = 'end-now' or a.invoice_id = p.invoice_id))) then
    raise exception 'refund_not_open';
  end if;
  -- With nothing held yet, the whole payment is what was asked for.
  insert into kws_refund_holds as h (payment_id, amount_pence, closed_at, case_ref) values (payment,
      coalesce((select amount_pence from kws_refund_holds o where o.payment_id = payment),
        (select amount_pence from billing_payments p where p.payment_id = payment),
        (select amount_pence from billing_intents i where i.payment_id = payment)), now(), kws_close_refund.case_ref)
    on conflict (payment_id) do update set closed_at = excluded.closed_at, case_ref = excluded.case_ref where h.closed_at is null;
  if not found then raise exception 'refund_not_open'; end if;
end $$;
revoke all on function kws_gift_refund_open(text), kws_hold_refund(text,text,integer,boolean), kws_release_refund(text),
  kws_close_refund(text,text) from public, anon, authenticated;
grant execute on function kws_hold_refund(text,text,integer,boolean), kws_release_refund(text),
  kws_close_refund(text,text) to service_role;

-- Only durable billing work, not historical notices or mail delivery alone. A gift refund asked for and not yet confirmed
-- by Stripe counts too, unless support has closed it. gift_only marks the case where that is all there is, so it never stands in the way of a membership.
-- ending is true only while a stored request to end a membership now is being carried out, or in the hour after Stripe did it
-- while the membership here still shows as running. The page never takes a web address as proof of that (Astra roll-46 Q04 J01-2).
create function kwe_deletion_state(adult uuid) returns jsonb
language sql stable set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'due', (select q.due from kwe_deletion_queue q where q.user_id = adult),
    'pending', w.membership or w.gift, 'gift_only', w.gift and not w.membership,
    'ending', exists(select from notice_acknowledgements a join billing_subscriptions s on s.id = a.subscription_id
      where a.user_id = adult and a.action = 'end-now' and a.resumed_at is null and s.ended_at is null
        and (a.completed_at is null or a.completed_at > now() - interval '1 hour')))
  from (select exists(select from notice_acknowledgements a where a.user_id = adult
      and a.subscription_id is not null and a.completed_at is null and a.resumed_at is null) as membership,
    exists(select from billing_intents i join kws_gifts g on g.intent_id = i.id where i.user_id = adult
      and g.refund_requested_at is not null and not i.refunded
      and not exists(select from kws_refund_holds h where h.payment_id = i.payment_id and h.closed_at is not null
        and h.amount_pence >= i.amount_pence)) as gift) w;
$$;

-- Always record the stop with the deletion: cancel_at_period_end can lag a resume.
-- The account handler attempts billing immediately. The notices job can finish after a crash.
create function kwe_queue_deletion(adult uuid, sub uuid, period_end timestamptz, sent_at timestamptz)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare s billing_subscriptions;
begin
  select * into s from billing_subscriptions b where b.id = sub and b.user_id = adult
    and (b.renewal_claim is null or b.renewal_claimed_at < clock_timestamp() - interval '5 minutes') for update;
  if not found or s.ended_at is not null or s.status not in ('active','trialing')
    or s.current_period_end is distinct from period_end then
    raise exception 'membership_changed';
  end if;
  perform 1 from kwn_request_cancellation(adult, sub, 'cancel', 'account', sent_at, null, null, true);
  if not found then raise exception 'cancellation_unavailable'; end if;
  insert into kwe_deletion_queue(user_id, subscription_id, due) values(adult, sub, period_end)
    on conflict (user_id) do nothing;
  if not exists(select from kwe_deletion_queue q where q.user_id = adult and q.subscription_id = sub and q.due = period_end)
    then raise exception 'membership_changed'; end if;
  return true;
end $$;

-- Delete now, for a membership that is paid up and running (Astra roll-46 Q04 J01-1). One step stores the request to end it
-- now and a deletion that is due at once, so a crash or a closed page can't leave either half behind. The account handler asks
-- Stripe straight away and the notices job finishes what is left. The deletion still waits for Stripe's own word that the
-- membership has ended, as every other one does (kwe_requested_due). It replaces a deletion set for the end of the period.
create function kwe_delete_now(adult uuid, sub uuid, period_end timestamptz, sent_at timestamptz)
returns table (key text, notified_at timestamptz)
language plpgsql security definer set search_path = public, pg_temp as $$
declare s billing_subscriptions;
begin
  if sent_at is null or not isfinite(sent_at) or sent_at > clock_timestamp() + interval '1 minute' then raise exception 'cancellation_unavailable'; end if;
  select * into s from billing_subscriptions b where b.id = sub and b.user_id = adult
    and (b.renewal_claim is null or b.renewal_claimed_at < clock_timestamp() - interval '5 minutes') for update;
  if not found or s.ended_at is not null or s.status not in ('active','trialing')
    or s.current_period_end is distinct from period_end then
    raise exception 'membership_changed';
  end if;
  insert into kwe_deletion_queue(user_id, subscription_id, due) values(adult, sub, sent_at)
    on conflict (user_id) do update set subscription_id = excluded.subscription_id, due = least(kwe_deletion_queue.due, excluded.due);
  -- A second press finds the first request, with its own time.
  return query select a.key, a.notified_at from notice_acknowledgements a where a.subscription_id = sub and a.user_id = adult
    and a.action = 'end-now' and a.resumed_at is null;
  if found then return; end if;
  return query insert into notice_acknowledgements as a
    (key, user_id, subscription_id, action, channel, notified_at, ends_at, past_due, check_end)
    values (gen_random_uuid()::text, adult, sub, 'end-now', 'account', sent_at, sent_at, false, false)
    returning a.key, a.notified_at;
end $$;

create function kwe_cancel_deletion(adult uuid) returns boolean
language plpgsql set search_path = public, pg_temp as $$
begin
  delete from kwe_deletion_queue where user_id = adult;
  return found;
end $$;

revoke all on function kwe_deletion_state(uuid), kwe_queue_deletion(uuid,uuid,timestamptz,timestamptz),
  kwe_delete_now(uuid,uuid,timestamptz,timestamptz),
  kwe_cancel_deletion(uuid) from public, anon, authenticated;
grant execute on function kwe_deletion_state(uuid), kwe_queue_deletion(uuid,uuid,timestamptz,timestamptz),
  kwe_delete_now(uuid,uuid,timestamptz,timestamptz),
  kwe_cancel_deletion(uuid) to service_role;

-- Keep the original notice validation, deduplication and refund cutoff. Only expand
-- the eligibility of an immediate stop, never period-end renewal controls.
create or replace function kwn_request_cancellation(adult uuid, sub uuid, kind text, channel text,
  sent_at timestamptz, invoice text, evidence text, allow_new boolean)
returns table (key text, notified_at timestamptz)
language plpgsql set search_path = public, pg_temp as $$
declare
  s billing_subscriptions;
  amount integer;
  period_end_at_notice timestamptz;
begin
  if sent_at is null or not isfinite(sent_at) or sent_at > clock_timestamp() + interval '1 minute'
    or channel is null or channel not in ('account','email','post')
    or (channel = 'account' and evidence is not null)
    or (channel <> 'account' and coalesce(evidence,'') !~ '^[A-Za-z0-9_-]{1,64}$')
    or kind is null or kind not in ('cancel','end-now','refund')
    or (kind = 'refund') <> (invoice is not null) then return; end if;
  select * into s from billing_subscriptions b where b.id = sub and b.user_id = adult for update;
  if not found then return; end if;
  return query select a.key, a.notified_at from notice_acknowledgements a
    where a.subscription_id = sub and a.user_id = adult and a.action = kind
      and a.invoice_id is not distinct from invoice and a.resumed_at is null;
  if found or allow_new is not true then return; end if;
  if kind = 'refund' then
    select p.amount_pence into amount from billing_payments p where p.subscription_id = sub
      and p.invoice_id = invoice and not p.refunded and p.paid_at <= sent_at;
    if not found then return; end if;
  elsif s.ended_at is not null
    or (kind = 'cancel' and s.status not in ('active','trialing','past_due'))
    or (kind = 'end-now' and s.status not in ('past_due','paused','unpaid','incomplete')) then return;
  end if;
  -- A letter may arrive after another renewal. Preserve the end of the period the
  -- customer was in when they wrote, and flag any later collection for support.
  if kind = 'cancel' and channel <> 'account' then
    select min(p.period_end) into period_end_at_notice from billing_payments p
      where p.subscription_id = sub and p.paid_at <= sent_at and p.period_end > sent_at;
  end if;
  if evidence is not null and exists (select from notice_acknowledgements a
    where a.subscription_id = sub and a.evidence_ref = evidence) then return; end if;

  return query insert into notice_acknowledgements as a
    (key, user_id, subscription_id, action, invoice_id, channel, evidence_ref, notified_at, ends_at, past_due, amount_pence, check_end)
    values (gen_random_uuid()::text, adult, sub, kind, invoice, channel, evidence, sent_at,
      case when kind = 'cancel' then coalesce(period_end_at_notice,s.current_period_end) else sent_at end,
      kind = 'cancel' and s.status = 'past_due' and period_end_at_notice is null, amount,
      period_end_at_notice is not null and period_end_at_notice < s.current_period_end)
    returning a.key, a.notified_at;
end $$;

-- A stale resume form must not restart a subscription scheduled for deletion.
create or replace function kwn_resume(adult uuid, sub uuid, claim_id uuid) returns boolean
language plpgsql set search_path = public, pg_temp as $$
begin
  perform 1 from billing_subscriptions b where b.id = sub and b.user_id = adult for update;
  if not found then return false; end if;
  if exists (select from kwe_deletion_queue where user_id = adult) then return false; end if;
  if exists (select from notice_acknowledgements a where a.subscription_id = sub
    and a.resumed_at is null and a.completed_at is null) then return false; end if;
  if kwn_claim_renewal(sub, claim_id, null) is not true then return false; end if;
  update notice_acknowledgements a set resumed_at = now()
    where a.subscription_id = sub and a.user_id = adult and a.action = 'cancel' and a.resumed_at is null;
  return true;
end $$;

-- Same subscription, user and household locks as kws_retention_cover.sql.
create or replace function kwe_erase_account(subject uuid, receipt_hash text, terminal_proofs jsonb default '[]'::jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
#variable_conflict use_variable
declare u users; uid uuid;
begin
  -- Same lock order as kws_apply_event: subscription rows first, then the user row, so a
  -- webhook and an erasure for the same member cannot deadlock. The id is read without a lock.
  select id into uid from users where auth_subject = subject;
  if uid is not null then
    perform 1 from billing_subscriptions s where s.user_id = uid order by s.id for update;
    select * into u from users where id = uid for update;
    perform 1 from sync_households where id in (select household_id from sync_devices where user_id = uid)
      order by id for update;
    if (kwe_deletion_state(uid)->>'pending')::boolean then
      raise exception 'cancellation_pending';
    end if;
    -- Re-check after both locks. A subscription bound meanwhile is 'incomplete', so it is live here;
    -- one still uncommitted makes the user delete fail on its "on delete restrict" key.
    -- Over means Stripe has ended it and that time has passed. Any other mix, such as active with an end date, is held.
    -- Family time restored after a Plus refund ends later, but Stripe has already cancelled it (kws_plus_upgrade.sql).
    if exists(select 1 from billing_subscriptions s where s.user_id = uid
        and (s.status in ('canceled','incomplete_expired') and (s.ended_at <= clock_timestamp()
          or exists(select 1 from billing_payments up join billing_payments family on family.invoice_id = s.family_invoice
            where up.invoice_id = s.upgrade_invoice and up.refunded and s.status = 'canceled' and s.ended_at = family.period_end)))
          is not true) then
      raise exception 'subscription_live';
    end if;
    update billing_subscriptions set user_id = null, auth_subject = null where user_id = uid;
  end if;
  perform kwe_erase_account_core(subject, receipt_hash, terminal_proofs);
end $$;

-- Keep the private core private. The billing-off proof is only for a checkout with no Stripe
-- session. Its buyer was never sent to pay, and kw005_bind_session refuses it once retired.
create or replace function kwe_erase_account_core(subject uuid, receipt_hash text, terminal_proofs jsonb default '[]'::jsonb) returns void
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
    if exists(select 1 from kwe_erasure_jobs j where j.receipt_hash=kwe_erase_account_core.receipt_hash) then return; end if;
    raise exception 'erasure_unavailable';
  end if;
  -- The server supplies fresh read-only provider proofs, never browser values.
  -- Recheck every outstanding intent under the user lock, including any allocated
  -- during provider verification. Retirement rolls back too if any intent holds.
  for i in select * from billing_intents where user_id=u.id
    and paid_at is null and not refunded and retired_at is null for update loop
    if exists(select from jsonb_array_elements(terminal_proofs) p
        where p->>'intent' = i.id::text and p->'billing_off' = 'true'::jsonb
          and p->'provider_session' = 'null'::jsonb and i.session_id is null) then
      update billing_intents set retired_at = now() where id = i.id;
      continue;
    end if;
    select p->>'provider_session' into proof_session from jsonb_array_elements(terminal_proofs) p
      where p->>'intent'=i.id::text and not p ? 'billing_off';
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
  delete from plus_interest where email = lower(u.email);
  delete from quiz_responses where lower(email) = lower(u.email);
  delete from enquiries where lower(email) = lower(u.email);
  delete from users where id=u.id;
end $$;

-- A date alone is never proof of provider cancellation. Only consume after the
-- terminal webhook for that subscription, and never across a newer membership.
create function kwe_requested_due(adult uuid) returns timestamptz
language sql stable set search_path = public, pg_temp as $$
  select greatest(q.due, s.ended_at) from kwe_deletion_queue q
    join billing_subscriptions s on s.id = q.subscription_id and s.user_id = q.user_id
    where q.user_id = adult and s.ended_at is not null and s.status in ('canceled','incomplete_expired')
      and not exists(select from billing_subscriptions newer where newer.user_id = adult
        and newer.id <> s.id and newer.created_at >= s.created_at)
$$;
revoke all on function kwe_requested_due(uuid) from public, anon, authenticated;
grant execute on function kwe_requested_due(uuid) to service_role;

create or replace function kws_lapsed_members(at timestamptz, max_rows integer default 100,
    after_due timestamptz default '-infinity', after_id uuid default '00000000-0000-0000-0000-000000000000')
  returns table(user_id uuid, auth_subject uuid, due timestamptz)
language plpgsql stable set search_path = public, pg_temp set timezone = 'UTC' as $$
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  return query
  select m.id, m.auth_subject, m.due from (
    select u.id, u.auth_subject, coalesce(kwe_requested_due(u.id), kws_account_due(u.id, kws_lapsed_members.at)) as due
    from users u
    where u.auth_subject is not null
  ) m
  where m.due is not null and m.due <= kws_lapsed_members.at
    and (m.due, m.id) > (coalesce(kws_lapsed_members.after_due, '-infinity'),
                         coalesce(kws_lapsed_members.after_id, '00000000-0000-0000-0000-000000000000'))
  order by m.due, m.id
  limit greatest(1, least(coalesce(kws_lapsed_members.max_rows, 100), 500));
end $$;

-- Retain all the automatic inactivity checks for accounts without an explicit request.
create or replace function kws_erase_lapsed(subject uuid, receipt_hash text, at timestamptz,
    terminal_proofs jsonb default '[]'::jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
#variable_conflict use_variable
declare uid uuid; due timestamptz; people uuid[]; t timestamptz;
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  select id into uid from users where auth_subject = subject;
  if uid is null then raise exception 'not_lapsed'; end if;
  people := array(select uid union
    select theirs.user_id from sync_devices mine join sync_devices theirs on theirs.household_id = mine.household_id
    where mine.user_id = uid);
  perform 1 from billing_subscriptions s where s.user_id = any(people) order by s.id for update;
  perform 1 from users where id = any(people) order by id for update;
  -- Their one-off checkouts and purchases too (after the users rows, as kw005_apply_event takes them), so a payment
  -- for any of them is either done or waits.
  perform 1 from billing_intents where user_id = any(people) order by id for update;
  perform 1 from purchases where user_id = any(people) order by id for update;
  perform 1 from auth.users where id = subject for update;
  -- Their households before their browsers (the same order as every browser removal and account deletion).
  perform 1 from sync_households where id in (select household_id from sync_devices where user_id = uid)
    order by id for update;
  perform 1 from sync_devices where user_id = uid order by id for update;
  -- Serialize against the cancel-queue control, then re-read after acquiring the lock.
  perform 1 from kwe_deletion_queue where user_id = uid for update;
  if found and kwe_requested_due(uid) <= at then
    perform kwe_erase_account(subject, receipt_hash, coalesce(terminal_proofs, '[]'::jsonb));
    return;
  end if;
  due := kws_account_due(uid, at);
  if due is null or due > at then raise exception 'not_lapsed'; end if;
  -- `at` is the job's cutoff, a little in the past. Cover that started since then (a co-member who just paid, even
  -- while this waited for the locks above) is checked against the time now, after the locks. now() is the
  -- transaction's start and stands still while it waits, so it would miss a purchase made during the wait.
  t := clock_timestamp();
  if kws_household_cover(uid, t) >= t
     or exists(select 1 from kws_household_window(uid) w where w.access_ends > t) then
    raise exception 'not_lapsed';
  end if;
  perform kwe_erase_account(subject, receipt_hash, coalesce(terminal_proofs, '[]'::jsonb));
end $$;

commit;
