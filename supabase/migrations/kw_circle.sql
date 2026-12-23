-- KW-CIRCLE1. Optional internal test database only, after kws_plus_upgrade.sql.
-- No sync_devices row, household access, account grant, billing change or notice.
begin;
create table public.kw_circles (
  id uuid primary key default gen_random_uuid(),
  payer uuid not null unique references public.users(id) on delete cascade,
  guest uuid unique references public.users(id) on delete cascade,
  invite_hash text unique check (invite_hash ~ '^[0-9a-f]{64}$'),
  invite_until timestamptz,
  window_start timestamptz not null,
  window_end timestamptz not null,
  iv text not null check (iv ~ '^[A-Za-z0-9+/]{16}$'),
  ct text not null check (length(ct) = 32792 and ct ~ '^[A-Za-z0-9+/]+==$'),
  check (guest <> payer),
  check ((guest is null) = (invite_hash is not null)),
  check ((guest is null) = (invite_until is not null))
);
alter table public.kw_circles enable row level security;
revoke all on public.kw_circles from public, anon, authenticated, service_role;

-- The caller is the server, after verification of the tester and explicit consent.
-- Serialize the two slots across BOTH roles so concurrent accepts cannot build chains.
create function public.kw_circle(p_actor uuid, p_action text, p_hash text default null,
  p_sealed jsonb default null, p_id uuid default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c kw_circles;
  starts timestamptz;
  ends timestamptz;
  denied constant jsonb := '{"status":"denied"}';
  empty_plan constant jsonb := '{"status":"none"}';
begin
  if p_actor is null or not exists(select 1 from users where id = p_actor and auth_subject is not null)
    then return denied; end if;
  lock table kw_circles in share row exclusive mode;

  -- Restrict this test to the original paid window. Recheck refunds and early ends
  -- on every read/write. A later purchase must never revive an old invitation.
  delete from kw_circles x where x.invite_until <= now() or x.window_end <= now()
    or not exists (select 1 from kws_subscription_window(x.payer) w
      where w.access_starts = x.window_start and w.access_starts <= now() and w.access_ends > now());

  if p_action = 'remove' then
    delete from kw_circles where id = p_id and p_actor in (payer, guest);
    if not found then return denied; end if;
    return empty_plan;
  end if;

  select * into c from kw_circles where p_actor in (payer, guest);
  if p_action = 'state' then
    if not found then return empty_plan; end if;
  elsif found then
    return denied;
  elsif p_action = 'invite' then
    select w.access_starts, w.access_ends into starts, ends from kws_subscription_window(p_actor) w
      where w.access_starts <= now() and w.access_ends > now();
    if not found or p_hash is null or p_sealed is null or (p_sealed - 'ct' - 'iv') <> '{}'::jsonb
      then return denied; end if;
    insert into kw_circles(payer, invite_hash, invite_until, window_start, window_end, iv, ct)
      values(p_actor, p_hash, now() + interval '24 hours', starts, ends, p_sealed->>'iv', p_sealed->>'ct')
      returning * into c;
  elsif p_action = 'accept' then
    update kw_circles set guest = p_actor, invite_hash = null, invite_until = null
      where invite_hash = p_hash and guest is null and payer <> p_actor and invite_until > now()
      returning * into c;
    if not found then return denied; end if;
  else
    return denied;
  end if;

  if c.guest = p_actor then
    return jsonb_build_object('status','guest','id',c.id,'sealed',jsonb_build_object('iv',c.iv,'ct',c.ct));
  end if;
  return jsonb_build_object('status',case when c.guest is null then 'pending' else 'owner' end,'id',c.id);
end $$;
revoke all on function public.kw_circle(uuid,text,text,jsonb,uuid) from public, anon, authenticated;
grant execute on function public.kw_circle(uuid,text,text,jsonb,uuid) to service_role;
commit;
