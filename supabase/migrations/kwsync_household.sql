-- G3-SYNC: end-to-end encrypted household sync (docs/sync/G3-SYNC-DESIGN.md). Apply after kws_erasure.sql.
-- The server stores only public keys, wrapped keys and fixed-size ciphertext. It never sees a household key.
-- Only the service role can reach these tables, and only through the kwsync_* functions below, which take
-- the signed-in adult's users.id from the server (never from the browser).
--
-- The kwsync_* entry points are security definer (fixed search_path), so the service role needs no table rights.
-- Lock order in every function: users (key share), then sync_households, then sync_devices and sync_invites.
-- Account erasure (kwe_erase_account) locks users first too, and its delete cascades to sync_devices.
-- Changed during review (recovery_check, sync_user_calls): a dev or preview DB made from an earlier draft must be
-- reset before applying this file. Sync is off the launch list, so no real household exists yet.
begin;

create table sync_households (
  id             uuid primary key default gen_random_uuid(),
  epoch          integer not null default 1 check (epoch >= 1),
  version        bigint not null default 1 check (version >= 1),
  iv             text not null check (iv ~ '^[A-Za-z0-9+/]{16}$'),
  ciphertext     text not null check (length(ciphertext) = 32792 and ciphertext ~ '^[A-Za-z0-9+/]+=*$'),
  -- How many devices hold the current epoch's key. Fewer active devices than this means someone left
  -- or was erased, so the next device to sync must rotate before writing.
  keyed_devices  integer not null default 1 check (keyed_devices >= 0),
  recovery_wrap  jsonb,
  -- SHA-256 (hex) of a verifier derived from the printed recovery code. Recovering must present the verifier,
  -- so a stolen web session without the code cannot overwrite the record or add a device.
  recovery_check text check (recovery_check ~ '^[a-f0-9]{64}$'),
  -- The current epoch's key fingerprint sealed under the previous epoch's key ({"2": {...}}): a device accepts a
  -- new key only when the previous key opens a link naming that key's fingerprint. The link carries a hash, never
  -- the key, so an old key cannot be used to read later ones. Only the latest link is kept.
  key_links      jsonb not null default '{}'::jsonb check (jsonb_typeof(key_links) = 'object'),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check ((recovery_wrap is null) = (recovery_check is null))
);

create table sync_devices (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references sync_households(id) on delete cascade,
  user_id       uuid not null references users(id) on delete cascade,
  public_key    text not null unique check (length(public_key) = 124 and public_key ~ '^[A-Za-z0-9+/]+=*$'),
  status        text not null check (status in ('pending', 'active')),
  wrapped_key   jsonb,
  key_epoch     integer,
  created_at    timestamptz not null default now(),
  check ((status = 'active') = (wrapped_key is not null and key_epoch is not null))
);
create index sync_devices_household on sync_devices(household_id);
create index sync_devices_user on sync_devices(user_id);

create table sync_invites (
  token_hash    text primary key check (token_hash ~ '^[a-f0-9]{64}$'),
  household_id  uuid not null references sync_households(id) on delete cascade,
  created_by    uuid references users(id) on delete set null,
  expires_at    timestamptz not null,
  used_at       timestamptz
);
create index sync_invites_household on sync_invites(household_id);

-- Write calls per adult in the current ten-minute window (G3-SYNC rate limit). Leaving is never limited.
create table sync_user_calls (
  user_id       uuid primary key references users(id) on delete cascade,
  window_start  timestamptz not null,
  calls         integer not null check (calls >= 0)
);

alter table sync_households enable row level security;
alter table sync_devices enable row level security;
alter table sync_invites enable row level security;
alter table sync_user_calls enable row level security;
revoke all on sync_households, sync_devices, sync_invites, sync_user_calls from public, anon, authenticated, service_role;

-- A household whose last approved device has gone (left, removed or erased) holds ciphertext nobody can read:
-- delete it, with any browsers still asking to join.
create function kwsync_drop_empty() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from sync_households h where h.id in (select distinct o.household_id from gone o)
    and not exists (select 1 from sync_devices d where d.household_id = h.id and d.status = 'active');
  return null;
