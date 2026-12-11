-- KW-S2: leave every shared household from the account page, whether sharing is live or paused, and without the
-- browser that joined (Astra post-merge review of PR 60). Apply after kwsync_household.sql.
-- Rollback: drop function kws_household_browsers(uuid), kws_leave_households(uuid).
begin;

-- How many of this adult's browsers are registered in a shared household (waiting or approved).
create function kws_household_browsers(adult uuid) returns integer
language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::integer from sync_devices where user_id = adult
$$;

-- Leave every household: the same call as the sharing screen's "leave everywhere", once per household.
create function kws_leave_households(adult uuid) returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare d record; n integer := 0;
begin
  for d in select distinct on (household_id) id from sync_devices where user_id = adult order by household_id, id loop
    perform kwsync_leave(adult, d.id, true);
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function kws_household_browsers(uuid), kws_leave_households(uuid) from public, anon, authenticated;
grant execute on function kws_household_browsers(uuid), kws_leave_households(uuid) to service_role;
commit;
