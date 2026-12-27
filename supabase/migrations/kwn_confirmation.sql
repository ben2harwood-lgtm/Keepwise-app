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

-- The provider accepting an email is not the member receiving it. delivered_at is set only by the provider's
-- delivery event (POST /api/notices/events); a bounce reopens the notice. Each accepted email is kept by its
-- provider id, so a late event for an earlier try still counts. No personal data: ids and times only.
alter table notice_sends add column delivered_at timestamptz;
create table notice_deliveries (
  provider_id text primary key check (provider_id ~ '^[A-Za-z0-9_-]{1,120}$'),
  send_id uuid not null references notice_sends(id) on delete cascade,
  accepted_at timestamptz not null,
  delivered_at timestamptz,
  bounced_at timestamptz
);
create index notice_deliveries_send on notice_deliveries(send_id);
alter table notice_deliveries enable row level security;
revoke all on notice_deliveries from public, anon, authenticated;
grant select, insert, update on notice_deliveries to service_role;
-- A delivery event can arrive before the send is recorded (a fast delivery racing our database write). It
-- waits here and is applied when kwn_finish records that provider id; unmatched ones go after 7 days.
create table notice_events_waiting (
  provider_id text not null check (provider_id ~ '^[A-Za-z0-9_-]{1,120}$'),
  event text not null check (event in ('delivered', 'bounced')),
  at timestamptz not null,
  received_at timestamptz not null default now(),
  primary key (provider_id, event)
);
alter table notice_events_waiting enable row level security;
revoke all on notice_events_waiting from public, anon, authenticated;
grant select, insert, delete on notice_events_waiting to service_role;

-- A required notice is done once delivered, or while an accepted email may still arrive (24 hours). An
-- accepted email with no delivery after that is sent again; a bounce reopens it at once (kwn_delivery_event).
create function kwn_notice_done(what text, send_key text, at timestamptz) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select exists (select 1 from notice_sends n where n.kind = what and n.key = send_key
    and (n.delivered_at is not null or (n.state = 'sent' and n.sent_at > at - interval '24 hours')));
$$;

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

-- True once a first payment's confirmation has been given: the email was delivered (not merely accepted
-- by the provider), or the buyer saved the on-screen copy.
create function kwn_confirmation_given(invoice text) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select exists (select 1 from notice_sends n where n.key = invoice
    and ((n.kind = 'purchase_confirmation' and n.delivered_at is not null) or (n.kind = 'purchase_confirmation_copy' and n.state = 'sent')));
$$;

