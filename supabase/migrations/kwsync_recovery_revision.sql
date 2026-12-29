-- G3-SYNC: a revision for the printed recovery code (Astra roll-93 Q01 J01-2). Apply after kwsync_set_recovery.sql.
-- Two adults who both press "Make a new recovery code" were both told it worked, though only the later code opened
-- the key: the earlier one, maybe already printed, had been replaced unseen. Each change of the recovery copy now
-- raises recovery_rev (a new code, or a key change deleting it), kwsync_state shows it, and kwsync_set_recovery
-- replaces the copy only for the revision the browser last read. A stale request changes nothing and says so.
-- Rollback: drop function kwsync_set_recovery(uuid, uuid, integer, integer, jsonb, text); re-apply
--   kwsync_set_recovery.sql's kwsync_recovery_made, kwsync_state and kwsync_set_recovery (with its grants);
--   alter table sync_households drop column recovery_rev.
begin;

alter table sync_households add column if not exists recovery_rev integer not null default 0 check (recovery_rev >= 0);

-- When the code goes, so does the record of who made it and when (as before). Any change to the recovery copy, made
-- by whichever function, raises the revision, so no path can replace a code without the revision showing it.
create or replace function kwsync_recovery_made() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.recovery_wrap is null then new.recovery_made_at := null; new.recovery_made_by := null; end if;
  if tg_op = 'UPDATE' then
    new.recovery_rev := old.recovery_rev;
    if new.recovery_wrap is distinct from old.recovery_wrap or new.recovery_check is distinct from old.recovery_check then
      new.recovery_rev := old.recovery_rev + 1;
    end if;
  end if;
  return new;
end $$;
revoke all on function kwsync_recovery_made() from public, anon, authenticated, service_role;

/** What this device may see (as in kwsync_set_recovery.sql), plus the recovery copy's revision. */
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
    'recoveryRev', h.recovery_rev,
    'recoveryMadeOn', case when h.recovery_wrap is null or h.recovery_made_at is null then null
      else to_char(h.recovery_made_at at time zone 'Europe/London', 'YYYY-MM-DD') end,
    'recoveryMine', h.recovery_wrap is not null and h.recovery_made_by is not distinct from p_user,
    'devices', coalesce((select jsonb_agg(jsonb_build_object(
        'id', x.id, 'status', x.status, 'mine', x.user_id = p_user, 'publicKey', x.public_key,
        'adult', left(u.email, 1) || '•••@' || split_part(u.email, '@', 2), 'adultId', md5(h.id::text || x.user_id::text),
        'joined', to_char(x.created_at at time zone 'Europe/London', 'YYYY-MM-DD')) order by x.created_at)
      from sync_devices x join users u on u.id = x.user_id where x.household_id = h.id), '[]'::jsonb));
end $$;

drop function if exists kwsync_set_recovery(uuid, uuid, integer, jsonb, text);
/** A new recovery code for the current key, only over the revision the browser read (p_recovery_rev). */
create or replace function kwsync_set_recovery(p_user uuid, p_device uuid, p_epoch integer, p_recovery_rev integer, p_recovery jsonb, p_recovery_check text)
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
  -- Another adult (or another of this adult's browsers) changed the code since this browser read it: nothing is
  -- replaced, so their code keeps working, and the browser shows the current one before anyone decides again.
  if p_recovery_rev is distinct from h.recovery_rev then
    return jsonb_build_object('ok', false, 'reason', 'recovery_changed', 'recoveryRev', h.recovery_rev);
  end if;
  -- The plan itself didn't change, so updated_at and the version stay as they are.
  update sync_households set recovery_wrap = p_recovery, recovery_check = p_recovery_check,
    recovery_made_at = now(), recovery_made_by = p_user where id = h.id;
  return jsonb_build_object('ok', true, 'recoveryRev', h.recovery_rev + 1);
end $$;

revoke all on function kwsync_state(uuid, uuid), kwsync_set_recovery(uuid, uuid, integer, integer, jsonb, text) from public, anon, authenticated;
grant execute on function kwsync_state(uuid, uuid), kwsync_set_recovery(uuid, uuid, integer, integer, jsonb, text) to service_role;
commit;
