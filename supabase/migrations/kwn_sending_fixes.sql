-- Faults in sending found by the outside checks of 26 December 2026. Apply after kws_buying_fixes.sql, with the notices code
-- that passes day_cap and new_words to kwn_claim, the claim's id to kwn_finish and calls kwn_confirmation_downloaded.
-- Apply it together with kws_gift_fixes.sql, whose list decides who still gets a gift confirmation.
-- Rollback: drop notice_places and the functions created here, then apply again the blocks named "As in" below from the files they name, after dropping the changed kwn_finish
-- and kwn_due_acks. Keep notice_renewals: it is the only record of a renewal nobody paid for.
begin;

alter table notice_sends drop constraint notice_sends_kind_check;
alter table notice_sends add constraint notice_sends_kind_check
  check (kind in ('renewal_early','renewal_late','renewal_monthly','cooling_off','checkin','radar',
    'purchase_confirmation','purchase_confirmation_copy','acknowledgement','recheck','gift_confirmation','circle_drill','payment_failed'));

-- 1. Monthly reminders (DMCC Act 2024 s258). The first period is six months from the day after the contract. The reminder is
-- for the last renewal in it, and the next period starts the day after that renewal. Days are UK days, so around a clock
-- change this is not always the sixth renewal: a contract made on 8 January at 23:30 has five in its first period.
-- Returns the number of the latest renewal, up to this one, that needs a reminder. 0 when there is none yet.
create function kwn_last_reminder_renewal(contract timestamptz, renews timestamptz) returns integer
language plpgsql immutable set search_path = public, pg_temp as $$
declare
  this integer := kwn_renewal_number(contract, renews); found_at integer := 0; candidate integer; starts date; ends date;
begin
  loop
    -- Stripe keeps the contract's day and time in UTC, or the month's last day.
    starts := (((contract at time zone 'UTC') + make_interval(months => found_at)) at time zone 'UTC' at time zone 'Europe/London')::date + 1;
    ends := (starts + interval '6 months')::date;
    -- Six months from the 5th end on the 4th. From 31 August they end on the last day of February.
    if extract(day from ends) = extract(day from starts) then ends := ends - 1; end if;
    candidate := found_at + 7;
    while (((contract at time zone 'UTC') + make_interval(months => candidate)) at time zone 'UTC' at time zone 'Europe/London')::date > ends loop
      candidate := candidate - 1;
    end loop;
    exit when candidate > this;
    found_at := candidate;
  end loop;
  return found_at;
end $$;

-- As in kwn_reminder_rules.sql, with the rule above instead of every sixth renewal. A reminder that never arrived still
-- goes before the next payment.
create or replace function kwn_monthly_reminder_needed(sub uuid, renews timestamptz, late_days integer) returns boolean
language sql stable set search_path = public, pg_temp as $$
  with c as (select kwn_contract_made(sub) as made),
    n as (select kwn_renewal_number(c.made, renews) as number, kwn_last_reminder_renewal(c.made, renews) as needed from c)
  select n.needed > 0 and (n.needed = n.number or not exists (
      select 1 from notice_sends s where s.kind = 'renewal_monthly' and s.key like sub::text || ':%' and s.delivered_at is not null
        -- A day's slack: the anchor is the contract time and the window is counted in UK days.
        and s.delivered_at >= ((c.made at time zone 'UTC') + make_interval(months => n.needed, days => -late_days - 1)) at time zone 'UTC'))
  from c, n;
$$;

-- 2. Renewals, kept whether or not anyone paid. Until now a renewal was only known from the payment before it, so after an
-- unpaid month the next renewal had no notice and the later payment was matched to the wrong one. No personal data.
create table notice_renewals (
  subscription_id uuid not null references billing_subscriptions(id) on delete cascade,
  renewed_at timestamptz not null,
  primary key (subscription_id, renewed_at)
);
alter table notice_renewals enable row level security;
revoke all on notice_renewals from public, anon, authenticated;
grant select, insert on notice_renewals to service_role;

create function kwn_note_renewal() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  -- The old period was over by the time Stripe reported this one. A Plus upgrade moves the end before that, so it never counts.
  if new.current_period_end > old.current_period_end and old.current_period_end <= new.status_at then
    insert into notice_renewals (subscription_id, renewed_at) values (new.id, old.current_period_end) on conflict do nothing;
  end if;
  return new;
end $$;
create trigger kwn_note_renewal after update of current_period_end on billing_subscriptions
  for each row execute function kwn_note_renewal();

-- Every known edge between two periods. A renewal's own payment is the one for the period that starts there and ends at the next edge.
create function kwn_period_edges(sub uuid) returns setof timestamptz
language sql stable set search_path = public, pg_temp as $$
  select p.period_end from billing_payments p where p.subscription_id = sub
  union select r.renewed_at from notice_renewals r where r.subscription_id = sub
  union select s.current_period_end from billing_subscriptions s where s.id = sub;
