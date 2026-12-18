-- KW-S2 retention follow-up (Astra, PR 76 round 7: holds before claiming full retention coverage).
-- Apply after kws_retention_cover.sql and kwsync_leave_everywhere.sql.
-- 1. Legacy one-off cover ends when the app says it does. kws_household_cover counted a paid one-off membership as
--    open until refunded, because the database could not see MEMBERSHIP_ACCESS_DAYS. The setting is now mirrored in
--    kws_settings (the retention job writes it before each run, kws_set_access_days), and kws_legacy_cover applies
--    the app's own rule (lib/membership.ts membershipEndsAt, lib/auth/session.ts): with a paid system purchase, each
--    paid purchase and each paid, unrefunded renewal adds the access period after the later of its payment and the
--    previous end. Unset, nothing ends (as in the app).
-- 2. Abandoned sign-ups. A sign-in account (auth.users) whose adult never finished signing in has no users row, so
--    the retention listing never saw it and its email was kept for ever. kws_lapsed_signins lists such accounts 24
--    months after they were made or last signed in (the same rule as kws_seen_due), and kws_erase_signin deletes one
--    under its own row lock, after checking again that no users row exists and the rule still holds.
-- Rollback: restore kwsync_leave from kwsync_leave_everywhere.sql and kws_leave_households from kws_household_leave.sql;
--   re-apply kws_retention_cover.sql's kws_household_cover; drop function kws_erase_signin(uuid, timestamptz),
--   kws_lapsed_signins(timestamptz, integer, timestamptz, uuid), kws_legacy_cover(uuid), kws_set_access_days(integer);
--   drop table kws_settings.
begin;

