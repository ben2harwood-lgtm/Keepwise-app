-- Apple subscriptions, after Astra's roll-85 Q01 and Q03. Apply after kwa_apple.sql, whose functions these replace.
-- Rollback: put back kwa_paid_elsewhere, kwa_start, kwa_hold_checkout and kwa_apply from kwa_apple.sql, then drop
--   kwa_reviewer_charged and kwa_reservations.sign_in.
begin;

-- Which sign-in opened the App Store's sheet, so the same adult on a second device waits as another adult would.
alter table kwa_reservations add column sign_in bigint;

-- As in kwa_apple.sql, and also when the adult has two Apple subscriptions of their own, from two Apple Accounts.
create or replace function kwa_paid_elsewhere(adult uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists(select 1 from kwa_people(adult) p where
    exists(select 1 from billing_subscriptions s where s.user_id = p and s.status in ('active','trialing','past_due')
      and s.ended_at is null and not s.cancel_at_period_end)
    or (p <> adult and exists(select 1 from kwa_subscriptions a where a.user_id = p and a.superseded_at is null
      and not a.own_only and a.auto_renew and a.status in ('active','grace','retry'))))
    or (select count(*) from kwa_subscriptions a where a.user_id = adult and a.superseded_at is null
      and not a.own_only and a.auto_renew and a.status in ('active','grace','retry')) > 1
$$;

-- As in kwa_apple.sql, for one sign-in at a time. That sign-in may start again at once, for example after closing Apple's sheet.
drop function kwa_start(uuid, text, boolean);
create function kwa_start(adult uuid, product text, sharing boolean, sign_in bigint default null) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare why text;
begin
  if nullif(product, '') is null then raise exception 'apple_product'; end if;
  perform kwa_lock_people(array[adult]);
  if not exists(select 1 from users where id = adult and auth_subject is not null) then raise exception 'apple_account'; end if;
  why := kwa_billing_source(adult, sharing);
  if why is not null then return why; end if;
  if exists(select 1 from kwa_reservations r where r.user_id = adult and r.until > clock_timestamp()
      and r.sign_in is distinct from kwa_start.sign_in) then return 'pending'; end if;
  insert into kwa_reservations(user_id, product, until, sign_in) values (adult, product, clock_timestamp() + interval '30 minutes', sign_in)
    on conflict (user_id) do update set product = excluded.product, until = excluded.until, sign_in = excluded.sign_in;
  return null;
end $$;

-- As in kwa_apple.sql, and also while Apple is still trying to take a co-member's payment, when no paid time is left.
create or replace function kwa_hold_checkout() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.session_id is not null and (tg_op = 'INSERT' or old.session_id is null) then new.session_at := clock_timestamp(); end if;
  if new.user_id is null or new.tier not in ('system','stay-current') or new.paid_at is not null
    or (tg_op = 'UPDATE' and (old.session_id is not null or new.session_id is null)) then return new; end if;
  if kwa_live(new.user_id) or exists(select 1 from kwa_people(new.user_id) p where
      exists(select 1 from kwa_subscriptions a where a.user_id = p and a.superseded_at is null and not a.own_only and a.status in ('active','grace','retry'))
      or exists(select 1 from kwa_reservations r where r.user_id = p and r.until > clock_timestamp())
      or exists(select 1 from kwa_windows(p) w where w.ends > clock_timestamp() and (p = new.user_id or not w.own_only)))
    then raise exception 'apple_membership'; end if;
  return new;
end $$;

-- As in kwa_apple.sql, with three changes: a purchase Apple holds no account for is never given to whoever sends it, and a
-- payment that a newer one replaced stays replaced in whichever order the two are reported, and only paid time ends a wait. `restore` and `fresh` no longer count.
create or replace function kwa_apply(e jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  original text := e->>'original'; print text; t timestamptz; s kwa_subscriptions; target uuid; answer text; ends timestamptz;
  token uuid := (e->>'token')::uuid; claimer uuid := (e->>'claimer')::uuid; note jsonb := nullif(e->'notification', 'null'::jsonb);
  signed timestamptz := (e->>'signed_at')::timestamptz; stale boolean;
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

  if s.user_id is not null and (stale or token is null) then target := s.user_id;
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
    -- Only paid time ends the wait for a purchase. News of an older, ended subscription must not let a second checkout start.
    if not stale and ends > t then delete from kwa_reservations where user_id = target; end if;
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
    'access', case when ends > t then 'open' else 'ended' end, 'until', ends);
end $$;

-- Apple took a real payment on a reviewer account. Nothing opens; support cancels it and asks Apple for the money back.
create function kwa_reviewer_charged(original text) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into kwa_alerts(key, kind) values ('reviewer:' || left(kwa_fingerprint(original), 16), 'reviewer_charged') on conflict (key) do nothing
$$;

revoke all on function kwa_paid_elsewhere(uuid), kwa_start(uuid, text, boolean, bigint), kwa_hold_checkout(), kwa_apply(jsonb), kwa_reviewer_charged(text)
  from public, anon, authenticated;
grant execute on function kwa_start(uuid, text, boolean, bigint), kwa_apply(jsonb), kwa_reviewer_charged(text) to service_role;

commit;
