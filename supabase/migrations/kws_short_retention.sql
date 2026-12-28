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
--    date its cover ended (kws_cover_seen), so its own 24 months, and a household's, never end sooner. "One code per
--    adult" therefore holds for as long as we hold that record. We keep no mark after it: every code is handed out by
--    us, so the few who could use a second one years later are people we chose to invite again (Astra Q03 J01-7).
-- Rollback: re-apply kws_lapsed_signins and kws_erase_signin from kws_retention_followup.sql; drop function
--   kws_clear_short_records(timestamptz), kws_signin_due(auth.users); drop trigger kwe_receipt_finished on
--   kwe_erasure_jobs; drop function kwe_note_finished(); alter table kwe_erasure_jobs drop column finished_at;
--   drop function kws_erase_lapsed_signins(timestamptz, integer), kws_note_retention_run(), kws_last_retention_run(),
--   kws_retention_work(timestamptz, timestamptz, integer), kws_keep_retention_place(timestamptz, text, timestamptz, uuid);
--   alter table kws_settings drop column retention_ran_at, drop column job_tried_at, drop column job_tried,
--   drop column account_tried_due, drop column account_tried.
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
  select kws_signin_due(a) into due from auth.users a where a.id = subject for update nowait;
  if not found then raise exception 'not_lapsed'; end if;
  if exists(select 1 from users u where u.auth_subject = subject) then raise exception 'not_lapsed'; end if;
  if due is null or due > at then raise exception 'not_lapsed'; end if;
  delete from auth.users where id = subject;
end $$;

-- The same for every one that is due, in one request, because the site's host limits how many requests a run can make
-- (Astra Q03 J01-8). One that can't be deleted never stops the rest: signed in meanwhile is held, anything else a fault.
-- One somebody else has locked is a fault at once and goes next time (Astra Q15 J01-10). Waiting could run out the whole
-- request's time, and that undoes every deletion in it. The lock limit covers the rows the sign-in service keeps with it.
create function kws_erase_lapsed_signins(at timestamptz, max_rows integer default 500) returns jsonb
language plpgsql security definer set search_path = public, pg_temp set timezone = 'UTC' set lock_timeout = '100ms' as $$
declare one uuid; found_rows integer := 0; erased integer := 0; held integer := 0; faults integer := 0;
begin
  for one in select l.auth_subject from kws_lapsed_signins(at, max_rows) l loop
    found_rows := found_rows + 1;
    begin
      perform kws_erase_signin(one, at);
      erased := erased + 1;
    exception when others then
      if sqlstate = 'P0001' and sqlerrm = 'not_lapsed' then held := held + 1; else faults := faults + 1; end if;
    end;
  end loop;
  return jsonb_build_object('found', found_rows, 'erased', erased, 'held', held, 'faults', faults);
end $$;

-- When a scheduled deletion run last finished. The privacy notice says deletion runs only while this is recent, and support is
-- told when it isn't, so a timer that stopped, or lost its secret, can't go unnoticed (Astra Q03 J01-9).
alter table kws_settings add column retention_ran_at timestamptz;
create function kws_note_retention_run() returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into kws_settings (id, retention_ran_at) values (true, now())
  on conflict (id) do update set retention_ran_at = excluded.retention_ran_at
$$;
create function kws_last_retention_run() returns timestamptz
language sql stable security definer set search_path = public, pg_temp as $$ select retention_ran_at from kws_settings where id $$;

-- What a deletion run has to do, in one request (Astra Q15 J01-8 and J01-12). The counts are of everything that is due, so
-- nothing past a page goes unseen. The rows are the next `most` after the last one tried (all of them when it is null),
-- going back to the start at the end of the list, so one that is held waits for every other one before it is tried again.
-- An account is due by the same rule as kws_lapsed_members (kwe_deletion_queue.sql). It changes nothing.
alter table kws_settings add column job_tried_at timestamptz, add column job_tried text,
  add column account_tried_due timestamptz, add column account_tried uuid;
create function kws_retention_work(at timestamptz, late_before timestamptz, most integer default null) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
#variable_conflict use_variable
declare place kws_settings; work jsonb;
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  select * into place from kws_settings where id;
  with jobs as materialized (select j.receipt_hash, j.subject, j.created_at from kwe_erasure_jobs j where j.subject is not null),
  accounts as materialized (
    select m.* from (select u.id as user_id, u.auth_subject, coalesce(kwe_requested_due(u.id), kws_account_due(u.id, at)) as due
      from users u where u.auth_subject is not null) m where m.due <= at),
  next_jobs as (select j.*, row_number() over (order by coalesce((j.created_at, j.receipt_hash) <= (place.job_tried_at, place.job_tried), false),
    j.created_at, j.receipt_hash) as n from jobs j),
  next_accounts as (select a.*, row_number() over (order by coalesce((a.due, a.user_id) <= (place.account_tried_due, place.account_tried), false),
    a.due, a.user_id) as n from accounts a)
  select jsonb_build_object(
    'pending', (select count(*) from jobs),
    'jobs', (select coalesce(jsonb_agg(jsonb_build_object('receipt_hash', j.receipt_hash, 'subject', j.subject, 'created_at', j.created_at) order by j.n), '[]')
      from next_jobs j where j.n <= coalesce(most, j.n)),
    'found', (select count(*) from accounts),
    'overdue', (select count(*) from accounts a where a.due < late_before),
    'accounts', (select coalesce(jsonb_agg(jsonb_build_object('user_id', a.user_id, 'auth_subject', a.auth_subject, 'due', a.due,
        -- The same unpaid checkouts terminalProofs reads (lib/account-erasure.ts). Each one costs the run requests.
        'checkouts', (select count(*) from billing_intents i where i.user_id = a.user_id and i.paid_at is null and not i.refunded and i.retired_at is null))
        order by a.n), '[]') from next_accounts a where a.n <= coalesce(most, a.n)),
    'signins', (select count(*) from auth.users a where not exists(select 1 from users u where u.auth_subject = a.id) and kws_signin_due(a) <= at))
  into work;
  return work;
end $$;
-- The last deletion job and the last account a run tried. A null leaves that place as it was.
create function kws_keep_retention_place(job_at timestamptz, job_receipt text, account_due timestamptz, account_id uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into kws_settings as s (id, job_tried_at, job_tried, account_tried_due, account_tried) values (true, job_at, job_receipt, account_due, account_id)
  on conflict (id) do update set job_tried_at = coalesce(excluded.job_tried_at, s.job_tried_at), job_tried = coalesce(excluded.job_tried, s.job_tried),
    account_tried_due = coalesce(excluded.account_tried_due, s.account_tried_due), account_tried = coalesce(excluded.account_tried, s.account_tried)
$$;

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

revoke all on function kws_signin_due(auth.users), kwe_note_finished(), kws_clear_short_records(timestamptz),
  kws_erase_lapsed_signins(timestamptz, integer), kws_note_retention_run(), kws_last_retention_run(),
  kws_retention_work(timestamptz, timestamptz, integer), kws_keep_retention_place(timestamptz, text, timestamptz, uuid)
  from public, anon, authenticated;
grant execute on function kws_clear_short_records(timestamptz), kws_erase_lapsed_signins(timestamptz, integer),
  kws_note_retention_run(), kws_last_retention_run(), kws_retention_work(timestamptz, timestamptz, integer),
  kws_keep_retention_place(timestamptz, text, timestamptz, uuid) to service_role;
commit;