$$;

-- As in kws_plus_upgrade.sql, but a payment after an unpaid period belongs to its own renewal.
create or replace view kwn_payment_dates with (security_invoker = true) as
  select p.*, kwn_contract_made(p.subscription_id) as contract_made,
    case when p.invoice_id = s.upgrade_invoice then p.paid_at else prev.renewed_at end as renewed_at,
    case when p.renewal and p.invoice_id is distinct from s.upgrade_invoice then kwn_dispatch('cooling_off',
      p.subscription_id::text || ':' || to_char(prev.renewed_at at time zone 'UTC', 'YYYYMMDD"T"HH24MISS'))
    else kwn_dispatch('purchase_confirmation', p.invoice_id) end as dispatched_at,
    case when s.upgrade_invoice is not null and (p.invoice_id = s.upgrade_invoice or p.period_end > family.period_end)
      then 'plus-year' else s.checkout_plan end as payment_plan
  from billing_payments p join billing_subscriptions s on s.id = p.subscription_id
  left join billing_payments family on family.invoice_id = s.family_invoice
  left join lateral (select max(e) as renewed_at from kwn_period_edges(p.subscription_id) e where e < p.period_end) prev on p.renewal;

-- As in kwn_confirmation.sql, with the same change.
create or replace function kwn_payment_notice_time() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare renewed timestamptz;
begin
  if new.renewal and new.cancel_info_at is null then
    select max(e) into renewed from kwn_period_edges(new.subscription_id) e where e < new.period_end;
    if renewed is not null then
      select min(n.delivered_at) into new.cancel_info_at from notice_sends n where n.kind = 'cooling_off' and n.delivered_at is not null
        and n.key = new.subscription_id::text || ':' || to_char(renewed at time zone 'UTC', 'YYYYMMDD"T"HH24MISS');
    end if;
  end if;
  return new;
end $$;

-- As in kwn_cancellation_dates.sql, with the same change.
create or replace function kwn_delivery_event(provider text, event text, at timestamptz) returns boolean
language plpgsql set search_path = public, pg_temp as $$
declare send uuid; what text; send_key text;
begin
  if event not in ('sent', 'delivered', 'bounced') then raise exception 'event'; end if;
  -- One at a time with recording this email's receipt (kwn_finish, below), so no event waits unread.
  perform pg_advisory_xact_lock(hashtextextended('kwn:' || provider, 0));
  select d.send_id, n.kind, n.key into send, what, send_key from notice_deliveries d join notice_sends n on n.id = d.send_id
    where d.provider_id = provider;
  if not found then
    -- Not recorded yet (or not ours): keep it for kwn_finish, for a week.
    delete from notice_events_waiting where received_at < now() - interval '7 days';
    insert into notice_events_waiting (provider_id, event, at) values (provider, event, at) on conflict do nothing;
    return false;
  end if;
  if event = 'sent' then
    update notice_deliveries set dispatched_at = coalesce(dispatched_at, at) where provider_id = provider;
  elsif event = 'delivered' then
    update notice_deliveries set delivered_at = coalesce(delivered_at, at) where provider_id = provider;
    update notice_sends set delivered_at = least(coalesce(delivered_at, at), at) where id = send;
    if what = 'purchase_confirmation' then
      update billing_payments set cancel_info_at = coalesce(cancel_info_at, at) where invoice_id = send_key;
    elsif what = 'cooling_off' then
      -- Key is "<subscription>:<renewal date>": the renewal payment for the period starting then, if taken yet
      -- (one taken later picks the time up from kwn_payment_notice_time).
      update billing_payments p set cancel_info_at = coalesce(p.cancel_info_at, at)
      where p.subscription_id::text = split_part(send_key, ':', 1) and p.renewal and not p.refunded
        and p.period_end = (select min(e) from kwn_period_edges(p.subscription_id) e
          where e > (to_timestamp(split_part(send_key, ':', 2), 'YYYYMMDD"T"HH24MISS')::timestamp at time zone 'UTC'));
    end if;
  else
    update notice_deliveries set bounced_at = coalesce(bounced_at, at) where provider_id = provider;
    update notice_sends set state = 'failed', sent_at = null, ambiguous = false
      where id = send and state = 'sent' and delivered_at is null and provider_id = provider;
  end if;
  return true;
end $$;

-- As in kws_renewal_grace.sql, with three changes. It lists renewals nobody paid for, it takes only the renewal's own payment,
-- and it includes a membership Stripe calls unpaid: the notice is owed because the contract renewed (s265(3), s266(1)),
-- whether or not the money was taken.
create or replace function kwn_due_cooling_off(at timestamptz, within_days integer)
returns table (user_id uuid, email text, subscription_id uuid, plan text, renewed_at timestamptz, period_end timestamptz,
  invoice_id text, amount_pence integer, paid_at timestamptz, key text, contract_made timestamptz, cancel_info_at timestamptz,
  dispatched_at timestamptz, info_duty_met boolean)
