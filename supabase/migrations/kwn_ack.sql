-- Apply after kwn_confirmation.sql. Keep the outcome at the time of the action, not a
-- projection of a subscription which may since have resumed, ended or been refunded.
begin;

alter table notice_sends drop constraint notice_sends_kind_check;
alter table notice_sends add constraint notice_sends_kind_check
  check (kind in ('renewal_early','renewal_late','renewal_monthly','cooling_off','checkin','radar',
    'purchase_confirmation','purchase_confirmation_copy','acknowledgement'));

create table notice_acknowledgements (
  key text primary key check (key ~ '^[A-Za-z0-9_:.-]{1,160}$'),
  user_id uuid not null references users(id) on delete cascade,
  action text not null check (action in ('cancel','end-now','refund')),
  ends_at timestamptz not null,
  past_due boolean not null,
  amount_pence integer,
  recorded_at timestamptz not null default now(),
  check ((action = 'refund') = (amount_pence is not null)),
  check (not past_due or action = 'cancel')
);
alter table notice_acknowledgements enable row level security;
revoke all on notice_acknowledgements from public, anon, authenticated;
grant select, insert on notice_acknowledgements to service_role;

-- One end-now per subscription, one refund per invoice. Stripe's cancellation time
-- distinguishes cancelling again after a resume from replaying the same request.
create function kwn_record_ack(adult uuid, sub uuid, action text, ends_at timestamptz,
  past_due boolean, invoice text, cancelled_at bigint)
returns table (key text) language sql set search_path = public, pg_temp as $$
  insert into notice_acknowledgements (key, user_id, action, ends_at, past_due, amount_pence)
  select case action
      when 'cancel' then 'cancel:' || s.id::text || ':' || coalesce(cancelled_at, extract(epoch from ends_at)::bigint)::text
      when 'end-now' then 'end-now:' || s.id::text
      when 'refund' then 'refund:' || p.invoice_id end,
    s.user_id, action, ends_at, past_due, p.amount_pence
  from billing_subscriptions s
  left join billing_payments p on p.subscription_id = s.id and p.invoice_id = invoice
  where s.id = sub and s.user_id = adult
    and (case when action = 'refund' then p.invoice_id is not null else invoice is null end)
  on conflict do nothing returning notice_acknowledgements.key;
$$;

-- A successful send stays done unless the provider reports a bounce. An uncertain
-- send can only be replayed while the provider still recognises the same key.
create function kwn_due_acks(at timestamptz, only_key text)
returns table (key text, user_id uuid, email text, action text, ends_at timestamptz, past_due boolean, amount_pence integer)
language sql stable set search_path = public, pg_temp as $$
  select a.key, a.user_id, u.email, a.action, a.ends_at, a.past_due, a.amount_pence
  from notice_acknowledgements a join users u on u.id = a.user_id
  left join notice_sends n on n.kind = 'acknowledgement' and n.key = a.key
  where (only_key is null or a.key = only_key) and u.email is not null
    and n.delivered_at is null and n.state is distinct from 'sent'
    and (n.id is null or (n.state = 'failed' and not n.ambiguous) or at < n.basis_at + interval '23 hours')
  order by a.recorded_at;
$$;

revoke all on function kwn_record_ack(uuid,uuid,text,timestamptz,boolean,text,bigint),
  kwn_due_acks(timestamptz,text) from public, anon, authenticated;
grant execute on function kwn_record_ack(uuid,uuid,text,timestamptz,boolean,text,bigint),
  kwn_due_acks(timestamptz,text) to service_role;
commit;
