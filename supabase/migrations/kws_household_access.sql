-- KW-S2 household access: the membership is "for the whole household", so an adult whose approved browser is in a
-- member's sync household gets that member's access window. Apply after kwsync_household.sql.
-- Rollback: drop function kws_household_window(uuid).
begin;

-- The latest access window among the OTHER adults who share an approved (active) browser household with this adult.
-- Both sides must be active: a pending join request never opens anything, and leaving, removal or erasure (which
-- cascades to sync_devices) closes it at once. Only auto-renewing windows (kws_access_window) are inherited;
-- a household window is never passed on again (no chains), because it is computed from the payer's own window.
-- Returns no row when the adult is in no household or no co-member has a window. Never names the payer.
create function kws_household_window(adult uuid) returns table(access_starts timestamptz, access_ends timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select w.access_starts, w.access_ends
  from (select distinct theirs.user_id
        from sync_devices mine
        join sync_devices theirs on theirs.household_id = mine.household_id and theirs.status = 'active'
          and theirs.user_id <> adult
        where mine.user_id = adult and mine.status = 'active') co
  cross join lateral kws_access_window(co.user_id) w
  -- An open window first (so a founding window that has not started never hides one that is open now), then the latest end.
  order by (w.access_starts <= now() and w.access_ends > now()) desc, w.access_ends desc, w.access_starts asc
  limit 1
$$;

revoke all on function kws_household_window(uuid) from public, anon, authenticated;
grant execute on function kws_household_window(uuid) to service_role;
commit;