language sql stable set search_path = public, pg_temp as $$
  with renewals as (
    select s.id as sub, prev.period_end as renewed_at
    -- Any earlier period, refunded or not: a refund ends the membership (Team 2), so one still live has renewed.
    from billing_subscriptions s join billing_payments prev on prev.subscription_id = s.id
    where prev.period_end <= at and prev.period_end > at - make_interval(days => within_days)
      and s.current_period_end > prev.period_end
      and (s.upgrade_invoice is null or prev.invoice_id <> s.family_invoice)
      -- Only while the membership is still live: once it has ended (cancelled in its 14 days, refunded and
      -- ended, or never collected) there is nothing left to cancel, and the notice would mislead.
      and s.status in ('active','trialing','past_due','unpaid') and (s.ended_at is null or s.ended_at > at)
    union
    -- And any renewal whose period before was never paid.
    select s.id, w.renewed_at from billing_subscriptions s join notice_renewals w on w.subscription_id = s.id
    where w.renewed_at <= at and w.renewed_at > at - make_interval(days => within_days) and s.current_period_end > w.renewed_at
      and s.status in ('active','trialing','past_due','unpaid') and (s.ended_at is null or s.ended_at > at)
  )
  select s.user_id, u.email, s.id,
    case when m.ends <= family.period_end then s.checkout_plan else s.plan end, r.renewed_at,
    m.ends, np.invoice_id, np.amount_pence, np.paid_at,
    s.id::text || ':' || to_char(r.renewed_at at time zone 'UTC', 'YYYYMMDD"T"HH24MISS'),
    kwn_contract_made(s.id), np.cancel_info_at,
    kwn_dispatch('cooling_off', s.id::text || ':' || to_char(r.renewed_at at time zone 'UTC', 'YYYYMMDD"T"HH24MISS')), np.info_duty_met
  from renewals r join billing_subscriptions s on s.id = r.sub join users u on u.id = s.user_id
    left join billing_payments family on family.invoice_id = s.family_invoice
    cross join lateral (select min(e) as ends from kwn_period_edges(s.id) e where e > r.renewed_at) m
    -- The payment for exactly the period that starts at the renewal, once it is taken.
    left join billing_payments np on np.subscription_id = s.id and np.renewal and np.period_end = m.ends
  -- A renewal payment already refunded means the member has cancelled it: no notice, rather than one that
  -- reads as if the payment were still being collected.
  where u.email is not null and np.refunded is not true
    and kwn_renewal_note_ready(s.status, np.invoice_id, r.renewed_at, at)
    and not kwn_notice_done('cooling_off', s.id::text || ':' || to_char(r.renewed_at at time zone 'UTC', 'YYYYMMDD"T"HH24MISS'), at)
  order by r.renewed_at;
$$;

-- As in kwn_reminder_rules.sql, with the same two rules.
create or replace function kwn_note_missed(at timestamptz, within_days integer)
returns table (kind text, key text, renewed_at timestamptz)
language plpgsql set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  insert into notice_missed (subscription_id, kind, renewed_at, noted_at)
  select r.sub, k.kind, r.renewed_at, at
  from (
    -- The same renewals the cooling-off notice covers, ended since or not: the reminder was owed beforehand.
    -- Judge each one by the plan it was on. Renewals before an upgrade to Plus belong to the original plan.
    select distinct s.id as sub, prev.period_end as renewed_at,
      case when prev.period_end <= family.period_end then s.checkout_plan else s.plan end as plan
    from billing_subscriptions s join (select q.subscription_id, q.period_end, q.invoice_id from billing_payments q
        union all select w.subscription_id, w.renewed_at, null from notice_renewals w) prev on prev.subscription_id = s.id
      left join billing_payments family on family.invoice_id = s.family_invoice
    where prev.period_end <= at and prev.period_end > at - make_interval(days => within_days)
      and s.current_period_end > prev.period_end
      and (s.upgrade_invoice is null or prev.invoice_id is distinct from s.family_invoice)
      and (s.ended_at is null or s.ended_at > prev.period_end)
  ) r cross join lateral (
    select unnest(case
      when r.plan <> 'family-month' then array['renewal_early','renewal_late']
      when kwn_last_reminder_renewal(kwn_contract_made(r.sub), r.renewed_at) = kwn_renewal_number(kwn_contract_made(r.sub), r.renewed_at) then array['renewal_monthly']
      else array[]::text[] end) as kind
  ) k
  where not exists (select 1 from notice_sends n where n.kind = k.kind and n.key = kwn_renewal_key(r.sub, r.renewed_at)
    and n.delivered_at < r.renewed_at)
  on conflict do nothing;
  return query select m.kind, kwn_renewal_key(m.subscription_id, m.renewed_at), m.renewed_at
    from notice_missed m where m.alerted_at is null order by m.renewed_at, m.kind limit 200;
