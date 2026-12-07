-- KW-S2: account erasure for auto-renewing members. Apply after kws_subscriptions.sql.
-- A membership that can still renew must be ended first (cancel at Stripe, or a refund), so erasure
-- never leaves a live provider subscription charging nobody we can reach. Ended subscriptions keep
-- only their financial rows: the adult's id and auth subject are removed, as for billing_intents.
begin;
alter function kwe_erase_account(uuid, text, jsonb) rename to kwe_erase_account_core;
-- The same body, re-created so its parameter qualifier names the renamed function (unchanged otherwise).
create or replace function kwe_erase_account_core(subject uuid, receipt_hash text, terminal_proofs jsonb default '[]'::jsonb) returns void
language plpgsql set search_path = public, pg_temp as $$
#variable_conflict use_variable
declare u users; i billing_intents; proof_session text;
begin
  if subject is null or receipt_hash is null or receipt_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'invalid_erasure';
  end if;
  -- Matches allocation, retirement and event processing lock order.
  select * into u from users where auth_subject=subject for update;
  if not found then
    if exists(select 1 from kwe_erasure_jobs j where j.receipt_hash=kwe_erase_account_core.receipt_hash) then return; end if;
    raise exception 'erasure_unavailable';
  end if;
  -- The server supplies fresh read-only provider proofs, never browser values.
  -- Recheck every outstanding intent under the user lock, including any allocated
  -- during provider verification. Retirement rolls back too if any intent holds.
  for i in select * from billing_intents where user_id=u.id
    and paid_at is null and not refunded and retired_at is null for update loop
    select p->>'provider_session' into proof_session from jsonb_array_elements(terminal_proofs) p
      where p->>'intent'=i.id::text;
    if i.session_id is null or proof_session is null or proof_session <> i.session_id then
      raise exception 'payment_in_progress';
    end if;
    begin
      perform kwa8b_retire_intent(i.id,proof_session);
    exception when others then
      raise exception 'payment_in_progress';
    end;
  end loop;
  insert into kwe_erasure_jobs(receipt_hash,subject) values(receipt_hash,subject);
  update billing_intents set user_id=null,auth_subject=null,provider_context=null,erased_at=now()
    where user_id=u.id;
  -- Legacy purchases may predate intents; retain only their financial columns too.
  update purchases set user_id=null where user_id=u.id;
  delete from subscriptions where user_id=u.id or billing_user_id=u.id;
  delete from events where user_id=u.id;
  delete from users where id=u.id;
end $$;
revoke all on function kwe_erase_account_core(uuid, text, jsonb) from public, anon, authenticated, service_role;

create function kwe_erase_account(subject uuid, receipt_hash text, terminal_proofs jsonb default '[]'::jsonb) returns void
-- security definer so the core (no longer callable by service_role) can only be reached through
-- this check. Fixed search_path, as for every function here.
language plpgsql security definer set search_path = public, pg_temp as $$
#variable_conflict use_variable
declare u users; uid uuid;
begin
  -- Same lock order as kws_apply_event: subscription rows first, then the user row, so a
  -- webhook and an erasure for the same member cannot deadlock. The id is read without a lock.
  select id into uid from users where auth_subject = subject;
  if uid is not null then
    perform 1 from billing_subscriptions s where s.user_id = uid order by s.id for update;
    select * into u from users where id = uid for update;
    -- Re-check after both locks. A subscription bound meanwhile is 'incomplete', so it is live here;
    -- one still uncommitted makes the user delete fail on its "on delete restrict" key.
    if exists(select 1 from billing_subscriptions s where s.user_id = uid and s.ended_at is null
        and s.status in ('incomplete','trialing','active','past_due','unpaid','paused')) then
      raise exception 'subscription_live';
    end if;
    update billing_subscriptions set user_id = null, auth_subject = null where user_id = uid;
  end if;
  perform kwe_erase_account_core(subject, receipt_hash, terminal_proofs);
end $$;
revoke all on function kwe_erase_account(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function kwe_erase_account(uuid, text, jsonb) to service_role;
commit;
