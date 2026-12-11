-- Team 12: purchase confirmation email (CCR 2013 reg 16) and the contract date on renewal notices.
-- Apply after kwn_notices.sql (and kws_subscriptions.sql, kws_start_now.sql). No new personal data: the job still reads users.email at send time.
begin;

alter table notice_sends drop constraint notice_sends_kind_check;
alter table notice_sends add constraint notice_sends_kind_check
  check (kind in ('renewal_early','renewal_late','renewal_monthly','cooling_off','checkin','radar','purchase_confirmation',
    'purchase_confirmation_copy'));
alter table notice_sends drop constraint notice_sends_attempts_check;
alter table notice_sends add constraint notice_sends_attempts_check check (attempts between 1 and 1000);
-- When the current try counts as reaching the member: the email's words (such as the last day to cancel)
-- are worked out from it, so a retry inside the provider's window sends the same words (lib/notices/job.ts).
alter table notice_sends add column basis_at timestamptz;
update notice_sends set basis_at = first_claimed_at where basis_at is null;

-- When the contract was made: the first payment, or the subscription record if that is missing.
-- Contracts made before 1 Jan 2027 fall outside the DMCC subscription rules, so their renewal emails
-- are our promise, not a legal duty, and the email words say so.
create function kwn_contract_made(sub uuid) returns timestamptz
language sql stable set search_path = public, pg_temp as $$
  select coalesce((select min(p.paid_at) from billing_payments p where p.subscription_id = sub and not p.renewal),
    (select s.created_at from billing_subscriptions s where s.id = sub));
$$;

-- Whole UK days from "at" to "until": a reminder promised "30 days before" goes on that UK day, whatever
-- the time of the daily run or of the renewal.
create function kwn_days_before(until timestamptz, at timestamptz) returns integer
language sql immutable set search_path = public, pg_temp as $$
  select (until at time zone 'Europe/London')::date - (at at time zone 'Europe/London')::date;
$$;

-- True once a first payment's confirmation has been given: the email was sent, or the buyer saved the
-- on-screen copy.
create function kwn_confirmation_given(invoice text) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select exists (select 1 from notice_sends n where n.key = invoice and n.state = 'sent'
    and n.kind in ('purchase_confirmation', 'purchase_confirmation_copy'));
$$;