end $$;

-- Names one claim of a send. A new one each time the send is taken.
alter table notice_sends add column claim uuid not null default gen_random_uuid();

-- 3. Sending. Every kind of email is either one the law requires or an optional one. A kind missing from this list is
-- optional, so a new one can never spend the places or the retries kept for the required ones.
-- Required ones are never given up on: no try cap, and an unknown outcome past the provider's window is retried under a new
-- key (a second copy does no harm, a missing one does).
create function kwn_required(what text) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select what in ('purchase_confirmation','gift_confirmation','acknowledgement','renewal_early','renewal_late','renewal_monthly','cooling_off');
$$;

-- Is this email still wanted? Asked as the send is taken, because things may have changed since the list was read.
-- kwn_yearly_recheck.sql replaces this function to add its own kind.
create function kwn_still_wanted(adult uuid, what text, send_key text, at timestamptz) returns boolean
language plpgsql set search_path = public, pg_temp as $$
begin
  if what in ('checkin', 'radar') then
    -- The lock makes an unsubscribe under way finish first.
    perform 1 from notice_choices c join users u on u.id = c.user_id
      where c.user_id = adult and u.email is not null and kwn_member_open(adult, at)
        and case what when 'checkin' then c.checkin_since else c.radar_since end <= at
      for share of c;
    return found;
  elsif what = 'payment_failed' then
    -- The payment may have gone through, or the member may have cancelled.
    return exists (select 1 from kwn_due_payment_failed(at) d where d.user_id = adult and d.key = send_key);
  elsif what = 'gift_confirmation' then
    -- A gift cancelled in between is not told to wait for its code. kws_refund_gift locks the adult first, as kwn_claim
    -- does, so the two never cross. The list decides who gets one, in one place (kws_gift_fixes.sql).
    return exists (select 1 from billing_intents i cross join lateral kwn_due_gift_confirmations(at, split_part(i.session_id, '_', 2)) d
      where i.id::text = send_key and i.user_id = adult and d.key = send_key);
  end if;
  return kwn_required(what);
end $$;

-- Whether a send that has been tried before may be taken again now.
create function kwn_can_claim(n notice_sends, at timestamptz, lease_minutes integer, window_hours integer) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select n.delivered_at is null and (kwn_required(n.kind) or n.attempts < 5)
    and ((n.state in ('failed','unknown')
          and n.claimed_at <= at - least(make_interval(mins => 5 * power(2, least(n.attempts, 10) - 1)::integer), interval '6 hours'))
      or (n.state = 'claimed' and n.claimed_at < at - make_interval(mins => lease_minutes))
      -- A required notice the provider accepted but never delivered (no delivery event in 24 hours).
      or (kwn_required(n.kind) and n.state = 'sent' and n.sent_at <= at - interval '24 hours'))
    and (kwn_required(n.kind) or (n.state = 'failed' and not n.ambiguous) or at < n.first_claimed_at + make_interval(hours => window_hours));
$$;

-- As in kwn_confirmation.sql, with the rules above, and a dated notice tried again on the same UK day now keeps its words and
-- key, so an email that did go is never sent twice.
create or replace function kwn_claim(adult uuid, what text, send_key text, at timestamptz, lease_minutes integer, window_hours integer)
returns table (id uuid, attempt integer, basis_at timestamptz)
language plpgsql set search_path = public, pg_temp as $$
declare claimed uuid; tries integer; basis timestamptz;
  -- Notices whose words count a deadline from the UK day they are sent. On a later day those words would be wrong.
  dated boolean := what in ('purchase_confirmation', 'cooling_off');
