-- KW-S2 retention: the privacy notice keeps an account "until you ask us to delete it, or 24 months after your
-- membership ends". Apply after kws_erasure.sql.
-- Rollback: drop function kws_erase_lapsed(uuid, text, timestamptz); drop function kws_lapsed_members(timestamptz,
--   integer, timestamptz, uuid); drop function kws_membership_due(uuid).
begin;

-- When an adult's membership ended, or null when the rule does not apply to them yet:
--   * only auto-renewing memberships (billing_subscriptions) count, and only with proof of payment: at least one
--     paid invoice in billing_payments. A subscription that was never paid is not a membership.
--   * every one of the adult's subscriptions must have ended: a terminal status (canceled or incomplete_expired)
--     and ended_at set, so a live row carrying a stale end date never counts. Each ended_at is when Stripe ended
--     that subscription (at the end of a cancelled period, or at once for a refund-and-end), and the latest of
--     their 24-month anniversaries starts the clock (see below). A past-due subscription has not ended.
--   * an adult with any one-off (pre-subscription) membership is never listed. One-off access is worked out by
--     sign-in from payment times and MEMBERSHIP_ACCESS_DAYS (open-ended when unset), which SQL cannot see, so
--     those accounts are left for a person to review rather than risk erasing a current member.
-- Returns when the account is due for deletion: the latest of each subscription's own anniversary, worked out in
-- UTC (ended_at as a UTC wall time + 24 calendar months; 29 February clamps to 28 February). Taking the latest
-- anniversary, not the anniversary of the latest end, means no subscription is ever deleted before its own date.
-- Pinned to UTC whatever the session's TimeZone.
create function kws_membership_due(adult uuid) returns timestamptz
language sql stable set search_path = public, pg_temp set timezone = 'UTC' as $$
  select case
    when exists(select 1 from purchases p where p.user_id = adult) then null
    when exists(select 1 from subscriptions l where l.user_id = adult or l.billing_user_id = adult) then null
    when exists(select 1 from billing_intents i where i.user_id = adult and (i.paid_at is not null or i.refunded)
                  and not exists(select 1 from billing_subscriptions s where s.intent_id = i.id)) then null
    when not exists(select 1 from billing_subscriptions s join billing_payments p on p.subscription_id = s.id
                  where s.user_id = adult) then null
    when exists(select 1 from billing_subscriptions s where s.user_id = adult
                  and (s.ended_at is null or s.status not in ('canceled','incomplete_expired'))) then null
    else (select max(((s.ended_at at time zone 'UTC') + interval '24 months') at time zone 'UTC')
          from billing_subscriptions s where s.user_id = adult)
  end
$$;

-- Adults due for deletion by `at` (the run time), inclusive, in a stable order from after a (due, id) cursor.
-- `at` is required and may not be later than the database's own time.
create function kws_lapsed_members(at timestamptz, max_rows integer default 100,
    after_due timestamptz default '-infinity', after_id uuid default '00000000-0000-0000-0000-000000000000')
  returns table(user_id uuid, auth_subject uuid, due timestamptz)
language plpgsql stable set search_path = public, pg_temp set timezone = 'UTC' as $$
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  return query
  select m.id, m.auth_subject, m.due from (
    select u.id, u.auth_subject, kws_membership_due(u.id) as due
    from users u
    where u.auth_subject is not null
      and exists(select 1 from billing_subscriptions s where s.user_id = u.id)
  ) m
  where m.due is not null and m.due <= kws_lapsed_members.at
    and (m.due, m.id) > (coalesce(kws_lapsed_members.after_due, '-infinity'),
                         coalesce(kws_lapsed_members.after_id, '00000000-0000-0000-0000-000000000000'))
  order by m.due, m.id
  limit greatest(1, least(coalesce(kws_lapsed_members.max_rows, 100), 500));
end $$;

-- Erase one listed adult, re-checking the rule under the same locks as erasure (subscriptions, then the user),
-- so a membership bought, renewed or revived after listing stops it. Raises not_lapsed when the rule no longer holds.
create function kws_erase_lapsed(subject uuid, receipt_hash text, at timestamptz) returns void
language plpgsql security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
#variable_conflict use_variable
declare uid uuid; due timestamptz;
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  select id into uid from users where auth_subject = subject;
  if uid is null then raise exception 'not_lapsed'; end if;
  perform 1 from billing_subscriptions s where s.user_id = uid order by s.id for update;
  perform 1 from users where id = uid for update;
  due := kws_membership_due(uid);
  if due is null or due > at then raise exception 'not_lapsed'; end if;
  perform kwe_erase_account(subject, receipt_hash, '[]'::jsonb);
end $$;

revoke all on function kws_membership_due(uuid),
  kws_lapsed_members(timestamptz, integer, timestamptz, uuid), kws_erase_lapsed(uuid, text, timestamptz)
  from public, anon, authenticated;
-- kws_lapsed_members runs with the caller's rights, so the service role also needs the helper.
grant execute on function kws_membership_due(uuid),
  kws_lapsed_members(timestamptz, integer, timestamptz, uuid), kws_erase_lapsed(uuid, text, timestamptz) to service_role;
commit;
