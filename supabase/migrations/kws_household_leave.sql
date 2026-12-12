-- KW-S2: leave every shared household from the account page, whether sharing is live or paused, and without the
-- browser that joined (Astra post-merge review of PR 60). Apply after kwsync_household.sql.
-- Rollback: drop function kws_household_browsers(uuid), kws_leave_households(uuid).
begin;

-- How many of this adult's browsers are registered in a shared household (waiting or approved).
-- Answers {"browsers": n} (jsonb, like the kwsync_* calls).
create function kws_household_browsers(adult uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('browsers', count(*)::integer) from sync_devices where user_id = adult
$$;

-- Leave every household. Takes the adult's row first (the lock a join takes, so no join can land meanwhile), then
-- each household in turn (the same order as kwsync_leave) and removes every browser of this adult in it. Repeats
-- until none are left, then checks: it never reports success while any browser of this adult is still listed.
-- Answers {"left": n}, the number of households left.
create function kws_leave_households(adult uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare hid uuid; n integer := 0;
begin
  perform kwsync_lock_user_alone(adult);
  loop
    select household_id into hid from sync_devices where user_id = adult order by household_id limit 1;
    exit when hid is null;
    perform 1 from sync_households where id = hid for update;
    delete from sync_devices where household_id = hid and user_id = adult;
    n := n + 1;
    if n > 100 then raise exception 'leave_incomplete'; end if;
    hid := null;
  end loop;
  if exists(select 1 from sync_devices where user_id = adult) then raise exception 'leave_incomplete'; end if;
  return jsonb_build_object('left', n);
end $$;

revoke all on function kws_household_browsers(uuid), kws_leave_households(uuid) from public, anon, authenticated;
grant execute on function kws_household_browsers(uuid), kws_leave_households(uuid) to service_role;
commit;