-- The start-straight-away request in force when the buyer paid: the latest tick at or before the payment
-- (kws_start_requests keeps every tick; a retry after paying adds one but never counts for that payment).
create function kwn_start_request(intent uuid, paid timestamptz) returns table (wording text, requested_at timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select r.wording, r.requested_at from kws_start_requests r
  where r.intent_id = intent and r.requested_at <= paid order by r.requested_at desc limit 1;
$$;

-- Which start-straight-away wording counts as the evidence for early supply, by contract date (UK calendar,
-- lib/checkout.ts START_NOW_DECEMBER / START_NOW_JANUARY): before 1 Jan 2027 the request with the digital-content
-- acknowledgement (CCR reg 37); from then, the request alone, since the mixed membership keeps the right (SI
-- 2026/1275 reg 7). The first, request-only wording never counts. A new wording needs a line here too.
create function kwn_start_wording_fits(wording text, paid timestamptz) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select case when (paid at time zone 'Europe/London')::date < date '2027-01-01' then wording = '2026-12-11.2'
    else wording = '2027-01-01.1' end;
$$;

-- Where a membership stands, from its real end and collection state, so a record never says more than is
-- true: 'ended' (over), 'collecting' (a renewal payment is still being collected, so money may yet be
-- taken), 'ending' (open until its period end, will not renew) or 'renews'.
create function kwn_membership_state(sub uuid) returns text
language sql stable set search_path = public, pg_temp as $$
  select case
    when s.ended_at is not null or s.status in ('canceled', 'incomplete_expired', 'unpaid') then 'ended'
    when s.status in ('past_due', 'incomplete') then 'collecting'
    when s.cancel_at_period_end then 'ending'
    else 'renews' end
  from billing_subscriptions s where s.id = sub;
$$;

drop function kwn_due_renewals(timestamptz, integer, integer, integer);
create function kwn_due_renewals(at timestamptz, early_days integer, late_days integer, monthly_gap_days integer)
returns table (user_id uuid, email text, subscription_id uuid, plan text, renews_at timestamptz, kind text, key text,
  contract_made timestamptz, last_paid_pence integer, last_paid_at timestamptz, last_refunded boolean, anchor_at timestamptz)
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
    kwn_contract_made(d.id), lp.amount_pence, lp.paid_at, lp.refunded,
    -- Stripe's billing anchor: the first renewal date, which is the first payment's period end.
    coalesce((select min(p.period_end) from billing_payments p where p.subscription_id = d.id), d.current_period_end)
  from due d
    -- The previous charge (the last renewal liability, refunded later or not), so the reminder can state it and
    -- any increase (DMCC Act 2024 Sch 23 paras 32-33).
    left join lateral (select p.amount_pence, p.paid_at, p.refunded from billing_payments p where p.subscription_id = d.id
      order by p.paid_at desc limit 1) lp on true
  where d.kind is not null
    and not kwn_notice_done(d.kind, d.id::text || ':' || to_char(d.current_period_end at time zone 'UTC', 'YYYYMMDD"T"HH24MISS'), at)
    and (d.kind <> 'renewal_monthly' or not exists (select 1 from notice_sends n where n.user_id = d.user_id
      and n.kind = 'renewal_monthly' and n.state = 'sent' and n.delivered_at is not null and n.key like d.id::text || ':%'
      and n.sent_at > at - make_interval(days => monthly_gap_days)))
  order by d.current_period_end;
$$;

drop function kwn_due_cooling_off(timestamptz, integer);
-- Renewal notices, from the renewal itself rather than the payment: the member becomes liable on the renewal
-- date, so the 14 days (statutory for yearly contracts from 1 Jan 2027, our promise otherwise) start then,
-- whether or not the card charge has gone through yet. A renewal date is a paid period's end that the
-- subscription has moved past and is still live. Stays due until sent (a late notice states the extension),
-- for renewals in the last within_days.
create function kwn_due_cooling_off(at timestamptz, within_days integer)
returns table (user_id uuid, email text, subscription_id uuid, plan text, renewed_at timestamptz, period_end timestamptz,
  invoice_id text, amount_pence integer, paid_at timestamptz, key text, contract_made timestamptz, cancel_info_at timestamptz)
language sql stable set search_path = public, pg_temp as $$
  with renewals as (
    select distinct s.id as sub, prev.period_end as renewed_at
    -- Any earlier period, refunded or not: a refund ends the membership (Team 2), so one still live has renewed.
    from billing_subscriptions s join billing_payments prev on prev.subscription_id = s.id
    where prev.period_end <= at and prev.period_end > at - make_interval(days => within_days)
      and s.current_period_end > prev.period_end
      -- Only while the membership is still live: once it has ended (cancelled in its 14 days, refunded and
      -- ended, or never collected) there is nothing left to cancel, and the notice would mislead.
      and s.status in ('active','trialing','past_due') and (s.ended_at is null or s.ended_at > at)
  )
  select s.user_id, u.email, s.id, s.plan, r.renewed_at,
    coalesce(np.period_end, s.current_period_end), np.invoice_id, np.amount_pence, np.paid_at,
    s.id::text || ':' || to_char(r.renewed_at at time zone 'UTC', 'YYYYMMDD"T"HH24MISS'),
    kwn_contract_made(s.id), np.cancel_info_at
  from renewals r join billing_subscriptions s on s.id = r.sub join users u on u.id = s.user_id
    -- The payment for the period that starts at the renewal, once it is taken.
    left join lateral (select p.* from billing_payments p where p.subscription_id = s.id and p.renewal and p.period_end > r.renewed_at
      order by p.period_end limit 1) np on true
  -- A renewal payment already refunded means the member has cancelled it: no notice, rather than one that
  -- reads as if the payment were still being collected.
  where u.email is not null and np.refunded is not true
    and not kwn_notice_done('cooling_off', s.id::text || ':' || to_char(r.renewed_at at time zone 'UTC', 'YYYYMMDD"T"HH24MISS'), at)
  order by r.renewed_at;
$$;

-- A renewal payment that lands after its renewal notice was delivered takes the delivery time as when its
-- cancellation details reached the member (Team 2's cancel_info_at), so the account and the notice agree.
create function kwn_payment_notice_time() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare renewed timestamptz;
begin
  if new.renewal and new.cancel_info_at is null then
    select max(p.period_end) into renewed from billing_payments p
      where p.subscription_id = new.subscription_id and p.period_end < new.period_end;
    if renewed is not null then
      select min(n.delivered_at) into new.cancel_info_at from notice_sends n where n.kind = 'cooling_off' and n.delivered_at is not null
        and n.key = new.subscription_id::text || ':' || to_char(renewed at time zone 'UTC', 'YYYYMMDD"T"HH24MISS');
    end if;
  end if;
  return new;
end $$;
create trigger kwn_payment_notice_time before insert on billing_payments for each row execute function kwn_payment_notice_time();

-- Every first payment whose purchase confirmation email has not been sent, however old, so a missed one
-- stays visible (and keeps being retried) until it is sent. A refunded first payment still gets one: it
-- is the buyer's record of the purchase, and the email says the payment was refunded. Carries the
-- start-straight-away request the buyer ticked at checkout (kws_start_requests), so the email quotes
-- the wording they saw, never today's.
create function kwn_due_confirmations(at timestamptz)
returns table (user_id uuid, email text, subscription_id uuid, plan text, invoice_id text, amount_pence integer,
  paid_at timestamptz, renews_at timestamptz, key text, refunded boolean, start_wording text, start_requested_at timestamptz,
  cancel_info_at timestamptz, membership text, membership_until timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select s.user_id, u.email, s.id, s.plan, p.invoice_id, p.amount_pence, p.paid_at, p.period_end, p.invoice_id,
    p.refunded, r.wording, r.requested_at, p.cancel_info_at,
    kwn_membership_state(s.id), s.current_period_end
  from billing_payments p join billing_subscriptions s on s.id = p.subscription_id join users u on u.id = s.user_id
    left join lateral kwn_start_request(s.intent_id, p.paid_at) r on true
  where not p.renewal and p.paid_at <= at and u.email is not null
    and not kwn_notice_done('purchase_confirmation', p.invoice_id, at)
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
  start_wording text, start_requested_at timestamptz, cancel_info_at timestamptz, refunded boolean,
  membership text, membership_until timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select p.invoice_id, s.plan, p.amount_pence, p.paid_at, p.period_end, r.wording, r.requested_at, p.cancel_info_at, p.refunded,
    kwn_membership_state(s.id), s.current_period_end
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
-- (each payment's webhook asks for a quick run) can't use up the tries. Every notice the law requires
-- (purchase confirmation, renewal reminders, renewal notice) is retried until it goes (every 6 hours at
-- most once the pauses have grown), even after the provider's 24-hour deduplication window: a second copy
-- does no harm, a missing one breaks the law. The opt-in emails keep 5 tries and the window rule.
drop function kwn_claim(uuid, text, text, timestamptz, integer, integer);
create function kwn_claim(adult uuid, what text, send_key text, at timestamptz, lease_minutes integer, window_hours integer)
returns table (id uuid, attempt integer, basis_at timestamptz)
language plpgsql set search_path = public, pg_temp as $$
declare claimed uuid; tries integer; basis timestamptz;
  -- Notices the law requires (the purchase confirmation, renewal reminders, the renewal notice) are never
  -- given up on: no try cap, and an unknown outcome past the provider's window is retried under a new key
  -- (a second copy does no harm, a missing one does). Only the opt-in emails stop.
  statutory boolean := what not in ('checkin', 'radar');
  -- Notices whose words give a deadline counted from delivery always start afresh, so the deadline follows
  -- the try that actually goes, never an earlier one that may not have.
  fresh boolean := what in ('purchase_confirmation', 'cooling_off');
begin
  -- The adult first, as every deletion does, so the two can't deadlock.
  perform 1 from users u where u.id = adult for key share;
  -- Someone may have unsubscribed, or their membership ended, since the list was read. The lock makes an unsubscribe
  -- under way finish first. Required notices never depend on a choice.
  if not statutory then
    perform 1 from notice_choices c join users u on u.id = c.user_id
      where c.user_id = adult and u.email is not null and kwn_member_open(adult, at)
        and case what when 'checkin' then c.checkin_since else c.radar_since end <= at
      for share of c;
    if not found then return; end if;
  end if;
  insert into notice_sends (user_id, kind, key, state, claimed_at, first_claimed_at, basis_at)
    values (adult, what, send_key, 'claimed', at, at, at)
  on conflict (kind, key) do nothing returning notice_sends.id, notice_sends.attempts, notice_sends.basis_at into claimed, tries, basis;
  if claimed is null then
    update notice_sends n set state = 'claimed', attempts = least(n.attempts + 1, 1000), claimed_at = at, sent_at = null,
      ambiguous = n.ambiguous or n.state <> 'failed',
      -- Keep the words while an earlier try may have gone and the provider still knows its key; otherwise start afresh.
      -- Confirmations and renewal notices always start afresh (fresh, above).
      -- The window is the current key's, so it runs from the current basis, not the first try.
      basis_at = case when fresh or (n.state = 'failed' and not n.ambiguous)
          or at >= coalesce(n.basis_at, n.first_claimed_at) + make_interval(hours => window_hours)
        then at else coalesce(n.basis_at, n.first_claimed_at) end
    where n.kind = what and n.key = send_key and n.user_id = adult and (statutory or n.attempts < 5) and n.delivered_at is null
      and ((n.state in ('failed','unknown')
            and n.claimed_at <= at - least(make_interval(mins => 5 * power(2, least(n.attempts, 10) - 1)::integer), interval '6 hours'))
        or (n.state = 'claimed' and n.claimed_at < at - make_interval(mins => lease_minutes))
        -- A required notice the provider accepted but never delivered (no delivery event in 24 hours).
        or (statutory and n.state = 'sent' and n.delivered_at is null and n.sent_at <= at - interval '24 hours'))
      and (statutory or (n.state = 'failed' and not n.ambiguous) or at < n.first_claimed_at + make_interval(hours => window_hours))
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
  -- Accepted by the provider only: delivery (and with it cancel_info_at) comes from kwn_delivery_event.
  if outcome = 'sent' then
    insert into notice_deliveries (provider_id, send_id, accepted_at) values (provider, send, at) on conflict (provider_id) do nothing;
    -- Events that arrived first: delivered before bounced, as the provider sends them.
    perform kwn_delivery_event(w.provider_id, w.event, w.at) from notice_events_waiting w
      where w.provider_id = provider order by (w.event = 'bounced');
    delete from notice_events_waiting where provider_id = provider;
  end if;
end $$;

-- The provider's delivery events (POST /api/notices/events, signed). "delivered": the member has the email,
-- so it opens the membership (purchase confirmation) and starts the clock to cancel (Team 2's cancel_info_at,
-- set to the delivery time). "bounced": it never arrived, so a notice not yet delivered by another try is
-- reopened and sent again. Returns false for an id we don't know.
create function kwn_delivery_event(provider text, event text, at timestamptz) returns boolean
language plpgsql set search_path = public, pg_temp as $$
declare send uuid; what text; send_key text;
begin
  if event not in ('delivered', 'bounced') then raise exception 'event'; end if;
  select d.send_id, n.kind, n.key into send, what, send_key from notice_deliveries d join notice_sends n on n.id = d.send_id
    where d.provider_id = provider;
  if not found then
    -- Not recorded yet (or not ours): keep it for kwn_finish, for a week.
    delete from notice_events_waiting where received_at < now() - interval '7 days';
    insert into notice_events_waiting (provider_id, event, at) values (provider, event, at) on conflict do nothing;
    return false;
  end if;
  if event = 'delivered' then
    update notice_deliveries set delivered_at = coalesce(delivered_at, at) where provider_id = provider;
    update notice_sends set delivered_at = least(coalesce(delivered_at, at), at) where id = send;
    if what = 'purchase_confirmation' then
      update billing_payments set cancel_info_at = coalesce(cancel_info_at, at) where invoice_id = send_key;
    elsif what = 'cooling_off' then
      -- Key is "<subscription>:<renewal date>": the renewal payment for the period starting then, if taken yet
      -- (one taken later picks the time up from kwn_payment_notice_time).
      update billing_payments p set cancel_info_at = coalesce(p.cancel_info_at, at)
      where p.invoice_id = (select q.invoice_id from billing_payments q
        where q.subscription_id::text = split_part(send_key, ':', 1) and q.renewal and not q.refunded
          and q.period_end > (to_timestamp(split_part(send_key, ':', 2), 'YYYYMMDD"T"HH24MISS')::timestamp at time zone 'UTC')
        order by q.period_end limit 1);
    end if;
  else
    update notice_deliveries set bounced_at = coalesce(bounced_at, at) where provider_id = provider;
    update notice_sends set state = 'failed', sent_at = null, ambiguous = false
      where id = send and state = 'sent' and delivered_at is null and provider_id = provider;
  end if;
  return true;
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
      and exists(select 1 from kwn_start_request(s.intent_id, f.paid_at) r where kwn_start_wording_fits(r.wording, f.paid_at)))
  group by s.id, s.access_starts, s.ended_at
  order by 2 desc
  limit 1
$$;

revoke all on function kwn_start_request(uuid,timestamptz), kwn_start_wording_fits(text,timestamptz), kwn_payment_notice_time(),
  kwn_membership_state(uuid)
  from public, anon, authenticated;
grant execute on function kwn_start_request(uuid,timestamptz), kwn_start_wording_fits(text,timestamptz), kwn_membership_state(uuid) to service_role;
revoke all on function kwn_notice_done(text,text,timestamptz), kwn_delivery_event(text,text,timestamptz) from public, anon, authenticated;
grant execute on function kwn_notice_done(text,text,timestamptz), kwn_delivery_event(text,text,timestamptz) to service_role;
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
