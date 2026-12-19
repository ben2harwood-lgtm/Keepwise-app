-- KW-S2 retention follow-up (Astra post-merge review of PR 60). Apply after kws_inactive_retention.sql.
-- 1. Household cover is remembered when it ends. A removal, a refund, the end of the payer's membership or the
--    payer's deletion can make kws_household_window return nothing at once, so before any of those changes we note,
--    for every approved adult in the affected households, until when a household membership covered them. Only the
--    date is kept: never who paid or which household it was. Accounts are then kept 24 months after that date.
-- 2. The final check before deletion takes the locks a new sign-in, a co-member's renewal or a household approval
--    would need, so none of them can be in flight while it decides.
-- Rollback: re-apply kws_inactive_retention.sql's kws_account_due and kws_erase_lapsed, and kws_subscriptions.sql's
--   kws_bind_subscription; drop the six triggers;
--   drop function kws_household_cover(uuid, timestamptz), kws_note_cover_in(uuid, uuid), kws_note_cover_of(uuid), and the trigger functions; drop table kws_cover_seen.
begin;

-- Until when a household membership is known to have covered this adult (never later than when it was noted).
-- No foreign key on purpose: its check would take a key-share lock on another adult's users row while billing holds
-- that row FOR UPDATE (kws_apply_event), so two co-members' concurrent billing events could deadlock. Rows are deleted
-- with the account by the trigger below instead.
create table kws_cover_seen (
  user_id uuid primary key,
  cover_ends timestamptz not null
);
alter table kws_cover_seen enable row level security;
revoke all on kws_cover_seen from public, anon, authenticated, service_role;

-- Until when a household membership that had actually started covered this adult, up to `at`: the latest such
-- end among every co-member's window, worked out on its own (not kws_household_window's single display choice, which
-- can pick a window that has not started yet and hide one that ended yesterday). Null when none had started.
create function kws_household_cover(adult uuid, at timestamptz) returns timestamptz
language sql stable security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
  -- Every subscription of every co-member, with the same window rule as kws_access_window (open from access_starts
  -- to the latest unrefunded paid period end, cut short when it ended; only with a paid, unrefunded first payment),
  -- but per subscription, so neither a second payer nor the same payer's next subscription can hide this one.
  select max(least(w.ends, at))
  from (select distinct theirs.user_id
        from sync_devices mine
        join sync_devices theirs on theirs.household_id = mine.household_id and theirs.status = 'active'
          and theirs.user_id <> adult
        where mine.user_id = adult and mine.status = 'active') co
  join lateral (
    select s.access_starts as starts, least(max(p.period_end), coalesce(s.ended_at, 'infinity'::timestamptz)) as ends
    from billing_subscriptions s
    join billing_payments p on p.subscription_id = s.id and not p.refunded
    where s.user_id = co.user_id
      and exists(select 1 from billing_payments f where f.subscription_id = s.id and not f.renewal and not f.refunded)
    group by s.id, s.access_starts, s.ended_at
    -- Legacy one-off memberships (a paid, unrefunded checkout with no subscription, or a paid purchase) count as
    -- cover too, so their joiners are protected the same way, even though household access reads subscriptions only.
    -- Their access end depends on the MEMBERSHIP_ACCESS_DAYS setting (lib/membership.ts: unset = never ends), which
    -- the database cannot see, so they count as open until refunded, retired or deleted (noted by the triggers).
    union all
    select i.period_start, 'infinity'::timestamptz from billing_intents i
    where i.user_id = co.user_id and i.paid_at is not null and not i.refunded
      and not exists(select 1 from billing_subscriptions b where b.intent_id = i.id)
    union all
    select p.purchased_at, 'infinity'::timestamptz from purchases p
    where p.user_id = co.user_id and p.status = 'paid' and p.purchased_at is not null) w on true
  where w.starts <= at
$$;

-- One lock per adult's cover row. A note takes it shared for every adult it writes for, except the adult whose own
-- change set it off (owner), whose lock it takes exclusively, and an account deletion takes it exclusively too. So a
-- note can never recreate a deleted account's row, and an erasure (whose first billing change already holds its own
-- adult's lock exclusively) never has to upgrade a shared lock. All of a note's locks are taken in one go, in
-- user_id order, without touching any users row lock, so neither billing events nor erasures can deadlock here.
create function kws_cover_lock_key(adult uuid) returns bigint
language sql immutable set search_path = public, pg_temp as $$
  select hashtextextended('kws_cover_seen:' || adult::text, 0)
$$;

