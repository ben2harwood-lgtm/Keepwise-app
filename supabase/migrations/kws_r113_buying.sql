-- Buying, after Astra's last January check (H03, G01). Apply after kwe_r113_fixes.sql.
-- Rollback: put back kw005_bind_session from kws_gift_refund.sql and kwn_resume from kwe_deletion_queue.sql, then drop kws_payment_work,
--   kws_note_checkout, kws_note_dispute, kws_close_dispute, kws_checkout_checks and kws_disputes. Settle the open disputes first.
begin;

-- As in kws_gift_refund.sql, and it takes the buyer's row first, as kwa_start does. So an App Store purchase and a web payment page
-- can never both be let through at the same moment: whoever is second sees what the first one saved (kwa_hold_checkout).
create or replace function kw005_bind_session(intent uuid, provider_session text) returns void
language plpgsql set search_path = public, pg_temp as $$
begin
  if provider_session is null or provider_session !~ '^cs_(test|live)_[A-Za-z0-9_]{1,120}$' then raise exception 'invalid_session'; end if;
  perform 1 from users where id = (select user_id from billing_intents where id = intent) for update;
  update billing_intents set session_id = provider_session where id = intent and retired_at is null and erased_at is null
    and (session_id is null or session_id = provider_session);
  if not found then raise exception 'session_conflict'; end if;
end $$;

-- A payment somebody's bank is asking about, or has taken back. Stripe's own numbers and an amount only. Support closes it.
create table kws_disputes (
  dispute_id text primary key,
  payment_id text not null,
  provider_subscription text,
  amount_pence integer not null check (amount_pence > 0),
  noted_at timestamptz not null default now(),
  closed_at timestamptz,
  result text check (result in ('won','lost','warning_closed','prevented')),
  case_ref text,
  check ((closed_at is null) = (result is null))
);
create index kws_disputes_subscription on kws_disputes(provider_subscription);
alter table kws_disputes enable row level security;
revoke all on kws_disputes from public, anon, authenticated, service_role;

-- What the timer found out about a payment page nobody told us the end of. settled: nothing more to look for.
-- stuck: paid at Stripe, and we could not record it.
create table kws_checkout_checks (
  intent_id uuid primary key references billing_intents(id) on delete cascade,
  result text not null check (result in ('waiting','settled','stuck')),
  checked_at timestamptz not null default now()
);
alter table kws_checkout_checks enable row level security;
revoke all on kws_checkout_checks from public, anon, authenticated, service_role;

-- As in kwe_deletion_queue.sql, with two more reasons to leave the cancellation in place:
-- * a reminder the next payment needs can no longer arrive on its own days. None goes while renewal is off. The days are the
--   ones kwn_note_missed judges by, and the last emails of a day leave before 8pm;
-- * the bank is asking about a payment for this membership, or has taken it back.
create or replace function kwn_resume(adult uuid, sub uuid, claim_id uuid) returns boolean
language plpgsql set search_path = public, pg_temp as $$
declare s billing_subscriptions; t timestamptz := clock_timestamp();
begin
  select * into s from billing_subscriptions b where b.id = sub and b.user_id = adult for update;
  if not found then return false; end if;
  if exists (select from kwe_deletion_queue where user_id = adult) then return false; end if;
  if exists (select from notice_acknowledgements a where a.subscription_id = sub
    and a.resumed_at is null and a.completed_at is null) then return false; end if;
  if kws_disputed(s.provider_subscription) then return false; end if;
  if exists (select from unnest(case when s.plan <> 'family-month' then array['renewal_early','renewal_late']
        when kwn_monthly_reminder_needed(sub, s.current_period_end) then array['renewal_monthly'] else array[]::text[] end) k(kind)
      cross join lateral kwn_reminder_days(k.kind, s.current_period_end) w
      left join notice_sends n on n.kind = k.kind and n.key = kwn_renewal_key(sub, s.current_period_end)
      where (t at time zone 'Europe/London') >= w.last_day + time '19:00'
        and (n.delivered_at at time zone 'Europe/London')::date between w.first_day and w.last_day is not true) then
    raise exception 'reminder_missed';
  end if;
  if kwn_claim_renewal(sub, claim_id, null) is not true then return false; end if;
  update notice_acknowledgements a set resumed_at = now()
    where a.subscription_id = sub and a.user_id = adult and a.action = 'cancel' and a.resumed_at is null;
  return true;
