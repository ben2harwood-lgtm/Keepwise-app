-- Team 12: purchase confirmation email (CCR 2013 reg 16) and the contract date on renewal notices.
-- Apply after kwn_notices.sql. No new personal data: the job still reads users.email at send time.
begin;

alter table notice_sends drop constraint notice_sends_kind_check;
alter table notice_sends add constraint notice_sends_kind_check
  check (kind in ('renewal_early','renewal_late','renewal_monthly','cooling_off','checkin','radar','purchase_confirmation'));

-- When the contract was made: the first payment, or the subscription record if that is missing.
-- Contracts made before 1 Jan 2027 fall outside the DMCC subscription rules, so their renewal emails
-- are our promise, not a legal duty, and the email words say so.
create function kwn_contract_made(sub uuid) returns timestamptz
language sql stable set search_path = public, pg_temp as $$
  select coalesce((select min(p.paid_at) from billing_payments p where p.subscription_id = sub and not p.renewal),
    (select s.created_at from billing_subscriptions s where s.id = sub));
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
          case when at >= l.current_period_end - make_interval(days => late_days) then 'renewal_monthly' end
        when at >= l.current_period_end - make_interval(days => late_days) then 'renewal_late'
        when at >= l.current_period_end - make_interval(days => early_days) then 'renewal_early'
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
  paid_at timestamptz, period_end timestamptz, key text, contract_made timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select s.user_id, u.email, s.id, s.plan, p.invoice_id, p.amount_pence, p.paid_at, p.period_end, p.invoice_id,
    kwn_contract_made(s.id)
  from billing_payments p join billing_subscriptions s on s.id = p.subscription_id join users u on u.id = s.user_id
  where p.renewal and not p.refunded and p.paid_at <= at and p.paid_at > at - make_interval(days => within_days)
    and s.ended_at is null and u.email is not null
    and not exists (select 1 from notice_sends n where n.kind = 'cooling_off' and n.key = p.invoice_id and n.state = 'sent')
  order by p.paid_at;
$$;

-- First payments in the last within_days with no purchase confirmation yet. Sent straight after the
-- payment (the webhook asks for it), with the daily run as a backstop. A refunded first payment needs
-- no confirmation: the contract has already been cancelled.
create function kwn_due_confirmations(at timestamptz, within_days integer)
returns table (user_id uuid, email text, subscription_id uuid, plan text, invoice_id text, amount_pence integer,
  paid_at timestamptz, renews_at timestamptz, key text)
language sql stable set search_path = public, pg_temp as $$
  select s.user_id, u.email, s.id, s.plan, p.invoice_id, p.amount_pence, p.paid_at, p.period_end, p.invoice_id
  from billing_payments p join billing_subscriptions s on s.id = p.subscription_id join users u on u.id = s.user_id
  where not p.renewal and not p.refunded and p.paid_at <= at and p.paid_at > at - make_interval(days => within_days)
    and u.email is not null
    and not exists (select 1 from notice_sends n where n.kind = 'purchase_confirmation' and n.key = p.invoice_id and n.state = 'sent')
  order by p.paid_at;
$$;

-- kwn_claim gains "retries": false means claim only a send that has never been tried. The quick run
-- straight after a payment uses false, so a provider outage during a burst of webhooks can't use up a
-- confirmation's 5 attempts; failed and unknown sends are retried by the daily run only.
drop function kwn_claim(uuid, text, text, timestamptz, integer, integer);
create function kwn_claim(adult uuid, what text, send_key text, at timestamptz, lease_minutes integer, window_hours integer,
  retries boolean)
returns table (id uuid, attempt integer)
language plpgsql set search_path = public, pg_temp as $$
declare claimed uuid; tries integer;
begin
  insert into notice_sends (user_id, kind, key, state, claimed_at, first_claimed_at)
    values (adult, what, send_key, 'claimed', at, at)
  on conflict (kind, key) do nothing returning notice_sends.id, notice_sends.attempts into claimed, tries;
  if claimed is null and retries then
    update notice_sends n set state = 'claimed', attempts = n.attempts + 1, claimed_at = at,
      ambiguous = n.ambiguous or n.state <> 'failed'
    where n.kind = what and n.key = send_key and n.user_id = adult and n.attempts < 5
      and (n.state in ('failed','unknown') or (n.state = 'claimed' and n.claimed_at < at - make_interval(mins => lease_minutes)))
      and ((n.state = 'failed' and not n.ambiguous) or at < n.first_claimed_at + make_interval(hours => window_hours))
    returning n.id, n.attempts into claimed, tries;
  end if;
  if claimed is not null then id := claimed; attempt := tries; return next; end if;
end $$;
revoke all on function kwn_claim(uuid,text,text,timestamptz,integer,integer,boolean) from public, anon, authenticated;
grant execute on function kwn_claim(uuid,text,text,timestamptz,integer,integer,boolean) to service_role;

revoke all on function kwn_contract_made(uuid), kwn_due_renewals(timestamptz,integer,integer,integer),
  kwn_due_cooling_off(timestamptz,integer), kwn_due_confirmations(timestamptz,integer) from public, anon, authenticated;
grant execute on function kwn_contract_made(uuid), kwn_due_renewals(timestamptz,integer,integer,integer),
  kwn_due_cooling_off(timestamptz,integer), kwn_due_confirmations(timestamptz,integer) to service_role;

commit;