begin
  -- The adult first, as every deletion does, so the two can't deadlock.
  perform 1 from users u where u.id = adult for key share;
  if not kwn_still_wanted(adult, what, send_key, at) then return; end if;
  insert into notice_sends (user_id, kind, key, state, claimed_at, first_claimed_at, basis_at)
    values (adult, what, send_key, 'claimed', at, at, at)
  on conflict (kind, key) do nothing returning notice_sends.id, notice_sends.attempts, notice_sends.basis_at into claimed, tries, basis;
  if claimed is null then
    update notice_sends n set state = 'claimed', attempts = least(n.attempts + 1, 1000), claim = gen_random_uuid(), claimed_at = at, sent_at = null,
      ambiguous = n.ambiguous or n.state <> 'failed',
      -- Keep the words while an earlier try may have gone and the provider still knows its key; otherwise start afresh.
      -- Confirmations and renewal notices also start afresh on a new UK day (dated, above).
      -- The window is the current key's, so it runs from the current basis, not the first try.
      basis_at = case when (n.state = 'failed' and not n.ambiguous)
          or (dated and kwn_days_before(at, coalesce(n.basis_at, n.first_claimed_at)) <> 0)
          or at >= coalesce(n.basis_at, n.first_claimed_at) + make_interval(hours => window_hours)
        then at else coalesce(n.basis_at, n.first_claimed_at) end
    where n.kind = what and n.key = send_key and n.user_id = adult and kwn_can_claim(n, at, lease_minutes, window_hours)
    returning n.id, n.attempts, n.basis_at into claimed, tries, basis;
  end if;
  if claimed is not null then id := claimed; attempt := tries; basis_at := basis; return next; end if;
end $$;

-- Of these, the ones that can't be taken yet (tried a moment ago, being sent, or an optional one given up on). Asked once at the
-- start of a run, so a queue of them never uses up the run's requests.
create function kwn_not_ready(kinds text[], keys text[], at timestamptz, lease_minutes integer, window_hours integer) returns table (kind text, key text)
language sql stable set search_path = public, pg_temp as $$
  select n.kind, n.key from unnest(kinds, keys) k(kind, key) join notice_sends n on n.kind = k.kind and n.key = k.key
  where not kwn_can_claim(n, at, lease_minutes, window_hours);
$$;

-- A fingerprint of the exact email the current key was used for, never its words. A retry with other words needs a new key.
-- Null on a send from before this file: nobody knows its words, so its next try always gets a new key.
alter table notice_sends add column words text check (words ~ '^[0-9a-f]{64}$');

-- The day's places at the provider (UTC days, as Resend counts). One row for each request it may have accepted, named as the
-- request is: the send and its basis. The same request tried again keeps its place. New words are a new request and take
-- another, while the first keeps its own, because it may have gone too. No personal data. Kept for two days.
create table notice_places (
  request text not null check (length(request) between 1 and 200),
  day date not null,
  -- An earlier try of this request may have been accepted, so a refusal now doesn't give the place back.
  reused boolean not null default false,
  primary key (request, day)
);
alter table notice_places enable row level security;
revoke all on notice_places from public, anon, authenticated;
grant select, insert, update, delete on notice_places to service_role;

create function kwn_request(send uuid, basis timestamptz) returns text
language sql immutable set search_path = public, pg_temp as $$ select send::text || ':' || round(extract(epoch from basis) * 1000)::bigint::text; $$;

-- Today's emails from before this file keep their places.
insert into notice_places (request, day)
  select 'accepted:' || d.provider_id, (now() at time zone 'UTC')::date from (select provider_id, accepted_at from notice_deliveries
      union select provider_id, accepted_at from notice_late_receipts) d
    where (d.accepted_at at time zone 'UTC')::date = (now() at time zone 'UTC')::date
  union select kwn_request(n.id, coalesce(n.basis_at, n.claimed_at)), (now() at time zone 'UTC')::date from notice_sends n
    where n.state in ('claimed','unknown') and n.kind <> 'purchase_confirmation_copy' and (n.claimed_at at time zone 'UTC')::date = (now() at time zone 'UTC')::date;

-- The same claim within the day's sending limit, taken as one step so two runs can't spend the same place. day_cap null means
-- no limit. new_words is the email written for now. words is the one the key belongs to. placed is true when this claim took
-- a new place, which comes back if the provider refuses the email.
create function kwn_claim(adult uuid, what text, send_key text, at timestamptz, lease_minutes integer, window_hours integer, day_cap integer, new_words text)
returns table (id uuid, claim uuid, basis_at timestamptz, capped boolean, words text, placed boolean)
language plpgsql set search_path = public, pg_temp as $$
#variable_conflict use_column
declare today date := (at at time zone 'UTC')::date; c record; ours text; held boolean;
begin
  perform pg_advisory_xact_lock(hashtext('kwn_day_cap'));
  begin
    select k.id, k.basis_at into c from kwn_claim(adult, what, send_key, at, lease_minutes, window_hours) k;
    if not found then return; end if;
    ours := kwn_request(c.id, c.basis_at);
    update notice_places p set reused = true where p.request = ours and p.day = today;
    held := found;
    if not held and (select count(*) from notice_places p where p.day = today) >= day_cap then
      raise exception 'day_full' using errcode = 'KW001';
    end if;
    -- Yesterday's try of the same request may have been accepted. Today's can be too, so it takes a place today.
    if not held then insert into notice_places (request, day) values (ours, today); end if;
  exception when sqlstate 'KW001' then
    -- The claim above is undone with it.
    return query select null::uuid, null::uuid, null::timestamptz, true, null::text, false; return;
  end;
  -- A new basis is a new key, so it takes the new words.
  return query update notice_sends n set words = case when c.basis_at = at then new_words else n.words end
    where n.id = c.id returning n.id, n.claim, c.basis_at, false, n.words, not held;