end $$;
create trigger kwsync_drop_empty after delete on sync_devices
  referencing old table as gone for each statement execute function kwsync_drop_empty();

/* ---------- helpers (not callable from outside) ---------- */

create function kwsync_lock_user(p_user uuid) returns void
language plpgsql set search_path = public, pg_temp as $$
begin
  perform 1 from users where id = p_user for key share;
  if not found then raise exception 'sync_no_user'; end if;
end $$;

/** For calls that add this adult to a household: one at a time per adult, so they can't end up in two. */
create function kwsync_lock_user_alone(p_user uuid) returns void
language plpgsql set search_path = public, pg_temp as $$
begin
  perform 1 from users where id = p_user for no key update;
  if not found then raise exception 'sync_no_user'; end if;
end $$;

/** At most 200 write calls per adult in ten minutes. Call after the user lock. */
create function kwsync_throttle(p_user uuid) returns void
language plpgsql set search_path = public, pg_temp as $$
declare used integer;
begin
  insert into sync_user_calls(user_id, window_start, calls) values (p_user, now(), 1)
  on conflict (user_id) do update set
    window_start = case when sync_user_calls.window_start <= now() - interval '10 minutes' then now() else sync_user_calls.window_start end,
    calls = case when sync_user_calls.window_start <= now() - interval '10 minutes' then 1 else sync_user_calls.calls + 1 end
  returning calls into used;
  if used > 200 then raise exception 'sync_slow_down'; end if;
end $$;

/** The caller's device, locked after its household. Raises unless it belongs to the caller and is active. */
create function kwsync_active(p_user uuid, p_device uuid) returns sync_households
language plpgsql set search_path = public, pg_temp as $$
declare h sync_households; hid uuid;
begin
  perform kwsync_lock_user(p_user);
  perform kwsync_throttle(p_user);
  select household_id into hid from sync_devices where id = p_device and user_id = p_user;
  if hid is null then raise exception 'sync_not_member'; end if;
  select * into h from sync_households where id = hid for update;
  if not found then raise exception 'sync_not_member'; end if;
  perform 1 from sync_devices where id = p_device and user_id = p_user and household_id = hid and status = 'active' for update;
  if not found then raise exception 'sync_not_member'; end if;
  return h;
end $$;

create function kwsync_valid_wrap(w jsonb) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select coalesce(w is not null and jsonb_typeof(w) = 'object'
    and (select array_agg(k order by k) from jsonb_object_keys(case when jsonb_typeof(w) = 'object' then w else '{}' end) k) = array['ct','epk','iv','salt','v']
    and w->'v' = '1'::jsonb
    and w->>'epk' ~ '^[A-Za-z0-9+/]{122}==$' and w->>'salt' ~ '^[A-Za-z0-9+/]{43}=$'
      and w->>'iv' ~ '^[A-Za-z0-9+/]{16}$' and w->>'ct' ~ '^[A-Za-z0-9+/]{64}$', false)
$$;

create function kwsync_valid_recovery(w jsonb) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select w is null or coalesce(jsonb_typeof(w) = 'object'
    and (select array_agg(k order by k) from jsonb_object_keys(case when jsonb_typeof(w) = 'object' then w else '{}' end) k) = array['ct','iv','salt','v']
    and w->'v' = '1'::jsonb
    and w->>'salt' ~ '^[A-Za-z0-9+/]{43}=$' and w->>'iv' ~ '^[A-Za-z0-9+/]{16}$'
      and w->>'ct' ~ '^[A-Za-z0-9+/]{64}$', false)
$$;

create function kwsync_valid_link(w jsonb) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select coalesce(w is not null and jsonb_typeof(w) = 'object'
    and (select array_agg(k order by k) from jsonb_object_keys(case when jsonb_typeof(w) = 'object' then w else '{}' end) k) = array['ct','iv','v']
    and w->'v' = '1'::jsonb
    and w->>'iv' ~ '^[A-Za-z0-9+/]{16}$' and w->>'ct' ~ '^[A-Za-z0-9+/]{64}$', false)
$$;

