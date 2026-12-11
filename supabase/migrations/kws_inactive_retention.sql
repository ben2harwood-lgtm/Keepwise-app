-- KW-S2 retention for accounts with no membership of their own (free sign-ups and household members who never paid).
-- Without this they would be kept until the adult asked us to delete them. Apply after kws_household_access.sql.
-- Rule (kws_account_due): never while a household membership covers the adult. Otherwise 24 months after the latest
-- of when the account was made and when the adult last signed in, and, for an adult with a membership of their own,
-- not before their membership rule (kws_membership_due, kws_retention.sql) allows. Each anniversary is worked out on
-- its own. kws_erase_lapsed also takes read-only terminal proofs for unpaid checkouts, as self-service erasure does,
-- so an abandoned checkout does not hold an account for ever.
-- Rollback: drop function kws_erase_lapsed(uuid, text, timestamptz, jsonb); re-apply kws_retention.sql's
-- kws_lapsed_members and kws_erase_lapsed; drop function kws_account_due(uuid, timestamptz); drop function
-- kws_inactive_due(uuid, timestamptz); drop function kws_seen_due(uuid).
begin;

-- The latest 24-month anniversary of when the account was made and when the adult last signed in, each worked out
-- on its own (UTC calendar months), so no deadline is ever earlier than any one of them. A sign-in is the only
-- way to use an account (sessions last about an hour), so this is "24 months after the account was last used".
-- security definer: it reads auth.users, which the service role cannot read directly.
create function kws_seen_due(adult uuid) returns timestamptz
language sql stable security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
  select greatest(((u.created_at at time zone 'UTC') + interval '24 months') at time zone 'UTC',
                  ((a.created_at at time zone 'UTC') + interval '24 months') at time zone 'UTC',
                  ((a.last_sign_in_at at time zone 'UTC') + interval '24 months') at time zone 'UTC')
  from users u left join auth.users a on a.id = u.auth_subject where u.id = adult
$$;

-- When an account with no membership of its own is due for deletion, or null when this rule does not apply.
create function kws_inactive_due(adult uuid, at timestamptz) returns timestamptz
language sql stable security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
  select case
    when adult is null or at is null then null
    when exists(select 1 from purchases p where p.user_id = adult) then null
    when exists(select 1 from subscriptions l where l.user_id = adult or l.billing_user_id = adult) then null
    when exists(select 1 from billing_subscriptions s where s.user_id = adult) then null
    when exists(select 1 from billing_intents i where i.user_id = adult and (i.paid_at is not null or i.refunded)) then null
    else kws_seen_due(adult)
  end
$$;

-- When any account is due for deletion, or null. Never while a household membership covers the adult (open or not
-- yet started). Otherwise the later of their own rule (membership end + 24 months, or the inactive rule) and 24
-- months after they last signed in. Household cover is not remembered once it ends (a removal, a refund or the
-- payer's deletion can drop it at once), so the deadline never depends on it: an adult who used a household
-- membership signed in to do so, and that sign-in keeps the account for 24 months.
create function kws_account_due(adult uuid, at timestamptz) returns timestamptz
language sql stable security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
  select case
    when adult is null or at is null then null
    when exists(select 1 from kws_household_window(adult) w where w.access_ends > at) then null
    else (select case when d.own is null then null else greatest(d.own,
            (select ((a.last_sign_in_at at time zone 'UTC') + interval '24 months') at time zone 'UTC'
             from users u join auth.users a on a.id = u.auth_subject where u.id = adult)) end
          from (select coalesce(kws_membership_due(adult), kws_inactive_due(adult, at)) as own) d)
  end
$$;

-- Same signature and paging as kws_retention.sql; now also lists accounts with no membership of their own.
create or replace function kws_lapsed_members(at timestamptz, max_rows integer default 100,
    after_due timestamptz default '-infinity', after_id uuid default '00000000-0000-0000-0000-000000000000')
  returns table(user_id uuid, auth_subject uuid, due timestamptz)
language plpgsql stable set search_path = public, pg_temp set timezone = 'UTC' as $$
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  return query
  select m.id, m.auth_subject, m.due from (
    select u.id, u.auth_subject, kws_account_due(u.id, kws_lapsed_members.at) as due
    from users u
    where u.auth_subject is not null
  ) m
  where m.due is not null and m.due <= kws_lapsed_members.at
    and (m.due, m.id) > (coalesce(kws_lapsed_members.after_due, '-infinity'),
                         coalesce(kws_lapsed_members.after_id, '00000000-0000-0000-0000-000000000000'))
  order by m.due, m.id
  limit greatest(1, least(coalesce(kws_lapsed_members.max_rows, 100), 500));
end $$;

-- Same locks and re-check as kws_retention.sql, with the household and inactive rules added: a sign-in, a purchase
-- or a household membership after listing stops it. terminal_proofs are the server's read-only proofs that each
-- unpaid checkout has ended (lib/billing/retention.ts), checked and retired under the user lock by erasure itself;
-- without them an account with an open checkout is held (payment_in_progress).
drop function kws_erase_lapsed(uuid, text, timestamptz);
create function kws_erase_lapsed(subject uuid, receipt_hash text, at timestamptz,
    terminal_proofs jsonb default '[]'::jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
#variable_conflict use_variable
declare uid uuid; due timestamptz;
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  select id into uid from users where auth_subject = subject;
  if uid is null then raise exception 'not_lapsed'; end if;
  perform 1 from billing_subscriptions s where s.user_id = uid order by s.id for update;
  perform 1 from users where id = uid for update;
  due := kws_account_due(uid, at);
  if due is null or due > at then raise exception 'not_lapsed'; end if;
  perform kwe_erase_account(subject, receipt_hash, coalesce(terminal_proofs, '[]'::jsonb));
end $$;
revoke all on function kws_erase_lapsed(uuid, text, timestamptz, jsonb) from public, anon, authenticated;
grant execute on function kws_erase_lapsed(uuid, text, timestamptz, jsonb) to service_role;

revoke all on function kws_seen_due(uuid), kws_inactive_due(uuid, timestamptz), kws_account_due(uuid, timestamptz) from public, anon, authenticated;
-- kws_lapsed_members runs with the caller's rights, so the service role also needs the helpers.
grant execute on function kws_seen_due(uuid), kws_inactive_due(uuid, timestamptz), kws_account_due(uuid, timestamptz) to service_role;
commit;
