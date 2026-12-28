-- G3-SYNC: a new printed recovery code for a household that has none, or to replace the old one. Apply after
-- kwsync_household.sql. Every key change (kwsync_rotate) deletes the recovery copy, so after anyone leaves or is removed a
-- household had no way back if every browser was then lost. Any approved adult can now make a new code for the current key.
-- The server gets the same two values as at the start: the key locked with the code, and a check value for the code.
-- Neither lets the server unlock the key or work out the code. Every approved adult sees whether a code exists (kwsync_state).
-- Rollback: drop function kwsync_set_recovery(uuid, uuid, integer, jsonb, text).
begin;

create function kwsync_set_recovery(p_user uuid, p_device uuid, p_epoch integer, p_recovery jsonb, p_recovery_check text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare h sync_households;
begin
  h := kwsync_active(p_user, p_device);
  -- Someone left since the last key change: the key changes first, so a code never opens a key a leaver still holds.
  if kwsync_needs_rotate(h) then return jsonb_build_object('ok', false, 'reason', 'rotate'); end if;
  if p_epoch <> h.epoch then raise exception 'sync_stale_epoch'; end if;
  if p_recovery is null or not kwsync_valid_recovery(p_recovery) or coalesce(p_recovery_check !~ '^[a-f0-9]{64}$', true) then
    raise exception 'sync_invalid';
  end if;
  -- The plan itself didn't change, so updated_at and the version stay as they are.
  update sync_households set recovery_wrap = p_recovery, recovery_check = p_recovery_check where id = h.id;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function kwsync_set_recovery(uuid, uuid, integer, jsonb, text) from public, anon, authenticated;
grant execute on function kwsync_set_recovery(uuid, uuid, integer, jsonb, text) to service_role;
commit;