end $$;
create function kws_disputed(subscription text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists(select 1 from kws_disputes d where d.provider_subscription = subscription and (d.result is null or d.result = 'lost'))
$$;

-- Once for each dispute. A repeated message changes nothing, also after support has closed it. False: it has ended without a loss, so
-- nothing has to be stopped at Stripe. `ended` is what Stripe itself already says about one that closed without a loss: a new one is closed
-- here too. One already open stays with support, because renewal may have been switched off for it (roll-122 J01-4).
create function kws_note_dispute(dispute text, payment text, subscription text, amount integer, ended text default null) returns boolean
language sql security definer set search_path = public, pg_temp as $$
  insert into kws_disputes(dispute_id, payment_id, provider_subscription, amount_pence, closed_at, result, case_ref)
    values (dispute, payment, subscription, amount, case when ended is not null then clock_timestamp() end, ended, case when ended is not null then 'stripe' end)
    on conflict (dispute_id) do nothing;
  select coalesce((select d.result = 'lost' from kws_disputes d where d.dispute_id = dispute), ended is null)
$$;
-- For support, by hand in Supabase, once Stripe shows how it ended. False: no open dispute has that number.
create function kws_close_dispute(dispute text, ended text, reference text) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if ended is null or ended not in ('won','lost','warning_closed','prevented') then raise exception 'dispute_result'; end if;
  if reference is null or reference !~ '^[A-Za-z0-9_-]{1,64}$' then raise exception 'case_reference'; end if;
  update kws_disputes set closed_at = clock_timestamp(), result = ended, case_ref = reference where dispute_id = dispute and closed_at is null;
  return found;
end $$;

-- For the timer: every open dispute, the payment pages to look at now, and any others that are stuck. A page is looked at an hour
-- after it was made, then every six hours, and for sixty days at most. A stuck one is tried again each hour until it is settled.
-- The one looked at longest ago comes first, so stuck ones never keep a new one out (roll-120 Q01 J01-1). One that nobody has
-- looked at for a day counts as stuck too, whatever was found before: a busy run may never have had room for it.
create function kws_payment_work(at timestamptz, mode text) returns table (kind text, id text, session text, made timestamptz, stuck boolean, due boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  with pages as materialized (
    select i.id, i.session_id, m.made, c.checked_at, coalesce(c.result = 'stuck', false) or (m.open and coalesce(c.checked_at, m.made) <= at - interval '1 day') as stuck,
      (m.open or coalesce(c.result = 'stuck', false)) and (c.checked_at is null
        or c.checked_at <= at - case when c.result = 'stuck' then interval '1 hour' else interval '6 hours' end) as due
    from billing_intents i left join kws_checkout_checks c on c.intent_id = i.id
      cross join lateral (select coalesce(i.session_at, i.created_at) as made, i.paid_at is null and not i.refunded
        and coalesce(i.session_at, i.created_at) between at - interval '60 days' and at - interval '1 hour' as open) m
    where starts_with(i.session_id, 'cs_' || mode || '_') and i.user_id is not null and i.erased_at is null
      and i.retired_at is null and i.closed_at is null and c.result is distinct from 'settled'),
  now_due as (select * from pages p where p.due order by p.checked_at nulls first, p.made, p.id limit 20),
  others as (select * from pages p where p.stuck and p.id not in (select d.id from now_due d) order by p.made, p.id limit 20)
  select 'dispute', d.dispute_id, null, d.noted_at, true, false from kws_disputes d where d.closed_at is null
  union all select 'checkout', w.id::text, w.session_id, w.made, w.stuck, true from now_due w
  union all select 'checkout', w.id::text, w.session_id, w.made, true, false from others w
$$;
-- Also for support: `settled` once a stuck one has been dealt with by hand.
create function kws_note_checkout(intent uuid, outcome text) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into kws_checkout_checks(intent_id, result, checked_at) values (intent, outcome, clock_timestamp())
    on conflict (intent_id) do update set result = excluded.result, checked_at = excluded.checked_at
$$;

revoke all on function kw005_bind_session(uuid,text), kwn_resume(uuid,uuid,uuid), kws_disputed(text), kws_note_dispute(text,text,text,integer,text),
  kws_close_dispute(text,text,text), kws_payment_work(timestamptz,text), kws_note_checkout(uuid,text) from public, anon, authenticated;
grant execute on function kw005_bind_session(uuid,text), kwn_resume(uuid,uuid,uuid), kws_disputed(text), kws_note_dispute(text,text,text,integer,text),
  kws_close_dispute(text,text,text), kws_payment_work(timestamptz,text), kws_note_checkout(uuid,text) to service_role;
commit;