-- Note the current cover of every approved adult in one household (before a change that may end it). An adult whose
-- account row is already gone (their own deletion cascading to their browsers) is skipped. A cover that has not
-- started yet never covered anyone, so it is not noted.
create function kws_note_cover_in(hid uuid, p_owner uuid default null) returns void
language plpgsql security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
declare t timestamptz;
begin
  perform case when m.user_id = p_owner then pg_advisory_xact_lock(kws_cover_lock_key(m.user_id))
               else pg_advisory_xact_lock_shared(kws_cover_lock_key(m.user_id)) end
  from (select user_id from sync_devices where household_id = hid and status = 'active'
        union select p_owner where p_owner is not null
        order by 1) m;
  -- The time after the locks, not the transaction's start (now() stands still while it waits): cover that started
  -- while this waited is noted too.
  t := clock_timestamp();
  -- A new statement, so it sees any account deletion that finished while it waited for the locks above.
  insert into kws_cover_seen(user_id, cover_ends)
  select c.user_id, c.ends
  from (select m.user_id, kws_household_cover(m.user_id, t) as ends
        from (select distinct d.user_id from sync_devices d join users u on u.id = d.user_id
              where d.household_id = hid and d.status = 'active') m) c
  where c.ends is not null
  order by c.user_id -- one order for everyone, so concurrent notes for the same household queue instead of deadlocking
  on conflict (user_id) do update set cover_ends = greatest(kws_cover_seen.cover_ends, excluded.cover_ends);
end $$;

-- An account's cover date goes with the account. Takes the adult's cover lock exclusively first, so a note in flight
-- finishes (and is deleted here) or waits and then sees the account gone.
create function kws_cover_forget_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  -- Lock order for removing browsers, everywhere: household rows, then cover locks, then browser rows. A browser
  -- removal (kwsync_rotate, decline, leave) locks its household before the browser row its delete trigger notes;
  -- so the households this account's browsers are in come first here, before the cover locks and before the
  -- cascade deletes the browser rows.
  perform 1 from sync_households where id in (select household_id from sync_devices where user_id = old.id)
    order by id for update;
  -- The household's whole ordered lock set (as any other note takes it), even when nothing before this
  -- (no billing rows) has taken it; then this adult's own lock, already held if it is in a household.
  perform kws_note_cover_of(old.id);
  perform pg_advisory_xact_lock(kws_cover_lock_key(old.id));
  delete from kws_cover_seen where user_id = old.id;
  return old;
end $$;
create trigger kws_cover_forget before delete on users for each row execute function kws_cover_forget_trg();

