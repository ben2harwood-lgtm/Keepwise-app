-- Apply after kwe_deletion_queue.sql. Founding Families: a free, invited 12-month Family access window.
-- It is NOT a purchase: no billing_intents, subscription, payment, card, renewal or refund row exists, so it can never
-- count as a sale, a paying household, revenue or a refund. Access ends 12 months after the adult redeems the code.
-- The code row holds no name or email. `label` is Ben's own short note (at most 40 characters, no personal details).
begin;

create table kw_founding_grants (
  id uuid primary key default gen_random_uuid(),
  code_hash text unique check (code_hash ~ '^[a-f0-9]{64}$'),
  label text check (label is null or char_length(label) <= 40),
  created_at timestamptz not null default now(),
  -- An unused code stops working 60 days after it was made.
  expires_at timestamptz not null default now() + interval '60 days',
  revoked_at timestamptz,
  -- Erasing the adult leaves only this tombstone row; their access ends with the account.
  recipient_id uuid references users(id) on delete set null,
  redeemed_at timestamptz,
  ends_at timestamptz,
  reminder_sent_at timestamptz,
  check ((redeemed_at is null) = (ends_at is null)),
  check (recipient_id is null or redeemed_at is not null),
  check (redeemed_at is null or code_hash is null),
  check (ends_at is null or ends_at > redeemed_at)
);
-- One code per adult.
create unique index kw_founding_one_per_adult on kw_founding_grants(recipient_id) where recipient_id is not null;
alter table kw_founding_grants enable row level security;
revoke all on kw_founding_grants from public, anon, authenticated;
grant select, insert, update on kw_founding_grants to service_role;

-- Redeem one code for one adult. Any failure raises the same error, so a guess learns nothing.
create function kw_redeem_founding(adult uuid, digest text) returns timestamptz
language plpgsql set search_path = public, pg_temp set timezone = 'UTC' as $$
declare t timestamptz; ends timestamptz;
begin
  perform 1 from users where id = adult and auth_subject is not null for update;
  if not found then raise exception 'founding_unavailable'; end if;
  if exists (select 1 from kw_founding_grants where recipient_id = adult) then raise exception 'founding_unavailable'; end if;
  t := clock_timestamp();
  ends := t + interval '12 months';
  update kw_founding_grants set code_hash = null, recipient_id = adult, redeemed_at = t, ends_at = ends
    where code_hash = digest and redeemed_at is null and revoked_at is null and expires_at > t;
  if not found then raise exception 'founding_unavailable'; end if;
  return ends;
end $$;
revoke all on function kw_redeem_founding(uuid, text) from public, anon, authenticated;
grant execute on function kw_redeem_founding(uuid, text) to service_role;

-- Revoke an unused code or an active grant on request. Returns true if something changed.
create function kw_revoke_founding(grant_id uuid) returns boolean
language plpgsql set search_path = public, pg_temp as $$
begin
  update kw_founding_grants set revoked_at = now(), code_hash = null where id = grant_id and revoked_at is null;
  return found;
end $$;
revoke all on function kw_revoke_founding(uuid) from public, anon, authenticated;
grant execute on function kw_revoke_founding(uuid) to service_role;

-- The free, invited line for Ben. It never reads purchase, subscription or payment tables.
create function kw_founding_report() returns table(issued bigint, redeemed bigint, active bigint, unused_expired bigint, revoked bigint, ending_soon bigint)
language sql stable set search_path = public, pg_temp as $$
  select count(*),
    count(*) filter (where redeemed_at is not null),
    count(*) filter (where redeemed_at is not null and revoked_at is null and ends_at > now()),
    count(*) filter (where redeemed_at is null and revoked_at is null and expires_at <= now()),
    count(*) filter (where revoked_at is not null),
    count(*) filter (where redeemed_at is not null and revoked_at is null and ends_at > now() and ends_at <= now() + interval '30 days')
  from kw_founding_grants
$$;
revoke all on function kw_founding_report() from public, anon, authenticated;
grant execute on function kw_founding_report() to service_role;

-- The same window as before, plus an active founding grant. Like a gift, it never counts as the adult's own payment.
create or replace function kws_access_window(adult uuid) returns table(access_starts timestamptz, access_ends timestamptz, via_gift boolean, subscription_ends timestamptz)
language sql stable set search_path = public, pg_temp set timezone = 'UTC' as $$
  with subscription as (select * from kws_subscription_window(adult))
  select w.*, (select s.access_ends from subscription s) from (
    select s.*, false from subscription s
    union all
    select g.redeemed_at, g.redeemed_at + interval '365 days', true
    from kws_gifts g
    where g.recipient_id = adult and g.redeemed_at + interval '365 days' > now()
    union all
    select f.redeemed_at, f.ends_at, true
    from kw_founding_grants f
    where f.recipient_id = adult and f.revoked_at is null and f.ends_at > now()
  ) w order by (w.access_starts <= now() and w.access_ends > now()) desc, w.access_ends desc limit 1
$$;
commit;