end $$;

-- The facts have changed since the words this key was used for. The claim starts again with the new words and a new key, in a
-- place of its own. 'moved', 'capped' when the day is full, or 'lost' when another run has the send.
create function kwn_reword(send uuid, claimed uuid, at timestamptz, day_cap integer, new_words text) returns text
language plpgsql set search_path = public, pg_temp as $$
declare today date := (at at time zone 'UTC')::date;
begin
  perform pg_advisory_xact_lock(hashtext('kwn_day_cap'));
  perform 1 from notice_sends n where n.id = send and n.state = 'claimed' and n.claim = claimed for update;
  if not found then return 'lost'; end if;
  if (select count(*) from notice_places p where p.day = today) >= day_cap then return 'capped'; end if;
  insert into notice_places (request, day) values (kwn_request(send, at), today) on conflict do nothing;
  update notice_sends n set basis_at = at, words = new_words where n.id = send;
  return 'moved';
end $$;

-- A place for an email to our own support inbox, out of the few kept above the members' limit. False when today's have gone.
create function kwn_support_place(request text, at timestamptz, most integer) returns boolean
language plpgsql set search_path = public, pg_temp as $$
declare today date := (at at time zone 'UTC')::date;
begin
  perform pg_advisory_xact_lock(hashtext('kwn_day_cap'));
  if exists (select 1 from notice_places p where p.request = 'support:' || kwn_support_place.request and p.day = today) then return true; end if;
  if (select count(*) from notice_places p where p.day = today and p.request like 'support:%') >= most then return false; end if;
  insert into notice_places (request, day) values ('support:' || request, today);
  return true;
end $$;

-- Once the day looks full: the sends that already hold a place and are ready to be tried again, oldest first.
create function kwn_retry_keys(at timestamptz, lease_minutes integer, window_hours integer) returns table (kind text, key text)
language sql stable set search_path = public, pg_temp as $$
  select n.kind, n.key from notice_places p join notice_sends n on n.id::text = split_part(p.request, ':', 1)
    and p.request = kwn_request(n.id, coalesce(n.basis_at, n.first_claimed_at))
  where p.day = (at at time zone 'UTC')::date and kwn_can_claim(n, at, lease_minutes, window_hours)
  order by n.claimed_at limit 200;
$$;

-- As in kwn_late_receipts.sql, but the claim is named by its own id, never by its time or the number of tries (both can repeat).
-- Every caller must give it. `claimed` is the id kwn_claim answered with.
drop function kwn_finish(uuid,text,text,timestamptz,timestamptz);
create function kwn_finish(send uuid, outcome text, provider text, at timestamptz, claimed uuid) returns boolean
language plpgsql set search_path = public, pg_temp as $$
declare basis timestamptz; taken_at timestamptz; waiting record;
begin
  if outcome not in ('sent','failed','unknown') then raise exception 'outcome'; end if;
  -- One at a time with this email's delivery events (kwn_delivery_event, above).
  perform pg_advisory_xact_lock(hashtextextended('kwn:' || provider, 0));
  update notice_sends set state = outcome,
    sent_at = case when outcome = 'sent' then at end, provider_id = case when outcome = 'sent' then provider end,
    ambiguous = ambiguous or outcome = 'unknown'
  where id = send and state = 'claimed' and claim = claimed returning coalesce(basis_at, first_claimed_at, at), claimed_at into basis, taken_at;
  if not found then
    -- This claim's own receipt told twice, because the first answer was lost: it is recorded.
    if outcome = 'sent' and exists (select 1 from notice_sends n where n.id = send and n.state = 'sent' and n.claim = claimed
        and n.provider_id = provider) then return true; end if;
    -- The newer try may have had the same receipt: the provider answers a repeated key with the first email's id.
    if outcome = 'sent' then
      insert into notice_late_receipts (provider_id, send_id, accepted_at) select provider, n.id, at from notice_sends n
        where n.id = send and not exists (select 1 from notice_deliveries d where d.provider_id = provider)
        on conflict (provider_id) do nothing;
    end if;
    return false;
  end if;
  -- Refused, and no earlier try of the same request can have gone: its place is free again.
  if outcome = 'failed' then
    delete from notice_places p where p.request = kwn_request(send, basis) and p.day = (taken_at at time zone 'UTC')::date and not p.reused;
  end if;
  -- Accepted by the provider only: delivery (and with it cancel_info_at) comes from kwn_delivery_event.
  if outcome = 'sent' then
    insert into notice_deliveries (provider_id, send_id, accepted_at, basis_at) values (provider, send, at, basis) on conflict (provider_id) do nothing;
    delete from notice_late_receipts where provider_id = provider;
    -- Events that arrived first: delivered before bounced, as the provider sends them. Only the rows taken here are dropped.
    for waiting in with taken as (delete from notice_events_waiting w where w.provider_id = provider returning w.event, w.at)
        select t.event, t.at from taken t order by (t.event = 'bounced') loop
      perform kwn_delivery_event(provider, waiting.event, waiting.at);
    end loop;
  end if;
  return true;