-- The start-straight-away request in force when the buyer paid: the latest tick at or before the payment
-- (kws_start_requests keeps every tick; a retry after paying adds one but never counts for that payment).
create function kwn_start_request(intent uuid, paid timestamptz) returns table (wording text, requested_at timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select r.wording, r.requested_at from kws_start_requests r
  where r.intent_id = intent and r.requested_at <= paid order by r.requested_at desc limit 1;
$$;

drop function kwn_due_renewals(timestamptz, integer, integer, integer);
create function kwn_due_renewals(at timestamptz, early_days integer, late_days integer, monthly_gap_days integer)
returns table (user_id uuid, email text, subscription_id uuid, plan text, renews_at timestamptz, kind text, key text,
  contract_made timestamptz)
language sql stable set search_path = public, pg_temp as $$
  with live as (
    select s.*, u.email from billing_subscriptions s join users u on u.id = s.user_id
    where s.status in ('active','trialing') and not s.cancel_at_period_end and s.ended_at is null
      and s.current_period_end > at and u.email is not null
  ), due as (
    select l.user_id, l.email, l.id, l.plan, l.current_period_end,
      case
        when l.plan = 'standard-month' then
          case when kwn_days_before(l.current_period_end, at) <= late_days then 'renewal_monthly' end
        when kwn_days_before(l.current_period_end, at) <= late_days then 'renewal_late'
        when kwn_days_before(l.current_period_end, at) <= early_days then 'renewal_early'
      end as kind
    from live l
  )
  select d.user_id, d.email, d.id, d.plan, d.current_period_end, d.kind,
    d.id::text || ':' || to_char(d.current_period_end at time zone 'UTC', 'YYYYMMDD"T"HH24MISS'),
    kwn_contract_made(d.id)
  from due d
  where d.kind is not null
    and not exists (select 1 from notice_sends n where n.kind = d.kind and n.state = 'sent'
      and n.key = d.id::text || ':' || to_char(d.current_period_end at time zone 'UTC', 'YYYYMMDD"T"HH24MISS'))
    and (d.kind <> 'renewal_monthly' or not exists (select 1 from notice_sends n where n.user_id = d.user_id
      and n.kind = 'renewal_monthly' and n.state = 'sent' and n.key like d.id::text || ':%'
      and n.sent_at > at - make_interval(days => monthly_gap_days)))
  order by d.current_period_end;
$$;

drop function kwn_due_cooling_off(timestamptz, integer);
create function kwn_due_cooling_off(at timestamptz, within_days integer)
returns table (user_id uuid, email text, subscription_id uuid, plan text, invoice_id text, amount_pence integer,
  paid_at timestamptz, period_end timestamptz, key text, contract_made timestamptz, cancel_info_at timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select s.user_id, u.email, s.id, s.plan, p.invoice_id, p.amount_pence, p.paid_at, p.period_end, p.invoice_id,
    kwn_contract_made(s.id), p.cancel_info_at
  from billing_payments p join billing_subscriptions s on s.id = p.subscription_id join users u on u.id = s.user_id
  where p.renewal and not p.refunded and p.paid_at <= at and p.paid_at > at - make_interval(days => within_days)
    and s.ended_at is null and u.email is not null
    and not exists (select 1 from notice_sends n where n.kind = 'cooling_off' and n.key = p.invoice_id and n.state = 'sent')
  order by p.paid_at;
$$;

-- Every first payment whose purchase confirmation email has not been sent, however old, so a missed one
-- stays visible (and keeps being retried) until it is sent. A refunded first payment still gets one: it
-- is the buyer's record of the purchase, and the email says the payment was refunded. Carries the
-- start-straight-away request the buyer ticked at checkout (kws_start_requests), so the email quotes
-- the wording they saw, never today's.
create function kwn_due_confirmations(at timestamptz)
returns table (user_id uuid, email text, subscription_id uuid, plan text, invoice_id text, amount_pence integer,
  paid_at timestamptz, renews_at timestamptz, key text, refunded boolean, start_wording text, start_requested_at timestamptz,
  cancel_info_at timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select s.user_id, u.email, s.id, s.plan, p.invoice_id, p.amount_pence, p.paid_at, p.period_end, p.invoice_id,
    p.refunded, r.wording, r.requested_at, p.cancel_info_at
  from billing_payments p join billing_subscriptions s on s.id = p.subscription_id join users u on u.id = s.user_id
    left join lateral kwn_start_request(s.intent_id, p.paid_at) r on true
  where not p.renewal and p.paid_at <= at and u.email is not null
    and not exists (select 1 from notice_sends n where n.kind = 'purchase_confirmation' and n.key = p.invoice_id and n.state = 'sent')
  order by p.paid_at;
$$;

-- The first payment of this adult's membership that is still waiting for its confirmation (CCR 2013 reg
-- 16(4)(b): the confirmation comes before the service starts). The library shows it on screen while it
-- waits; saving that copy, or the email being sent, opens the membership.
create function kwn_waiting_confirmation(adult uuid)
returns table (subscription_id uuid, plan text, invoice_id text, amount_pence integer, paid_at timestamptz,
  renews_at timestamptz, start_wording text, start_requested_at timestamptz, cancel_info_at timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select s.id, s.plan, p.invoice_id, p.amount_pence, p.paid_at, p.period_end, r.wording, r.requested_at, p.cancel_info_at
  from billing_subscriptions s join billing_payments p on p.subscription_id = s.id and not p.renewal and not p.refunded
    left join lateral kwn_start_request(s.intent_id, p.paid_at) r on true
  where s.user_id = adult and s.ended_at is null and not kwn_confirmation_given(p.invoice_id)
  order by p.paid_at desc limit 1;
$$;

-- A first payment of this adult's, for downloading its confirmation again at any time (refunded ones too):
-- the named invoice, or the latest when invoice is null.
create function kwn_purchase_copy(adult uuid, invoice text)
returns table (invoice_id text, plan text, amount_pence integer, paid_at timestamptz, renews_at timestamptz,
  start_wording text, start_requested_at timestamptz, cancel_info_at timestamptz, refunded boolean)
language sql stable set search_path = public, pg_temp as $$
  select p.invoice_id, s.plan, p.amount_pence, p.paid_at, p.period_end, r.wording, r.requested_at, p.cancel_info_at, p.refunded
  from billing_subscriptions s join billing_payments p on p.subscription_id = s.id and not p.renewal
    left join lateral kwn_start_request(s.intent_id, p.paid_at) r on true
  where s.user_id = adult and (invoice is null or p.invoice_id = invoice)
  order by p.paid_at desc limit 1;
$$;

-- Records that the buyer saved the on-screen copy of their confirmation (a durable medium they keep).
create function kwn_confirmation_saved(adult uuid, invoice text, at timestamptz) returns boolean
language plpgsql set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from billing_payments p join billing_subscriptions s on s.id = p.subscription_id
      where p.invoice_id = invoice and not p.renewal and s.user_id = adult) then return false; end if;
  insert into notice_sends (user_id, kind, key, state, attempts, claimed_at, first_claimed_at, sent_at, provider_id)
    values (adult, 'purchase_confirmation_copy', invoice, 'sent', 1, at, at, at, 'on_screen')
  on conflict (kind, key) do nothing;
  update billing_payments set cancel_info_at = coalesce(cancel_info_at, at) where invoice_id = invoice;
  return true;
end $$;

-- kwn_claim, now with a pause between tries: a failed or unknown send is tried again only once
-- 5 minutes x 2^(tries - 1) have passed (at most 6 hours), so a burst of runs during a provider outage
-- (each payment's webhook asks for a quick run) can't use up the tries. Purchase confirmations are
-- retried until they go (every 6 hours at most once the pauses have grown), even after the provider's
-- 24-hour deduplication window: a second copy does no harm, a missing one breaks the law. Other notices
-- keep 5 tries and the window rule.
drop function kwn_claim(uuid, text, text, timestamptz, integer, integer);
create function kwn_claim(adult uuid, what text, send_key text, at timestamptz, lease_minutes integer, window_hours integer)
returns table (id uuid, attempt integer, basis_at timestamptz)
language plpgsql set search_path = public, pg_temp as $$
declare claimed uuid; tries integer; basis timestamptz; confirmation boolean := what = 'purchase_confirmation';
begin
  insert into notice_sends (user_id, kind, key, state, claimed_at, first_claimed_at, basis_at)
    values (adult, what, send_key, 'claimed', at, at, at)
  on conflict (kind, key) do nothing returning notice_sends.id, notice_sends.attempts, notice_sends.basis_at into claimed, tries, basis;
  if claimed is null then
    update notice_sends n set state = 'claimed', attempts = least(n.attempts + 1, 1000), claimed_at = at,
      ambiguous = n.ambiguous or n.state <> 'failed',
      -- Keep the words while an earlier try may have gone and the provider still knows its key; otherwise start afresh.
      -- The window is the current key's, so it runs from the current basis, not the first try.
      basis_at = case when (n.state = 'failed' and not n.ambiguous)
          or at >= coalesce(n.basis_at, n.first_claimed_at) + make_interval(hours => window_hours)
        then at else coalesce(n.basis_at, n.first_claimed_at) end
    where n.kind = what and n.key = send_key and n.user_id = adult and (confirmation or n.attempts < 5)
      and ((n.state in ('failed','unknown')
            and n.claimed_at <= at - least(make_interval(mins => 5 * power(2, least(n.attempts, 10) - 1)::integer), interval '6 hours'))
        or (n.state = 'claimed' and n.claimed_at < at - make_interval(mins => lease_minutes)))
      and (confirmation or (n.state = 'failed' and not n.ambiguous) or at < n.first_claimed_at + make_interval(hours => window_hours))
    returning n.id, n.attempts, n.basis_at into claimed, tries, basis;
  end if;
  if claimed is not null then id := claimed; attempt := tries; basis_at := basis; return next; end if;
end $$;
revoke all on function kwn_claim(uuid,text,text,timestamptz,integer,integer) from public, anon, authenticated;
grant execute on function kwn_claim(uuid,text,text,timestamptz,integer,integer) to service_role;

-- kwn_finish, now also noting when a payment's cancellation information reached the buyer (Team 2's
-- billing_payments.cancel_info_at, kws_start_now.sql): the purchase confirmation for a first payment, the
-- renewal notice for a renewal. In the same step as the send is recorded, so it is never missed.
create or replace function kwn_finish(send uuid, outcome text, provider text, at timestamptz) returns void
language plpgsql set search_path = public, pg_temp as $$
declare what text; send_key text; basis timestamptz;
begin
  if outcome not in ('sent','failed','unknown') then raise exception 'outcome'; end if;
  update notice_sends set state = outcome,
    sent_at = case when outcome = 'sent' then at end, provider_id = case when outcome = 'sent' then provider end,
    ambiguous = ambiguous or outcome = 'unknown'
  where id = send and state = 'claimed' returning kind, key, coalesce(basis_at, at) into what, send_key, basis;
  if not found then raise exception 'not_claimed'; end if;
  if outcome = 'sent' and what in ('purchase_confirmation', 'cooling_off') then
    -- The time the email's words were worked out from, so the account and the email name the same last day.
    update billing_payments set cancel_info_at = coalesce(cancel_info_at, least(basis, at)) where invoice_id = send_key;
  end if;
end $$;

-- Access to a membership opens only once its first payment's confirmation has been given (CCR 2013
-- reg 16(4)(b)) and the buyer's start-straight-away request from before that payment is on file. Same as kws_subscriptions.sql otherwise; kws_household_window reads this, so a
-- household shares nothing before then either.
create or replace function kws_access_window(adult uuid) returns table(access_starts timestamptz, access_ends timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select s.access_starts,
    least(max(p.period_end), coalesce(s.ended_at, 'infinity'::timestamptz))
  from billing_subscriptions s
  join billing_payments p on p.subscription_id = s.id and not p.refunded
  where s.user_id = adult
    and exists(select 1 from billing_payments f where f.subscription_id = s.id and not f.renewal and not f.refunded
      and kwn_confirmation_given(f.invoice_id)
      -- and the buyer's request to start straight away, ticked before that payment (CCR regs 36 and 37)
      and exists(select 1 from kwn_start_request(s.intent_id, f.paid_at)))
  group by s.id, s.access_starts, s.ended_at
  order by 2 desc
  limit 1
$$;

revoke all on function kwn_start_request(uuid,timestamptz) from public, anon, authenticated;
grant execute on function kwn_start_request(uuid,timestamptz) to service_role;
revoke all on function kwn_contract_made(uuid), kwn_days_before(timestamptz,timestamptz), kwn_confirmation_given(text),
  kwn_due_renewals(timestamptz,integer,integer,integer), kwn_due_cooling_off(timestamptz,integer),
  kwn_due_confirmations(timestamptz), kwn_waiting_confirmation(uuid), kwn_confirmation_saved(uuid,text,timestamptz),
  kwn_purchase_copy(uuid,text)
  from public, anon, authenticated;
grant execute on function kwn_contract_made(uuid), kwn_days_before(timestamptz,timestamptz), kwn_confirmation_given(text),
  kwn_due_renewals(timestamptz,integer,integer,integer), kwn_due_cooling_off(timestamptz,integer),
  kwn_due_confirmations(timestamptz), kwn_waiting_confirmation(uuid), kwn_confirmation_saved(uuid,text,timestamptz),
  kwn_purchase_copy(uuid,text)
  to service_role;

commit;
