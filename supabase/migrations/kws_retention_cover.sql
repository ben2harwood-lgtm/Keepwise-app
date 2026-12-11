-- KW-S2 retention follow-up (Astra post-merge review of PR 60). Apply after kws_inactive_retention.sql.
-- 1. Household cover is remembered when it ends. A removal, a refund, the end of the payer's membership or the
--    payer's deletion can make kws_household_window return nothing at once, so before any of those changes we note,
--    for every approved adult in the affected households, until when a household membership covered them. Only the
--    date is kept: never who paid or which household it was. Accounts are then kept 24 months after that date.
-- 2. The final check before deletion takes the locks a new sign-in, a co-member's renewal or a household approval
--    would need, so none of them can be in flight while it decides.
-- Rollback: re-apply kws_inactive_retention.sql's kws_account_due and kws_erase_lapsed; drop the three triggers;
--   drop function kws_note_cover_in(uuid), kws_note_cover_of(uuid), and the trigger functions; drop table kws_cover_seen.
begin;

-- Until when a household membership is known to have covered this adult (never later than when it was noted).
create table kws_cover_seen (
  user_id uuid primary key references users(id) on delete cascade,
  cover_ends timestamptz not null
);
alter table kws_cover_seen enable row level security;
revoke all on kws_cover_seen from public, anon, authenticated, service_role;

-- Note the current cover of every approved adult in one household (before a change that may end it). An adult whose
-- account row is already gone (their own deletion cascading to their browsers) is skipped. A cover that has not
-- started yet never covered anyone, so it is not noted.
create function kws_note_cover_in(hid uuid) returns void
language sql security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
  insert into kws_cover_seen(user_id, cover_ends)
  select m.user_id, least(w.access_ends, now())
  from (select distinct d.user_id from sync_devices d join users u on u.id = d.user_id
        where d.household_id = hid and d.status = 'active') m
  cross join lateral kws_household_window(m.user_id) w
  where w.access_starts <= now()
  on conflict (user_id) do update set cover_ends = greatest(kws_cover_seen.cover_ends, excluded.cover_ends)
$$;

-- The same for every household this adult is an approved member of (before a change to their membership).
create function kws_note_cover_of(adult uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare hid uuid;
begin
  if adult is null then return; end if;
  for hid in select distinct household_id from sync_devices where user_id = adult and status = 'active' loop
    perform kws_note_cover_in(hid);
  end loop;
end $$;

create function kws_cover_device_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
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

-- When any account is due for deletion, or null. Never while a household membership covers the adult. Otherwise
-- the latest of: their own rule (kws_membership_due or kws_inactive_due), 24 months after their last sign-in, and
-- 24 months after household cover ended (noted above, or an ended cover still visible). Each anniversary on its own.
create or replace function kws_account_due(adult uuid, at timestamptz) returns timestamptz
language sql stable security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
  select case
    when adult is null or at is null then null
    when exists(select 1 from kws_household_window(adult) w where w.access_ends > at) then null
    else (select case when d.own is null then null else greatest(d.own,
            (select ((a.last_sign_in_at at time zone 'UTC') + interval '24 months') at time zone 'UTC'
             from users u join auth.users a on a.id = u.auth_subject where u.id = adult),
            (select ((c.cover_ends at time zone 'UTC') + interval '24 months') at time zone 'UTC'
             from kws_cover_seen c where c.user_id = adult),
            (select ((max(w.access_ends) at time zone 'UTC') + interval '24 months') at time zone 'UTC'
             from kws_household_window(adult) w where w.access_starts <= at)) end
          from (select coalesce(kws_membership_due(adult), kws_inactive_due(adult, at)) as own) d)
  end
$$;

-- Erase one listed adult. Before deciding, it takes:
--   * the billing rows, then the user rows, of the adult AND every adult who shares a household with them, in id
--     order (the same order as kws_apply_event), so a co-member's renewal or refund is either done or waits;
--   * the adult's sign-in row (auth.users), so a sign-in is either done or waits;
--   * the adult's browsers, so an approval into a household is either done or waits.
-- Then it re-checks the rule and erases. Raises not_lapsed when the rule no longer holds.
create or replace function kws_erase_lapsed(subject uuid, receipt_hash text, at timestamptz,
    terminal_proofs jsonb default '[]'::jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
#variable_conflict use_variable
declare uid uuid; due timestamptz; people uuid[];
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  select id into uid from users where auth_subject = subject;
  if uid is null then raise exception 'not_lapsed'; end if;
  people := array(select uid union
    select theirs.user_id from sync_devices mine join sync_devices theirs on theirs.household_id = mine.household_id
    where mine.user_id = uid);
  perform 1 from billing_subscriptions s where s.user_id = any(people) order by s.id for update;
  perform 1 from users where id = any(people) order by id for update;
  perform 1 from auth.users where id = subject for update;
  perform 1 from sync_devices where user_id = uid order by id for update;
  due := kws_account_due(uid, at);
  if due is null or due > at then raise exception 'not_lapsed'; end if;
  perform kwe_erase_account(subject, receipt_hash, coalesce(terminal_proofs, '[]'::jsonb));
end $$;

revoke all on function kws_note_cover_in(uuid), kws_note_cover_of(uuid), kws_cover_device_trg(),
  kws_cover_subscription_trg(), kws_cover_payment_trg() from public, anon, authenticated, service_role;
commit;