-- The same for every household this adult is an approved member of (before a change to their membership).
create function kws_note_cover_of(adult uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare hid uuid;
begin
  if adult is null then return; end if;
  for hid in select distinct household_id from sync_devices where user_id = adult and status = 'active' order by 1 loop
    perform kws_note_cover_in(hid, adult);
  end loop;
end $$;

create function kws_cover_device_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  -- Every adult's lock shared, the removed adult's too: one statement can remove several adults' browsers (rotate),
  -- and taking each removed adult exclusively in turn would upgrade a lock the row before took shared. Nothing in a
  -- removal needs an exclusive lock: account deletion takes its own (kws_cover_forget_trg) before the cascade, and
  -- erasure's billing change before that.
  if old.status = 'active' then perform kws_note_cover_in(old.household_id); end if;
  return old;
end $$;
create trigger kws_cover_device before delete on sync_devices for each row execute function kws_cover_device_trg();

create function kws_cover_subscription_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform kws_note_cover_of(old.user_id);
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger kws_cover_subscription before update or delete on billing_subscriptions
  for each row execute function kws_cover_subscription_trg();

create function kws_cover_payment_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform kws_note_cover_of((select s.user_id from billing_subscriptions s where s.id = old.subscription_id));
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger kws_cover_payment before update or delete on billing_payments
  for each row execute function kws_cover_payment_trg();

-- Legacy one-off memberships: a refund or deletion of the checkout or purchase ends its cover too.
create function kws_cover_owner_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform kws_note_cover_of(old.user_id);
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger kws_cover_intent before update or delete on billing_intents
  for each row execute function kws_cover_owner_trg();
create trigger kws_cover_purchase before update or delete on purchases
  for each row execute function kws_cover_owner_trg();

-- When any account is due for deletion, or null. Never while a household membership covers the adult. Otherwise
-- the latest of: their own rule (kws_membership_due or kws_inactive_due), 24 months after their last sign-in, and
-- 24 months after household cover ended (noted above, or an ended cover still visible). Each anniversary on its own.
create or replace function kws_account_due(adult uuid, at timestamptz) returns timestamptz
language sql stable security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
  select case
    when adult is null or at is null then null
    when exists(select 1 from kws_household_window(adult) w where w.access_ends > at) then null
    when kws_household_cover(adult, at) >= at then null
    else (select case when d.own is null then null else greatest(d.own,
            (select ((a.last_sign_in_at at time zone 'UTC') + interval '24 months') at time zone 'UTC'
             from users u join auth.users a on a.id = u.auth_subject where u.id = adult),
            (select ((c.cover_ends at time zone 'UTC') + interval '24 months') at time zone 'UTC'
             from kws_cover_seen c where c.user_id = adult),
            ((kws_household_cover(adult, at) at time zone 'UTC') + interval '24 months') at time zone 'UTC') end
          from (select coalesce(kws_membership_due(adult), kws_inactive_due(adult, at)) as own) d)
  end
$$;

-- Erase one listed adult. Before deciding, it takes:
--   * the billing rows, then the user rows, of the adult AND every adult who shares a household with them, in id
--     order (the same order as kws_apply_event), so a co-member's renewal or refund is either done or waits;
--   * the adult's sign-in row (auth.users), so a sign-in is either done or waits;
--   * the adult's households, then browsers, so an approval into a household is either done or waits.
-- Then it re-checks the rule and erases. Raises not_lapsed when the rule no longer holds.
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

-- Self-service account deletion (kws_erasure.sql), with the adult's households locked before its first billing
-- change. That change's cover trigger takes cover locks, and a browser removal (leave, rotate, decline) takes its
-- household first and the cover locks after: one order, households then cover locks, so they cannot deadlock.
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
    -- Re-check after both locks. A subscription bound meanwhile is 'incomplete', so it is live here;
    -- one still uncommitted makes the user delete fail on its "on delete restrict" key.
    if exists(select 1 from billing_subscriptions s where s.user_id = uid and s.ended_at is null
        and s.status in ('incomplete','trialing','active','past_due','unpaid','paused')) then
      raise exception 'subscription_live';
    end if;
    update billing_subscriptions set user_id = null, auth_subject = null where user_id = uid;
  end if;
  perform kwe_erase_account_core(subject, receipt_hash, terminal_proofs);
end $$;
revoke all on function kwe_erase_account(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function kwe_erase_account(uuid, text, jsonb) to service_role;

-- Binding a paid first subscription takes the buyer's users row (key share, as the new subscription's foreign key
-- needs) before their checkout intent: the order erasure and kw005_apply_event use (users, then intents). Taking the
-- intent first let an erasure holding the users row wait for the intent while this waited for the users row, and
-- PostgreSQL aborted one of them, leaving an already-paid membership unrecorded (Astra, PR 76 round 6). The user id
-- is read without a lock: erasure clears it, and the bind then refuses under the intent lock.
create or replace function kws_bind_subscription(intent uuid, provider_subscription text, plan text,
  access_starts timestamptz, period_end timestamptz, observed_at timestamptz) returns billing_subscriptions
language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents; s billing_subscriptions;
begin
  perform 1 from users where id = (select b.user_id from billing_intents b where b.id = intent) for key share;
  select * into strict i from billing_intents where id = intent for update;
  if i.user_id is null or i.refunded or i.retired_at is not null or i.session_id is null then raise exception 'intent_unbindable'; end if;
  select * into s from billing_subscriptions where intent_id = i.id or billing_subscriptions.provider_subscription = kws_bind_subscription.provider_subscription;
  if found then
    if s.intent_id <> i.id or s.provider_subscription <> kws_bind_subscription.provider_subscription or s.plan <> kws_bind_subscription.plan then
      raise exception 'subscription_conflict';
    end if;
    return s;
  end if;
  insert into billing_subscriptions(user_id, auth_subject, intent_id, provider_subscription, plan, status,
    access_starts, current_period_end, status_at)
    values (i.user_id, i.auth_subject, i.id, provider_subscription, plan, 'incomplete', access_starts, period_end, observed_at)
    returning * into s;
  return s;
end $$;

-- On install, note the cover everyone has now. Cover lost before this file is applied cannot be known: apply it
-- before household sharing is ever served (docs/launch/SUBSCRIPTIONS.md go-live checklist).
select kws_note_cover_in(h.id) from sync_households h;

revoke all on function kws_cover_lock_key(uuid), kws_household_cover(uuid, timestamptz), kws_note_cover_in(uuid, uuid), kws_note_cover_of(uuid), kws_cover_device_trg(),
  kws_cover_subscription_trg(), kws_cover_payment_trg(), kws_cover_owner_trg(), kws_cover_forget_trg() from public, anon, authenticated, service_role;
commit;
