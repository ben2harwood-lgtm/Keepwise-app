-- KW-RECHECK (dark): the yearly re-check reminder, an opt-in email like the quarterly check-in. Design: docs/YEARLY-RECHECK.md.
-- Apply after kwn_r113_notices.sql. Deliberately NOT in the hosted install list (docs/launch/HOSTED_SETUP_NOTES.md section 1):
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

-- As in kwn_r113_notices.sql, with the yearly re-check. The only change is its branch. It is an optional email there already.
create or replace function kwn_still_wanted(adult uuid, what text, send_key text, at timestamptz) returns boolean
language plpgsql set search_path = public, pg_temp as $$
begin
  if what in ('checkin', 'radar', 'recheck') then
    perform 1 from notice_choices c join users u on u.id = c.user_id
      where c.user_id = adult and u.email is not null and kwn_member_open(adult, at)
        and case what when 'checkin' then c.checkin_since when 'radar' then c.radar_since else c.recheck_since end <= least(at, kwn_period_start(send_key))
        -- Off and on again starts a new yearly series, so an email due in the old one is dropped.
        and (what <> 'recheck' or send_key like adult::text || ':' || to_char(c.recheck_since at time zone 'Europe/London', 'YYYYMMDD') || ':%')
      for share of c;
    return found;
  elsif what in ('renewal_early', 'renewal_late', 'renewal_monthly', 'cooling_off') then
    return kwn_renewal_wanted(adult, what, send_key, at);
  elsif what = 'payment_failed' then
    return exists (select 1 from kwn_due_payment_failed(at) d where d.user_id = adult and d.key = send_key);
  elsif what = 'gift_confirmation' then
    return exists (select 1 from billing_intents i cross join lateral kwn_due_gift_confirmations(at, split_part(i.session_id, '_', 2)) d
      where i.id::text = send_key and i.user_id = adult and d.key = send_key);
  end if;
  return kwn_required(what);
end $$;

revoke all on function kwn_set_recheck(uuid,boolean,timestamptz), kwn_due_recheck(timestamptz,integer),
  kwn_unsubscribe(uuid,text,timestamptz), kwn_still_wanted(uuid,text,text,timestamptz) from public, anon, authenticated;
grant execute on function kwn_set_recheck(uuid,boolean,timestamptz), kwn_due_recheck(timestamptz,integer),
  kwn_unsubscribe(uuid,text,timestamptz), kwn_still_wanted(uuid,text,text,timestamptz) to service_role;

commit;
