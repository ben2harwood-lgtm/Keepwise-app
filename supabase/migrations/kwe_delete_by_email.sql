-- 40. Deleting an account its owner asked us to delete by email (scripts/delete-account.mjs). Apply after kws_gift_refund.sql.
-- 1. An address is looked up here, exactly and in one step. It travels in a request body and never in a web address.
-- 2. Joining holds the sign-in, so a deletion and a join can't pass each other. File 44 does the deleting.
-- 3. Each deletion job keeps the reference it began with, so it can be found again after its receipt changes.
-- Rollback: drop kwe_find_person, kwe_form_records and kwe_hold_sign_in, the kwe_keep_reference trigger and function and the reference
-- column, and put back kwe_block_pending_identity from kwe_account_erasure.sql.
begin;

-- File 32 was changed before it was ever used, and holds checks this deletion relies on. A database built from the older
-- file must not go on as if it had them. There is no upgrade: nothing real was ever built from it.
do $$ begin
  if to_regclass('public.kws_refund_holds') is null
    or not exists(select from pg_proc where oid = to_regprocedure('public.kwe_deletion_state(uuid)') and strpos(prosrc, '''ending''') > 0)
    or coalesce(to_regprocedure('public.kwe_delete_now(uuid,uuid,timestamptz,timestamptz)'),
      to_regprocedure('public.kwe_delete_now(uuid,uuid,timestamptz,timestamptz,text[])')) is null -- as kwe_r113_fixes.sql makes it
    or not exists(select from pg_proc where oid = to_regprocedure('public.kwe_erase_account(uuid,text,jsonb)') and strpos(prosrc, 'is not true') > 0)
    or not exists(select from pg_proc where oid = to_regprocedure('public.kwe_erase_account_core(uuid,text,jsonb)')
      and strpos(prosrc, 'p->''provider_session'' = ''null''::jsonb') > 0) then
    raise exception 'This database was built from an older kwe_deletion_queue.sql (file 32). Build it again from the current files.';
  end if;
end $$;

-- A fresh sign-in replaces the receipt of a pending job (lib/auth/complete.ts). The first receipt's hash stays here.
alter table kwe_erasure_jobs add column reference text unique;
update kwe_erasure_jobs set reference = receipt_hash;
create function kwe_keep_reference() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  new.reference := new.receipt_hash;
  return new;
end $$;
create trigger kwe_keep_reference before insert on kwe_erasure_jobs for each row execute function kwe_keep_reference();

-- Joining writes only the users row, so nothing tied it to the sign-in. This holds the sign-in until the caller's
-- transaction ends: a deletion waits for a join that has begun, and a join waits for a deletion and then finds nothing.
create function kwe_hold_sign_in(subject uuid) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
#variable_conflict use_variable
begin
  perform 1 from auth.users a where a.id = subject for key share;
  return found;
end $$;

-- As in kwe_account_erasure.sql, with the hold first. Only the website's own role joins people.
create or replace function kwe_block_pending_identity() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if current_user = 'service_role' and new.auth_subject is not null and not kwe_hold_sign_in(new.auth_subject) then
    raise exception 'sign_in_gone';
  end if;
  if exists(select 1 from kwe_erasure_jobs where subject=new.auth_subject) then
    raise exception 'erasure_pending';
  end if;
  return new;
end $$;

-- Every record the website's forms hold for one address. A plus_interest row that is sent again takes the new date.
create function kwe_form_records(address text) returns table(source text, id uuid, at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select 'enquiries', e.id, e.created_at from enquiries e where lower(trim(e.email)) = lower(trim(address))
  union all select 'plus_interest', p.id, p.consented_at from plus_interest p where lower(trim(p.email)) = lower(trim(address))
  union all select 'quiz_responses', q.id, q.created_at from quiz_responses q where lower(trim(q.email)) = lower(trim(address))
$$;

-- Everything the operator needs about one address. The locks wait for a change that is already running.
create function kwe_find_person(address text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
#variable_conflict use_variable
declare wanted text := lower(trim(address));
begin
  if coalesce(wanted, '') = '' then raise exception 'invalid_address'; end if;
  perform 1 from users u where lower(trim(u.email)) = wanted order by u.id for share;
  perform 1 from auth.users a where lower(trim(a.email)) = wanted order by a.id for share;
  return jsonb_build_object(
    'accounts', (select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'auth_subject', u.auth_subject,
        'created_at', u.created_at)), '[]') from users u where lower(trim(u.email)) = wanted),
    -- With the sign-in of an account found above, even when its address is different.
    'sign_ins', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'created_at', a.created_at,
        'last_sign_in_at', a.last_sign_in_at,
        -- When a change of this sign-in's address was last asked for (the sign-in service keeps it, a small test copy may not).
        'address_changed_at', to_jsonb(a)->>'email_change_sent_at', 'same_address', coalesce(lower(trim(a.email)) = wanted, false),
        'joined', exists(select from users u where u.auth_subject = a.id),
        'erasing', exists(select from kwe_erasure_jobs j where j.subject = a.id))), '[]')
      from auth.users a where lower(trim(a.email)) = wanted
        or a.id in (select u.auth_subject from users u where lower(trim(u.email)) = wanted)),
    'records', (select coalesce(jsonb_agg(f order by f.at, f.id), '[]') from kwe_form_records(wanted) f));
end $$;

revoke all on function kwe_keep_reference(), kwe_hold_sign_in(uuid), kwe_find_person(text), kwe_form_records(text)
  from public, anon, authenticated;
revoke all on function kwe_form_records(text) from service_role;
grant execute on function kwe_hold_sign_in(uuid), kwe_find_person(text) to service_role;
commit;
