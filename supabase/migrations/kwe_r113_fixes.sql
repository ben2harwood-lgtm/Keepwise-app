-- Faults found by the outside check of 29 December 2026 (Astra roll-113 H05, Q01, Q02 and H08). Apply after kws_r106_fixes.sql,
-- together with the site and the timer that call it.
-- Rollback: drop kwe_end_refunds(text, text[]), drop kwe_delete_now(uuid, uuid, timestamptz, timestamptz, text[]) and put the older one back from kwe_deletion_queue.sql with its
--   grants; put kwn_due_acks back from kwn_sending_fixes.sql with create or replace, which keeps its grants; put kwe_requested_due and kws_erase_lapsed back from kwe_deletion_queue.sql, kws_redeem_gift from kws_gift.sql,
--   kw_redeem_founding from kw_founding_families.sql, kws_erase_signin from kws_short_retention.sql, kwe_delete_checked from
--   kwn_r80_emails.sql, kws_clear_short_records from kwe_delete_requests.sql and kws_retention_work from kws_r106_fixes.sql. Then
--   drop trigger kwe_untold_kept on kwe_erasure_jobs; drop function kwe_keep_untold(), kwe_untold(), kwe_confirmations_told(integer),
--   kwe_hold_account(text, text, date), kwe_release_hold(text), kwe_entry_held(text), kwe_held(uuid); put kwe_erase_noted
--   back from kws_short_retention.sql; drop table kwe_safety_holds; alter table kwe_suppression_removals drop column subject; alter table
--   kws_settings drop column untold; alter table kwe_deletion_queue drop column asked_at.
begin;

-- 1. While support is still working out who may safely be written to, or who is asking, the timer leaves that account alone: it
-- isn't deleted, no email says so and its address stays on Resend's list (H05 J01-1). Support places and ends a hold with
-- scripts/delete-account.mjs. It never ends by itself. It has a day to look at it again, a month away at most, and from that
-- day support is reminded until it moves or ends. No address is kept, only the sign-in's own id. The account holder can still
-- delete their own account, and support can still delete it with Ben's approval.
create table kwe_safety_holds (
  case_number text not null check (case_number ~ '^[a-z0-9-]{3,40}$'),
  subject uuid not null,
  review_on date not null,
  held_at timestamptz not null default now(),
  primary key (case_number, subject)
);
create index kwe_safety_holds_subject on kwe_safety_holds (subject);
alter table kwe_safety_holds enable row level security;
revoke all on kwe_safety_holds from public, anon, authenticated, service_role;

