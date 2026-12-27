-- Short retention: what the privacy notice says about records nobody needs for long (outside check A16, 26 Dec 2026).
-- Apply after kw_founding_families.sql and kws_retention_followup.sql. The daily retention job runs all three.
-- Each limit is a little shorter than the promise (Astra R10 J01-8), so a run that is late, or one that fails, still
-- keeps it. The timer asks four times a day (workers/timer/worker.mjs).
-- 1. Someone who asked for a sign-in code and never signed in: within 30 days of when they last asked, not 24 months.
--    The address may not even be theirs, because anyone can type it. Someone who did sign in, but whose account row was
--    never made, isn't one of them: they keep the 24-month rule (Astra R10 J01-7).
-- 2. The receipt of a finished account deletion: 24 hours after it finished, and always within two days. It lets a
--    repeated request show the result. An unfinished deletion keeps its receipt until it is done.
-- 3. Founding Families codes that were never used: 30 days after they expire. Used invitations: within 24 months of the
--    end of the free year, whether or not the account is still open (Astra R10 J01-6). An open account keeps only the
--    date its cover ended (kws_cover_seen), so its own 24 months, and a household's, never end sooner.
-- Rollback: re-apply kws_lapsed_signins and kws_erase_signin from kws_retention_followup.sql; drop function
--   kws_clear_short_records(timestamptz), kws_signin_due(auth.users); drop trigger kwe_receipt_finished on
--   kwe_erasure_jobs; drop function kwe_note_finished(); alter table kwe_erasure_jobs drop column finished_at.
begin;

create function kws_signin_due(a auth.users) returns timestamptz
language sql stable security definer set search_path = public, pg_temp as $$
  select case when a.last_sign_in_at is null
    then greatest(a.created_at, a.confirmation_sent_at, a.recovery_sent_at) + interval '29 days'
    else greatest(((a.created_at at time zone 'UTC') + interval '24 months') at time zone 'UTC',
                  ((a.last_sign_in_at at time zone 'UTC') + interval '24 months') at time zone 'UTC') end
$$;

create or replace function kws_lapsed_signins(at timestamptz, max_rows integer default 100,
    after_due timestamptz default '-infinity', after_id uuid default '00000000-0000-0000-0000-000000000000')
  returns table(auth_subject uuid, due timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  return query
  select m.id, m.due from (
    select a.id, kws_signin_due(a) as due
    from auth.users a
    where not exists(select 1 from users u where u.auth_subject = a.id)
  ) m
  where m.due is not null and m.due <= kws_lapsed_signins.at
    and (m.due, m.id) > (coalesce(kws_lapsed_signins.after_due, '-infinity'),
                         coalesce(kws_lapsed_signins.after_id, '00000000-0000-0000-0000-000000000000'))
  order by m.due, m.id
  limit greatest(1, least(coalesce(kws_lapsed_signins.max_rows, 100), 500));
end $$;

create or replace function kws_erase_signin(subject uuid, at timestamptz) returns void
language plpgsql security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
#variable_conflict use_variable
declare due timestamptz;
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  select kws_signin_due(a) into due from auth.users a where a.id = subject for update;
  if not found then raise exception 'not_lapsed'; end if;
  if exists(select 1 from users u where u.auth_subject = subject) then raise exception 'not_lapsed'; end if;
  if due is null or due > at then raise exception 'not_lapsed'; end if;
  delete from auth.users where id = subject;
end $$;

alter table kwe_erasure_jobs add column finished_at timestamptz;
-- Receipts finished before this file count from now.
update kwe_erasure_jobs set finished_at = now() where subject is null;
create function kwe_note_finished() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  new.finished_at := case when new.subject is null then coalesce(new.finished_at, now()) end;
  return new;
end $$;
create trigger kwe_receipt_finished before insert or update on kwe_erasure_jobs
  for each row execute function kwe_note_finished();

create function kws_clear_short_records(at timestamptz) returns jsonb
language plpgsql security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
#variable_conflict use_variable
declare receipts integer; codes integer; grants integer; adult uuid; cover timestamptz;
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  delete from kwe_erasure_jobs j where j.subject is null and j.finished_at <= at - interval '24 hours';
  get diagnostics receipts = row_count;
  delete from kw_founding_grants g where g.redeemed_at is null and g.expires_at <= at - interval '30 days';
  get diagnostics codes = row_count;
  for adult, cover in
    select g.recipient_id, least(g.ends_at, g.revoked_at) from kw_founding_grants g
    where g.recipient_id is not null and least(g.ends_at, g.revoked_at) + interval '24 months' - interval '2 days' <= at
    order by g.recipient_id
  loop
    -- The household's cover first (it takes the locks in their usual order), then the adult's own.
    perform kws_note_cover_of(adult);
    perform pg_advisory_xact_lock(kws_cover_lock_key(adult));
    insert into kws_cover_seen(user_id, cover_ends) select u.id, cover from users u where u.id = adult
      on conflict (user_id) do update set cover_ends = greatest(kws_cover_seen.cover_ends, excluded.cover_ends);
  end loop;
  delete from kw_founding_grants g where g.redeemed_at is not null
    and least(g.ends_at, g.revoked_at) + interval '24 months' - interval '2 days' <= at;
  get diagnostics grants = row_count;
  return jsonb_build_object('receipts', receipts, 'codes', codes, 'grants', grants);
end $$;

revoke all on function kws_signin_due(auth.users), kwe_note_finished(), kws_clear_short_records(timestamptz)
  from public, anon, authenticated;
grant execute on function kws_clear_short_records(timestamptz) to service_role;
commit;
