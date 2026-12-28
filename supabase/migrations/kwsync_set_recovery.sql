-- G3-SYNC: printed recovery codes after a key change, and who made the current one. Apply after kwsync_household.sql.
-- 1. Every key change (kwsync_rotate) deletes the recovery copy, so after anyone leaves or is removed a household had no
--    way back if every browser was then lost. Any approved adult can now make a new code for the current key
--    (kwsync_set_recovery). The server gets the same two values as at the start: the key locked with the code, and a
--    check value for the code. Neither lets the server unlock the key or work out the code.
-- 2. A new code replaces the old one, so nobody's printed code stops working unseen: the household keeps when the current
--    code was made and which account made it, and every approved adult sees "made by you" or "made by another adult" with
--    the date (kwsync_state). Both go when the code goes (a key change, or the household being deleted); the account is
--    cleared if that account is deleted.
-- 3. Invites: the browser now makes the invite code and sends only its SHA-256 (kwsync_invite is unchanged: it always
--    stored only the hash). The server sees the code itself only when the invite is used, to find it, and keeps nothing more.
-- Rollback: drop function kwsync_set_recovery(uuid, uuid, integer, jsonb, text); drop trigger kwsync_recovery_made on
--   sync_households; drop function kwsync_recovery_made(); re-apply kwsync_household.sql's kwsync_create and kwsync_state;
--   alter table sync_households drop column recovery_made_at, drop column recovery_made_by.
begin;

alter table sync_households
  add column recovery_made_at timestamptz,
  add column recovery_made_by uuid references users(id) on delete set null;

-- When the code goes (a key change sets recovery_wrap to null), so does the record of who made it and when.
create function kwsync_recovery_made() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.recovery_wrap is null then new.recovery_made_at := null; new.recovery_made_by := null; end if;
  return new;
end $$;
create trigger kwsync_recovery_made before insert or update on sync_households
  for each row execute function kwsync_recovery_made();
revoke all on function kwsync_recovery_made() from public, anon, authenticated, service_role;

/** Start a household (as in kwsync_household.sql), now noting who made its first recovery code and when. */
create or replace function kwsync_create(p_user uuid, p_household uuid, p_device uuid, p_public_key text, p_wrapped jsonb, p_iv text, p_ciphertext text,
  p_recovery jsonb, p_recovery_check text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform kwsync_lock_user_alone(p_user);
  perform kwsync_throttle(p_user);
  if kwsync_in_other(p_user, null) then raise exception 'sync_already_member'; end if;
  if not kwsync_valid_wrap(p_wrapped) or not kwsync_valid_recovery(p_recovery)
     or (p_recovery is null) <> (p_recovery_check is null) or coalesce(p_recovery_check !~ '^[a-f0-9]{64}$', false)
  then raise exception 'sync_invalid'; end if;
  insert into sync_households(id, iv, ciphertext, recovery_wrap, recovery_check, recovery_made_at, recovery_made_by)
    values (p_household, p_iv, p_ciphertext, p_recovery, p_recovery_check,
      case when p_recovery is null then null else now() end, case when p_recovery is null then null else p_user end);
  insert into sync_devices(id, household_id, user_id, public_key, status, wrapped_key, key_epoch)
    values (p_device, p_household, p_user, p_public_key, 'active', p_wrapped, 1);
  return jsonb_build_object('household', p_household, 'device', p_device, 'epoch', 1, 'version', 1);
end $$;

/** What this device may see (as in kwsync_household.sql), plus when the recovery code was made and whether by this adult. */
create or replace function kwsync_state(p_user uuid, p_device uuid) returns jsonb
language plpgsql security definer stable set search_path = public, pg_temp as $$
declare d sync_devices; h sync_households; active_count integer;
begin
  select * into d from sync_devices where id = p_device and user_id = p_user;
  if not found then return jsonb_build_object('status', 'none'); end if;
  if d.status = 'pending' then return jsonb_build_object('status', 'pending', 'household', d.household_id); end if;
  select * into h from sync_households where id = d.household_id;
  select count(*) into active_count from sync_devices where household_id = h.id and status = 'active';
  return jsonb_build_object(
    'status', 'active', 'household', h.id, 'epoch', h.epoch, 'version', h.version, 'iv', h.iv,
    'ciphertext', h.ciphertext, 'wrapped', d.wrapped_key, 'keyEpoch', d.key_epoch,
    'hasRecovery', h.recovery_wrap is not null, 'links', h.key_links, 'rotate', active_count < h.keyed_devices,
    'recoveryMadeOn', case when h.recovery_wrap is null or h.recovery_made_at is null then null
      else to_char(h.recovery_made_at at time zone 'Europe/London', 'YYYY-MM-DD') end,
    'recoveryMine', h.recovery_wrap is not null and h.recovery_made_by is not distinct from p_user,
    'devices', coalesce((select jsonb_agg(jsonb_build_object(
        'id', x.id, 'status', x.status, 'mine', x.user_id = p_user, 'publicKey', x.public_key,
        'adult', left(u.email, 1) || '•••@' || split_part(u.email, '@', 2), 'adultId', md5(h.id::text || x.user_id::text),
        'joined', to_char(x.created_at at time zone 'Europe/London', 'YYYY-MM-DD')) order by x.created_at)
      from sync_devices x join users u on u.id = x.user_id where x.household_id = h.id), '[]'::jsonb));
end $$;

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
  update sync_households set recovery_wrap = p_recovery, recovery_check = p_recovery_check,
    recovery_made_at = now(), recovery_made_by = p_user where id = h.id;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function kwsync_create(uuid, uuid, uuid, text, jsonb, text, text, jsonb, text), kwsync_state(uuid, uuid),
  kwsync_set_recovery(uuid, uuid, integer, jsonb, text) from public, anon, authenticated;
grant execute on function kwsync_create(uuid, uuid, uuid, text, jsonb, text, text, jsonb, text), kwsync_state(uuid, uuid),
  kwsync_set_recovery(uuid, uuid, integer, jsonb, text) to service_role;
commit;
