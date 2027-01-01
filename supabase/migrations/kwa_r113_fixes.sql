-- Apple subscriptions, after Astra's last January check (H04, H05, H08 and roll-113 Q02). Apply after kwa_r106_fixes.sql, whose
-- functions these replace.
-- Rollback: put back kwa_start, kwa_hold_checkout, kwa_apply, kwa_note_unresolved and kwa_tidy from kwa_r106_fixes.sql, and
--   kwa_billing_source, kwa_read_to, kwa_alerts_due and kwa_alerts_told from kwa_apple.sql, then drop kwa_wait, kwa_waiting, kwa_held,
--   kwa_note_unread, kwa_note_gap, kwa_note_unresolved(text, text, timestamptz), kwa_close_alert, kwa_alerts.closed_at and kwa_reservations.waiting.
begin;

-- Support has dealt with it (kwa_close_alert). Until then it is listed again every day.
alter table kwa_alerts add column closed_at timestamptz;

-- Apple is known to be waiting for somebody's approval (kwa_wait).
alter table kwa_reservations add column waiting boolean not null default false;

-- Whether a place held for an Apple purchase still closes every other way to buy. After its time it does so until we know that no
-- payment was missed: Apple takes the money without us, and its messages can fail while our site is down. So it opens only once the
-- catch-up (lib/billing/apple/catch-up.ts) has dealt with every message Apple couldn't deliver up to the end of that time, and not
-- while support has an open case, from after the purchase began, about one that couldn't be read or put on record, or one Apple no longer
-- keeps: it could be this one (roll-147 Q01 J01-1, roll-150 Q01).
create function kwa_held(ends timestamptz, began timestamptz) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select ends > clock_timestamp()
    or not exists(select 1 from kwa_runs c where c.read_to >= ends)
    or exists(select 1 from kwa_alerts a where a.kind in ('not_read','history_gone') and a.closed_at is null and a.created_at >= began)
    or exists(select 1 from kwa_unresolved w join kwa_alerts a on a.key = 'stuck:' || left(kwa_fingerprint(w.original_transaction_id), 16)
      where a.closed_at is null and w.noted_at >= began)
