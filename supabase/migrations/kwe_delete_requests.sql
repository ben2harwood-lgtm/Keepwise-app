-- 44. A deletion asked for by email needs one stored approval, and is done in one step. Apply after kwn_late_receipts.sql.
-- 1. The script stores what Ben is asked to approve: the case, when the request arrived, the exact account and sign-in,
--    and the id of every form record with delete or keep beside it. The address and the code are kept only as part of a
--    hash, so an approval works for that case and address only, once, for 14 days. A case has one waiting approval.
-- 2. The deletion takes everything it deletes from that row. The account, its sign-in and the chosen records go together
--    or not at all, and only if each is still exactly what was approved. Nothing else is touched.
-- Rollback: drop kws_clear_short_records and rename kws_clear_short_records_core back to it (and grant it to service_role);
--   drop function kwe_delete_checked(text, text, text, jsonb, text), kwe_withdraw_delete(text); drop table kwe_delete_requests.
begin;

create table kwe_delete_requests (
  proof text primary key check (proof ~ '^[a-f0-9]{64}$'),
  case_number text not null check (case_number ~ '^[a-z0-9-]{3,40}$'),
  arrived_at timestamptz not null check (arrived_at <= created_at),
  -- Who was found: an account with its sign-in, a sign-in alone, or nobody. `since` is the day that began.
  account uuid,
  subject uuid,
  since timestamptz check (since <= arrived_at),
  -- [{source, id, at, keep, theirs}]. theirs is false for a record nobody could show this person sent, which is always
  -- kept. Once used, only the kept ones stay here, so a later look can tell them from new ones.
  records jsonb not null check (jsonb_typeof(records) = 'array' and not jsonb_path_exists(records, '$[*] ? (@.theirs == false && @.keep != true)')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days' check (expires_at <= created_at + interval '14 days'),
  used_at timestamptz,
  reference text unique,
  -- What really went: {account, sign_in, enquiries, plus_interest, quiz_responses}.
  removed jsonb,
  check (account is null or subject is not null),
  check ((subject is null) = (since is null)),
  check ((used_at is null) = (reference is null) and (used_at is null) = (removed is null)),
  check (used_at is null or subject is null)
);
create unique index kwe_delete_requests_waiting on kwe_delete_requests (case_number) where used_at is null;
alter table kwe_delete_requests enable row level security;
revoke all on kwe_delete_requests from public, anon, authenticated, service_role;
grant select, insert (proof, case_number, arrived_at, account, subject, since, records) on kwe_delete_requests to service_role;

-- When Ben changes his mind, the case is closed or a new list is made. It waits for a deletion that has begun.
create function kwe_withdraw_delete(case_number text) returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
#variable_conflict use_variable
declare gone integer;
begin
  delete from kwe_delete_requests d where d.case_number = case_number and d.used_at is null;
  get diagnostics gone = row_count;
  return gone;
end $$;

-- `suppression` is the entry this address has on Resend's list, if it has one (kwe_suppression_removals, file 41).
create function kwe_delete_checked(proof text, address text, receipt_hash text,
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
  -- Only the approved ids, and only while each still has this address and a date before the request.
  with x as (select t.source, t.id from jsonb_to_recordset(r.records) as t(source text, id uuid, keep boolean) where not t.keep),
    e as (delete from enquiries f using x where x.source = 'enquiries' and f.id = x.id
      and lower(trim(f.email)) = wanted and f.created_at <= r.arrived_at returning 1),
    p as (delete from plus_interest f using x where x.source = 'plus_interest' and f.id = x.id
      and lower(trim(f.email)) = wanted and f.consented_at <= r.arrived_at returning 1),
    q as (delete from quiz_responses f using x where x.source = 'quiz_responses' and f.id = x.id
      and lower(trim(f.email)) = wanted and f.created_at <= r.arrived_at returning 1)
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

-- The same clean-up job, with these records too: an approval that ran out, one whose account or sign-in has gone another
-- way, and a finished one after 24 hours.
alter function kws_clear_short_records(timestamptz) rename to kws_clear_short_records_core;
revoke all on function kws_clear_short_records_core(timestamptz) from public, anon, authenticated, service_role;
create function kws_clear_short_records(at timestamptz) returns jsonb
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
  done := kws_clear_short_records_core(at);
  return done || jsonb_build_object('faults', (done->>'faults')::integer + stuck);
end $$;

revoke all on function kwe_delete_checked(text, text, text, jsonb, text), kwe_withdraw_delete(text),
  kws_clear_short_records(timestamptz) from public, anon, authenticated;
grant execute on function kwe_delete_checked(text, text, text, jsonb, text), kwe_withdraw_delete(text),
  kws_clear_short_records(timestamptz) to service_role;
commit;