end $$;

-- The provider's own event names the request it belongs to, so an accepted email is recorded even when the run that sent it
-- could not write to the ledger, or never heard back. Harmless when it is already recorded.
create function kwn_accepted(send uuid, basis_ms bigint, provider text, at timestamptz) returns boolean
language plpgsql set search_path = public, pg_temp as $$
declare holder uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('kwn:' || provider, 0));
  if exists (select 1 from notice_deliveries d where d.provider_id = provider) then return true; end if;
  update notice_sends n set state = 'claimed' where n.id = send and n.state <> 'sent'
    and kwn_request(n.id, coalesce(n.basis_at, n.first_claimed_at)) = send::text || ':' || basis_ms::text returning n.claim into holder;
  -- A newer request has replaced this one: kept as a late receipt, as from a slow run.
  return kwn_finish(send, 'sent', provider, at, coalesce(holder, gen_random_uuid()));
end $$;

-- As in kwn_late_receipts.sql, and it clears old places too.
create or replace function kwn_late_receipts(at timestamptz) returns table (kind text, key text, provider_id text, accepted_at timestamptz)
language plpgsql set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  delete from notice_places p where p.day < (at at time zone 'UTC')::date - 1;
  delete from notice_late_receipts r where r.accepted_at <= at - interval '30 days';
  return query select n.kind, n.key, r.provider_id, r.accepted_at from notice_late_receipts r join notice_sends n on n.id = r.send_id
    where n.delivered_at is null order by r.accepted_at limit 200;
end $$;

-- 4. The refund record now gives the day the membership ended (s261(3)(a)) and knows an upgrade from its own invoice, not its
-- price. As in kwn_cancellation.sql, with the facts for that added, and when and how the member told us, which sets the
-- record's own deadline. One the provider accepted but never delivered is due again after 24 hours, like other required
-- notices. A cancelled gift's record is listed only for the kind of payment this site takes. Without a mode, only real ones.
drop function kwn_due_acks(timestamptz,text);
create function kwn_due_acks(at timestamptz, only_key text, mode text default 'live')
returns table (key text, user_id uuid, email text, action text, ends_at timestamptz, past_due boolean, amount_pence integer,
  ended_on timestamptz, upgrade boolean, family_end timestamptz, family_kept boolean, later_payments boolean,
  notified_at timestamptz, channel text)
language sql stable set search_path = public, pg_temp as $$
  select a.key, a.user_id, u.email, a.action, a.ends_at, a.past_due, a.amount_pence,
    -- A refund ends the contract on the day it was asked for, unless it had already ended.
    least(s.ended_at, a.ends_at),
    coalesce(p.invoice_id = s.upgrade_invoice, false),
    -- Once Family carries on, its own cutoff. That moves earlier if the Family payment goes back too.
    case when p.refunded and s.plan = s.family_plan and s.ended_at > p.refunded_at then s.ended_at else family.period_end end,
    -- Null until the refund of a Plus upgrade is confirmed. Only then is it settled whether Family carries on.
    case when p.invoice_id = s.upgrade_invoice and p.refunded then coalesce(s.plan = s.family_plan and s.ended_at > p.refunded_at, false) end,
    coalesce(p.invoice_id is distinct from s.upgrade_invoice and exists (select 1 from billing_payments q
      where q.subscription_id = s.id and q.invoice_id <> p.invoice_id and q.paid_at >= p.paid_at), false),
    coalesce(a.notified_at, a.recorded_at), coalesce(a.channel, 'account')
  from notice_acknowledgements a join users u on u.id = a.user_id
  left join billing_subscriptions s on s.id = a.subscription_id and a.action = 'refund'
  left join billing_payments p on p.invoice_id = a.invoice_id
  left join billing_payments family on family.invoice_id = s.family_invoice
  where (only_key is null or a.key = only_key) and u.email is not null
    and not kwn_notice_done('acknowledgement', a.key, at)
    and (a.key not like 'gift:%' or exists (select 1 from billing_intents i
      where a.key = 'gift:' || i.id::text and starts_with(i.session_id, 'cs_' || mode || '_')))
    -- Give the initial provider attempt a chance to confirm the live renewal date.
    and (only_key is not null or a.action <> 'cancel' or a.channel is distinct from 'account'
      or a.completed_at is not null or a.recorded_at <= at - interval '1 minute')
  order by a.recorded_at;
