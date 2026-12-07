-- KW-S2 retention: the privacy notice says an account is kept "until you ask us to delete it, or 24 months
-- after your membership ends". This lists the members whose membership ended before a cutoff, for the server
-- to erase through the same kwe_erase_account path as self-service deletion. Read only. Apply after
-- kws_erasure.sql. Rollback: drop function kws_lapsed_members(timestamptz, integer).
begin;

-- When each adult's membership ended, or null while any membership is live or has never ended.
--   Subscriptions: least(last unrefunded paid period end, ended_at), or ended_at when nothing stayed paid.
--   One-off (pre-subscription) memberships not bound to a subscription: the refund time for a refunded one,
--   otherwise its period end.
-- An adult with no paid membership has no row: the 24-month rule is about memberships that ended.
create function kws_lapsed_members(cutoff timestamptz, max_rows integer default 100)
  returns table(user_id uuid, auth_subject uuid, membership_ended timestamptz)
language sql stable set search_path = public, pg_temp as $$
  with ends as (
    select s.user_id,
      case when s.ended_at is null
             or s.status in ('incomplete','trialing','active','past_due','unpaid','paused') then 'infinity'::timestamptz
           else coalesce(least((select max(p.period_end) from billing_payments p
                                 where p.subscription_id = s.id and not p.refunded), s.ended_at), s.ended_at)
      end as ended
    from billing_subscriptions s
    where s.user_id is not null
      and (s.status <> 'incomplete_expired' or exists(select 1 from billing_payments p where p.subscription_id = s.id))
    union all
    select i.user_id,
      case when i.refunded and i.lifecycle_kind = 'refunded' and i.lifecycle_at is not null then i.lifecycle_at
           else i.period_end end
    from billing_intents i
    where i.paid_at is not null
      and not exists(select 1 from billing_subscriptions s where s.intent_id = i.id)
  )
  select u.id, u.auth_subject, max(e.ended)
  from ends e join users u on u.id = e.user_id
  where u.auth_subject is not null
  group by u.id, u.auth_subject
  having max(e.ended) < kws_lapsed_members.cutoff
  order by max(e.ended), u.id
  limit greatest(1, least(kws_lapsed_members.max_rows, 500))
$$;

revoke all on function kws_lapsed_members(timestamptz, integer) from public, anon, authenticated;
grant execute on function kws_lapsed_members(timestamptz, integer) to service_role;
commit;
