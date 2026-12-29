-- 1. The Family Plus upgrade has its own tick from 1 January 2027 (Astra roll-80 Q01 J01-6). Apply after kwsync_set_recovery.sql.
-- 2. Closing a refund by hand names the amount support looked at (Astra roll-96 Q02 J01-3).
-- Rollback: drop kws_close_refund(text,text,integer) and re-create kws_close_refund(text,text) from kws_buying_fixes.sql. And put the kwn_start_wording_fits block of kwn_sending_fixes.sql back, only while nobody has ticked 2027-01-01.12.
begin;

create or replace function kwn_start_wording_fits(wording text, paid timestamptz, checkout_plan text) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select case when (paid at time zone 'Europe/London')::date < date '2027-01-01' then
    wording = '2026-12-11.2' or case checkout_plan
      when 'family-year' then wording in ('2026-12-13.1', '2026-12-22.1', '2026-12-28.1')
      when 'family-month' then wording in ('2026-12-13.2', '2026-12-22.2', '2026-12-28.2')
      when 'plus-year' then wording in ('2026-12-13.3', '2026-12-22.3', '2026-12-28.3')
      else false end
  else
    wording = '2027-01-01.1' or case checkout_plan
      when 'family-year' then wording in ('2027-01-01.2', '2027-01-01.6', '2027-01-01.9')
      when 'family-month' then wording in ('2027-01-01.3', '2027-01-01.7', '2027-01-01.10')
      when 'plus-year' then wording in ('2027-01-01.4', '2027-01-01.8', '2027-01-01.11')
      when 'upgrade' then wording = '2027-01-01.12'
      else false end
  end;
$$;

-- As in kws_buying_fixes.sql, with two changes: it waits its turn before it looks, and it closes only the amount support saw. If
-- another refund fails in between, the amount owed has grown, so nothing is settled and support looks again.
drop function kws_close_refund(text, text);
create function kws_close_refund(payment text, case_ref text, seen integer) returns void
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
  if seen is distinct from owes then raise exception 'refund_changed'; end if;
  insert into kws_refund_holds as h (payment_id, amount_pence, closed_at, case_ref) values (payment, owes, now(), kws_close_refund.case_ref)
    on conflict (payment_id) do update set closed_at = excluded.closed_at, case_ref = excluded.case_ref;
  update kws_failed_refunds f set settled_at = now() where f.payment_id = payment and f.settled_at is null;
end $$;
revoke all on function kws_close_refund(text,text,integer) from public, anon, authenticated;
grant execute on function kws_close_refund(text,text,integer) to service_role;

commit;