-- Lock all affected households first, then the cover locks in adult order, before DELETE locks any device.
-- The existing device trigger records cover before removal. An everywhere request needs no surviving device id.
create or replace function kwsync_leave(p_user uuid, p_device uuid, p_everywhere boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare homes uuid[];
begin
  perform kwsync_lock_user_alone(p_user);
  homes := array(select h.id from sync_households h where h.id in
    (select household_id from sync_devices where user_id = p_user and (p_everywhere or id = p_device))
    order by h.id for update);
  perform pg_advisory_xact_lock_shared(kws_cover_lock_key(m.user_id))
    from (select distinct user_id from sync_devices where household_id = any(homes) and status = 'active'
          order by user_id) m;
  delete from sync_devices where household_id = any(homes) and user_id = p_user and (p_everywhere or id = p_device);
end $$;

-- The account page and sync route use this entry point. Keep its count, limit and final check.
create or replace function kws_leave_households(adult uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare n integer;
begin
  perform kwsync_lock_user_alone(adult);
  select count(distinct household_id) into n from sync_devices where user_id = adult;
  if n > 100 then raise exception 'leave_incomplete'; end if;
  perform kwsync_leave(adult, null, true);
  if exists(select 1 from sync_devices where user_id = adult) then raise exception 'leave_incomplete'; end if;
  return jsonb_build_object('left', n);
end $$;

create table kws_settings (
  id boolean primary key default true check (id),
  -- MEMBERSHIP_ACCESS_DAYS as the app reads it (lib/membership.ts membershipAccessDays): null means access never ends.
  access_days integer check (access_days between 1 and 9999),
  updated_at timestamptz not null default now()
);
alter table kws_settings enable row level security;
revoke all on kws_settings from public, anon, authenticated, service_role;

create function kws_set_access_days(days integer) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into kws_settings (id, access_days, updated_at) values (true, days, now())
  on conflict (id) do update set access_days = excluded.access_days, updated_at = excluded.updated_at
$$;

-- A payer's legacy one-off membership window: (start, end), or no row. End is 'infinity' while access never ends.
create function kws_legacy_cover(payer uuid) returns table(starts timestamptz, ends timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
declare days integer; paid timestamptz; finish timestamptz := '-infinity'; first timestamptz;
begin
  select s.access_days into days from kws_settings s where s.id;
  -- A paid checkout whose purchase row is not written yet: from its payment (to the access period's end, or for ever).
  for paid in select i.paid_at from billing_intents i
      where i.user_id = payer and i.paid_at is not null and not i.refunded and i.tier = 'system'
        and not exists(select 1 from billing_subscriptions b where b.intent_id = i.id)
        and not exists(select 1 from purchases p where p.user_id = payer and p.tier = 'system' and p.status = 'paid')
  loop
    starts := paid; ends := case when days is null then 'infinity' else paid + make_interval(days => days) end;
    return next;
  end loop;
  if not exists(select 1 from purchases p where p.user_id = payer and p.tier = 'system' and p.status = 'paid') then return; end if;
  for paid in
    select t from (
      select p.purchased_at as t from purchases p where p.user_id = payer and p.tier = 'system' and p.status = 'paid'
      union all
      select i.paid_at from billing_intents i where i.user_id = payer and i.tier = 'stay-current' and i.paid_at is not null and not i.refunded
    ) x order by t nulls first
  loop
    -- An unreadable payment time ends access (the app fails closed); it starts nothing here.
    if paid is null then continue; end if;
    first := coalesce(first, paid);
    finish := greatest(paid, finish) + make_interval(days => coalesce(days, 0));
  end loop;
  if first is null then return; end if;
  starts := first; ends := case when days is null then 'infinity' else finish end;
  return next;
end $$;

create or replace function kws_household_cover(adult uuid, at timestamptz) returns timestamptz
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
    -- Legacy one-off memberships count as cover too, so their joiners are protected the same way, even though
    -- household access reads subscriptions only: their window is kws_legacy_cover's (the app's own rule).
    union all
    select l.starts, l.ends from kws_legacy_cover(co.user_id) l) w on true
  where w.starts <= at
$$;

-- Sign-in accounts with no users row (an adult who asked for a code and never finished), due 24 months after they
-- were made or last signed in. Same paging as kws_lapsed_members.
create function kws_lapsed_signins(at timestamptz, max_rows integer default 100,
    after_due timestamptz default '-infinity', after_id uuid default '00000000-0000-0000-0000-000000000000')
  returns table(auth_subject uuid, due timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  return query
  select m.id, m.due from (
    select a.id, greatest(((a.created_at at time zone 'UTC') + interval '24 months') at time zone 'UTC',
                          ((a.last_sign_in_at at time zone 'UTC') + interval '24 months') at time zone 'UTC') as due
    from auth.users a
    where not exists(select 1 from users u where u.auth_subject = a.id)
  ) m
  where m.due is not null and m.due <= kws_lapsed_signins.at
    and (m.due, m.id) > (coalesce(kws_lapsed_signins.after_due, '-infinity'),
                         coalesce(kws_lapsed_signins.after_id, '00000000-0000-0000-0000-000000000000'))
  order by m.due, m.id
  limit greatest(1, least(coalesce(kws_lapsed_signins.max_rows, 100), 500));
end $$;

-- Delete one listed sign-in account. Its row is locked first, so a sign-in (which updates it) is either done, and
-- seen here, or waits and then finds no account. A users row made since listing stops it (the adult finished signing
-- in). Raises not_lapsed when the rule no longer holds.
create function kws_erase_signin(subject uuid, at timestamptz) returns void
language plpgsql security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
#variable_conflict use_variable
declare made timestamptz; seen timestamptz;
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  select a.created_at, a.last_sign_in_at into made, seen from auth.users a where a.id = subject for update;
  if not found then raise exception 'not_lapsed'; end if;
  if exists(select 1 from users u where u.auth_subject = subject) then raise exception 'not_lapsed'; end if;
  if made is null or greatest(((made at time zone 'UTC') + interval '24 months') at time zone 'UTC',
                              ((seen at time zone 'UTC') + interval '24 months') at time zone 'UTC') > at then
    raise exception 'not_lapsed';
  end if;
  delete from auth.users where id = subject;
end $$;

revoke all on function kws_set_access_days(integer), kws_legacy_cover(uuid),
  kws_lapsed_signins(timestamptz, integer, timestamptz, uuid), kws_erase_signin(uuid, timestamptz) from public, anon, authenticated;
grant execute on function kws_set_access_days(integer), kws_lapsed_signins(timestamptz, integer, timestamptz, uuid),
  kws_erase_signin(uuid, timestamptz) to service_role;
commit;
