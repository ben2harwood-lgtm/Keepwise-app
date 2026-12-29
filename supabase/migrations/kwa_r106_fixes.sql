-- Apple subscriptions, after Astra's roll-106 Q06. Apply after kwa_r85_fixes.sql, whose functions these replace.
-- Rollback: put back kwa_start, kwa_hold_checkout, kwa_apply and kwa_reviewer_charged from kwa_r85_fixes.sql with
--   kwa_reservations.sign_in, and kwa_to_check, kwa_checked and kwa_tidy from kwa_apple.sql, then drop kwa_release, kwa_overlap,
--   kwa_note_unresolved, the kwa_note_reviewer trigger and its function, kwa_mark_reviewer, kwa_is_reviewer, kwa_unresolved and
--   kwa_reviewers. Keep kwa_reviewers if any reviewer account still exists: it is what bars it from real payments.
begin;

-- One purchase attempt: the id the phone makes when somebody presses Subscribe, and when we first heard of it.
delete from kwa_reservations;
drop function kwa_start(uuid, text, boolean, bigint);
alter table kwa_reservations drop column sign_in, add column attempt uuid not null,
  add column started timestamptz not null default clock_timestamp();

-- The app reviewers' accounts, by account and not by address, so an address changed later changes nothing. Never cleared, except
-- when the account itself is deleted.
create table kwa_reviewers (
  user_id uuid primary key references users(id) on delete cascade, marked_at timestamptz not null default clock_timestamp()
);
-- A purchase Apple told us about that we could not put on record in seven days. The daily check goes on trying it, and support is
-- told once. It goes as soon as the purchase has been dealt with.
create table kwa_unresolved (
  original_transaction_id text primary key check (original_transaction_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  environment text not null check (environment in ('Production','Sandbox')),
  noted_at timestamptz not null default clock_timestamp(), checked_at timestamptz not null default clock_timestamp()
);
alter table kwa_reviewers enable row level security; alter table kwa_unresolved enable row level security;
revoke all on kwa_reviewers, kwa_unresolved from public, anon, authenticated, service_role;

create function kwa_is_reviewer(adult uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists(select 1 from kwa_reviewers r where r.user_id = adult)
$$;
create function kwa_mark_reviewer(adult uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into kwa_reviewers(user_id) values (adult) on conflict (user_id) do nothing
$$;
-- The reserved form (lib/auth/reviewer.ts) is marked by the database itself, when the account is made and when an address changes.
create function kwa_note_reviewer() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if lower(btrim(new.email)) ~ '^review-[a-z0-9]{8,30}@keepwise\.uk$'
    or (tg_op = 'UPDATE' and lower(btrim(old.email)) ~ '^review-[a-z0-9]{8,30}@keepwise\.uk$') then perform kwa_mark_reviewer(new.id); end if;
  return null;
end $$;
create trigger kwa_note_reviewer after insert or update of email on users for each row execute function kwa_note_reviewer();
insert into kwa_reviewers(user_id) select id from users where lower(btrim(email)) ~ '^review-[a-z0-9]{8,30}@keepwise\.uk$';

-- Paid for more than once at this moment, at least once through Apple, whether or not any of it will renew. For support only: the
-- account page's own line (kwa_paid_elsewhere) is about what will still be taken.
create function kwa_overlap(adult uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select a.many > 0 and a.many + w.many > 1 from
    (select count(*) as many from kwa_people(adult) p join kwa_subscriptions s on s.user_id = p and s.superseded_at is null and not s.own_only
      where s.status in ('active','grace','retry') or exists(select 1 from kwa_windows(p) k where k.subscription = s.id and k.ends > clock_timestamp())) a,
    (select count(*) as many from kwa_people(adult) p join billing_subscriptions b on b.user_id = p
      where b.status in ('active','trialing','past_due') and b.ended_at is null) w
$$;

-- As in kwa_r85_fixes.sql, for one attempt at a time instead of one sign-in. The same attempt may ask again. Another waits until the
-- first has been paid for, given up (kwa_release) or is 30 minutes old. `reviewing` is a reviewer in Apple's test shop, who never pays.
create function kwa_start(adult uuid, product text, sharing boolean, attempt uuid, reviewing boolean default false) returns text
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
  if not reviewing and exists(select 1 from kwa_reservations r where r.user_id = adult and r.until > clock_timestamp()
      and r.attempt is distinct from kwa_start.attempt) then return 'pending'; end if;
  insert into kwa_reservations as r (user_id, product, until, attempt) values (adult, product, clock_timestamp() + interval '30 minutes', attempt)
    on conflict (user_id) do update set product = excluded.product, until = excluded.until, attempt = excluded.attempt,
      started = case when r.attempt = excluded.attempt then r.started else excluded.started end;
  return null;
end $$;
-- Apple's sheet was closed without buying. Only that attempt's own hold goes.
create function kwa_release(adult uuid, attempt uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  delete from kwa_reservations r where r.user_id = adult and r.attempt = kwa_release.attempt
$$;

-- As in kwa_r85_fixes.sql, and never for a reviewer account.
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
      or exists(select 1 from kwa_reservations r where r.user_id = p and r.until > clock_timestamp())
      or exists(select 1 from kwa_windows(p) w where w.ends > clock_timestamp() and (p = new.user_id or not w.own_only)))
    then raise exception 'apple_membership'; end if;
  return new;
end $$;

-- As in kwa_r85_fixes.sql, with these changes: an older report never changes whose it is; who may have it is judged here, once the
-- owner is settled; only the purchase that was waited for ends the wait; and two subscriptions count as paying twice even
-- when one won't renew. `e` also holds: product (the App Store's name for the plan), test_buyers (addresses that may have a test
-- purchase on the live site now) and barred (addresses in a reviewer setting).
create or replace function kwa_apply(e jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  original text := e->>'original'; print text; t timestamptz; s kwa_subscriptions; target uuid; answer text; ends timestamptz;
  token uuid := (e->>'token')::uuid; claimer uuid := (e->>'claimer')::uuid; note jsonb := nullif(e->'notification', 'null'::jsonb);
  signed timestamptz := (e->>'signed_at')::timestamptz; stale boolean;
  tests boolean := coalesce((e->>'own_only')::boolean, false); charged boolean; barred boolean;
begin
  if original is null or signed is null or jsonb_typeof(e->'transactions') is distinct from 'array' then raise exception 'apple_report'; end if;
  if signed > clock_timestamp() + interval '5 minutes' then raise exception 'apple_report'; end if;
  perform pg_advisory_xact_lock(hashtextextended('kwa:' || original, 0));
  -- Whatever comes of it, this purchase has now been looked at (kwa_note_unresolved).
  delete from kwa_unresolved w where w.original_transaction_id = original;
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

  if s.id is not null and (stale or (s.user_id is not null and token is null)) then
    -- An older report never says whose it is, also when the newer one named nobody.
    target := s.user_id;
    if target is null and claimer is not null then answer := 'needs_support'; end if;
  elsif exists(select 1 from users u where u.id = token) then target := token;
  elsif token is not null or exists(select 1 from kwa_forgotten f where f.fingerprint = print) then
    -- Bought for an account that no longer exists here. Nothing is written back, and nobody else can claim it.
    update kwa_forgotten f set last_seen = t where f.fingerprint = print;
    if claimer is not null or not found then
      insert into kwa_alerts(key, kind) values ('unknown:' || left(print, 16), 'unknown_account') on conflict (key) do nothing;
    end if;
    return jsonb_build_object('outcome', case when claimer is null then 'forgotten' else 'needs_support' end);
  elsif claimer is not null then
    -- Apple holds no account for it. A purchase started in our app always has one, so support checks whose this is first.
    answer := 'needs_support';
  end if;

  -- Judged here, with the owner settled and locked. A test purchase on the live site counts only for the accounts the server names
  -- (test_buyers), and a real one never counts for a reviewer. News that takes time away is always recorded, for whoever has it now.
  charged := exists(select 1 from jsonb_to_recordset(e->'transactions') x(revoked_at timestamptz) where x.revoked_at is null);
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
    -- Only the purchase it was held for ends the wait: made for this account, of that product, since the sheet was asked for. The two
    -- minutes allow for Apple's clock and ours.
    delete from kwa_reservations v where v.user_id = target and v.product = e->>'product'
      and exists(select 1 from jsonb_to_recordset(e->'transactions') x(token uuid, purchased_at timestamptz)
        where x.token = target and x.purchased_at >= v.started - interval '2 minutes');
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
-- Its alert is now made in kwa_apply.
drop function kwa_reviewer_charged(text);

create function kwa_note_unresolved(original text, environment text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into kwa_unresolved(original_transaction_id, environment) values (original, environment) on conflict (original_transaction_id) do nothing;
  insert into kwa_alerts(key, kind) values ('stuck:' || left(kwa_fingerprint(original), 16), 'not_recorded') on conflict (key) do nothing;
end $$;
-- As in kwa_apple.sql, with the purchases above.
create or replace function kwa_to_check(at timestamptz, most integer) returns table(original text, environment text)
language sql stable security definer set search_path = public, pg_temp as $$
  select d.original, d.environment from (
    select s.original_transaction_id as original, s.environment, s.checked_at from kwa_subscriptions s
      where s.superseded_at is null and s.status in ('active','grace','retry')
        and not exists(select 1 from kwa_unresolved w where w.original_transaction_id = s.original_transaction_id)
    union all select w.original_transaction_id, w.environment, w.checked_at from kwa_unresolved w) d
  where d.checked_at < at - interval '20 hours'
  order by d.checked_at, d.original limit greatest(0, least(most, 200))
$$;
create or replace function kwa_checked(original text) returns void
language sql security definer set search_path = public, pg_temp as $$
  update kwa_unresolved set checked_at = clock_timestamp() where original_transaction_id = original;
  update kwa_subscriptions set checked_at = clock_timestamp() where original_transaction_id = original and superseded_at is null
$$;
create or replace function kwa_tidy(at timestamptz) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  delete from kwa_reservations where until < at;
  delete from kwa_notifications where seen_at < at - interval '200 days';
  delete from kwa_forgotten where last_seen < at - interval '24 months';
  delete from kwa_alerts where told_at < at - interval '24 months';
  delete from kwa_unresolved where noted_at < at - interval '24 months';
  delete from kwa_subscriptions s where s.user_id is null and s.status in ('expired','revoked')
    and s.signed_at < at - interval '24 months';
end $$;

revoke all on function kwa_is_reviewer(uuid), kwa_mark_reviewer(uuid), kwa_note_reviewer(), kwa_overlap(uuid),
  kwa_start(uuid, text, boolean, uuid, boolean), kwa_release(uuid, uuid), kwa_hold_checkout(), kwa_apply(jsonb), kwa_note_unresolved(text, text),
  kwa_to_check(timestamptz, integer), kwa_checked(text), kwa_tidy(timestamptz) from public, anon, authenticated;
grant execute on function kwa_mark_reviewer(uuid), kwa_start(uuid, text, boolean, uuid, boolean), kwa_release(uuid, uuid), kwa_apply(jsonb),
  kwa_note_unresolved(text, text), kwa_to_check(timestamptz, integer), kwa_checked(text), kwa_tidy(timestamptz) to service_role;

commit;