$$;

-- 5. A declined renewal gets its own email about paying, because the notice of the 14 days must be separate (s266(3)(b)).
create function kwn_due_payment_failed(at timestamptz)
returns table (user_id uuid, email text, plan text, renewed_at timestamptz, key text)
language sql stable set search_path = public, pg_temp as $$
  select s.user_id, u.email, s.plan, r.renewed_at, kwn_renewal_key(s.id, r.renewed_at)
  from billing_subscriptions s join users u on u.id = s.user_id
    cross join lateral (select max(e) as renewed_at from kwn_period_edges(s.id) e where e < s.current_period_end) r
  where s.status = 'past_due' and s.ended_at is null and u.email is not null
    and r.renewed_at <= at and r.renewed_at > at - interval '14 days'
    and not exists (select 1 from billing_payments p where p.subscription_id = s.id and p.period_end > r.renewed_at)
    and not exists (select 1 from notice_acknowledgements a where a.subscription_id = s.id and a.action <> 'cancel' and a.resumed_at is null)
    and not kwn_notice_done('payment_failed', kwn_renewal_key(s.id, r.renewed_at), at)
  order by r.renewed_at;
$$;

-- 6. A download proves only that we started sending the file. The first step records that; the buyer then says it arrived.
create function kwn_confirmation_downloaded(adult uuid, invoice text, at timestamptz) returns boolean
language plpgsql set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from billing_payments p join billing_subscriptions s on s.id = p.subscription_id
      where p.invoice_id = invoice and not p.renewal and s.user_id = adult) then return false; end if;
  insert into notice_sends (user_id, kind, key, state, attempts, claimed_at, first_claimed_at)
    values (adult, 'purchase_confirmation_copy', invoice, 'claimed', 1, at, at)
  on conflict (kind, key) do nothing;
  return true;
end $$;

-- As in kwn_confirmation.sql, but only after that download. Repeating it keeps the first time.
create or replace function kwn_confirmation_saved(adult uuid, invoice text, at timestamptz) returns boolean
language plpgsql set search_path = public, pg_temp as $$
begin
  update notice_sends n set state = 'sent', sent_at = at, provider_id = 'on_screen'
    where n.kind = 'purchase_confirmation_copy' and n.key = invoice and n.user_id = adult and n.state = 'claimed';
  if not found and not exists (select 1 from notice_sends n where n.kind = 'purchase_confirmation_copy' and n.key = invoice
      and n.user_id = adult and n.state = 'sent') then return false; end if;
  update billing_payments set cancel_info_at = coalesce(cancel_info_at, at) where invoice_id = invoice;
  return true;
end $$;

revoke all on function kwn_note_renewal(), kwn_last_reminder_renewal(timestamptz,timestamptz), kwn_period_edges(uuid),
  kwn_required(text), kwn_still_wanted(uuid,text,text,timestamptz), kwn_can_claim(notice_sends,timestamptz,integer,integer),
  kwn_not_ready(text[],text[],timestamptz,integer,integer), kwn_request(uuid,timestamptz), kwn_support_place(text,timestamptz,integer),
  kwn_accepted(uuid,bigint,text,timestamptz), kwn_late_receipts(timestamptz),
  kwn_claim(uuid,text,text,timestamptz,integer,integer,integer,text), kwn_reword(uuid,uuid,timestamptz,integer,text), kwn_retry_keys(timestamptz,integer,integer), kwn_finish(uuid,text,text,timestamptz,uuid),
  kwn_due_acks(timestamptz,text,text), kwn_due_payment_failed(timestamptz), kwn_confirmation_downloaded(uuid,text,timestamptz)
  from public, anon, authenticated;
grant execute on function kwn_last_reminder_renewal(timestamptz,timestamptz), kwn_period_edges(uuid),
  kwn_required(text), kwn_still_wanted(uuid,text,text,timestamptz), kwn_can_claim(notice_sends,timestamptz,integer,integer),
  kwn_not_ready(text[],text[],timestamptz,integer,integer), kwn_request(uuid,timestamptz), kwn_support_place(text,timestamptz,integer),
  kwn_accepted(uuid,bigint,text,timestamptz), kwn_late_receipts(timestamptz),
  kwn_claim(uuid,text,text,timestamptz,integer,integer,integer,text), kwn_reword(uuid,uuid,timestamptz,integer,text), kwn_retry_keys(timestamptz,integer,integer), kwn_finish(uuid,text,text,timestamptz,uuid),
  kwn_due_acks(timestamptz,text,text), kwn_due_payment_failed(timestamptz), kwn_confirmation_downloaded(uuid,text,timestamptz)
  to service_role;

commit;