/** Compare-and-swap of the record inside an already locked household. Null when it went ahead. */
create function kwsync_cas(h sync_households, p_base_version bigint, p_iv text, p_ciphertext text) returns jsonb
language plpgsql set search_path = public, pg_temp as $$
begin
  if p_base_version <> h.version then
    return jsonb_build_object('ok', false, 'reason', 'clash', 'epoch', h.epoch, 'version', h.version);
  end if;
  update sync_households set version = version + 1, iv = p_iv, ciphertext = p_ciphertext, updated_at = now() where id = h.id;
  return null;
end $$;

/** True when someone left since the last key change: the household must rotate before anything else is added. */
create function kwsync_needs_rotate(h sync_households) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select (select count(*) from sync_devices where household_id = h.id and status = 'active') < h.keyed_devices
$$;

create function kwsync_in_other(p_user uuid, p_household uuid) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select exists(select 1 from sync_devices where user_id = p_user and household_id is distinct from p_household)
$$;

/* ---------- operations ---------- */

/** Start a household: the first device, already holding the epoch 1 key. */
create function kwsync_create(p_user uuid, p_household uuid, p_device uuid, p_public_key text, p_wrapped jsonb, p_iv text, p_ciphertext text,
  p_recovery jsonb, p_recovery_check text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  -- The browser picks both ids, because they are sealed into the record and the wrapped key before anything is sent.
  perform kwsync_lock_user_alone(p_user);
  perform kwsync_throttle(p_user);
  if kwsync_in_other(p_user, null) then raise exception 'sync_already_member'; end if;
  if not kwsync_valid_wrap(p_wrapped) or not kwsync_valid_recovery(p_recovery)
     or (p_recovery is null) <> (p_recovery_check is null) or coalesce(p_recovery_check !~ '^[a-f0-9]{64}$', false)
  then raise exception 'sync_invalid'; end if;
  insert into sync_households(id, iv, ciphertext, recovery_wrap, recovery_check) values (p_household, p_iv, p_ciphertext, p_recovery, p_recovery_check);
  insert into sync_devices(id, household_id, user_id, public_key, status, wrapped_key, key_epoch)
    values (p_device, p_household, p_user, p_public_key, 'active', p_wrapped, 1);
  return jsonb_build_object('household', p_household, 'device', p_device, 'epoch', 1, 'version', 1);
end $$;

/** What this device may see. A pending device sees only its own status. */
create function kwsync_state(p_user uuid, p_device uuid) returns jsonb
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
    'devices', coalesce((select jsonb_agg(jsonb_build_object(
        'id', x.id, 'status', x.status, 'mine', x.user_id = p_user, 'publicKey', x.public_key,
        'adult', left(u.email, 1) || '•••@' || split_part(u.email, '@', 2), 'adultId', md5(h.id::text || x.user_id::text),
        'joined', to_char(x.created_at at time zone 'Europe/London', 'YYYY-MM-DD')) order by x.created_at)
      from sync_devices x join users u on u.id = x.user_id where x.household_id = h.id), '[]'::jsonb));
end $$;

/**
 * Recovery after losing every device's key. The adult must be signed in and still have a device row in the
 * household. They get only the recovery wrap, which is useless without the printed code.
 */
create function kwsync_recovery(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare h sync_households;
begin
  select s.* into h from sync_households s where s.recovery_wrap is not null
    and exists(select 1 from sync_devices d where d.household_id = s.id and d.user_id = p_user and d.status = 'active');
  if not found then raise exception 'sync_no_recovery'; end if;
  return jsonb_build_object('household', h.id, 'epoch', h.epoch, 'recovery', h.recovery_wrap,
    'version', h.version, 'iv', h.iv, 'ciphertext', h.ciphertext,
    'active', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'publicKey', d.public_key))
      from sync_devices d where d.household_id = h.id and d.status = 'active'), '[]'::jsonb));
end $$;

