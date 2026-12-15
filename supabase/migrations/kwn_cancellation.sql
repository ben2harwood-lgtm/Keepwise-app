-- After kwn_ack.sql. The notice itself is the durable work item. Existing acknowledgements
-- predate this queue and must never cause a second billing action.
begin;
alter table notice_acknowledgements
  add column subscription_id uuid references billing_subscriptions(id),
  add column invoice_id text references billing_payments(invoice_id),
  add column channel text check (channel in ('account','email','post')),
  add column evidence_ref text,
  add column notified_at timestamptz,
  add column completed_at timestamptz,
  add column resumed_at timestamptz,
  add column check_end boolean not null default false;
grant update (completed_at, resumed_at, ends_at, past_due, check_end) on notice_acknowledgements to service_role;
create unique index kwn_active_request on notice_acknowledgements
  (subscription_id, action, coalesce(invoice_id,'')) where resumed_at is null;

-- Lock the subscription to serialise double submissions. A retry can finish an accepted
-- refund after the window closes, but cannot admit a new one. Only support supplies evidence.
create function kwn_request_cancellation(adult uuid, sub uuid, kind text, channel text,
  sent_at timestamptz, invoice text, evidence text, allow_new boolean)
returns table (key text, notified_at timestamptz)
language plpgsql set search_path = public, pg_temp as $$
declare
  s billing_subscriptions;
  amount integer;
  period_end_at_notice timestamptz;
begin
  if sent_at is null or not isfinite(sent_at) or sent_at > clock_timestamp() + interval '1 minute'
    or channel is null or channel not in ('account','email','post')
    or (channel = 'account' and evidence is not null)
    or (channel <> 'account' and coalesce(evidence,'') !~ '^[A-Za-z0-9_-]{1,64}$')
    or kind is null or kind not in ('cancel','end-now','refund')
    or (kind = 'refund') <> (invoice is not null) then return; end if;
  select * into s from billing_subscriptions b where b.id = sub and b.user_id = adult for update;
  if not found then return; end if;
  return query select a.key, a.notified_at from notice_acknowledgements a
    where a.subscription_id = sub and a.user_id = adult and a.action = kind
      and a.invoice_id is not distinct from invoice and a.resumed_at is null;
  if found or allow_new is not true then return; end if;
  if kind = 'refund' then
    select p.amount_pence into amount from billing_payments p where p.subscription_id = sub
      and p.invoice_id = invoice and not p.refunded and p.paid_at <= sent_at;
    if not found then return; end if;
  elsif s.ended_at is not null or s.status not in ('active','trialing','past_due')
    or (kind = 'end-now' and s.status <> 'past_due') then return;
  end if;
  -- A letter may arrive after another renewal. Preserve the end of the period the
  -- customer was in when they wrote, and flag any later collection for support.
  if kind = 'cancel' and channel <> 'account' then
    select min(p.period_end) into period_end_at_notice from billing_payments p
      where p.subscription_id = sub and p.paid_at <= sent_at and p.period_end > sent_at;
  end if;
  if evidence is not null and exists (select from notice_acknowledgements a
    where a.subscription_id = sub and a.evidence_ref = evidence) then return; end if;

  return query insert into notice_acknowledgements as a
    (key, user_id, subscription_id, action, invoice_id, channel, evidence_ref, notified_at, ends_at, past_due, amount_pence, check_end)
    values (gen_random_uuid()::text, adult, sub, kind, invoice, channel, evidence, sent_at,
      case when kind = 'cancel' then coalesce(period_end_at_notice,s.current_period_end) else sent_at end,
      kind = 'cancel' and s.status = 'past_due' and period_end_at_notice is null, amount,
      period_end_at_notice is not null and period_end_at_notice < s.current_period_end)
    returning a.key, a.notified_at;
end $$;

-- Keep the period end recorded at notification, even if mail was down through a renewal.
create function kwn_complete_cancellation(request_key text, live_end timestamptz, unpaid boolean)
returns boolean language plpgsql set search_path = public, pg_temp as $$
begin
  update notice_acknowledgements a set completed_at = coalesce(a.completed_at, now())
    where a.key = request_key and a.subscription_id is not null and a.resumed_at is null;
  if not found then return false; end if;
  update notice_acknowledgements a set past_due = unpaid
    where a.key = request_key and a.action = 'cancel' and a.ends_at = live_end
      and not a.check_end and not exists (select from notice_sends n where n.kind = 'acknowledgement' and n.key = a.key);
  -- Flag a changed period or a possibly sent payment position for Ben, including on retries.
  update notice_acknowledgements a set check_end = true
    where a.key = request_key and a.action = 'cancel' and live_end is not null
      and (a.ends_at <> live_end or a.past_due <> unpaid);
  return true;
end $$;

-- An RPC's row lock ends before Stripe is called. Keep a token on the subscription
-- across that call, with a crash timeout well beyond Stripe's two 10-second requests.
alter table billing_subscriptions add column renewal_claim uuid, add column renewal_claimed_at timestamptz;

