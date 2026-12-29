-- Faults found by the outside check of 29 December 2026 (Astra roll-106 Q03, Q04 and Q07). Apply after kwa_r106_fixes.sql, together
-- with the code that calls it.
-- Rollback: drop kws_gift_code_saved, kws_close_refund and kws_gifts_for; put kws_close_refund back from kws_r80_payments.sql,
--   kws_gift_confirmation_downloaded from kws_r80_gifts.sql, kws_gifts_for and kws_release_orphaned_gift from kws_gift_fixes.sql
--   and kws_retention_work from kwn_r80_emails.sql; then drop kws_gifts.code_saved and kwe_erasure_jobs.confirm.
begin;

-- 1. As in kws_r80_payments.sql, but support also names every failed refund it looked at. A second failure can leave the amount
-- the same, because it is never more than the payment (Q03 J01-2).
drop function kws_close_refund(text, text, integer);
create function kws_close_refund(payment text, case_ref text, seen integer, refunds text[]) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
declare owes integer;
begin
  if kws_close_refund.case_ref is null then raise exception 'case_required'; end if;
  perform pg_advisory_xact_lock(hashtextextended('kws_refund:' || payment, 0));
  if not (exists(select from kws_refund_holds h where h.payment_id = payment) or kws_gift_refund_open(payment)
    or exists(select from billing_payments p join notice_acknowledgements a on a.subscription_id = p.subscription_id
      where p.payment_id = payment and not p.refunded and a.completed_at is null and a.resumed_at is null
        and (a.action = 'end-now' or a.invoice_id = p.invoice_id))) then
    raise exception 'refund_not_open';
  end if;
  -- With nothing held yet, the whole payment is what was asked for.
  owes := coalesce((select amount_pence from kws_refund_holds o where o.payment_id = payment),
    (select amount_pence from billing_payments p where p.payment_id = payment),
    (select amount_pence from billing_intents i where i.payment_id = payment));
  if exists(select from kws_refund_holds h where h.payment_id = payment and h.closed_at is not null) then raise exception 'refund_not_open'; end if;
  if seen is distinct from owes or array(select f.refund_id from kws_failed_refunds f where f.payment_id = payment and f.settled_at is null order by 1)
    is distinct from array(select distinct x from unnest(refunds) x order by 1) then raise exception 'refund_changed'; end if;
  insert into kws_refund_holds as h (payment_id, amount_pence, closed_at, case_ref) values (payment, owes, now(), kws_close_refund.case_ref)
    on conflict (payment_id) do update set closed_at = excluded.closed_at, case_ref = excluded.case_ref;
  update kws_failed_refunds f set settled_at = now() where f.payment_id = payment and f.settled_at is null;
end $$;
revoke all on function kws_close_refund(text,text,integer,text[]) from public, anon, authenticated;
grant execute on function kws_close_refund(text,text,integer,text[]) to service_role;

-- 2. As in kws_r80_gifts.sql, but a file never takes the place of an earlier one. One asked for in the last hour of a day may
-- arrive after midnight, so it is the next day's file, with that day's dates (Q04 J01-1).
create or replace function kws_gift_confirmation_downloaded(buyer uuid, intent uuid, mode text,
  saved_at timestamptz, release_at timestamptz, receipt text) returns jsonb
language plpgsql set search_path = public, pg_temp as $$
declare i billing_intents; g kws_gifts; saved_day date; kept text;
begin
  select * into strict i from billing_intents where id = intent and user_id = buyer and tier = 'gift'
    and starts_with(session_id, 'cs_' || mode || '_') and paid_at is not null and retired_at is null for update;
  select * into strict g from kws_gifts where intent_id = intent for update;
  if g.confirmed_at is null and not i.refunded and g.refund_requested_at is null and g.redeemed_at is null then
    saved_day := ((saved_at + interval '1 hour') at time zone 'Europe/London')::date;
    -- The same copy again on the same day, so a buyer never holds two files for one day with different dates.
    select c.copy into kept from kws_gift_copies c where c.intent_id = intent and c.day = saved_day;
    if kept is null then
      if saved_at is null or saved_at < i.paid_at or saved_at > clock_timestamp()
         or release_at is null or not isfinite(release_at) or release_at < g.payment_until
         or release_at < ((saved_day + 15)::timestamp at time zone 'Europe/London')
         or nullif(trim(receipt), '') is null then raise exception 'gift_unavailable'; end if;
      insert into kws_gift_copies (intent_id, day, saved_at, release_at, copy) values (intent, saved_day, saved_at, release_at, receipt);
      kept := receipt;
    end if;
  elsif g.confirmed_at is null and g.redeemed_at is not null and saved_at is not null
        and saved_at >= i.paid_at and saved_at <= clock_timestamp() and nullif(trim(receipt), '') is not null then
    update kws_gifts set confirmed_at = saved_at, confirmation = receipt
      where intent_id = intent returning * into g;
  end if;
  -- After a cancellation, only a copy the buyer has said they hold. The app then writes the whole record itself.
  return jsonb_build_object('copy', coalesce(g.confirmation, kept),
    'cancelled_at', g.refund_requested_at, 'refunded', i.refunded);
end $$;