/** Add this new device with the key it unwrapped from the printed code. It shows in the member list like any other. */
create function kwsync_recover(p_user uuid, p_household uuid, p_device uuid, p_public_key text, p_epoch integer, p_wrapped jsonb,
  p_base_version bigint, p_iv text, p_ciphertext text, p_proof text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare h sync_households; clash jsonb;
begin
  perform kwsync_lock_user_alone(p_user);
  perform kwsync_throttle(p_user);
  select * into h from sync_households where id = p_household for update;
  if not found or h.recovery_wrap is null
     or not exists(select 1 from sync_devices where household_id = h.id and user_id = p_user and status = 'active')
  then raise exception 'sync_no_recovery'; end if;
  -- Proof of the printed code before anything is touched: a signed-in session alone is not enough.
  if p_proof is null or p_proof !~ '^[A-Za-z0-9+/]{43}=$'
     or encode(sha256(decode(p_proof, 'base64')), 'hex') is distinct from h.recovery_check then raise exception 'sync_wrong_code'; end if;
  if p_epoch <> h.epoch then raise exception 'sync_stale_epoch'; end if;
  if not kwsync_valid_wrap(p_wrapped) then raise exception 'sync_invalid'; end if;
  if (select count(*) from sync_devices where household_id = h.id) >= 12 then raise exception 'sync_household_full'; end if;
  clash := kwsync_cas(h, p_base_version, p_iv, p_ciphertext);
  if clash is not null then return clash; end if;
  insert into sync_devices(id, household_id, user_id, public_key, status, wrapped_key, key_epoch)
    values (p_device, h.id, p_user, p_public_key, 'active', p_wrapped, h.epoch);
  update sync_households set keyed_devices = keyed_devices + 1 where id = h.id;
  return jsonb_build_object('ok', true, 'household', h.id, 'device', p_device, 'version', h.version + 1);
end $$;

/** Compare-and-swap write of the record. */
create function kwsync_put(p_user uuid, p_device uuid, p_epoch integer, p_base_version bigint, p_iv text, p_ciphertext text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare h sync_households;
begin
  h := kwsync_active(p_user, p_device);
  if kwsync_needs_rotate(h) then return jsonb_build_object('ok', false, 'reason', 'rotate'); end if;
  if p_epoch <> h.epoch then
    return jsonb_build_object('ok', false, 'reason', 'clash', 'epoch', h.epoch, 'version', h.version);
  end if;
  return coalesce(kwsync_cas(h, p_base_version, p_iv, p_ciphertext), jsonb_build_object('ok', true, 'version', h.version + 1));
end $$;

/** Store a hashed single-use invite. The token itself is shown once and never stored. */
create function kwsync_invite(p_user uuid, p_device uuid, p_token_hash text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare h sync_households;
begin
  h := kwsync_active(p_user, p_device);
  delete from sync_invites where household_id = h.id and (used_at is not null or expires_at <= now());
  if (select count(*) from sync_invites where household_id = h.id) >= 3 then raise exception 'sync_too_many_invites'; end if;
  if (select count(*) from sync_devices where household_id = h.id) >= 12 then raise exception 'sync_household_full'; end if;
  insert into sync_invites(token_hash, household_id, created_by, expires_at) values (p_token_hash, h.id, p_user, now() + interval '24 hours');
  return jsonb_build_object('expires', now() + interval '24 hours');
end $$;

create function kwsync_cancel_invites(p_user uuid, p_device uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare h sync_households;
begin
  h := kwsync_active(p_user, p_device);
  delete from sync_invites where household_id = h.id;
end $$;

/** Use an invite: adds a pending device with no key. A member must approve it after checking the safety code. */
create function kwsync_join(p_user uuid, p_token_hash text, p_public_key text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare hid uuid; did uuid;
begin
  perform kwsync_lock_user_alone(p_user);
  perform kwsync_throttle(p_user);
  select household_id into hid from sync_invites where token_hash = p_token_hash;
  if hid is null then raise exception 'sync_invite_invalid'; end if;
  perform 1 from sync_households where id = hid for update;
  perform 1 from sync_invites where token_hash = p_token_hash and household_id = hid and used_at is null and expires_at > now() for update;
  if not found then raise exception 'sync_invite_invalid'; end if;
  if kwsync_in_other(p_user, hid) then raise exception 'sync_already_member'; end if;
  if (select count(*) from sync_devices where household_id = hid) >= 12 then raise exception 'sync_household_full'; end if;
  if not exists(select 1 from sync_devices where household_id = hid and user_id = p_user)
     and (select count(distinct user_id) from sync_devices where household_id = hid) >= 6 then raise exception 'sync_household_full'; end if;
  update sync_invites set used_at = now() where token_hash = p_token_hash;
  insert into sync_devices(household_id, user_id, public_key, status) values (hid, p_user, p_public_key, 'pending') returning id into did;
  return jsonb_build_object('household', hid, 'device', did);
end $$;

/** A member approves a pending device by giving it the current key, wrapped to that device's public key. */
create function kwsync_approve(p_user uuid, p_device uuid, p_target uuid, p_epoch integer, p_wrapped jsonb,
  p_base_version bigint, p_iv text, p_ciphertext text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare h sync_households; clash jsonb;
begin
  -- The record written with the approval lists the new device in its encrypted roster, so both land together.
  h := kwsync_active(p_user, p_device);
  -- Someone left since the last key change: the key must change before anyone new gets it.
  if kwsync_needs_rotate(h) then return jsonb_build_object('ok', false, 'reason', 'rotate'); end if;
  if p_epoch <> h.epoch then raise exception 'sync_stale_epoch'; end if;
  if not kwsync_valid_wrap(p_wrapped) then raise exception 'sync_invalid'; end if;
  perform 1 from sync_devices where id = p_target and household_id = h.id and status = 'pending' for update;
  if not found then raise exception 'sync_no_request'; end if;
  clash := kwsync_cas(h, p_base_version, p_iv, p_ciphertext);
  if clash is not null then return clash; end if;
  update sync_devices set status = 'active', wrapped_key = p_wrapped, key_epoch = h.epoch
    where id = p_target and household_id = h.id and status = 'pending';
  update sync_households set keyed_devices = keyed_devices + 1 where id = h.id;
  return jsonb_build_object('ok', true, 'version', h.version + 1);
end $$;

create function kwsync_decline(p_user uuid, p_device uuid, p_target uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare h sync_households;
begin
  h := kwsync_active(p_user, p_device);
  delete from sync_devices where id = p_target and household_id = h.id and status = 'pending';
  if not found then raise exception 'sync_no_request'; end if;
end $$;

/**
 * Remove devices (none, to rotate after someone left) and rotate atomically: a new epoch, a new record and
 * the new key wrapped to exactly every remaining active device. Open invites are cancelled.
 */
create function kwsync_rotate(p_user uuid, p_device uuid, p_remove uuid[], p_epoch integer, p_base_version bigint,
  p_iv text, p_ciphertext text, p_wraps jsonb, p_recovery jsonb, p_link jsonb, p_remove_adults text[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare h sync_households; remaining uuid[]; given uuid[]; k text; gone uuid[];
begin
  h := kwsync_active(p_user, p_device);
  -- Removing an adult takes every browser of theirs, active or pending, as the server sees it now: a browser
  -- added or asking to join while the remover was deciding goes too.
  select coalesce(array_agg(d.id), '{}') into gone from sync_devices d
    where d.household_id = h.id and (d.id = any(coalesce(p_remove, '{}'))
      or md5(h.id::text || d.user_id::text) = any(coalesce(p_remove_adults, '{}')));
  if exists(select 1 from sync_devices d where d.id = p_device and d.id = any(gone)) then raise exception 'sync_invalid'; end if;
  if p_epoch <> h.epoch + 1 or p_base_version <> h.version then
    return jsonb_build_object('ok', false, 'reason', 'clash', 'epoch', h.epoch, 'version', h.version);
  end if;
  if exists(select 1 from unnest(coalesce(p_remove, '{}')) r where not exists(
      select 1 from sync_devices d where d.id = r and d.household_id = h.id)) then raise exception 'sync_invalid'; end if;
  -- A printed recovery code opens one key only, so a key change ends it (the sharing page says so).
  if jsonb_typeof(p_wraps) is distinct from 'object' or p_recovery is not null or not kwsync_valid_link(p_link) then
    raise exception 'sync_invalid';
  end if;
  for k in select jsonb_object_keys(p_wraps) loop
    if k !~ '^[0-9a-f-]{36}$' or not kwsync_valid_wrap(p_wraps->k) then raise exception 'sync_invalid'; end if;
  end loop;
  select coalesce(array_agg(id order by id), '{}') into remaining from sync_devices
    where household_id = h.id and status = 'active' and not (id = any(gone));
  select coalesce(array_agg(w::uuid order by w::uuid), '{}') into given from jsonb_object_keys(p_wraps) w;
  if remaining <> given then return jsonb_build_object('ok', false, 'reason', 'devices_changed'); end if;
  delete from sync_devices where household_id = h.id and id = any(gone);
  update sync_devices d set wrapped_key = p_wraps->(d.id::text), key_epoch = p_epoch where d.household_id = h.id and d.status = 'active';
  delete from sync_invites where household_id = h.id;
  update sync_households set epoch = p_epoch, version = version + 1, iv = p_iv, ciphertext = p_ciphertext,
    keyed_devices = array_length(remaining, 1), recovery_wrap = null, recovery_check = null,
    key_links = jsonb_build_object(p_epoch::text, p_link), updated_at = now() where id = h.id;
  return jsonb_build_object('ok', true, 'epoch', p_epoch, 'version', h.version + 1);
end $$;

/**
 * Leave: this device only, or every device of this adult. No one is emailed. The others rotate on their next
 * sync. Works for a pending device too.
 */
create function kwsync_leave(p_user uuid, p_device uuid, p_everywhere boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare hid uuid;
begin
  perform kwsync_lock_user(p_user);
  select household_id into hid from sync_devices where id = p_device and user_id = p_user;
  if hid is null then return; end if;
  perform 1 from sync_households where id = hid for update;
  delete from sync_devices where household_id = hid and user_id = p_user and (p_everywhere or id = p_device);
end $$;

revoke all on function kwsync_drop_empty(), kwsync_lock_user(uuid), kwsync_lock_user_alone(uuid), kwsync_throttle(uuid),
  kwsync_needs_rotate(sync_households), kwsync_active(uuid, uuid), kwsync_valid_wrap(jsonb),
  kwsync_valid_recovery(jsonb), kwsync_valid_link(jsonb), kwsync_cas(sync_households, bigint, text, text), kwsync_in_other(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function
  kwsync_create(uuid, uuid, uuid, text, jsonb, text, text, jsonb, text), kwsync_state(uuid, uuid), kwsync_recovery(uuid), kwsync_recover(uuid, uuid, uuid, text, integer, jsonb, bigint, text, text, text),
  kwsync_put(uuid, uuid, integer, bigint, text, text), kwsync_invite(uuid, uuid, text), kwsync_cancel_invites(uuid, uuid),
  kwsync_join(uuid, text, text), kwsync_approve(uuid, uuid, uuid, integer, jsonb, bigint, text, text), kwsync_decline(uuid, uuid, uuid),
  kwsync_rotate(uuid, uuid, uuid[], integer, bigint, text, text, jsonb, jsonb, jsonb, text[]), kwsync_leave(uuid, uuid, boolean)
  from public, anon, authenticated;
grant execute on function
  kwsync_create(uuid, uuid, uuid, text, jsonb, text, text, jsonb, text), kwsync_state(uuid, uuid), kwsync_recovery(uuid), kwsync_recover(uuid, uuid, uuid, text, integer, jsonb, bigint, text, text, text),
  kwsync_put(uuid, uuid, integer, bigint, text, text), kwsync_invite(uuid, uuid, text), kwsync_cancel_invites(uuid, uuid),
  kwsync_join(uuid, text, text), kwsync_approve(uuid, uuid, uuid, integer, jsonb, bigint, text, text), kwsync_decline(uuid, uuid, uuid),
  kwsync_rotate(uuid, uuid, uuid[], integer, bigint, text, text, jsonb, jsonb, jsonb, text[]), kwsync_leave(uuid, uuid, boolean)
  to service_role;
commit;