-- A null key is for resume. Return false for obsolete work and null for a busy subscription.
create function kwn_claim_renewal(sub uuid, claim_id uuid, request_key text) returns boolean
language plpgsql set search_path = public, pg_temp as $$
begin
  perform 1 from billing_subscriptions b where b.id = sub and (b.renewal_claim is null
    or b.renewal_claimed_at < clock_timestamp() - interval '5 minutes') for update;
  if not found or claim_id is null then return null; end if;
  if request_key is not null and not exists (
    select from notice_acknowledgements a where a.subscription_id = sub and a.key = request_key
      and a.action = 'cancel' and a.resumed_at is null and a.completed_at is null
  ) then return false; end if;
  update billing_subscriptions set renewal_claim = claim_id, renewal_claimed_at = clock_timestamp() where id = sub;
  return true;
end $$;

create function kwn_release_renewal(sub uuid, claim_id uuid) returns boolean
language plpgsql set search_path = public, pg_temp as $$
begin
  update billing_subscriptions set renewal_claim = null, renewal_claimed_at = null
    where id = sub and renewal_claim = claim_id;
  return found;
end $$;

-- Undo takes the prior cancellation out of recovery, retaining the notice and its delivery history.
create function kwn_resume(adult uuid, sub uuid, claim_id uuid) returns boolean
language plpgsql set search_path = public, pg_temp as $$
begin
  perform 1 from billing_subscriptions b where b.id = sub and b.user_id = adult for update;
  if not found then return false; end if;
  if exists (select from notice_acknowledgements a where a.subscription_id = sub
    and a.resumed_at is null and a.completed_at is null) then return false; end if;
  if kwn_claim_renewal(sub, claim_id, null) is not true then return false; end if;
  update notice_acknowledgements a set resumed_at = now()
    where a.subscription_id = sub and a.user_id = adult and a.action = 'cancel' and a.resumed_at is null;
  return true;
end $$;

-- kwn_claim handles backoff, leases and a fresh key after 23h. Do not lose an
-- ambiguous acknowledgement when that window expires. Accepted mail waits for events.
create or replace function kwn_due_acks(at timestamptz, only_key text)
returns table (key text, user_id uuid, email text, action text, ends_at timestamptz, past_due boolean, amount_pence integer)
language sql stable set search_path = public, pg_temp as $$
  select a.key, a.user_id, u.email, a.action, a.ends_at, a.past_due, a.amount_pence
  from notice_acknowledgements a join users u on u.id = a.user_id
  left join notice_sends n on n.kind = 'acknowledgement' and n.key = a.key
  where (only_key is null or a.key = only_key) and u.email is not null
    and n.delivered_at is null and n.state is distinct from 'sent'
    -- Give the initial provider attempt a chance to confirm the live renewal date.
    and (only_key is not null or a.action <> 'cancel' or a.channel is distinct from 'account'
      or a.completed_at is not null or a.recorded_at <= at - interval '1 minute')
  order by a.recorded_at;
$$;

-- Independent of the send list. A sent but unconfirmed message still needs monitoring.
create function kwn_cancellation_work(at timestamptz)
returns table (key text, user_id uuid, subscription_id uuid, action text, invoice_id text,
  channel text, notified_at timestamptz, billing_pending boolean, ack_state text, check_end boolean, retry_unconfirmed boolean)
language sql stable set search_path = public, pg_temp as $$
  select a.key, a.user_id, a.subscription_id, a.action, a.invoice_id, a.channel, a.notified_at,
    a.completed_at is null and a.resumed_at is null,
    case when n.delivered_at is not null then 'delivered'
      when n.state = 'claimed' and n.claimed_at < at - interval '15 minutes' then 'unknown'
      else coalesce(n.state,'queued') end, a.check_end, coalesce(n.ambiguous or n.attempts > 1, false)
  from notice_acknowledgements a
  left join notice_sends n on n.kind = 'acknowledgement' and n.key = a.key
  where a.subscription_id is not null and (a.check_end or n.delivered_at is null
    or (a.completed_at is null and a.resumed_at is null))
  order by a.notified_at;
$$;

revoke all on function kwn_request_cancellation(uuid,uuid,text,text,timestamptz,text,text,boolean),
  kwn_complete_cancellation(text,timestamptz,boolean), kwn_resume(uuid,uuid,uuid), kwn_cancellation_work(timestamptz),
  kwn_claim_renewal(uuid,uuid,text), kwn_release_renewal(uuid,uuid)
  from public, anon, authenticated;
grant execute on function kwn_request_cancellation(uuid,uuid,text,text,timestamptz,text,text,boolean),
  kwn_complete_cancellation(text,timestamptz,boolean), kwn_resume(uuid,uuid,uuid), kwn_cancellation_work(timestamptz),
  kwn_claim_renewal(uuid,uuid,text), kwn_release_renewal(uuid,uuid)
  to service_role;
commit;
