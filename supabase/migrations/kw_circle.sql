-- KW-CIRCLE1 and KW-CIRCLE2. Optional internal test database only, after kws_plus_upgrade.sql.
-- Idempotent: running this file again changes nothing. Phase 2 below adds tables; phase 1 is unchanged.
-- No sync_devices row, household access, account grant, billing change or notice.
begin;
create table if not exists public.kw_circles (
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

-- Both phases check pair membership under the same lock. Keep it until the
-- transaction ends so concurrent invitations and accepts cannot build chains.
create or replace function public.kw_circle_purge_pairs() returns void
language plpgsql set search_path = public, pg_temp as $$
begin
  lock table kw_circles in share row exclusive mode;
  -- The original paid window is a hard limit, even on renewal.
  delete from kw_circles x where x.invite_until <= now() or x.window_end <= now()
    or not exists (select 1 from kws_subscription_window(x.payer) w
      where w.access_starts = x.window_start and w.access_starts <= now() and w.access_ends > now());
end $$;
revoke all on function public.kw_circle_purge_pairs() from public, anon, authenticated, service_role;

-- The caller is the server, after verification of the tester and explicit consent.
create or replace function public.kw_circle(p_actor uuid, p_action text, p_hash text default null,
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
  perform kw_circle_purge_pairs();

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

-- KW-CIRCLE2. Circle phase 2: one payer and invited adults, up to 4 households and 8 adults.
-- Same gating as phase 1 (named local testers only, never production). Fixed keys only: no free text,
-- no names, no child data. Each adult opts in themselves and can leave at once. Keys must match
-- lib/circle/phase2.ts (tests/circle2.test.ts compares them).
create table if not exists public.kw_circle2_groups (
  id uuid primary key default gen_random_uuid(),
  payer uuid not null unique references public.users(id) on delete cascade,
  window_start timestamptz not null,
  window_end timestamptz not null,
  shared text[] not null default '{}'::text[]
    check (cardinality(shared) <= 6 and shared <@ array['callback','contacts','phrase','pause','updates','two-step']::text[])
);
create table if not exists public.kw_circle2_members (
  member uuid primary key references public.users(id) on delete cascade,
  circle uuid not null references public.kw_circle2_groups(id) on delete cascade,
  seat smallint not null check (seat between 1 and 8),
  household smallint not null check (household between 1 and 4),
  tasks text[] not null default '{}'::text[]
    check (cardinality(tasks) <= 6 and tasks <@ array['callback','contacts','phrase','pause','updates','two-step']::text[]),
  reminders_on boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (circle, seat)
);
create table if not exists public.kw_circle2_invites (
  hash text primary key check (hash ~ '^[0-9a-f]{64}$'),
  circle uuid not null references public.kw_circle2_groups(id) on delete cascade,
  seat smallint not null check (seat between 2 and 8),
  household smallint not null check (household between 1 and 4),
  until timestamptz not null,
  unique (circle, seat)
);
create table if not exists public.kw_circle2_drills (
  id uuid primary key default gen_random_uuid(),
  member uuid not null references public.kw_circle2_members(member) on delete cascade,
  kind text not null check (kind in ('code-word','callback','pause')),
  due date not null,
  reminder text not null default 'none' check (reminder in ('none','claimed','sent')),
  unique (member, kind, due)
);
-- A practice has at most one reminder per UK date. Keep that day's key across attempts,
-- but give each worker a fresh lease. Earlier days' outcomes stay in notice_sends.
alter table public.kw_circle2_drills
  add column if not exists reminder_on date,
  add column if not exists reminder_id uuid,
  add column if not exists reminder_lease uuid,
  add column if not exists reminder_claimed_at timestamptz;
create unique index if not exists kw_circle2_drill_lease on public.kw_circle2_drills(reminder_lease)
  where reminder_lease is not null;
-- Preserve the original provider and ledger key for any pre-upgrade attempt on its UK date.
update public.kw_circle2_drills d
  set reminder_on = (n.claimed_at at time zone 'Europe/London')::date, reminder_id = d.id,
      reminder_claimed_at = n.claimed_at
  from public.notice_sends n
  where d.reminder_on is null and n.kind = 'circle_drill' and n.key = 'circle-drill:' || d.id;

create table if not exists public.kw_circle2_checkins (
  member uuid not null references public.kw_circle2_members(member) on delete cascade,
  name text not null check (name in ('code-word','callback-number','phone-updates','email-sign-in','bank-alerts')),
  checked_on date not null,
  primary key (member, name, checked_on)
);
do $$ declare t text; begin
  foreach t in array array['kw_circle2_groups','kw_circle2_members','kw_circle2_invites','kw_circle2_drills','kw_circle2_checkins'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', t);
  end loop;
end $$;

-- Caps live in the database: a backstop even if a caller skips the RPC. Seats are shared by joined
-- adults and pending invitations, so a cap can never be passed by accepting.
create or replace function public.kw_circle2_caps() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare adults int; homes int; taken int;
begin
  select count(*), count(distinct s.household), count(*) filter (where s.seat = new.seat)
    into adults, homes, taken
    from (select seat, household from kw_circle2_members where circle = new.circle
          union all select seat, household from kw_circle2_invites where circle = new.circle) s;
  if adults > 8 or homes > 4 then raise exception 'circle_cap'; end if;
  if taken > 1 then raise exception 'circle_seat'; end if;
  return null;
end $$;
drop trigger if exists kw_circle2_member_caps on public.kw_circle2_members;
create constraint trigger kw_circle2_member_caps after insert or update on public.kw_circle2_members
  for each row execute function public.kw_circle2_caps();
drop trigger if exists kw_circle2_invite_caps on public.kw_circle2_invites;
create constraint trigger kw_circle2_invite_caps after insert or update on public.kw_circle2_invites
  for each row execute function public.kw_circle2_caps();

-- Retention, run under the Circle lock before every read or write:
-- a refund, early end or new purchase ends the Circle at once; a natural end leaves 14 days of grace
-- (read-only, leaving still works), then everything is deleted. Invitations last 24 hours, drills are
-- kept 30 days after their date and check-ins one year.
create or replace function public.kw_circle2_purge() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare today date := (now() at time zone 'Europe/London')::date;
begin
  delete from kw_circle2_groups g where not exists (
    select 1 from kws_subscription_window(g.payer) w
    where w.access_starts = g.window_start and w.access_starts <= now()
      and not exists (
        select 1 from billing_subscriptions s join billing_payments p on p.subscription_id = s.id
        where s.user_id = g.payer and s.access_starts = g.window_start
          and (
            -- An effective early end cuts short a paid invoice.
            (s.ended_at <= now() and not p.refunded and p.period_end > s.ended_at)
            -- A renewal can be paid and refunded between Circle visits. Compare
            -- its end with surviving cover even if window_end never advanced.
            or (p.renewal and p.refunded and p.period_end > w.access_ends
              and (w.access_ends <= now() or w.access_ends < g.window_end))
          )
      )
  );
  update kw_circle2_groups g set window_end = w.access_ends
    from (select x.id, (select s.access_ends from kws_subscription_window(x.payer) s) as access_ends
          from kw_circle2_groups x) w
    where w.id = g.id and w.access_ends is distinct from g.window_end;
  delete from kw_circle2_groups where window_end + interval '14 days' <= now();
  delete from kw_circle2_invites where until <= now();
  delete from kw_circle2_drills where due < today - 30;
  delete from kw_circle2_checkins where checked_on < today - 365;
end $$;

-- A fixed-key list from JSON, or null when anything is not on the list, repeated or not text.
create or replace function public.kw_circle2_keys(p_value jsonb, p_allowed text[]) returns text[]
language plpgsql immutable set search_path = public, pg_temp as $$
declare keys text[];
begin
  if p_value is null or jsonb_typeof(p_value) <> 'array' or jsonb_array_length(p_value) > cardinality(p_allowed) then return null; end if;
  if exists(select 1 from jsonb_array_elements(p_value) e where jsonb_typeof(e) <> 'string') then return null; end if;
  select array_agg(e order by n) into keys from jsonb_array_elements_text(p_value) with ordinality as t(e, n);
  keys := coalesce(keys, '{}'::text[]);
  if not keys <@ p_allowed or cardinality(keys) <> (select count(distinct k) from unnest(keys) k) then return null; end if;
  return keys;
end $$;

-- Who may start a Circle: the one rule, used by 'create' and shown to the page as canStart, so the page only offers what
-- the database would accept. Not already in a phase 2 Circle or a phase 1 pair, and an open window on the adult's own
-- subscription (a one-off purchase, a gift or household cover has none).
create or replace function public.kw_circle2_can_start(p_actor uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select not exists(select 1 from kw_circle2_members where member = p_actor)
    and not exists(select 1 from kw_circles k where p_actor in (k.payer, k.guest))
    and exists(select 1 from kws_subscription_window(p_actor) w where w.access_starts <= now() and w.access_ends > now());
$$;

-- What one adult may see. Everyone: the shared plan, their own tasks, drills and check-ins, and only
-- the number of adults and households. The payer also sees seats (never names or emails), the tasks
-- they set and the drills they scheduled. Nobody sees another adult's check-ins or why anyone left.
create or replace function public.kw_circle2_view(p_actor uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare m kw_circle2_members; g kw_circle2_groups; view jsonb;
begin
  select * into m from kw_circle2_members where member = p_actor;
  if not found then
    return case when kw_circle2_can_start(p_actor) then '{"status":"none","canStart":true}' else '{"status":"none"}' end::jsonb;
  end if;
  select * into g from kw_circle2_groups where id = m.circle;
  view := jsonb_build_object('status', 'member',
    'role', case when g.payer = p_actor then 'payer' else 'adult' end,
    'phase', case when g.window_end > now() then 'active' else 'grace' end,
    'seat', m.seat, 'household', m.household,
    'adults', (select count(*) from kw_circle2_members where circle = g.id),
    'households', (select count(distinct household) from kw_circle2_members where circle = g.id),
    'shared', to_jsonb(g.shared), 'tasks', to_jsonb(m.tasks), 'reminders', m.reminders_on,
    'drills', coalesce((select jsonb_agg(jsonb_build_object('kind', d.kind, 'due', d.due) order by d.due, d.kind)
      from kw_circle2_drills d where d.member = p_actor), '[]'::jsonb),
    'checkins', coalesce((select jsonb_agg(jsonb_build_object('name', c.name, 'on', c.checked_on) order by c.checked_on desc, c.name)
      from kw_circle2_checkins c where c.member = p_actor), '[]'::jsonb));
  if g.window_end <= now() then
    view := view || jsonb_build_object('closes', ((g.window_end + interval '14 days') at time zone 'Europe/London')::date);
  end if;
  if g.payer = p_actor then
    view := view || jsonb_build_object(
      'seats', coalesce((select jsonb_agg(s.v order by s.seat) from (
          select x.seat, jsonb_build_object('seat', x.seat, 'household', x.household, 'state', 'joined', 'tasks', to_jsonb(x.tasks)) as v
            from kw_circle2_members x where x.circle = g.id and x.member <> p_actor
          union all
          select i.seat, jsonb_build_object('seat', i.seat, 'household', i.household, 'state', 'pending', 'until', i.until)
            from kw_circle2_invites i where i.circle = g.id) s), '[]'::jsonb),
      'scheduled', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'seat', x.seat, 'kind', d.kind, 'due', d.due)
          order by d.due, x.seat, d.kind)
        from kw_circle2_drills d join kw_circle2_members x on x.member = d.member where x.circle = g.id), '[]'::jsonb));
  end if;
  return view;
end $$;

-- The caller is the server, after verification of the tester, same-origin request and explicit consent.
-- One lock serialises every Circle change, so concurrent accepts and invitations cannot pass the caps.
create or replace function public.kw_circle2(p_actor uuid, p_action text, p_args jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  denied constant jsonb := '{"status":"denied"}';
  empty_plan constant jsonb := '{"status":"none"}';
  actions constant text[] := array['callback','contacts','phrase','pause','updates','two-step'];
  m kw_circle2_members; g kw_circle2_groups; i kw_circle2_invites;
  joined boolean; is_payer boolean; active boolean;
  today date := (now() at time zone 'Europe/London')::date;
  starts timestamptz; ends timestamptz; free_seat smallint; home smallint; seat_no smallint; due_day date; picked text[];
  extra jsonb := '{}'::jsonb;
begin
  if p_actor is null or p_action is null or p_args is null or jsonb_typeof(p_args) <> 'object'
    or not exists(select 1 from users where id = p_actor and auth_subject is not null) then return denied; end if;
  perform kw_circle_purge_pairs();
  lock table kw_circle2_groups in share row exclusive mode;
  perform kw_circle2_purge();

  select * into m from kw_circle2_members where member = p_actor;
  joined := found;
  if joined then select * into g from kw_circle2_groups where id = m.circle; end if;
  is_payer := joined and g.payer = p_actor;
  active := joined and g.window_end > now();
  if p_args ? 'seat' then
    if coalesce(p_args->>'seat', '') !~ '^[2-8]$' then return denied; end if;
    seat_no := (p_args->>'seat')::smallint;
  end if;

  begin
    if p_action = 'state' then
      null;
    elsif p_action = 'create' then
      if not kw_circle2_can_start(p_actor) then return '{"status":"denied","reason":"not-eligible"}'::jsonb; end if;
      select w.access_starts, w.access_ends into starts, ends from kws_subscription_window(p_actor) w
        where w.access_starts <= now() and w.access_ends > now();
      if not found then return '{"status":"denied","reason":"not-eligible"}'::jsonb; end if;
      insert into kw_circle2_groups(payer, window_start, window_end) values (p_actor, starts, ends) returning * into g;
      insert into kw_circle2_members(member, circle, seat, household) values (p_actor, g.id, 1, 1);
    elsif p_action = 'invite' or p_action = 'reinvite' then
      if not (is_payer and active) or coalesce(p_args->>'hash', '') !~ '^[0-9a-f]{64}$' then return denied; end if;
      if p_action = 'invite' then
        if coalesce(p_args->>'household', '') !~ '^[1-4]$' then return denied; end if;
        home := (p_args->>'household')::smallint;
        select min(n)::smallint into free_seat from generate_series(2, 8) n
          where n not in (select seat from kw_circle2_members where circle = g.id union all select seat from kw_circle2_invites where circle = g.id);
        if free_seat is null then return denied; end if;
        if home not in (select household from kw_circle2_members where circle = g.id union select household from kw_circle2_invites where circle = g.id)
          and (select count(*) from (select household from kw_circle2_members where circle = g.id
                 union select household from kw_circle2_invites where circle = g.id) h) >= 4 then return denied; end if;
      else
        -- Lost phone or new login: the same seat and household get a fresh link; the old account and link stop working.
        if seat_no is null then return denied; end if;
        select household into home from (select household from kw_circle2_members where circle = g.id and seat = seat_no
          union all select household from kw_circle2_invites where circle = g.id and seat = seat_no) h limit 1;
        if home is null then return denied; end if;
        delete from kw_circle2_members where circle = g.id and seat = seat_no;
        delete from kw_circle2_invites where circle = g.id and seat = seat_no;
        free_seat := seat_no;
      end if;
      insert into kw_circle2_invites(hash, circle, seat, household, until)
        values (p_args->>'hash', g.id, free_seat, home, now() + interval '24 hours');
      extra := jsonb_build_object('invited', free_seat);
    elsif p_action = 'accept' then
      if joined or exists(select 1 from kw_circles k where p_actor in (k.payer, k.guest))
        or coalesce(p_args->>'hash', '') !~ '^[0-9a-f]{64}$' then return denied; end if;
      delete from kw_circle2_invites x using kw_circle2_groups y
        where x.hash = p_args->>'hash' and x.until > now() and y.id = x.circle and y.window_end > now()
        returning x.* into i;
      if not found then return denied; end if;
      insert into kw_circle2_members(member, circle, seat, household) values (p_actor, i.circle, i.seat, i.household);
    elsif p_action = 'cancel' then
      if not is_payer or seat_no is null then return denied; end if;
      delete from kw_circle2_invites where circle = g.id and seat = seat_no;
      if not found then return denied; end if;
    elsif p_action = 'remove' then
      if not is_payer or seat_no is null then return denied; end if;
      delete from kw_circle2_members where circle = g.id and seat = seat_no;
      if not found then return denied; end if;
    elsif p_action = 'leave' then
      -- Takes effect at once. Nothing records who left or why; others see only the counts change.
      if not joined then return denied; end if;
      if is_payer then delete from kw_circle2_groups where id = g.id;
      else delete from kw_circle2_members where member = p_actor; end if;
      return empty_plan;
    elsif p_action = 'plan' then
      picked := kw_circle2_keys(p_args->'shared', actions);
      if not (is_payer and active) or picked is null then return denied; end if;
      update kw_circle2_groups set shared = picked where id = g.id;
    elsif p_action = 'tasks' then
      picked := kw_circle2_keys(p_args->'tasks', actions);
      if not (is_payer and active) or picked is null or not (p_args ? 'seat' or coalesce(p_args->>'self', '') = 'true') then return denied; end if;
      update kw_circle2_members set tasks = picked
        where circle = g.id and seat = case when p_args ? 'seat' then seat_no else 1 end;
      if not found then return denied; end if;
    elsif p_action = 'drill' then
      if not (is_payer and active) or not (p_args ? 'seat' or coalesce(p_args->>'self', '') = 'true')
        or coalesce(p_args->>'kind', '') not in ('code-word','callback','pause')
        or coalesce(p_args->>'due', '') !~ '^\d{4}-\d{2}-\d{2}$' then return denied; end if;
      due_day := (p_args->>'due')::date;
      if due_day < today or due_day > least((g.window_end at time zone 'Europe/London')::date, today + 366) then return denied; end if;
      select * into m from kw_circle2_members
        where circle = g.id and seat = case when p_args ? 'seat' then seat_no else 1 end;
      if not found or (select count(*) from kw_circle2_drills where member = m.member and due >= today) >= 12 then return denied; end if;
      insert into kw_circle2_drills(member, kind, due) values (m.member, p_args->>'kind', due_day) on conflict do nothing;
      if not found then return denied; end if;
    elsif p_action = 'undrill' then
      if not is_payer or coalesce(p_args->>'id', '') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then return denied; end if;
      delete from kw_circle2_drills d using kw_circle2_members x
        where d.id = (p_args->>'id')::uuid and x.member = d.member and x.circle = g.id;
      if not found then return denied; end if;
    elsif p_action = 'reminders' then
      if not joined or jsonb_typeof(p_args->'on') is distinct from 'boolean' then return denied; end if;
      update kw_circle2_members set reminders_on = (p_args->>'on')::boolean where member = p_actor;
      if not (p_args->>'on')::boolean then
        -- Revoke queued sends in the same transaction as opt-out. Keep the retry
        -- window and daily key in case a send was already in flight.
        update kw_circle2_drills set reminder_lease = null
          where member = p_actor and reminder = 'claimed';
      end if;
    elsif p_action = 'checkin' or p_action = 'uncheck' then
      if not joined or coalesce(p_args->>'name', '') not in ('code-word','callback-number','phone-updates','email-sign-in','bank-alerts')
        then return denied; end if;
      if p_action = 'checkin' then
        if not active then return denied; end if;
        insert into kw_circle2_checkins(member, name, checked_on) values (p_actor, p_args->>'name', today) on conflict do nothing;
      else
        if coalesce(p_args->>'on', '') !~ '^\d{4}-\d{2}-\d{2}$' then return denied; end if;
        delete from kw_circle2_checkins where member = p_actor and name = p_args->>'name' and checked_on = (p_args->>'on')::date;
        if not found then return denied; end if;
      end if;
    else
      return denied;
    end if;
  exception when raise_exception or check_violation or unique_violation or foreign_key_violation
    or invalid_datetime_format or datetime_field_overflow then
    return denied;
  end;
  return kw_circle2_view(p_actor) || extra;
end $$;

-- One UK day's lease cannot suppress the next day's reminder. Reclaim an abandoned
-- batch after the notices job's 15-minute lease, even if no ledger call was made.
drop function if exists public.kw_circle2_due_reminders();
create function public.kw_circle2_due_reminders()
returns table(drill uuid, member uuid, email text, due date, reminder_id uuid, lease uuid)
language plpgsql security definer set search_path = public, pg_temp as $$
declare today date := (now() at time zone 'Europe/London')::date;
begin
  lock table kw_circle2_groups in share row exclusive mode;
  perform kw_circle2_purge();
  return query
    with claimed as (
      update kw_circle2_drills d set reminder = 'claimed', reminder_on = today,
        reminder_id = case when d.reminder_on = today then d.reminder_id else gen_random_uuid() end,
        reminder_lease = gen_random_uuid(), reminder_claimed_at = now()
        from kw_circle2_members m join kw_circle2_groups g on g.id = m.circle
        where d.member = m.member and m.reminders_on and g.window_end > now()
          and d.due between today and today + 1
          and (d.reminder_on is distinct from today or d.reminder = 'none'
            or (d.reminder = 'claimed' and d.reminder_claimed_at <= now() - interval '15 minutes'))
        returning d.id, d.member, d.due, d.reminder_id, d.reminder_lease)
    select c.id, c.member, u.email, c.due, c.reminder_id, c.reminder_lease
      from claimed c join users u on u.id = c.member order by c.due, c.id;
end $$;

-- One ledger row per reminder date. kwn_finish records acceptance in notice_deliveries
-- for the daily cap. Both RPCs take the leased drill token as p_drill, so a delayed
-- worker cannot start a send or release a replacement worker's claim.
alter table public.notice_sends drop constraint if exists notice_sends_kind_check;
alter table public.notice_sends add constraint notice_sends_kind_check
  check (kind in ('renewal_early','renewal_late','renewal_monthly','cooling_off','checkin','radar',
    'purchase_confirmation','purchase_confirmation_copy','acknowledgement','circle_drill'));
create or replace function public.kw_circle2_reminder_claim(p_drill uuid) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare d kw_circle2_drills; send uuid;
begin
  select * into d from kw_circle2_drills
    where reminder_lease = p_drill and reminder = 'claimed'
      and reminder_on = (now() at time zone 'Europe/London')::date
      and reminder_claimed_at > now() - interval '15 minutes'
    for update;
  if not found then return null; end if;
  insert into notice_sends as n (user_id, kind, key, state, claimed_at, first_claimed_at)
    values (d.member, 'circle_drill', 'circle-drill:' || d.reminder_id, 'claimed', now(), now())
  on conflict (kind, key) do update set state = 'claimed', attempts = least(n.attempts + 1, 10), claimed_at = now(),
    sent_at = null, provider_id = null, ambiguous = n.ambiguous or n.state <> 'failed'
    where n.state <> 'sent' and n.user_id = d.member
  returning n.id into send;
  return send;
end $$;

create or replace function public.kw_circle2_reminder_done(p_drill uuid, p_sent boolean) returns void
language sql security definer set search_path = public, pg_temp as $$
  update kw_circle2_drills set reminder = case when p_sent then 'sent' else 'none' end, reminder_lease = null
    where reminder_lease = p_drill and reminder = 'claimed'
      and reminder_claimed_at > now() - interval '15 minutes';
$$;

revoke all on function public.kw_circle2_caps(), public.kw_circle2_purge(), public.kw_circle2_keys(jsonb, text[]),
  public.kw_circle2_view(uuid), public.kw_circle2_can_start(uuid) from public, anon, authenticated, service_role;
revoke all on function public.kw_circle2(uuid,text,jsonb), public.kw_circle2_due_reminders(),
  public.kw_circle2_reminder_done(uuid, boolean), public.kw_circle2_reminder_claim(uuid) from public, anon, authenticated;
grant execute on function public.kw_circle2(uuid,text,jsonb), public.kw_circle2_due_reminders(),
  public.kw_circle2_reminder_done(uuid, boolean), public.kw_circle2_reminder_claim(uuid) to service_role;
commit;
