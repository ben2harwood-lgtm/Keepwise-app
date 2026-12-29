-- 51. Emails and deletions, from the outside check of round 80. Apply after kwsync_set_recovery.sql, before buying opens and
-- together with the notices code and scripts/delete-account. Each function is as it was, with only the change its note names.
-- Rollback: re-create kwn_accepted, kwn_claim (the one with a day's limit), kwn_reword and kwn_still_wanted from
--   kwn_sending_fixes.sql, kwe_delete_checked from kwe_delete_requests.sql, and kws_retention_work and kws_clear_short_records
--   (as kws_clear_short_records_core) from kws_short_retention.sql; drop function kwn_period_start(text);
--   alter table kws_settings drop column grant_tried.
begin;

-- Only the kwn_finish that names its claim may stay (roll-80 Q04 J01-9). kwn_late_receipts.sql drops this one already.
drop function if exists kwn_finish(uuid, text, text, timestamptz);

-- The provider's own event for an older request of a send that has since taken new words. That email did go, so it is recorded
-- with its own basis, and what the provider said about it (delivered or bounced) counts. The newer request is not touched
-- (roll-80 Q04 J01-1 and Q06 J01-2).
create or replace function kwn_accepted(send uuid, basis_ms bigint, provider text, at timestamptz) returns boolean
language plpgsql set search_path = public, pg_temp as $$
declare holder uuid; waiting record;
begin
  perform pg_advisory_xact_lock(hashtextextended('kwn:' || provider, 0));
  if exists (select 1 from notice_deliveries d where d.provider_id = provider) then return true; end if;
  update notice_sends n set state = 'claimed' where n.id = send and n.state <> 'sent'
    and kwn_request(n.id, coalesce(n.basis_at, n.first_claimed_at)) = send::text || ':' || basis_ms::text returning n.claim into holder;
  if holder is not null then return kwn_finish(send, 'sent', provider, at, holder); end if;
  insert into notice_deliveries (provider_id, send_id, accepted_at, basis_at)
    select provider, n.id, at, to_timestamp(basis_ms / 1000.0) from notice_sends n where n.id = send;
  if not found then return false; end if;
  delete from notice_late_receipts r where r.provider_id = provider;
  for waiting in with taken as (delete from notice_events_waiting w where w.provider_id = provider returning w.event, w.at)
      select t.event, t.at from taken t order by (t.event = 'bounced') loop
    perform kwn_delivery_event(provider, waiting.event, waiting.at);
  end loop;
  return true;
end $$;

-- Our own support emails have their own few places and never take a member's (roll-80 Q04 J01-3).
create or replace function kwn_claim(adult uuid, what text, send_key text, at timestamptz, lease_minutes integer, window_hours integer, day_cap integer, new_words text)
returns table (id uuid, claim uuid, basis_at timestamptz, capped boolean, words text, placed boolean)
language plpgsql set search_path = public, pg_temp as $$
#variable_conflict use_column
declare today date := (at at time zone 'UTC')::date; c record; ours text; held boolean;
begin
  perform pg_advisory_xact_lock(hashtext('kwn_day_cap'));
  begin
    select k.id, k.basis_at into c from kwn_claim(adult, what, send_key, at, lease_minutes, window_hours) k;
    if not found then return; end if;
    ours := kwn_request(c.id, c.basis_at);
    update notice_places p set reused = true where p.request = ours and p.day = today;
    held := found;
    if not held and (select count(*) from notice_places p where p.day = today and p.request not like 'support:%') >= day_cap then
      raise exception 'day_full' using errcode = 'KW001';
    end if;
    -- Yesterday's try of the same request may have been accepted. Today's can be too, so it takes a place today.
    if not held then insert into notice_places (request, day) values (ours, today); end if;
  exception when sqlstate 'KW001' then
    -- The claim above is undone with it.
    return query select null::uuid, null::uuid, null::timestamptz, true, null::text, false; return;
  end;
  -- A new basis is a new key, so it takes the new words.
  return query update notice_sends n set words = case when c.basis_at = at then new_words else n.words end
    where n.id = c.id returning n.id, n.claim, c.basis_at, false, n.words, not held;
end $$;

create or replace function kwn_reword(send uuid, claimed uuid, at timestamptz, day_cap integer, new_words text) returns text
language plpgsql set search_path = public, pg_temp as $$
declare today date := (at at time zone 'UTC')::date;
begin
  perform pg_advisory_xact_lock(hashtext('kwn_day_cap'));
  perform 1 from notice_sends n where n.id = send and n.state = 'claimed' and n.claim = claimed for update;
  if not found then return 'lost'; end if;
  if (select count(*) from notice_places p where p.day = today and p.request not like 'support:%') >= day_cap then return 'capped'; end if;
  insert into notice_places (request, day) values (kwn_request(send, at), today) on conflict do nothing;
  update notice_sends n set basis_at = at, words = new_words where n.id = send;
  return 'moved';
end $$;

-- When the quarter or the week in an opt-in email's key began, in UK time. Any other key has no period.
create function kwn_period_start(send_key text) returns timestamptz
language sql stable set search_path = public, pg_temp as $$
  select case
    when k ~ '^\d{4}-Q[1-4]$' then make_timestamptz(left(k, 4)::integer, right(k, 1)::integer * 3 - 2, 1, 0, 0, 0, 'Europe/London')
    when k ~ '^\d{4}-W\d\d$' then to_date(k, 'IYYY"-W"IW')::timestamp at time zone 'Europe/London' end
  from (select split_part(send_key, ':', 2) as k) p;
$$;

-- An adult who turned the email off and on again after its period began waits for the next one, like anyone who joins late
-- (roll-80 Q04 J01-8). kwn_yearly_recheck.sql replaces this function to add its own kind.
create or replace function kwn_still_wanted(adult uuid, what text, send_key text, at timestamptz) returns boolean
language plpgsql set search_path = public, pg_temp as $$
begin
  if what in ('checkin', 'radar') then
    -- Opted in before its period began, as the list asks (kwn_due_optin). Off and on again in between starts afresh.
    -- The lock makes an unsubscribe under way finish first.
    perform 1 from notice_choices c join users u on u.id = c.user_id
      where c.user_id = adult and u.email is not null and kwn_member_open(adult, at)
        and case what when 'checkin' then c.checkin_since else c.radar_since end <= least(at, kwn_period_start(send_key))
      for share of c;
    return found;
  elsif what = 'payment_failed' then
    -- The payment may have gone through, or the member may have cancelled.
    return exists (select 1 from kwn_due_payment_failed(at) d where d.user_id = adult and d.key = send_key);
  elsif what = 'gift_confirmation' then
    -- A gift cancelled in between is not told to wait for its code. kws_refund_gift locks the adult first, as kwn_claim
    -- does, so the two never cross. The list decides who gets one, in one place (kws_gift_fixes.sql).
    return exists (select 1 from billing_intents i cross join lateral kwn_due_gift_confirmations(at, split_part(i.session_id, '_', 2)) d
      where i.id::text = send_key and i.user_id = adult and d.key = send_key);
  end if;
  return kwn_required(what);
end $$;

-- arrived_at is now the first moment after the second, or the minute, the request came in, so a record from the last part of
-- that second is not refused (roll-80 Q08 J01-3).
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
    update kwe_erasure_jobs j set subject = null where j.subject = r.subject;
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

-- An account tried just before it became urgent still waits behind the ones not tried yet (roll-80 Q09 J01-8).
create or replace function kws_retention_work(at timestamptz, late_before timestamptz, most integer default null) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
#variable_conflict use_variable
declare place kws_settings; work jsonb;
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  select * into place from kws_settings where id;
  with jobs as materialized (select j.receipt_hash, j.subject, j.created_at from kwe_erasure_jobs j where j.subject is not null),
  accounts as materialized (
    select m.*, m.due < late_before + interval '12 hours' as urgent from (select u.id as user_id, u.auth_subject, u.email, coalesce(kwe_requested_due(u.id), kws_account_due(u.id, at)) as due
      from users u where u.auth_subject is not null) m where m.due <= at),
  next_jobs as (select j.*, row_number() over (order by coalesce((j.created_at, j.receipt_hash) <= (place.job_tried_at, place.job_tried), false),
    j.created_at, j.receipt_hash) as n from jobs j),
  next_accounts as (select a.*, row_number() over (order by a.urgent desc,
    coalesce((a.due, a.user_id) <= (place.account_tried_due, place.account_tried), false), a.due, a.user_id) as n from accounts a)
  select jsonb_build_object(
    'pending', (select count(*) from jobs),
    'jobs', (select coalesce(jsonb_agg(jsonb_build_object('receipt_hash', j.receipt_hash, 'subject', j.subject, 'created_at', j.created_at) order by j.n), '[]')
      from next_jobs j where j.n <= coalesce(most, j.n)),
    'found', (select count(*) from accounts),
    'overdue', (select count(*) from accounts a where a.due < late_before),
    'accounts', (select coalesce(jsonb_agg(jsonb_build_object('user_id', a.user_id, 'auth_subject', a.auth_subject, 'due', a.due, 'urgent', a.urgent, 'email', a.email,
        -- The same unpaid checkouts terminalProofs reads (lib/account-erasure.ts). Each one costs the run requests.
        'checkouts', (select count(*) from billing_intents i where i.user_id = a.user_id and i.paid_at is null and not i.refunded and i.retired_at is null))
        order by a.n), '[]') from next_accounts a where a.n <= coalesce(most, a.n)),
    'signins', (select count(*) from auth.users a where not exists(select 1 from users u where u.auth_subject = a.id) and kws_signin_due(a) <= at),
    'suppressed', (select coalesce(jsonb_agg(r.entry), '[]') from (select x.entry from kwe_suppression_removals x order by random() limit 3) r))
  into work;
  return work;
end $$;

-- Households that can't be cleared no longer stop the ones after them for ever: the next run goes on from there
-- (roll-80 Q09 J01-20).
alter table kws_settings add column grant_tried uuid;
create or replace function kws_clear_short_records_core(at timestamptz) returns jsonb
language plpgsql security definer set search_path = public, pg_temp set timezone = 'UTC' set lock_timeout = '100ms' as $$
#variable_conflict use_variable
declare receipts integer := 0; codes integer := 0; grants integer := 0; gone integer; faults integer := 0; adult uuid; cover timestamptz; place uuid; stopped uuid;
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  begin
    delete from kwe_erasure_jobs j where j.subject is null and j.finished_at <= at - interval '24 hours';
    get diagnostics receipts = row_count;
  exception when others then faults := faults + 1;
  end;
  begin
    delete from kw_founding_grants g where g.redeemed_at is null and g.expires_at <= at - interval '30 days';
    get diagnostics codes = row_count;
  exception when others then faults := faults + 1;
  end;
  select s.grant_tried into place from kws_settings s where s.id;
  for adult, cover in
    select g.recipient_id, least(g.ends_at, g.revoked_at) from kw_founding_grants g
    where g.recipient_id is not null and least(g.ends_at, g.revoked_at) + interval '24 months' - interval '2 days' <= at
    order by coalesce(g.recipient_id <= place, false), g.recipient_id
  loop
    -- Twenty waits is two seconds or so. More than that says something bigger is wrong, and the rest go next time.
    exit when faults >= 20;
    stopped := adult;
    begin
      -- The household's cover first (it takes the locks in their usual order), then the adult's own.
      perform kws_note_cover_of(adult);
      perform pg_advisory_xact_lock(kws_cover_lock_key(adult));
      insert into kws_cover_seen(user_id, cover_ends) select u.id, cover from users u where u.id = adult
        on conflict (user_id) do update set cover_ends = greatest(kws_cover_seen.cover_ends, excluded.cover_ends);
      -- Only once their cover is safely noted.
      delete from kw_founding_grants g where g.recipient_id = adult and g.redeemed_at is not null
        and least(g.ends_at, g.revoked_at) + interval '24 months' - interval '2 days' <= at;
      get diagnostics gone = row_count;
      grants := grants + gone;
    exception when others then faults := faults + 1;
    end;
  end loop;
  -- The next run goes on after the last one tried. One that reached the end keeps nothing.
  if faults < 20 then stopped := null; end if;
  insert into kws_settings as s (id, grant_tried) values (true, stopped) on conflict (id) do update set grant_tried = excluded.grant_tried;
  begin
    delete from kw_founding_grants g where g.recipient_id is null and g.redeemed_at is not null
      and least(g.ends_at, g.revoked_at) + interval '24 months' - interval '2 days' <= at;
    get diagnostics gone = row_count;
    grants := grants + gone;
  exception when others then faults := faults + 1;
  end;
  return jsonb_build_object('receipts', receipts, 'codes', codes, 'grants', grants, 'faults', faults);
end $$;

revoke all on function kwn_period_start(text) from public, anon, authenticated;
grant execute on function kwn_period_start(text) to service_role;
commit;