$$;
-- Messages in Apple's list that we couldn't read, so nobody knows which purchase each was about. One case for each message, by its own
-- mark, so closing one never closes another. The same message read again changes nothing.
create function kwa_note_unread(marks text[]) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into kwa_alerts(key, kind) select distinct 'unread:' || m, 'not_read' from unnest(marks) m where m is not null on conflict (key) do nothing
$$;
-- The check should have gone back to `since`, but Apple keeps its list only from `kept`. What came in between is lost, so a purchase begun
-- before `kept` can't be ruled out. The case is dated `kept`: purchases begun later aren't held for it. It is named by both times, so if a
-- run opens it and then can't move the check on, the next run's longer gap is a case of its own, told to support by itself: closing the
-- shorter one never closes that (roll-155 Q01 J01-2).
create function kwa_note_gap(env text, since timestamptz, kept timestamptz) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if since is null or kept is null or env is null then raise exception 'apple_gap'; end if;
  insert into kwa_alerts(key, kind, created_at) values ('gap:' || env || ':' || to_char(since at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS')
    || '/' || to_char(kept at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS'), 'history_gone', kept) on conflict (key) do nothing;
end $$;
-- As in kwa_apple.sql. Before the first run it goes back a week, or to the oldest purchase still waiting to be settled.
create or replace function kwa_read_to(env text) returns timestamptz
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select c.read_to from kwa_runs c where c.environment = env),
    least(clock_timestamp() - interval '7 days', (select min(r.started) from kwa_reservations r)))
$$;
-- As in kwa_apple.sql, but a co-member's place counts for as long as kwa_held says.
create or replace function kwa_billing_source(adult uuid, sharing boolean) returns text
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare t timestamptz := clock_timestamp(); others uuid[];
begin
  if kwa_live(adult) then return 'apple'; end if;
  if kwa_web_live(adult) or exists(select 1 from kwe_deletion_queue q where q.user_id = adult) then return 'stripe'; end if;
  others := case when sharing then array(select p from kwa_people(adult) p where p <> adult) else '{}' end;
  -- A web checkout page that could still be paid, theirs or a co-member's. One not yet given a page counts for 15 minutes.
  if exists(select 1 from billing_intents i where i.user_id = any(others || adult) and i.tier in ('system','stay-current')
      and i.paid_at is null and not i.refunded and i.retired_at is null
      and case when i.session_id is null then i.created_at > t - interval '15 minutes'
          else coalesce(i.session_at, i.created_at) > t - interval '25 hours' end) then return 'checkout_open'; end if;
  if exists(select 1 from kwa_reservations r where r.user_id = any(others) and kwa_held(r.until, r.started)) then return 'pending'; end if;
  if exists(select 1 from unnest(others) o where kwa_web_live(o) or kwa_live(o)) then return 'household'; end if;
  -- A free year counts until its last 30 days, theirs or the one that covers their household.
  if exists(select 1 from kw_founding_grants f where f.recipient_id = adult and f.revoked_at is null and f.ends_at > t + interval '30 days')
    then return 'founding'; end if;
  if exists(select 1 from kws_gifts g where g.recipient_id = adult and g.redeemed_at + interval '365 days' > t + interval '30 days'
      and kws_gift_counts(g.intent_id)) then return 'gift'; end if;
  if exists(select 1 from unnest(others) o join lateral kws_access_window(o) w on true
      where w.via_gift and w.access_ends > t + interval '30 days') then return 'household'; end if;
  return null;
end $$;
-- As in kwa_r106_fixes.sql, with the same change.
create or replace function kwa_hold_checkout() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.session_id is not null and (tg_op = 'INSERT' or old.session_id is null) then new.session_at := clock_timestamp(); end if;
  -- A reviewer account never starts a real payment, whatever its address is now.
  if new.paid_at is null and kwa_is_reviewer(new.user_id) then raise exception 'reviewer_account'; end if;
  if new.user_id is null or new.tier not in ('system','stay-current') or new.paid_at is not null
    or (tg_op = 'UPDATE' and (old.session_id is not null or new.session_id is null)) then return new; end if;
  if kwa_live(new.user_id) or exists(select 1 from kwa_people(new.user_id) p where
      exists(select 1 from kwa_subscriptions a where a.user_id = p and a.superseded_at is null and not a.own_only and a.status in ('active','grace','retry'))
      or exists(select 1 from kwa_reservations r where r.user_id = p and kwa_held(r.until, r.started))
      or exists(select 1 from kwa_windows(p) w where w.ends > clock_timestamp() and (p = new.user_id or not w.own_only)))
    then raise exception 'apple_membership'; end if;
  return new;
end $$;

-- As in kwa_r106_fixes.sql, with two changes: an attempt that waits for approval can't start again, on its own phone either; and the
-- place is held for 26 hours from the start, not 30 minutes, so a phone that never manages to say it is waiting still can't lead to a
-- second payment on the website (roll-120 Q02 J01-1), and after that until kwa_held says it is over. Closing Apple's sheet gives the place back.
create or replace function kwa_start(adult uuid, product text, sharing boolean, attempt uuid, reviewing boolean default false) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare why text;
begin
  if nullif(product, '') is null then raise exception 'apple_product'; end if;
  if attempt is null then raise exception 'apple_attempt'; end if;
  perform kwa_lock_people(array[adult]);
  if not exists(select 1 from users where id = adult and auth_subject is not null) then raise exception 'apple_account'; end if;
  if kwa_is_reviewer(adult) and not reviewing then return 'reviewer'; end if;
  why := kwa_billing_source(adult, sharing);
  if why is not null then return why; end if;
  if not reviewing and exists(select 1 from kwa_reservations r where r.user_id = adult and kwa_held(r.until, r.started)
      and (r.attempt is distinct from kwa_start.attempt or r.waiting)) then return 'pending'; end if;
  insert into kwa_reservations as r (user_id, product, until, attempt) values (adult, product, clock_timestamp() + interval '26 hours', attempt)
    on conflict (user_id) do update set product = excluded.product, until = excluded.until, attempt = excluded.attempt, waiting = false,
      started = case when r.attempt = excluded.attempt then r.started else excluded.started end;
  return null;
end $$;

-- The phone says Apple is waiting for somebody's approval (Ask to Buy, or the bank). The 26 hours start again: Apple drops
-- an unanswered request after 24 (support.apple.com/en-us/105055) and never tells an app about a refusal. The purchase itself ends
-- the wait sooner. Nothing is held when it has already arrived. The start is kept, so the payment is still recognised.
create function kwa_wait(adult uuid, product text, attempt uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if nullif(product, '') is null then raise exception 'apple_product'; end if;
  if attempt is null then raise exception 'apple_attempt'; end if;
  perform kwa_lock_people(array[adult]);
  if kwa_live(adult) or not exists(select 1 from users where id = adult) then return; end if;
  insert into kwa_reservations as r (user_id, product, until, attempt, waiting) values (adult, product, clock_timestamp() + interval '26 hours', attempt, true)
    on conflict (user_id) do update set product = excluded.product, until = excluded.until, attempt = excluded.attempt, waiting = true,
      started = case when r.attempt = excluded.attempt then r.started else excluded.started end;
end $$;
-- Until when an adult's Apple purchase may still be under way, for the deletion page and support. Null once it has arrived.
create function kwa_waiting(adult uuid) returns timestamptz
language sql stable security definer set search_path = public, pg_temp as $$
  select r.until from kwa_reservations r where r.user_id = adult and r.until > clock_timestamp() and not kwa_live(adult)
$$;

-- As in kwa_r106_fixes.sql, with these changes: a repeated message leaves a purchase nobody could record on the daily list; news that
-- takes time away is recorded even when it names an account that has gone; a purchase for such an account that is over is said to be
-- over, so the phone can let go of it; one that starts after the account has gone always goes to support; and only a new, running
-- purchase ends the wait it was held for.
create or replace function kwa_apply(e jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  original text := e->>'original'; print text; t timestamptz; s kwa_subscriptions; target uuid; answer text; ends timestamptz;
  token uuid := (e->>'token')::uuid; claimer uuid := (e->>'claimer')::uuid; note jsonb := nullif(e->'notification', 'null'::jsonb);
  fresh boolean; bought boolean; signed timestamptz := (e->>'signed_at')::timestamptz; stale boolean;
  tests boolean := coalesce((e->>'own_only')::boolean, false); charged boolean; barred boolean;
begin
  if original is null or signed is null or jsonb_typeof(e->'transactions') is distinct from 'array' then raise exception 'apple_report'; end if;
  if signed > clock_timestamp() + interval '5 minutes' then raise exception 'apple_report'; end if;
  perform pg_advisory_xact_lock(hashtextextended('kwa:' || original, 0));
  if note is not null then
    insert into kwa_notifications(id, kind, subtype) values ((note->>'id')::uuid, note->>'kind', note->>'subtype') on conflict (id) do nothing;
    if not found then return jsonb_build_object('outcome', 'repeat'); end if;
  end if;
  -- Whatever comes of it, this purchase has now been looked at (kwa_note_unresolved). A repeated message looks at nothing.
  delete from kwa_unresolved w where w.original_transaction_id = original;
  -- Both owners' households when it is changing hands. A deletion can run while this waits, so everything is read afterwards.
  perform kwa_lock_people(array(select x from unnest(array[token, claimer,
    (select c.user_id from kwa_subscriptions c where c.original_transaction_id = original and c.superseded_at is null)]) x where x is not null));
  t := clock_timestamp();
  print := kwa_fingerprint(original);
  -- Something in this report is paid for and not refunded.
  charged := exists(select 1 from jsonb_to_recordset(e->'transactions') x(revoked_at timestamptz) where x.revoked_at is null);
  select * into s from kwa_subscriptions c where c.original_transaction_id = original and c.superseded_at is null for update;
  stale := s.id is not null and signed < s.signed_at;

  if s.id is not null and (stale or (s.user_id is not null and token is null)) then
    -- An older report never says whose it is, also when the newer one named nobody.
    target := s.user_id;
    if target is null and claimer is not null then answer := 'needs_support'; end if;
  elsif exists(select 1 from users u where u.id = token) then target := token;
  elsif s.user_id is not null and not (charged and e->>'status' in ('active','grace')) then
    -- It names an account that has gone, but takes time away from somebody who is still here. That is always recorded, for them.
    target := s.user_id;
  elsif token is not null or exists(select 1 from kwa_forgotten f where f.fingerprint = print) then
    -- Bought for an account that no longer exists here. Nothing is written back, and nobody else can claim it.
    update kwa_forgotten f set last_seen = t where f.fingerprint = print;
    fresh := not found; bought := coalesce(note->>'kind' = 'SUBSCRIBED', false);
    -- It is over, so there is nothing to cancel or to look into. The phone may let go of it, or it could never buy again.
    if claimer is not null and e->>'status' in ('expired','revoked') then return jsonb_build_object('outcome', 'over'); end if;
    -- Also when a purchase starts after the account has gone, such as one a parent approves late: Apple keeps the number of an
    -- earlier subscription, so the fingerprint alone doesn't tell. Then a closed case opens again.
    if claimer is not null or fresh or bought then
      insert into kwa_alerts(key, kind) values ('unknown:' || left(print, 16), 'unknown_account')
        on conflict (key) do update set closed_at = null, told_at = null where bought and kwa_alerts.closed_at is not null;
    end if;
    return jsonb_build_object('outcome', case when claimer is null then 'forgotten' else 'needs_support' end);
  elsif claimer is not null then
    -- Apple holds no account for it. A purchase started in our app always has one, so support checks whose this is first.
    answer := 'needs_support';
  end if;

  -- Judged here, with the owner settled and locked. A test purchase on the live site counts only for the accounts the server names
  -- (test_buyers), and a real one never counts for a reviewer. News that takes time away is always recorded, for whoever has it now.
  if not tests and e->>'environment' = 'Production' then
    -- An address in a reviewer setting (barred) is remembered for good, so changing it later changes nothing.
    insert into kwa_reviewers(user_id) select u.id from users u where u.id = target and coalesce(e->'barred', '[]'::jsonb) ? lower(u.email) on conflict do nothing;
  end if;
  barred := case when tests then not exists(select 1 from users u where u.id = target and coalesce(e->'test_buyers', '[]'::jsonb) ? lower(u.email))
    else e->>'environment' = 'Production' and kwa_is_reviewer(target) end;
  if barred then
    if not tests and charged then
      -- Real money was taken all the same. Support cancels it and asks Apple for it back.
      insert into kwa_alerts(key, kind) values ('reviewer:' || left(print, 16), 'reviewer_charged') on conflict (key) do nothing;
    end if;
    if s.id is null or (charged and e->>'status' in ('active','grace')) then return jsonb_build_object('outcome', 'not_allowed'); end if;
    target := s.user_id;
  end if;

  if s.id is not null and s.user_id is not null and target is distinct from s.user_id then
    update kwa_subscriptions set superseded_at = t, status = 'expired', auto_renew = false, grace_until = null where id = s.id;
    s := null;
  end if;
  if s.id is null then
    insert into kwa_subscriptions(user_id, original_transaction_id, environment, own_only, plan, status, auto_renew, grace_until, signed_at)
      values (target, original, e->>'environment', coalesce((e->>'own_only')::boolean, false), e->>'plan', e->>'status',
        coalesce((e->>'auto_renew')::boolean, false), (e->>'grace_until')::timestamptz, signed) returning * into s;
  elsif s.environment is distinct from e->>'environment' then raise exception 'apple_report';
  elsif stale then update kwa_subscriptions set user_id = target, checked_at = t where id = s.id;
  else
    update kwa_subscriptions set user_id = target, plan = e->>'plan', status = e->>'status',
      own_only = coalesce((e->>'own_only')::boolean, false), auto_renew = coalesce((e->>'auto_renew')::boolean, false),
      grace_until = (e->>'grace_until')::timestamptz, signed_at = signed, checked_at = t where id = s.id returning * into s;
  end if;
  -- A payment made for another account stays out of this one's record. For each payment the newest report wins.
  insert into kwa_transactions(transaction_id, subscription_id, purchased_at, expires_at, price_milli, currency, signed_at, revoked_at, replaced)
    select x.id, s.id, x.purchased_at, x.expires_at, x.price_milli, x.currency, x.signed_at, x.revoked_at, coalesce(x.replaced, false)
    from jsonb_to_recordset(e->'transactions') x(id text, token uuid, purchased_at timestamptz, expires_at timestamptz,
      price_milli bigint, currency text, signed_at timestamptz, revoked_at timestamptz, replaced boolean)
    where x.token is null or x.token = target or exists(select 1 from kwa_transactions k where k.transaction_id = x.id)
    on conflict (transaction_id) do update set expires_at = excluded.expires_at, signed_at = excluded.signed_at,
      revoked_at = excluded.revoked_at, replaced = excluded.replaced where excluded.signed_at >= kwa_transactions.signed_at;

  -- Two payments never overlap unless the plan was changed part way: the later one then stands for that time.
  update kwa_transactions k set replaced = true from kwa_subscriptions c, jsonb_to_recordset(e->'transactions') x(id text, purchased_at timestamptz)
    where c.original_transaction_id = original and k.subscription_id = c.id and k.transaction_id <> x.id and not k.replaced
      and k.purchased_at < x.purchased_at and k.expires_at > x.purchased_at + interval '1 minute';
  -- And against everything already on record, because a late report can add the older payment after the newer one.
  update kwa_transactions k set replaced = true from kwa_transactions later
    where k.subscription_id = s.id and later.subscription_id = s.id and not k.replaced
      and k.purchased_at < later.purchased_at and k.expires_at > later.purchased_at + interval '1 minute';

  select w.ends into ends from kwa_windows(target) w where w.subscription = s.id;
  if target is not null then
    -- Apple's report names the account and not the attempt. So the wait ends only for a payment made for this account, of that product,
    -- since the sheet was asked for, that leaves a running subscription: from then on kwa_live keeps every other way to buy
    -- closed. Anything older, refunded or over leaves the place held until it is given up or runs out.
    if not stale and s.status in ('active','grace') then
      delete from kwa_reservations v where v.user_id = target and v.product = e->>'product'
        and exists(select 1 from jsonb_to_recordset(e->'transactions') x(token uuid, purchased_at timestamptz, revoked_at timestamptz)
          where x.token = target and x.revoked_at is null and x.purchased_at >= v.started);
    end if;
    delete from kwa_forgotten f where f.fingerprint = print;
    if not s.own_only and s.status in ('active','grace','retry') and kwa_overlap(target) then
      insert into kwa_alerts(key, kind) values ('twice:' || s.id, 'paying_twice') on conflict (key) do nothing;
    end if;
  end if;
  if answer = 'needs_support' then
    insert into kwa_alerts(key, kind) values ('claim:' || left(print, 16), 'no_account') on conflict (key) do nothing;
  end if;
  if claimer is not null and answer is null and target is distinct from claimer then answer := 'other_account'; end if;
  if answer is not null then return jsonb_build_object('outcome', answer); end if;
  return jsonb_build_object('outcome', case when target is null then 'unclaimed' else 'recorded' end,
    'access', case when ends > t then 'open' else 'ended' end, 'until', ends);
end $$;

-- As in kwa_r106_fixes.sql, and new trouble with a purchase whose case was closed opens it again. `said` is when Apple signed the
-- message. Apple keeps one number when somebody subscribes again, so a newer message about a purchase already on the list can be a new
-- payment: kwa_held must count from then. The same message read again changes nothing.
drop function kwa_note_unresolved(text, text);
create function kwa_note_unresolved(original text, environment text, said timestamptz default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into kwa_unresolved as w (original_transaction_id, environment, noted_at) values (original, environment, coalesce(said, clock_timestamp()))
    on conflict (original_transaction_id) do update set noted_at = excluded.noted_at where said > w.noted_at;
  if not found then return; end if;
  insert into kwa_alerts(key, kind) values ('stuck:' || left(kwa_fingerprint(original), 16), 'not_recorded')
    on conflict (key) do update set closed_at = null, told_at = null where kwa_alerts.closed_at is not null;
end $$;

-- An email that was accepted can still bounce, so being told never closes a case: every open one is listed once on each day (UTC, as in
-- the email's idempotency key) until somebody closes it.
create or replace function kwa_alerts_due() returns table(key text, kind text, created_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select a.key, a.kind, a.created_at from kwa_alerts a where a.closed_at is null
    and (a.told_at is null or (a.told_at at time zone 'utc')::date < (clock_timestamp() at time zone 'utc')::date)
    order by a.created_at, a.key limit 50
$$;
create or replace function kwa_alerts_told(keys text[]) returns void
language sql security definer set search_path = public, pg_temp as $$
  update kwa_alerts set told_at = clock_timestamp() where key = any(keys) and closed_at is null
$$;
-- For support, by hand in Supabase, once the family has been dealt with. False: no open case has that key.
create function kwa_close_alert(alert text) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update kwa_alerts set closed_at = clock_timestamp() where key = alert and closed_at is null;
  return found;
end $$;
-- As in kwa_r106_fixes.sql, but a case goes 24 months after it was closed, and an open one never goes. A place whose time has passed
-- goes once nothing is left that could still be its payment.
create or replace function kwa_tidy(at timestamptz) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  delete from kwa_reservations r where r.until < at and not kwa_held(r.until, r.started);
  delete from kwa_notifications where seen_at < at - interval '200 days';
  delete from kwa_forgotten where last_seen < at - interval '24 months';
  delete from kwa_alerts where closed_at < at - interval '24 months';
  delete from kwa_unresolved where noted_at < at - interval '24 months';
  delete from kwa_subscriptions s where s.user_id is null and s.status in ('expired','revoked')
    and s.signed_at < at - interval '24 months';
end $$;

revoke all on function kwa_held(timestamptz, timestamptz), kwa_note_unread(text[]), kwa_note_gap(text, timestamptz, timestamptz), kwa_read_to(text), kwa_billing_source(uuid, boolean), kwa_hold_checkout(),
  kwa_start(uuid, text, boolean, uuid, boolean), kwa_wait(uuid, text, uuid), kwa_waiting(uuid), kwa_apply(jsonb),
  kwa_note_unresolved(text, text, timestamptz), kwa_alerts_due(), kwa_alerts_told(text[]), kwa_close_alert(text), kwa_tidy(timestamptz)
  from public, anon, authenticated;
grant execute on function kwa_note_unread(text[]), kwa_note_gap(text, timestamptz, timestamptz), kwa_read_to(text), kwa_billing_source(uuid, boolean), kwa_start(uuid, text, boolean, uuid, boolean), kwa_wait(uuid, text, uuid), kwa_waiting(uuid), kwa_apply(jsonb),
  kwa_note_unresolved(text, text, timestamptz), kwa_alerts_due(), kwa_alerts_told(text[]), kwa_close_alert(text), kwa_tidy(timestamptz) to service_role;

commit;