-- 3. The code counts as in somebody's hands only once the buyer says its file arrived. A new code has to be confirmed again.
-- Until then, deleting the account cancels the gift and returns the money (Q04 J01-2).
alter table kws_gifts add column code_saved integer;
create function kws_gift_code_saved(buyer uuid, intent uuid, mode text, version integer) returns boolean
language plpgsql set search_path = public, pg_temp as $$
begin
  perform 1 from billing_intents i where i.id = intent and i.user_id = buyer and i.tier = 'gift'
    and starts_with(i.session_id, 'cs_' || mode || '_') for update;
  if not found then return false; end if;
  update kws_gifts g set code_saved = version where g.intent_id = intent and g.code_hash is not null and g.code_version = version;
  return found;
end $$;

-- As in kws_gift_fixes.sql, with whether the buyer has said they hold the current code.
drop function kws_gifts_for(uuid,text);
create function kws_gifts_for(buyer uuid, mode text)
returns table(intent uuid, paid_at timestamptz, amount_pence integer, issued boolean, redeemed boolean,
  refunded boolean, pending boolean, refundable boolean, refund_until timestamptz, emailed_at timestamptz,
  ordered_at timestamptz, copy_days date[], code_version integer, code_kept boolean)
language sql stable set search_path = public, pg_temp as $$
  select i.id, i.paid_at, i.amount_pence, g.code_hash is not null, g.redeemed_at is not null, i.refunded,
    g.refund_requested_at is not null and not i.refunded,
    not i.refunded and g.redeemed_at is null and now() < g.refund_until, nullif(g.refund_until, 'infinity'),
    (select n.delivered_at from notice_sends n where n.kind = 'gift_confirmation' and n.key = i.id::text),
    coalesce((select r.requested_at from kwn_start_request(i.id, i.paid_at) r), i.created_at),
    array(select c.day from kws_gift_copies c where c.intent_id = i.id order by c.day), g.code_version,
    g.code_hash is not null and g.code_saved is not distinct from g.code_version
  from billing_intents i join kws_gifts g on g.intent_id = i.id
  where i.user_id = buyer and i.tier = 'gift' and starts_with(i.session_id, 'cs_' || mode || '_')
  order by i.paid_at desc
$$;

-- As in kws_gift_fixes.sql, but a code nobody said they received is cancelled and refunded too.
create or replace function kws_release_orphaned_gift() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  update kws_gifts g set code_hash = null, refund_requested_at = clock_timestamp(), refund_until = greatest(g.refund_until, clock_timestamp() + interval '1 second')
    where g.intent_id = new.id and (g.code_hash is null or g.code_saved is distinct from g.code_version) and g.redeemed_at is null and g.refund_requested_at is null
      and new.paid_at is not null and new.payment_id is not null and not new.refunded
      and not exists(select from kws_refund_holds h where h.payment_id = new.payment_id
        and (h.closed_at is null or h.amount_pence >= new.amount_pence));
  -- An earlier file is no use to anyone now.
  delete from kws_gift_copies c where c.intent_id = new.id;
  return new;
end $$;
revoke all on function kws_gift_code_saved(uuid,uuid,text,integer), kws_gifts_for(uuid,text) from public, anon, authenticated;
grant execute on function kws_gift_code_saved(uuid,uuid,text,integer), kws_gifts_for(uuid,text) to service_role;

-- 4. A deletion the timer began, whose sign-in account could not be removed at once. When it is, that adult is told by email.
-- The address is read from the sign-in account while it is still there. It is never set for a deletion somebody finishes on
-- the page, which says that no email follows (Q07 J01-4).
alter table kwe_erasure_jobs add column confirm boolean not null default false;
-- As in kwn_r80_emails.sql, with that address.
create or replace function kws_retention_work(at timestamptz, late_before timestamptz, most integer default null) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp set timezone = 'UTC' as $$
#variable_conflict use_variable
declare place kws_settings; work jsonb;
begin
  if at is null or at > now() then raise exception 'cutoff_not_allowed'; end if;
  select * into place from kws_settings where id;
  with jobs as materialized (select j.receipt_hash, j.subject, j.created_at,
    case when j.confirm then (select a.email from auth.users a where a.id = j.subject) end as email from kwe_erasure_jobs j where j.subject is not null),
  accounts as materialized (
    select m.*, m.due < late_before + interval '12 hours' as urgent from (select u.id as user_id, u.auth_subject, u.email, coalesce(kwe_requested_due(u.id), kws_account_due(u.id, at)) as due
      from users u where u.auth_subject is not null) m where m.due <= at),
  next_jobs as (select j.*, row_number() over (order by coalesce((j.created_at, j.receipt_hash) <= (place.job_tried_at, place.job_tried), false),
    j.created_at, j.receipt_hash) as n from jobs j),
  next_accounts as (select a.*, row_number() over (order by a.urgent desc,
    coalesce((a.due, a.user_id) <= (place.account_tried_due, place.account_tried), false), a.due, a.user_id) as n from accounts a)
  select jsonb_build_object(
    'pending', (select count(*) from jobs),
    'jobs', (select coalesce(jsonb_agg(jsonb_build_object('receipt_hash', j.receipt_hash, 'subject', j.subject, 'created_at', j.created_at, 'email', j.email) order by j.n), '[]')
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

commit;