create function kwe_held(subject uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists(select from kwe_safety_holds h where h.subject = kwe_held.subject)
$$;

-- An entry that waits to go from Resend's list keeps the sign-in's id until it has gone, so a hold keeps it there too: once it is off the
-- list, that inbox could get our emails again.
alter table kwe_suppression_removals add column subject uuid;
create or replace function kwe_erase_noted(subject uuid, receipt_hash text, at timestamptz, terminal_proofs jsonb, entry text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
#variable_conflict use_variable
begin
  if at is null then perform kwe_erase_account(subject, receipt_hash, terminal_proofs);
  else perform kws_erase_lapsed(subject, receipt_hash, at, terminal_proofs); end if;
  insert into kwe_suppression_removals(entry, subject) values (entry, subject) on conflict do nothing;
end $$;
-- Asked straight before each one is taken off Resend's list, because support may have placed a hold since (roll-122 J01-2, roll-130 J01-1).
create function kwe_entry_held(entry text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists(select from kwe_suppression_removals x where x.entry = kwe_entry_held.entry and kwe_held(x.subject))
$$;

-- With an address: holds every account and sign-in that has it, and nothing else, for this case. Without one: only moves the day.
-- It never says whether there was anybody, because the case may not have been checked yet.
create function kwe_hold_account(address text, case_number text, review_on date) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
#variable_conflict use_variable
declare wanted text := lower(trim(address)); today date := (clock_timestamp() at time zone 'Europe/London')::date;
begin
  if review_on is null or review_on <= today or review_on > today + 31 then raise exception 'review_day'; end if;
  if coalesce(wanted, '') = '' then
    update kwe_safety_holds h set review_on = review_on where h.case_number = case_number;
    return;
  end if;
  -- The same rows, in the same order, as kws_erase_lapsed: a deletion that has begun finishes first, and a later one sees this.
  perform 1 from users u where lower(trim(u.email)) = wanted order by u.id for update;
  perform 1 from auth.users a where lower(trim(a.email)) = wanted order by a.id for update;
  -- A mistyped address is put right by placing the hold again.
  delete from kwe_safety_holds h where h.case_number = case_number;
  insert into kwe_safety_holds(case_number, subject, review_on)
    select case_number, x.subject, review_on from (
      select u.auth_subject as subject from users u where lower(trim(u.email)) = wanted and u.auth_subject is not null
      union select a.id from auth.users a where lower(trim(a.email)) = wanted) x;
end $$;

create function kwe_release_hold(case_number text) returns void
language sql security definer set search_path = public, pg_temp as $$
  delete from kwe_safety_holds h where h.case_number = kwe_release_hold.case_number
$$;

-- 2. A gift, a free year or an Apple payment that began after the deletion was asked for comes first. The deletion then waits
-- until that has ended, and counts as due from there (H05 J01-2). As in kwe_deletion_queue.sql otherwise.
alter table kwe_deletion_queue add column asked_at timestamptz not null default now();
create or replace function kwe_requested_due(adult uuid) returns timestamptz
language sql stable set search_path = public, pg_temp set timezone = 'UTC' as $$
  select greatest(q.due, s.ended_at,
      (select max(g.redeemed_at + interval '365 days') from kws_gifts g
        where g.recipient_id = adult and g.redeemed_at >= q.asked_at and kws_gift_counts(g.intent_id)),
      (select max(least(f.ends_at, f.revoked_at)) from kw_founding_grants f where f.recipient_id = adult and f.redeemed_at >= q.asked_at),
      (select max(a.ends) from kwa_windows(adult) a where a.starts >= q.asked_at))
    from kwe_deletion_queue q
    join billing_subscriptions s on s.id = q.subscription_id and s.user_id = q.user_id
    where q.user_id = adult and s.ended_at is not null and s.status in ('canceled','incomplete_expired')
      and not exists(select from billing_subscriptions newer where newer.user_id = adult
        and newer.id <> s.id and newer.created_at >= s.created_at)
$$;

-- As in kws_gift.sql, but not while the account is set to be deleted. Asked before the code is looked at, so a guess learns nothing.
create or replace function kws_redeem_gift(adult uuid, mode text, digest text, wording text) returns void
language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents; t timestamptz;
begin
  perform 1 from users where id = adult and auth_subject is not null for update;
  if not found then raise exception 'gift_unavailable'; end if;
  if exists(select from kwe_deletion_queue q where q.user_id = adult) then raise exception 'deletion_scheduled'; end if;
  select * into strict i from billing_intents where id = (select intent_id from kws_gifts where code_hash = digest)
    and tier = 'gift' and starts_with(session_id, 'cs_' || mode || '_')
    and not refunded and paid_at is not null and retired_at is null for update;
  t := clock_timestamp();
  if kwn_start_wording_fits(wording, t) is not true or i.paid_at > t then raise exception 'gift_unavailable'; end if;
  update kws_gifts set code_hash = null, recipient_id = adult, redeemed_at = t, start_wording = wording
    where intent_id = i.id and code_hash = digest and redeemed_at is null and refund_requested_at is null
      and t >= refund_until;
  if not found then raise exception 'gift_unavailable'; end if;
end $$;

-- As in kw_founding_families.sql, with the same check.
create or replace function kw_redeem_founding(adult uuid, digest text) returns timestamptz
language plpgsql set search_path = public, pg_temp set timezone = 'UTC' as $$
declare t timestamptz; ends timestamptz;
begin
  perform 1 from users where id = adult and auth_subject is not null for update;
  if not found then raise exception 'founding_unavailable'; end if;
  if exists(select from kwe_deletion_queue q where q.user_id = adult) then raise exception 'deletion_scheduled'; end if;
  if exists (select 1 from kw_founding_grants where recipient_id = adult) then raise exception 'founding_unavailable'; end if;
  t := clock_timestamp();
  ends := t + interval '12 months';
  update kw_founding_grants set code_hash = null, recipient_id = adult, redeemed_at = t, ends_at = ends
    where code_hash = digest and redeemed_at is null and revoked_at is null and expires_at > t;
  if not found then raise exception 'founding_unavailable'; end if;
  return ends;
end $$;

-- 3. An email that says a deletion is done is owed from the moment the timer deletes the account, in the same step. A job that
-- has finished and is still marked is one nobody was told about: the email failed, its sender was missing, the address is on
-- Resend's list, or the run stopped (Q01 J01-4, Q02 J01-6, H08 J01-1). It holds no address. Support is told, and then it's cleared.
-- One finished before this file was never owed one.
update kwe_erasure_jobs set confirm = false where subject is null and confirm;
alter table kws_settings add column untold integer not null default 0 check (untold >= 0);
-- A receipt still goes when the privacy notice says it does. Only the number stays.
create function kwe_keep_untold() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into kws_settings as s (id, untold) values (true, 1) on conflict (id) do update set untold = s.untold + 1;
  return null;
end $$;
create trigger kwe_untold_kept after delete on kwe_erasure_jobs
  for each row when (old.confirm and old.subject is null) execute function kwe_keep_untold();
create function kwe_untold() returns integer
language sql stable security definer set search_path = public, pg_temp as $$
  select (select count(*) from kwe_erasure_jobs j where j.confirm and j.subject is null)::integer
    + coalesce((select s.untold from kws_settings s where s.id), 0)
$$;
-- Support has been told about this many. If there are more by now, nothing is cleared and the next run says so again.
create function kwe_confirmations_told(told integer) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  -- No deletion can finish between the count and the clearing, so only the ones in the alert are cleared. This lock comes first,
  -- because removing a receipt takes the settings row second.
  lock table kwe_erasure_jobs in share row exclusive mode;
  perform 1 from kws_settings where id for update;
  if told is distinct from kwe_untold() then return false; end if;
  update kwe_erasure_jobs set confirm = false where confirm and subject is null;
  update kws_settings set untold = 0 where id;
  return true;
end $$;

-- As in kwe_deletion_queue.sql, with the hold and the note.
create or replace function kws_erase_lapsed(subject uuid, receipt_hash text, at timestamptz,
    terminal_proofs jsonb default '[]'::jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
#variable_conflict use_variable
declare uid uuid; due timestamptz; people uuid[]; t timestamptz;
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  select id into uid from users where auth_subject = subject;
  if uid is null then raise exception 'not_lapsed'; end if;
  people := array(select uid union
    select theirs.user_id from sync_devices mine join sync_devices theirs on theirs.household_id = mine.household_id
    where mine.user_id = uid);
  perform 1 from billing_subscriptions s where s.user_id = any(people) order by s.id for update;
  perform 1 from users where id = any(people) order by id for update;
  -- Their one-off checkouts and purchases too (after the users rows, as kw005_apply_event takes them), so a payment
  -- for any of them is either done or waits.
  perform 1 from billing_intents where user_id = any(people) order by id for update;
  perform 1 from purchases where user_id = any(people) order by id for update;
  perform 1 from auth.users where id = subject for update;
  -- Their households before their browsers (the same order as every browser removal and account deletion).
  perform 1 from sync_households where id in (select household_id from sync_devices where user_id = uid)
    order by id for update;
  perform 1 from sync_devices where user_id = uid order by id for update;
  -- Placed under the same locks (kwe_hold_account), so one placed while this waited is seen here.
  if kwe_held(subject) then raise exception 'support_hold'; end if;
  -- Serialize against the cancel-queue control, then re-read after acquiring the lock.
  perform 1 from kwe_deletion_queue where user_id = uid for update;
  if found and kwe_requested_due(uid) <= at then
    perform kwe_erase_account(subject, receipt_hash, coalesce(terminal_proofs, '[]'::jsonb));
    update kwe_erasure_jobs j set confirm = true where j.receipt_hash = receipt_hash;
    return;
  end if;
  due := kws_account_due(uid, at);
  if due is null or due > at then raise exception 'not_lapsed'; end if;
  -- `at` is the job's cutoff, a little in the past. Cover that started since then (a co-member who just paid, even
  -- while this waited for the locks above) is checked against the time now, after the locks. now() is the
  -- transaction's start and stands still while it waits, so it would miss a purchase made during the wait.
  t := clock_timestamp();
  if kws_household_cover(uid, t) >= t
     or exists(select 1 from kws_household_window(uid) w where w.access_ends > t) then
    raise exception 'not_lapsed';
  end if;
  perform kwe_erase_account(subject, receipt_hash, coalesce(terminal_proofs, '[]'::jsonb));
  update kwe_erasure_jobs j set confirm = true where j.receipt_hash = receipt_hash;
end $$;

-- As in kws_short_retention.sql, with the hold.
create or replace function kws_erase_signin(subject uuid, at timestamptz) returns void
language plpgsql security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
#variable_conflict use_variable
declare due timestamptz;
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  select kws_signin_due(a) into due from auth.users a where a.id = subject for update nowait;
  if not found then raise exception 'not_lapsed'; end if;
  if exists(select 1 from users u where u.auth_subject = subject) then raise exception 'not_lapsed'; end if;
  if due is null or due > at or kwe_held(subject) then raise exception 'not_lapsed'; end if;
  delete from auth.users where id = subject;
end $$;

-- As in kwn_r80_emails.sql. Support's own deletion ends the hold, and no email ever follows it.
create or replace function kwe_delete_checked(proof text, address text, receipt_hash text,
    terminal_proofs jsonb default '[]'::jsonb, suppression text default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
#variable_conflict use_variable
declare wanted text := lower(trim(address)); r kwe_delete_requests; held text; signed_in boolean := false;
  enquiry_rows integer; interest_rows integer; quiz_rows integer;
begin
  select * into r from kwe_delete_requests d where d.proof = proof for update;
  if not found then raise exception 'request_unknown'; end if;
  if r.used_at is not null then
    if r.reference = receipt_hash then return; end if; -- the same run asking again
    raise exception 'request_used';
  end if;
  if r.expires_at <= clock_timestamp() then raise exception 'request_expired'; end if;
  -- Same lock order as kws_erase_lapsed: subscriptions, then the user, then the sign-in.
  if r.account is not null then
    perform 1 from billing_subscriptions s where s.user_id = r.account order by s.id for update;
    select lower(trim(u.email)) into held from users u where u.id = r.account and u.auth_subject = r.subject for update;
    if not found then raise exception 'account_changed'; end if;
    if held is distinct from wanted then raise exception 'address_changed'; end if;
  end if;
  if r.subject is not null then
    select lower(trim(a.email)) into held from auth.users a where a.id = r.subject for update;
    if found and held is distinct from wanted then raise exception 'address_changed'; end if;
    if not found and r.account is null then raise exception 'sign_in_gone'; end if;
    -- Read after the lock, so a join that held the sign-in is seen here.
    if r.account is null and exists(select from users u where u.auth_subject = r.subject) then raise exception 'account_exists'; end if;
  end if;
  if exists(select from users u where lower(trim(u.email)) = wanted and u.id is distinct from r.account)
      or exists(select from auth.users a where lower(trim(a.email)) = wanted and a.id is distinct from r.subject) then
    raise exception 'replacement_found';
  end if;

  if r.account is not null then
    -- kwe_erase_account deletes every form record with the account's address, as a member's own deletion should. Here
    -- each record was decided by a person, so the account gives up its address first. A refusal undoes this too.
    update users set email = r.account::text || '@erased.invalid' where id = r.account;
    perform kwe_erase_account(r.subject, receipt_hash, terminal_proofs);
  else
    insert into kwe_erasure_jobs(receipt_hash, subject) values (receipt_hash, null);
  end if;
  if r.subject is not null then
    delete from auth.users where id = r.subject;
    signed_in := found;
    -- Also finishes a deletion the member began that stopped before their sign-in was removed.
    update kwe_erasure_jobs j set subject = null, confirm = false where j.subject = r.subject;
    delete from kwe_safety_holds h where h.subject = r.subject;
  end if;
  -- Only the approved ids, and only while each still has this address and a date before arrived_at, which is the
  -- first moment after the time the request came in.
  with x as (select t.source, t.id from jsonb_to_recordset(r.records) as t(source text, id uuid, keep boolean) where not t.keep),
    e as (delete from enquiries f using x where x.source = 'enquiries' and f.id = x.id
      and lower(trim(f.email)) = wanted and f.created_at < r.arrived_at returning 1),
    p as (delete from plus_interest f using x where x.source = 'plus_interest' and f.id = x.id
      and lower(trim(f.email)) = wanted and f.consented_at < r.arrived_at returning 1),
    q as (delete from quiz_responses f using x where x.source = 'quiz_responses' and f.id = x.id
      and lower(trim(f.email)) = wanted and f.created_at < r.arrived_at returning 1)
  select (select count(*) from e), (select count(*) from p), (select count(*) from q) into enquiry_rows, interest_rows, quiz_rows;
  if enquiry_rows + interest_rows + quiz_rows is distinct from
      (select count(*) from jsonb_array_elements(r.records) t where t->'keep' is distinct from 'true'::jsonb) then
    raise exception 'record_changed';
  end if;
  if suppression is not null then insert into kwe_suppression_removals(entry) values (suppression) on conflict do nothing; end if;
  update kwe_delete_requests d set used_at = now(), reference = receipt_hash, account = null, subject = null, since = null,
    records = (select coalesce(jsonb_agg(t), '[]') from jsonb_array_elements(r.records) t where t->'keep' = 'true'::jsonb),
    removed = jsonb_build_object('account', r.account is not null, 'sign_in', signed_in,
      'enquiries', enquiry_rows, 'plus_interest', interest_rows, 'quiz_responses', quiz_rows)
    where d.proof = proof;
end $$;

-- As in kwe_delete_requests.sql, with holds too.
create or replace function kws_clear_short_records(at timestamptz) returns jsonb
language plpgsql security definer set search_path = public, pg_temp set lock_timeout = '100ms' as $$
declare stuck integer := 0; done jsonb;
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  -- One that is being used now is a fault and goes next time. It never stops the rest.
  begin
    delete from kwe_delete_requests d where (d.used_at is null and d.expires_at <= at) or d.used_at <= at - interval '24 hours'
      or (d.account is not null and not exists(select from users u where u.id = d.account))
      or (d.account is null and d.subject is not null and not exists(select from auth.users a where a.id = d.subject));
  exception when others then stuck := 1;
  end;
  -- Finished counts of sign-in codes and emails (kwl_r113_signin.sql, the next file).
  begin perform kwl_signin_clear(); exception when others then stuck := stuck + 1; end;
  -- A hold with nobody left to protect.
  delete from kwe_safety_holds h where not exists(select from auth.users a where a.id = h.subject)
    and not exists(select from users u where u.auth_subject = h.subject) and not exists(select from kwe_erasure_jobs j where j.subject = h.subject)
    and not exists(select from kwe_suppression_removals x where x.subject = h.subject);
  done := kws_clear_short_records_core(at);
  return done || jsonb_build_object('faults', (done->>'faults')::integer + stuck);
end $$;

-- As in kws_r106_fixes.sql, without anybody on hold, and with what support has to be told.
create or replace function kws_retention_work(at timestamptz, late_before timestamptz, most integer default null) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
#variable_conflict use_variable
declare place kws_settings; work jsonb;
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  select * into place from kws_settings where id;
  with jobs as materialized (select j.receipt_hash, j.subject, j.created_at, j.confirm,
    case when j.confirm then (select a.email from auth.users a where a.id = j.subject) end as email from kwe_erasure_jobs j where j.subject is not null and not kwe_held(j.subject)),
  accounts as materialized (
    select m.*, m.due < late_before + interval '12 hours' as urgent from (select u.id as user_id, u.auth_subject, u.email, coalesce(kwe_requested_due(u.id), kws_account_due(u.id, at)) as due
      from users u where u.auth_subject is not null and not kwe_held(u.auth_subject)) m where m.due <= at),
  next_jobs as (select j.*, row_number() over (order by coalesce((j.created_at, j.receipt_hash) <= (place.job_tried_at, place.job_tried), false),
    j.created_at, j.receipt_hash) as n from jobs j),
  next_accounts as (select a.*, row_number() over (order by a.urgent desc,
    coalesce((a.due, a.user_id) <= (place.account_tried_due, place.account_tried), false), a.due, a.user_id) as n from accounts a)
  select jsonb_build_object(
    'pending', (select count(*) from jobs),
    'jobs', (select coalesce(jsonb_agg(jsonb_build_object('receipt_hash', j.receipt_hash, 'subject', j.subject, 'created_at', j.created_at, 'confirm', j.confirm, 'email', j.email) order by j.n), '[]')
      from next_jobs j where j.n <= coalesce(most, j.n)),
    'found', (select count(*) from accounts),
    'overdue', (select count(*) from accounts a where a.due < late_before),
    'accounts', (select coalesce(jsonb_agg(jsonb_build_object('user_id', a.user_id, 'auth_subject', a.auth_subject, 'due', a.due, 'urgent', a.urgent, 'email', a.email,
        -- The same unpaid checkouts terminalProofs reads (lib/account-erasure.ts). Each one costs the run requests.
        'checkouts', (select count(*) from billing_intents i where i.user_id = a.user_id and i.paid_at is null and not i.refunded and i.retired_at is null))
        order by a.n), '[]') from next_accounts a where a.n <= coalesce(most, a.n)),
    'signins', (select count(*) from auth.users a where not exists(select 1 from users u where u.auth_subject = a.id) and kws_signin_due(a) <= at and not kwe_held(a.id)),
    'untold', kwe_untold(),
    -- One reminder for each case, however many records it holds.
    'holds_due', (select count(distinct h.case_number) from kwe_safety_holds h where h.review_on <= (now() at time zone 'Europe/London')::date),
    'suppressed', (select coalesce(jsonb_agg(r.entry), '[]') from (select x.entry from kwe_suppression_removals x
      where x.subject is null or not kwe_held(x.subject) order by random() limit 3) r))
  into work;
  return work;
end $$;

-- 5. Ending a membership to delete the account now is a clear cancellation, so a payment still inside its time to cancel goes back without
-- being asked for (terms section 6; roll-152 D507). `refunds` names them, chosen by the server at the time of the press with the same rule as
-- the account page's refund button (paymentRefund). Each is stored as that button's own request, beside the ending and the deletion, in one step.
-- So a crash never loses one, its email says how much goes back, and the deletion waits for it. A second press finds them all.
drop function kwe_delete_now(uuid, uuid, timestamptz, timestamptz);
create function kwe_delete_now(adult uuid, sub uuid, period_end timestamptz, sent_at timestamptz, refunds text[])
returns table (key text, notified_at timestamptz, action text, invoice_id text)
language plpgsql security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
declare s billing_subscriptions;
begin
  if sent_at is null or not isfinite(sent_at) or sent_at > clock_timestamp() + interval '1 minute' then raise exception 'cancellation_unavailable'; end if;
  select * into s from billing_subscriptions b where b.id = sub and b.user_id = adult
    and (b.renewal_claim is null or b.renewal_claimed_at < clock_timestamp() - interval '5 minutes') for update;
  if not found or s.ended_at is not null or s.status not in ('active','trialing')
    or s.current_period_end is distinct from period_end then
    raise exception 'membership_changed';
  end if;
  -- A payment that isn't theirs, or has gone back meanwhile, stores nothing: the page is made again.
  if refunds is null or exists(select 1 from unnest(refunds) r where not exists(select 1 from billing_payments p
      where p.subscription_id = sub and p.invoice_id = r and not p.refunded and p.paid_at <= sent_at)) then raise exception 'membership_changed'; end if;
  insert into kwe_deletion_queue(user_id, subscription_id, due) values(adult, sub, sent_at)
    on conflict (user_id) do update set subscription_id = excluded.subscription_id, due = least(kwe_deletion_queue.due, excluded.due);
  insert into notice_acknowledgements(key, user_id, subscription_id, action, channel, notified_at, ends_at, past_due, check_end)
    select gen_random_uuid()::text, adult, sub, 'end-now', 'account', sent_at, sent_at, false, false
    where not exists(select 1 from notice_acknowledgements a where a.subscription_id = sub and a.action = 'end-now' and a.resumed_at is null);
  insert into notice_acknowledgements(key, user_id, subscription_id, action, invoice_id, channel, notified_at, ends_at, past_due, amount_pence, check_end)
    select gen_random_uuid()::text, adult, sub, 'refund', p.invoice_id, 'account', sent_at, sent_at, false, p.amount_pence, false
    from billing_payments p where p.subscription_id = sub and p.invoice_id = any(refunds)
      and not exists(select 1 from notice_acknowledgements a where a.subscription_id = sub and a.action = 'refund' and a.invoice_id = p.invoice_id and a.resumed_at is null);
  -- The ending first. Whatever is stored already keeps its own time.
  return query select a.key, a.notified_at, a.action, a.invoice_id from notice_acknowledgements a
    where a.subscription_id = sub and a.user_id = adult and a.resumed_at is null
      and (a.action = 'end-now' or (a.action = 'refund' and a.completed_at is null)) order by a.action, a.notified_at;
end $$;
revoke all on function kwe_delete_now(uuid, uuid, timestamptz, timestamptz, text[]) from public, anon, authenticated;
grant execute on function kwe_delete_now(uuid, uuid, timestamptz, timestamptz, text[]) to service_role;
-- The same for every other request to end a membership now, such as after a failed renewal, and for a payment Stripe told us about only after
-- the press (roll-158 Q02). The site names the payments once Stripe has been asked, before the request is finished. Each refund keeps the
-- time and the channel of that request.
create function kwe_end_refunds(request_key text, refunds text[]) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare a notice_acknowledgements;
begin
  select * into a from notice_acknowledgements n where n.key = request_key and n.action = 'end-now' and n.resumed_at is null;
  if not found then return false; end if;
  perform 1 from billing_subscriptions b where b.id = a.subscription_id for update;
  -- Somebody else's payment, or one taken after the request, stores nothing. One that has gone back meanwhile needs nothing.
  if refunds is null or exists(select 1 from unnest(refunds) r where not exists(select 1 from billing_payments p
      where p.subscription_id = a.subscription_id and p.invoice_id = r and p.paid_at <= a.notified_at)) then return false; end if;
  insert into notice_acknowledgements(key, user_id, subscription_id, action, invoice_id, channel, evidence_ref, notified_at, ends_at, past_due, amount_pence, check_end)
    select gen_random_uuid()::text, a.user_id, a.subscription_id, 'refund', p.invoice_id, a.channel, a.evidence_ref, a.notified_at, a.notified_at, false, p.amount_pence, false
    from billing_payments p where p.subscription_id = a.subscription_id and p.invoice_id = any(refunds) and not p.refunded
      and not exists(select 1 from notice_acknowledgements n where n.subscription_id = a.subscription_id and n.action = 'refund'
        and n.invoice_id = p.invoice_id and n.resumed_at is null);
  return true;
end $$;
revoke all on function kwe_end_refunds(text, text[]) from public, anon, authenticated;
grant execute on function kwe_end_refunds(text, text[]) to service_role;
-- As in kwn_sending_fixes.sql, but the email about an upgrade's refund never says Family carries on when the whole membership was ended
-- with it, in one request, so that is settled at once. Ending first and asking for the refund later can still bring Family back.
create or replace function kwn_due_acks(at timestamptz, only_key text, mode text default 'live')
returns table (key text, user_id uuid, email text, action text, ends_at timestamptz, past_due boolean, amount_pence integer,
  ended_on timestamptz, upgrade boolean, family_end timestamptz, family_kept boolean, later_payments boolean,
  notified_at timestamptz, channel text, gift_ordered_at timestamptz, gift_paid_at timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select k.key, a.user_id, u.email, a.action, a.ends_at, a.past_due, a.amount_pence,
    -- A refund ends the contract on the day it was asked for, unless it had already ended.
    least(s.ended_at, a.ends_at),
    coalesce(p.invoice_id = s.upgrade_invoice, false),
    -- Once Family carries on, its own cutoff. That moves earlier if the Family payment goes back too.
    case when p.refunded and s.plan = s.family_plan and s.ended_at > p.refunded_at then s.ended_at else family.period_end end,
    -- Null until the refund of a Plus upgrade is confirmed. Only then is it settled whether Family carries on.
    case when p.invoice_id = s.upgrade_invoice and exists(select 1 from notice_acknowledgements n where n.subscription_id = s.id and n.action = 'end-now'
        and n.resumed_at is null and n.notified_at = a.notified_at) then false
      when p.invoice_id = s.upgrade_invoice and p.refunded then coalesce(s.plan = s.family_plan and s.ended_at > p.refunded_at, false) end,
    coalesce(p.invoice_id is distinct from s.upgrade_invoice and exists (select 1 from billing_payments q
      where q.subscription_id = s.id and q.invoice_id <> p.invoice_id and q.paid_at >= p.paid_at), false),
    case when k.outcome then p.refunded_at else coalesce(a.notified_at, a.recorded_at) end,
    case when k.outcome then 'account' else coalesce(a.channel, 'account') end, bought.created_at, bought.paid_at
  from notice_acknowledgements a join users u on u.id = a.user_id
  left join billing_subscriptions s on s.id = a.subscription_id and a.action = 'refund'
  left join billing_payments p on p.invoice_id = a.invoice_id
  left join billing_payments family on family.invoice_id = s.family_invoice
  left join billing_intents bought on a.key = 'gift:' || bought.id::text
  cross join lateral (
    select a.key, false as outcome
    union all
    -- Until the first has gone, it is tried again with what is known by then.
    select a.key || ':outcome', true where a.outcome_owed and p.invoice_id = s.upgrade_invoice and p.refunded
      and kwn_notice_done('acknowledgement', a.key, at)) k
  where (only_key is null or k.key = only_key) and u.email is not null
    and not kwn_notice_done('acknowledgement', k.key, at)
    and (a.key not like 'gift:%' or exists (select 1 from billing_intents i
      where a.key = 'gift:' || i.id::text and starts_with(i.session_id, 'cs_' || mode || '_')))
    -- Give the initial provider attempt a chance to confirm the live renewal date.
    and (only_key is not null or a.action <> 'cancel' or a.channel is distinct from 'account'
      or a.completed_at is not null or a.recorded_at <= at - interval '1 minute')
  order by a.recorded_at;
$$;

revoke all on function kwe_entry_held(text), kwe_held(uuid), kwe_hold_account(text, text, date), kwe_release_hold(text), kwe_keep_untold(), kwe_untold(),
  kwe_confirmations_told(integer) from public, anon, authenticated, service_role;
grant execute on function kwe_entry_held(text), kwe_held(uuid), kwe_hold_account(text, text, date), kwe_release_hold(text), kwe_confirmations_told(integer) to service_role;
commit;
