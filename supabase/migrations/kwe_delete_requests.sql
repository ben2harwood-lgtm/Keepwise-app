-- 43. A deletion asked for by email is tied to one request, and done in one step. Apply after kwn_claim_token.sql.
-- 1. The script issues the code that confirms a request, or that stands for Ben's written approval of another check.
--    Only a hash of the case, the address and the code together is kept, so a code works for that case and address only,
--    once, for 14 days. Neither the address nor the code can be read here.
-- 2. The account, its sign-in and the form records go together or not at all, while the sign-in still has the address
--    that was checked. A sign-in or account that replaced it stops everything. Form records follow the recorded decision,
--    and any sent after the operator looked are left alone.
-- 3. The two earlier functions of kwe_delete_by_email.sql are dropped, because they ask for no request.
-- Rollback: drop kws_clear_short_records and rename kws_clear_short_records_core back to it (and grant it to service_role);
--   drop function kwe_delete_checked(text, text, uuid, uuid, text, text, timestamptz, jsonb); drop table
--   kwe_delete_requests; re-create the two functions from kwe_delete_by_email.sql.
begin;

create table kwe_delete_requests (
  proof text primary key check (proof ~ '^[a-f0-9]{64}$'),
  -- 'reply': our code came back from the inbox itself. 'approval': Ben approved proof from outside it.
  kind text not null check (kind in ('reply','approval')),
  scope text not null check (scope in ('all','forms')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days' check (expires_at <= created_at + interval '14 days'),
  used_at timestamptz,
  reference text unique,
  forms text check (forms in ('deleted','kept','none')),
  check ((used_at is null) = (reference is null) and (used_at is null) = (forms is null))
);
alter table kwe_delete_requests enable row level security;
revoke all on kwe_delete_requests from public, anon, authenticated, service_role;
grant select, insert (proof, kind, scope) on kwe_delete_requests to service_role;

drop function kwe_erase_account_at(uuid, text, text, jsonb), kwe_erase_unjoined(uuid, text, text);

create function kwe_delete_checked(proof text, address text, account uuid, subject uuid, receipt_hash text,
    forms text, seen timestamptz, terminal_proofs jsonb default '[]'::jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
#variable_conflict use_variable
declare wanted text := lower(trim(address)); r kwe_delete_requests; held text;
begin
  select * into r from kwe_delete_requests d where d.proof = proof for update;
  if not found then raise exception 'request_unknown'; end if;
  if r.used_at is not null then
    if r.reference = receipt_hash then return; end if; -- the same run asking again
    raise exception 'request_used';
  end if;
  if r.expires_at <= clock_timestamp() then raise exception 'request_expired'; end if;
  if r.scope = 'forms' and (account is not null or subject is not null) then raise exception 'request_scope'; end if;
  if forms is null or forms not in ('deleted','kept','none') or seen is null then raise exception 'forms_undecided'; end if;
  -- Same lock order as kws_erase_lapsed: subscriptions, then the user, then the sign-in.
  if account is not null then
    perform 1 from billing_subscriptions s where s.user_id = account order by s.id for update;
    select lower(trim(u.email)) into held from users u where u.id = account and u.auth_subject = subject for update;
    if not found then raise exception 'account_changed'; end if;
    if held is distinct from wanted then raise exception 'address_changed'; end if;
  end if;
  if subject is not null then
    select lower(trim(a.email)) into held from auth.users a where a.id = subject for update;
    if found and held is distinct from wanted then raise exception 'address_changed'; end if;
    if not found and account is null then raise exception 'sign_in_gone'; end if;
    -- Read after the lock, so a join that held the sign-in is seen here.
    if account is null and exists(select from users u where u.auth_subject = subject) then raise exception 'account_exists'; end if;
  end if;
  if r.scope = 'all' and (exists(select from users u where lower(trim(u.email)) = wanted and u.id is distinct from account)
      or exists(select from auth.users a where lower(trim(a.email)) = wanted and a.id is distinct from subject)) then
    raise exception 'replacement_found';
  end if;

  if account is not null then
    -- kwe_erase_account deletes every form record with the account's address, as a member's own deletion should. Here
    -- the decision below is made by a person, so the account gives up its address first. A refusal undoes this too.
    update users set email = account::text || '@erased.invalid' where id = account;
    perform kwe_erase_account(subject, receipt_hash, terminal_proofs);
  else
    insert into kwe_erasure_jobs(receipt_hash, subject) values (receipt_hash, null);
  end if;
  if subject is not null then
    delete from auth.users where id = subject;
    -- Also finishes a deletion the member began that stopped before their sign-in was removed.
    update kwe_erasure_jobs j set subject = null where j.subject = subject;
  end if;
  if forms = 'deleted' then
    delete from enquiries e where lower(trim(e.email)) = wanted and e.created_at <= seen;
    delete from quiz_responses q where lower(trim(q.email)) = wanted and q.created_at <= seen;
    delete from plus_interest p where lower(trim(p.email)) = wanted and p.consented_at <= seen;
  end if;
  update kwe_delete_requests d set used_at = now(), reference = receipt_hash, forms = kwe_delete_checked.forms where d.proof = proof;
end $$;

-- The same clean-up job, with these records too: a code that ran out, and a finished request after 24 hours.
alter function kws_clear_short_records(timestamptz) rename to kws_clear_short_records_core;
revoke all on function kws_clear_short_records_core(timestamptz) from public, anon, authenticated, service_role;
create function kws_clear_short_records(at timestamptz) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  delete from kwe_delete_requests d where (d.used_at is null and d.expires_at <= at) or d.used_at <= at - interval '24 hours';
  return kws_clear_short_records_core(at);
end $$;

revoke all on function kwe_delete_checked(text, text, uuid, uuid, text, text, timestamptz, jsonb),
  kws_clear_short_records(timestamptz) from public, anon, authenticated;
grant execute on function kwe_delete_checked(text, text, uuid, uuid, text, text, timestamptz, jsonb),
  kws_clear_short_records(timestamptz) to service_role;
commit;
