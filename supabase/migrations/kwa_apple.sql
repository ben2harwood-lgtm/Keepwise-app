-- Apple in-app subscriptions, the server's record (A7-2, docs/launch/APPLE-SUBSCRIPTIONS.md). Apply after kws_gift_fixes.sql.
-- Everything here is written by the kwa_ functions only, from what Apple has signed and our server has checked. Apple is the
-- seller, so no card, receipt or raw message is kept. Nothing here sells anything: KEEPWISE_APPLE_IAP decides that.
-- Lock order: Apple's original id (advisory), then every adult of the household in id order (users rows), then these tables,
-- then the cover locks. That is the order of the Stripe functions too, which take users rows before cover locks.
-- Rollback: put back kws_access_window, kws_household_cover from kws_gift_fixes.sql, kws_household_window from
--   kws_household_access.sql, kws_account_due from kw_founding_families.sql and kws_can_rejoin from kws_rejoin.sql, then drop
--   the kwa_ triggers, functions and tables. Members who pay Apple lose access at once, so stop their sales first.
begin;

create table kwa_subscriptions (
  id uuid primary key default gen_random_uuid(),
  -- Null while Apple has not said whose it is. Bought with no account, it waits here and opens nothing.
  user_id uuid references users(id) on delete cascade,
  original_transaction_id text not null check (original_transaction_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  environment text not null check (environment in ('Production','Sandbox')),
  -- A test purchase on the live site (the app reviewer's). It opens the pages for that account alone.
  own_only boolean not null default false,
  plan text not null check (plan in ('family-month','family-year','plus-year')),
  status text not null check (status in ('active','grace','retry','expired','revoked')),
  auto_renew boolean not null,
  grace_until timestamptz,
  signed_at timestamptz not null,
  created_at timestamptz not null default clock_timestamp(),
  checked_at timestamptz not null default clock_timestamp(),
  -- The same Apple account later bought for a different KeepWise account. This row keeps only what it paid for before.
  superseded_at timestamptz
);
create unique index kwa_one_current on kwa_subscriptions(original_transaction_id) where superseded_at is null;
create index kwa_subscriptions_user on kwa_subscriptions(user_id);

create table kwa_transactions (
  transaction_id text primary key check (transaction_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  subscription_id uuid not null references kwa_subscriptions(id) on delete cascade,
  purchased_at timestamptz not null,
  expires_at timestamptz not null,
  -- Apple's own units: thousandths of the currency.
  price_milli bigint,
  currency text check (currency ~ '^[A-Z]{3}$'),
  signed_at timestamptz not null,
  revoked_at timestamptz,
  -- Changed to another plan part way through: the newer purchase stands for that time.
  replaced boolean not null default false
);
create index kwa_transactions_subscription on kwa_transactions(subscription_id);

-- Which of Apple's messages have been dealt with. Never their contents.
create table kwa_notifications (
  id uuid primary key, kind text not null, subtype text, seen_at timestamptz not null default clock_timestamp()
);
-- An adult has the App Store's payment sheet open. Nobody else in the household can start buying until it ends.
create table kwa_reservations (
  user_id uuid primary key references users(id) on delete cascade,
  product text not null, until timestamptz not null
);
-- A purchase whose account was deleted, as a fingerprint in place of Apple's number. Someone with the
-- database and a lot of computing could still work a number out, so treat it as personal data. It stops a later
-- message from Apple rebuilding the record, and stops the purchase being claimed by someone else.
create table kwa_forgotten (
  fingerprint text primary key, last_seen timestamptz not null
);
-- What support has to look at. No names, addresses or Apple numbers: only our own record's id.
create table kwa_alerts (
  key text primary key, kind text not null, created_at timestamptz not null default clock_timestamp(), told_at timestamptz
);
-- How far the daily catch-up has read Apple's list of messages.
create table kwa_runs (
  environment text primary key check (environment in ('Production','Sandbox')), read_to timestamptz not null
);
alter table kwa_subscriptions enable row level security; alter table kwa_transactions enable row level security;
alter table kwa_notifications enable row level security; alter table kwa_reservations enable row level security;
alter table kwa_forgotten enable row level security; alter table kwa_alerts enable row level security;
alter table kwa_runs enable row level security;
revoke all on kwa_subscriptions, kwa_transactions, kwa_notifications, kwa_reservations, kwa_forgotten, kwa_alerts, kwa_runs
  from public, anon, authenticated, service_role;

-- When a web checkout page was made for this checkout. Stripe closes one after 24 hours.
alter table billing_intents add column session_at timestamptz;

create function kwa_fingerprint(original text) returns text
language sql immutable set search_path = public, pg_temp as $$
  select encode(sha256(convert_to('keepwise:apple:v1:' || original, 'utf8')), 'hex')
$$;

-- What each Apple subscription has paid for. A refunded payment and one replaced by a change of plan count for nothing.
-- Apple's grace time counts only while Apple says it is running.
create function kwa_windows(adult uuid) returns table(subscription uuid, starts timestamptz, ends timestamptz, own_only boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select s.id, min(t.purchased_at), greatest(max(t.expires_at), case when s.status = 'grace' then s.grace_until end), s.own_only
  from kwa_subscriptions s join kwa_transactions t on t.subscription_id = s.id and t.revoked_at is null and not t.replaced
  where s.user_id = adult group by s.id
$$;

-- Apple may still take money for it, or it is still paid for.
create function kwa_live(adult uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists(select 1 from kwa_subscriptions s where s.user_id = adult and s.superseded_at is null and s.status in ('active','grace','retry'))
    or exists(select 1 from kwa_windows(adult) w where w.ends > clock_timestamp())
$$;

-- They have had one, and it is over.
create function kwa_over(adult uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists(select 1 from kwa_subscriptions s where s.user_id = adult) and not kwa_live(adult)
$$;

-- The adult and every approved adult who shares their household.
create function kwa_people(adult uuid) returns setof uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select adult where adult is not null
  union
  select theirs.user_id from sync_devices mine
    join sync_devices theirs on theirs.household_id = mine.household_id and theirs.status = 'active'
  where mine.user_id = adult and mine.status = 'active'
$$;

-- A web membership of their own that has not ended, or could still take money. One that is over is not here.
create function kwa_web_live(adult uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists(select 1 from billing_subscriptions s where s.user_id = adult and s.status <> 'incomplete_expired'
      and (s.ended_at is null or s.ended_at > clock_timestamp()))
    or exists(select 1 from kws_legacy_cover(adult) l where l.ends > clock_timestamp())
$$;

-- Already paying another way, so an Apple subscription as well is a second payment for the same thing. A web membership that
-- has been told to stop is not: nothing more is taken for it.
create function kwa_paid_elsewhere(adult uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists(select 1 from kwa_people(adult) p where
    exists(select 1 from billing_subscriptions s where s.user_id = p and s.status in ('active','trialing','past_due')
      and s.ended_at is null and not s.cancel_at_period_end)
    or (p <> adult and exists(select 1 from kwa_subscriptions a where a.user_id = p and a.superseded_at is null
      and not a.own_only and a.auto_renew and a.status in ('active','grace','retry'))))
$$;

-- Why this adult can't start an Apple subscription now, or null. Ask with the household's users rows locked (kwa_start).
-- `sharing` is whether one membership covers a household on this site now (lib/sync/switch.ts).
create function kwa_billing_source(adult uuid, sharing boolean) returns text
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
  if exists(select 1 from kwa_reservations r where r.user_id = any(others) and r.until > t) then return 'pending'; end if;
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

-- Every adult of the household, in one order for everyone. Two of them asking at once wait for each other here.
create function kwa_lock_people(adults uuid[]) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform 1 from users where id in (select p from unnest(adults) a cross join lateral kwa_people(a) p) order by id for update;
end $$;

-- Before the App Store's sheet opens. Null means go ahead, and holds the household's place for 30 minutes.
create function kwa_start(adult uuid, product text, sharing boolean) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare why text;
begin
  if nullif(product, '') is null then raise exception 'apple_product'; end if;
  perform kwa_lock_people(array[adult]);
  if not exists(select 1 from users where id = adult and auth_subject is not null) then raise exception 'apple_account'; end if;
  why := kwa_billing_source(adult, sharing);
  if why is not null then return why; end if;
  insert into kwa_reservations(user_id, product, until) values (adult, product, clock_timestamp() + interval '30 minutes')
    on conflict (user_id) do update set product = excluded.product, until = excluded.until;
  return null;
end $$;

-- The web's side of the same rule: no checkout while an Apple subscription runs, or an App Store sheet may be open. The adult's
-- row is locked by whoever makes a checkout, and kwa_start locks it too, so the two can't cross.
create function kwa_hold_checkout() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.session_id is not null and (tg_op = 'INSERT' or old.session_id is null) then new.session_at := clock_timestamp(); end if;
  if new.user_id is null or new.tier not in ('system','stay-current') or new.paid_at is not null
    or (tg_op = 'UPDATE' and (old.session_id is not null or new.session_id is null)) then return new; end if;
  if kwa_live(new.user_id) or exists(select 1 from kwa_people(new.user_id) p where
      exists(select 1 from kwa_reservations r where r.user_id = p and r.until > clock_timestamp())
      or exists(select 1 from kwa_windows(p) w where w.ends > clock_timestamp() and (p = new.user_id or not w.own_only)))
    then raise exception 'apple_membership'; end if;
  return new;
end $$;
create trigger kwa_hold_checkout before insert or update of session_id on billing_intents
  for each row execute function kwa_hold_checkout();

-- One checked report about one Apple subscription, in one step: whose it is, what is paid for, and everything that follows.
-- `e` is built by lib/billing/apple/record.ts from Apple's current answer, never from what the app claims:
--   original, environment, own_only, plan, status, auto_renew, grace_until, signed_at
--   token         the account number Apple holds for the newest payment, or null
--   transactions  [{id, token, purchased_at, expires_at, price_milli, currency, signed_at, revoked_at, replaced}]
--   notification  {id, kind, subtype} when Apple told us, null when the app or the daily check did
--   claimer, restore, fresh  the signed-in adult who sent it, whether they pressed Restore, and whether they proved their
--                            email in the last ten minutes. All null or false without one.
-- The answer never says anything about another account.
create function kwa_apply(e jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  original text := e->>'original'; print text; t timestamptz; s kwa_subscriptions; target uuid; answer text; ends timestamptz;
  token uuid := (e->>'token')::uuid; claimer uuid := (e->>'claimer')::uuid; note jsonb := nullif(e->'notification', 'null'::jsonb);
  signed timestamptz := (e->>'signed_at')::timestamptz; claimed boolean := false; stale boolean; paid_until timestamptz;
begin
  if original is null or signed is null or jsonb_typeof(e->'transactions') is distinct from 'array' then raise exception 'apple_report'; end if;
  if signed > clock_timestamp() + interval '5 minutes' then raise exception 'apple_report'; end if;
  perform pg_advisory_xact_lock(hashtextextended('kwa:' || original, 0));
  if note is not null then
    insert into kwa_notifications(id, kind, subtype) values ((note->>'id')::uuid, note->>'kind', note->>'subtype') on conflict (id) do nothing;
    if not found then return jsonb_build_object('outcome', 'repeat'); end if;
  end if;
  -- Both owners' households when it is changing hands. A deletion can run while this waits, so everything is read afterwards.
  perform kwa_lock_people(array(select x from unnest(array[token, claimer,
    (select c.user_id from kwa_subscriptions c where c.original_transaction_id = original and c.superseded_at is null)]) x where x is not null));
  t := clock_timestamp();
  print := kwa_fingerprint(original);
  select * into s from kwa_subscriptions c where c.original_transaction_id = original and c.superseded_at is null for update;
  stale := s.id is not null and signed < s.signed_at;
  select max(x.expires_at) into paid_until from jsonb_to_recordset(e->'transactions')
    x(expires_at timestamptz, revoked_at timestamptz, replaced boolean) where x.revoked_at is null and not coalesce(x.replaced, false);

  if s.user_id is not null and (stale or token is null) then target := s.user_id;
  elsif exists(select 1 from users u where u.id = token) then target := token;
  elsif token is not null or exists(select 1 from kwa_forgotten f where f.fingerprint = print) then
    -- Bought for an account that no longer exists here. Nothing is written back, and nobody else can claim it.
    update kwa_forgotten f set last_seen = t where f.fingerprint = print;
    if claimer is not null or not found then
      insert into kwa_alerts(key, kind) values ('unknown:' || left(print, 16), 'unknown_account') on conflict (key) do nothing;
    end if;
    return jsonb_build_object('outcome', case when claimer is null then 'forgotten' else 'needs_support' end);
  elsif claimer is not null and coalesce((e->>'restore')::boolean, false) and e->>'status' in ('active','grace')
      and greatest(paid_until, (e->>'grace_until')::timestamptz) > t then
    -- Bought in the App Store with no account. The device that holds it now can claim it, once, after a fresh email code.
    if coalesce((e->>'fresh')::boolean, false) then target := claimer; claimed := true; else answer := 'sign_in_again'; end if;
  elsif claimer is not null then answer := 'needs_support';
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

  select w.ends into ends from kwa_windows(target) w where w.subscription = s.id;
  if target is not null then
    delete from kwa_reservations where user_id = target;
    delete from kwa_forgotten f where f.fingerprint = print;
    if not s.own_only and s.auto_renew and s.status in ('active','grace','retry') and kwa_paid_elsewhere(target) then
      insert into kwa_alerts(key, kind) values ('twice:' || s.id, 'paying_twice') on conflict (key) do nothing;
    end if;
  end if;
  if answer = 'needs_support' then
    insert into kwa_alerts(key, kind) values ('claim:' || left(print, 16), 'no_account') on conflict (key) do nothing;
  end if;
  if claimer is not null and answer is null and target is distinct from claimer then answer := 'other_account'; end if;
  if answer is not null then return jsonb_build_object('outcome', answer); end if;
  return jsonb_build_object('outcome', case when target is null then 'unclaimed' else 'recorded' end,
    'access', case when ends > t then 'open' else 'ended' end, 'until', ends, 'name_account', claimed);
end $$;

-- For messages that say nothing about a payment, such as Apple's request for consumption data, which is never answered.
create function kwa_seen(note uuid, kind text, subtype text) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into kwa_notifications(id, kind, subtype) values (note, kind, subtype) on conflict (id) do nothing
$$;
create function kwa_unseen(notes uuid[]) returns setof uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select n from unnest(notes) n where not exists(select 1 from kwa_notifications k where k.id = n)
$$;

-- For the account page: the adult's own Apple subscription, the one that lasts longest first. Null without one.
create function kwa_standing(adult uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('plan', s.plan, 'status', s.status, 'auto_renew', s.auto_renew,
      'until', w.ends, 'open', coalesce(w.ends > clock_timestamp(), false),
      'twice', not s.own_only and s.auto_renew and s.status in ('active','grace','retry') and kwa_paid_elsewhere(adult))
  from kwa_subscriptions s left join kwa_windows(adult) w on w.subscription = s.id
  where s.user_id = adult and s.superseded_at is null
  order by s.status in ('active','grace','retry') desc, w.ends desc nulls last limit 1
$$;

-- For the download of everything held about an adult.
create function kwa_export(adult uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('plan', s.plan, 'status', s.status, 'auto_renew', s.auto_renew,
      'original_transaction_id', s.original_transaction_id, 'environment', s.environment, 'recorded_at', s.created_at,
      'payments', (select coalesce(jsonb_agg(jsonb_build_object('transaction_id', t.transaction_id, 'purchased_at', t.purchased_at,
          'expires_at', t.expires_at, 'price_milli', t.price_milli, 'currency', t.currency, 'refunded_at', t.revoked_at)
          order by t.purchased_at desc), '[]'::jsonb) from kwa_transactions t where t.subscription_id = s.id)) order by s.created_at desc), '[]'::jsonb)
  from kwa_subscriptions s where s.user_id = adult
$$;

-- The daily check. Those looked at longest ago come first, so a limit never leaves the same ones out.
create function kwa_to_check(at timestamptz, most integer) returns table(original text, environment text)
language sql stable security definer set search_path = public, pg_temp as $$
  select s.original_transaction_id, s.environment from kwa_subscriptions s
  where s.superseded_at is null and s.status in ('active','grace','retry') and s.checked_at < at - interval '20 hours'
  order by s.checked_at, s.id limit greatest(0, least(most, 200))
$$;
-- Apple answered, and has nothing under this number any more, or could not be read. It goes to the back of the queue.
create function kwa_checked(original text) returns void
language sql security definer set search_path = public, pg_temp as $$
  update kwa_subscriptions set checked_at = clock_timestamp() where original_transaction_id = original and superseded_at is null
$$;
create function kwa_read_to(env text) returns timestamptz
language sql stable security definer set search_path = public, pg_temp as $$ select r.read_to from kwa_runs r where r.environment = env $$;
create function kwa_note_read(env text, done timestamptz) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into kwa_runs(environment, read_to) values (env, done)
    on conflict (environment) do update set read_to = greatest(kwa_runs.read_to, excluded.read_to)
$$;
create function kwa_alerts_due() returns table(key text, kind text, created_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select a.key, a.kind, a.created_at from kwa_alerts a where a.told_at is null order by a.created_at, a.key limit 50
$$;
create function kwa_alerts_told(keys text[]) returns void
language sql security definer set search_path = public, pg_temp as $$
  update kwa_alerts set told_at = clock_timestamp() where key = any(keys) and told_at is null
$$;
-- Apple keeps 180 days of messages, so older marks do nothing. The rest goes 24 months after it last mattered.
create function kwa_tidy(at timestamptz) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  delete from kwa_reservations where until < at;
  delete from kwa_notifications where seen_at < at - interval '200 days';
  delete from kwa_forgotten where last_seen < at - interval '24 months';
  delete from kwa_alerts where told_at < at - interval '24 months';
  delete from kwa_subscriptions s where s.user_id is null and s.status in ('expired','revoked')
    and s.signed_at < at - interval '24 months';
end $$;

-- Deleting the account deletes these rows with it. Only the fingerprint stays.
create function kwa_forget_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform kws_note_cover_of(old.user_id);
  if tg_op = 'DELETE' then
    if old.user_id is not null and old.superseded_at is null then
      insert into kwa_forgotten(fingerprint, last_seen) values (kwa_fingerprint(old.original_transaction_id), clock_timestamp())
        on conflict (fingerprint) do update set last_seen = excluded.last_seen;
    end if;
    return old;
  end if;
  return new;
end $$;
create trigger kwa_cover_subscription before update or delete on kwa_subscriptions for each row execute function kwa_forget_trg();
-- Cover that a refund is about to take away is noted first, as for a web payment (kws_retention_cover.sql).
create function kwa_cover_payment_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform kws_note_cover_of((select s.user_id from kwa_subscriptions s where s.id = old.subscription_id));
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger kwa_cover_payment before update or delete on kwa_transactions for each row execute function kwa_cover_payment_trg();

-- As in kws_gift_fixes.sql, with Apple's. subscription_ends is the later of the two ways to pay.
drop function kws_access_window(uuid);
create function kws_access_window(adult uuid) returns table(access_starts timestamptz, access_ends timestamptz, via_gift boolean,
  subscription_ends timestamptz, via_apple boolean)
language sql stable set search_path = public, pg_temp set timezone = 'UTC' as $$
  with subscription as (select * from kws_subscription_window(adult)), apple as (select a.starts, a.ends from kwa_windows(adult) a)
  select w.starts, w.ends, w.gift, greatest((select s.access_ends from subscription s), (select max(a.ends) from apple a)), w.apple from (
    select s.access_starts as starts, s.access_ends as ends, false as gift, false as apple from subscription s
    union all
    select a.starts, a.ends, false, true from apple a
    union all
    select g.redeemed_at, g.redeemed_at + interval '365 days', true, false
    from kws_gifts g
    where g.recipient_id = adult and g.redeemed_at + interval '365 days' > now() and kws_gift_counts(g.intent_id)
    union all
    select f.redeemed_at, f.ends_at, true, false
    from kw_founding_grants f
    where f.recipient_id = adult and f.revoked_at is null and f.ends_at > now()
  ) w order by (w.starts <= now() and w.ends > now()) desc, w.ends desc limit 1
$$;
revoke all on function kws_access_window(uuid) from public, anon, authenticated;
grant execute on function kws_access_window(uuid) to service_role;

-- As in kws_household_access.sql. A test purchase on the live site covers nobody else.
create or replace function kws_household_window(adult uuid) returns table(access_starts timestamptz, access_ends timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select w.access_starts, w.access_ends
  from (select distinct theirs.user_id
        from sync_devices mine
        join sync_devices theirs on theirs.household_id = mine.household_id and theirs.status = 'active'
          and theirs.user_id <> adult
        where mine.user_id = adult and mine.status = 'active') co
  cross join lateral kws_access_window(co.user_id) w
  where not w.via_apple or exists(select 1 from kwa_windows(co.user_id) a where a.ends = w.access_ends and not a.own_only)
  order by (w.access_starts <= now() and w.access_ends > now()) desc, w.access_ends desc, w.access_starts asc
  limit 1
$$;

-- As in kws_gift_fixes.sql, with Apple's.
create or replace function kws_household_cover(adult uuid, at timestamptz) returns timestamptz
language sql stable security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
  select max(least(w.ends, at))
  from (select distinct theirs.user_id
        from sync_devices mine
        join sync_devices theirs on theirs.household_id = mine.household_id and theirs.status = 'active'
          and theirs.user_id <> adult
        where mine.user_id = adult and mine.status = 'active') co
  join lateral (
    select s.access_starts as starts, least(max(p.period_end), coalesce(s.ended_at, 'infinity'::timestamptz)) as ends
    from billing_subscriptions s
    join billing_payments p on p.subscription_id = s.id and not p.refunded
    where s.user_id = co.user_id
      and exists(select 1 from billing_payments f where f.subscription_id = s.id and not f.renewal and not f.refunded)
    group by s.id, s.access_starts, s.ended_at
    union all
    select l.starts, l.ends from kws_legacy_cover(co.user_id) l
    union all
    select a.starts, a.ends from kwa_windows(co.user_id) a where not a.own_only
    union all
    select g.redeemed_at, g.redeemed_at + interval '365 days'
    from kws_gifts g where g.recipient_id = co.user_id and kws_gift_counts(g.intent_id)
    union all
    select f.redeemed_at, least(f.ends_at, f.revoked_at)
    from kw_founding_grants f where f.recipient_id = co.user_id) w on true
  where w.starts <= at
$$;

-- As in kw_founding_families.sql. Never while Apple may still take money, and never within 24 months of what Apple was paid for.
create or replace function kws_account_due(adult uuid, at timestamptz) returns timestamptz
language sql stable security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
  select case
    when adult is null or at is null then null
    when exists(select 1 from kwa_subscriptions s where s.user_id = adult and s.superseded_at is null and s.status in ('active','grace','retry')) then null
    when exists(select 1 from kws_household_window(adult) w where w.access_ends > at) then null
    when kws_household_cover(adult, at) >= at then null
    else (select case when d.own is null then null else greatest(d.own,
            (select max(g.redeemed_at + interval '365 days' + interval '24 months')
             from kws_gifts g where g.recipient_id = adult),
            (select least(f.ends_at, f.revoked_at) + interval '24 months'
             from kw_founding_grants f where f.recipient_id = adult),
            (select max(t.expires_at) + interval '24 months'
             from kwa_transactions t join kwa_subscriptions s on s.id = t.subscription_id where s.user_id = adult),
            (select ((a.last_sign_in_at at time zone 'UTC') + interval '24 months') at time zone 'UTC'
             from users u join auth.users a on a.id = u.auth_subject where u.id = adult),
            (select ((c.cover_ends at time zone 'UTC') + interval '24 months') at time zone 'UTC'
             from kws_cover_seen c where c.user_id = adult),
            ((kws_household_cover(adult, at) at time zone 'UTC') + interval '24 months') at time zone 'UTC') end
          from (select coalesce(kws_membership_due(adult), kws_inactive_due(adult, at)) as own) d)
  end
$$;

-- As in kws_rejoin.sql. An Apple subscription that is over counts as a membership that is over, and one that isn't refuses.
create or replace function kws_can_rejoin(adult uuid) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select (exists(select 1 from billing_intents i where i.user_id = adult and kws_membership_over(i.id)) or kwa_over(adult))
    and not kwa_live(adult)
    and not exists(select 1 from kwe_deletion_queue q where q.user_id = adult)
    and not exists(select 1 from purchases p where p.user_id = adult and p.tier = 'system')
    and not exists(select 1 from billing_intents i left join billing_subscriptions s on s.intent_id = i.id
      where i.user_id = adult and i.tier = 'system'
        and (i.refunded or ((i.paid_at is not null or i.payment_id is not null or s.id is not null) and not kws_membership_over(i.id))))
$$;

revoke all on function kwa_fingerprint(text), kwa_windows(uuid), kwa_live(uuid), kwa_over(uuid), kwa_people(uuid), kwa_web_live(uuid),
  kwa_paid_elsewhere(uuid), kwa_billing_source(uuid,boolean), kwa_lock_people(uuid[]), kwa_start(uuid,text,boolean),
  kwa_hold_checkout(), kwa_apply(jsonb), kwa_seen(uuid,text,text), kwa_unseen(uuid[]), kwa_standing(uuid),
  kwa_export(uuid), kwa_to_check(timestamptz,integer), kwa_checked(text), kwa_read_to(text),
  kwa_note_read(text,timestamptz), kwa_alerts_due(), kwa_alerts_told(text[]), kwa_tidy(timestamptz), kwa_forget_trg(),
  kwa_cover_payment_trg()
  from public, anon, authenticated;
grant execute on function kwa_windows(uuid), kwa_live(uuid), kwa_over(uuid), kwa_billing_source(uuid,boolean), kwa_start(uuid,text,boolean), kwa_apply(jsonb),
  kwa_seen(uuid,text,text), kwa_unseen(uuid[]), kwa_standing(uuid), kwa_export(uuid), kwa_to_check(timestamptz,integer),
  kwa_checked(text), kwa_read_to(text), kwa_note_read(text,timestamptz), kwa_alerts_due(), kwa_alerts_told(text[]),
  kwa_tidy(timestamptz)
  to service_role;
commit;
