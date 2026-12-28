-- KW-RECHECK (dark): the yearly re-check reminder, an opt-in email like the quarterly check-in. Design: docs/YEARLY-RECHECK.md.
-- Apply after kwn_sending_fixes.sql. Deliberately NOT in the hosted install list (docs/launch/HOSTED_SETUP_NOTES.md section 1):
-- the local stack applies it only while KEEPWISE_YEARLY_RECHECK=1, as Circle phase 1 does with kw_circle.sql.
-- No new personal data: one opt-in time per adult. No household content and no email address is stored; the job reads
-- users.email at send time. Everything cascades when kwe_erase_account deletes the users row.
begin;

alter table notice_choices add column recheck_since timestamptz;

alter table notice_sends drop constraint notice_sends_kind_check;
alter table notice_sends add constraint notice_sends_kind_check
  check (kind in ('renewal_early','renewal_late','renewal_monthly','cooling_off','checkin','radar',
    'purchase_confirmation','purchase_confirmation_copy','acknowledgement','recheck','gift_confirmation','circle_drill','payment_failed'));

-- Turn the yearly re-check email on or off for one adult. Turning it on keeps its first opt-in time; off clears it.
-- Leaves the check-in and radar choices as they are.
create function kwn_set_recheck(adult uuid, wanted boolean, at timestamptz) returns void
language plpgsql set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from users where id = adult) then raise exception 'no_adult'; end if;
  insert into notice_choices as n (user_id, recheck_since, updated_at)
    values (adult, case when wanted then at end, at)
  on conflict (user_id) do update set
    recheck_since = case when wanted then coalesce(n.recheck_since, at) end,
    updated_at = at;
end $$;

-- One-click unsubscribe, now also for the yearly re-check. Unchanged for the check-in and radar.
create or replace function kwn_unsubscribe(adult uuid, what text, at timestamptz) returns void
language plpgsql set search_path = public, pg_temp as $$
begin
  if what not in ('checkin','radar','recheck') then raise exception 'kind'; end if;
  update notice_choices set
    checkin_since = case when what = 'checkin' then null else checkin_since end,
    radar_since = case when what = 'radar' then null else radar_since end,
    recheck_since = case when what = 'recheck' then null else recheck_since end,
    updated_at = at
  where user_id = adult;
end $$;

-- Yearly re-check reminders due now: on each UK-calendar anniversary of the opt-in (29 February falls on 28 February),
-- only while the adult's membership is open, never twice for one anniversary, and never within window_days of the last
-- one sent to that adult. The key names the opt-in day and the year, so opting in again starts a fresh series.
create function kwn_due_recheck(at timestamptz, window_days integer)
returns table (user_id uuid, email text, key text)
language sql stable set search_path = public, pg_temp as $$
  with d as (
    select c.user_id, u.email, (c.recheck_since at time zone 'Europe/London')::date as since,
      (at at time zone 'Europe/London')::date as today
    from notice_choices c join users u on u.id = c.user_id
    where c.recheck_since is not null and c.recheck_since <= at and u.email is not null
  ), c as (
    -- Whole years, counting an anniversary as reached on its UK day (date + years clamps 29 February to the 28th).
    select d.user_id, d.email, d.since, n.y - case when d.since + make_interval(years => n.y) > d.today then 1 else 0 end as years
    from d cross join lateral (select (extract(year from d.today) - extract(year from d.since))::integer as y) n
  )
  select c.user_id, c.email, c.user_id::text || ':' || to_char(c.since, 'YYYYMMDD') || ':y' || c.years
  from c
  where c.years >= 1 and kwn_member_open(c.user_id, at)
    and not exists (select 1 from notice_sends n where n.kind = 'recheck'
      and n.key = c.user_id::text || ':' || to_char(c.since, 'YYYYMMDD') || ':y' || c.years and n.state = 'sent')
    and not exists (select 1 from notice_sends n where n.kind = 'recheck' and n.user_id = c.user_id and n.state = 'sent'
      and n.sent_at > at - make_interval(days => window_days))
  order by c.user_id;
