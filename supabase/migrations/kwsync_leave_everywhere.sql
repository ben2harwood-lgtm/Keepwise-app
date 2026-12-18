-- Leave on all my browsers: every browser of this adult is removed, even when the browser asking was already
-- removed (its row gone). Before, the function returned early in that case and the other browsers kept access
-- while the screen reported them taken off (Astra, PR 74 review 4). Lock order as everywhere else:
-- user, then each household, then its devices.
begin;
create or replace function kwsync_leave(p_user uuid, p_device uuid, p_everywhere boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare hid uuid;
begin
  perform kwsync_lock_user(p_user);
  if p_everywhere then
    for hid in select distinct household_id from sync_devices where user_id = p_user order by household_id loop
      perform 1 from sync_households where id = hid for update;
      delete from sync_devices where household_id = hid and user_id = p_user;
    end loop;
    return;
  end if;
  select household_id into hid from sync_devices where id = p_device and user_id = p_user;
  if hid is null then return; end if;
  perform 1 from sync_households where id = hid for update;
  delete from sync_devices where household_id = hid and user_id = p_user and id = p_device;
end $$;
revoke all on function kwsync_leave(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function kwsync_leave(uuid, uuid, boolean) to service_role;
commit;
