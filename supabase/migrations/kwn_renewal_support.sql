-- After kwn_confirmation.sql. Look beyond the due list so a failed early email stays
-- visible when the second reminder takes over, even after the renewal date passes.
begin;
create function kwn_renewal_support(at timestamptz, lease_minutes integer)
returns table (kind text, unresolved bigint)
language sql stable set search_path = public, pg_temp as $$
  select n.kind, count(*)
  from notice_sends n
  where n.kind in ('renewal_early', 'renewal_late', 'renewal_monthly')
    and n.delivered_at is null
    and (n.state in ('failed', 'unknown')
      or (n.state = 'claimed' and n.claimed_at < at - make_interval(mins => lease_minutes))
      or (n.state = 'sent' and n.sent_at <= at - interval '24 hours')
      -- An accepted retry does not clear the original failure until delivery.
      or n.attempts > 1)
  group by n.kind
  order by n.kind;
$$;
revoke all on function kwn_renewal_support(timestamptz, integer) from public, anon, authenticated;
grant execute on function kwn_renewal_support(timestamptz, integer) to service_role;
commit;