$$;

-- kwn_claim as in kwn_sending_fixes.sql, with the yearly re-check counted as an opt-in email (5 tries and the window
-- rule), not as a notice the law requires. The only changes are the 'recheck' lines.
create or replace function kwn_claim(adult uuid, what text, send_key text, at timestamptz, lease_minutes integer, window_hours integer)
returns table (id uuid, attempt integer, basis_at timestamptz)
language plpgsql set search_path = public, pg_temp as $$
declare claimed uuid; tries integer; basis timestamptz;
  statutory boolean := what not in ('checkin', 'radar', 'recheck');
  dated boolean := what in ('purchase_confirmation', 'cooling_off');
begin
  -- The adult first, as every deletion does, so the two can't deadlock.
  perform 1 from users u where u.id = adult for key share;
  -- Someone may have unsubscribed, or their membership ended, since the list was read. The lock makes an unsubscribe
  -- under way finish first. Required notices never depend on a choice.
  if not statutory then
    perform 1 from notice_choices c join users u on u.id = c.user_id
      where c.user_id = adult and u.email is not null and kwn_member_open(adult, at)
        and case what when 'checkin' then c.checkin_since when 'radar' then c.radar_since else c.recheck_since end <= at
        -- Off and on again starts a new yearly series, so an email due in the old one is dropped.
        and (what <> 'recheck' or send_key like adult::text || ':' || to_char(c.recheck_since at time zone 'Europe/London', 'YYYYMMDD') || ':%')
      for share of c;
    if not found then return; end if;
  end if;
  insert into notice_sends (user_id, kind, key, state, claimed_at, first_claimed_at, basis_at)
    values (adult, what, send_key, 'claimed', at, at, at)
  on conflict (kind, key) do nothing returning notice_sends.id, notice_sends.attempts, notice_sends.basis_at into claimed, tries, basis;
  if claimed is null then
    update notice_sends n set state = 'claimed', attempts = least(n.attempts + 1, 1000), claim = gen_random_uuid(), claimed_at = at, sent_at = null,
      ambiguous = n.ambiguous or n.state <> 'failed',
      basis_at = case when (n.state = 'failed' and not n.ambiguous)
          or (dated and kwn_days_before(at, coalesce(n.basis_at, n.first_claimed_at)) <> 0)
          or at >= coalesce(n.basis_at, n.first_claimed_at) + make_interval(hours => window_hours)
        then at else coalesce(n.basis_at, n.first_claimed_at) end
    where n.kind = what and n.key = send_key and n.user_id = adult and (statutory or n.attempts < 5) and n.delivered_at is null
      and ((n.state in ('failed','unknown')
            and n.claimed_at <= at - least(make_interval(mins => 5 * power(2, least(n.attempts, 10) - 1)::integer), interval '6 hours'))
        or (n.state = 'claimed' and n.claimed_at < at - make_interval(mins => lease_minutes))
        or (statutory and n.state = 'sent' and n.delivered_at is null and n.sent_at <= at - interval '24 hours'))
      and (statutory or (n.state = 'failed' and not n.ambiguous) or at < n.first_claimed_at + make_interval(hours => window_hours))
    returning n.id, n.attempts, n.basis_at into claimed, tries, basis;
  end if;
  if claimed is not null then id := claimed; attempt := tries; basis_at := basis; return next; end if;
end $$;

revoke all on function kwn_set_recheck(uuid,boolean,timestamptz), kwn_due_recheck(timestamptz,integer),
  kwn_unsubscribe(uuid,text,timestamptz), kwn_claim(uuid,text,text,timestamptz,integer,integer) from public, anon, authenticated;
grant execute on function kwn_set_recheck(uuid,boolean,timestamptz), kwn_due_recheck(timestamptz,integer),
  kwn_unsubscribe(uuid,text,timestamptz), kwn_claim(uuid,text,text,timestamptz,integer,integer) to service_role;

commit;
