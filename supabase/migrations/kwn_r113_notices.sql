-- Reminders and gift dates, after Astra's last January check (H08 J01-2 and J01-3, roll-113 Q01 J01-2). Apply after
-- kwe_r113_fixes.sql, together with the code that calls it. Each function is as in the file its note names, with only that change.
-- Rollback: put back kwn_note_missed from kwn_sending_fixes.sql, kwn_missed_alerted from kwn_reminder_rules.sql and
--   kwn_still_wanted from kwn_r80_emails.sql; drop kwn_renewal_wanted and kws_gift_confirmation_saved, and put that one back
--   from kws_gift_fixes.sql.
begin;

-- As in kwn_sending_fixes.sql, but a missed reminder is listed every day until support settles it (kwn_settle_missed), not only
-- until one email was accepted: that email can still bounce. The ones not told yet come first, then the ones told longest ago.
create or replace function kwn_note_missed(at timestamptz, within_days integer)
returns table (kind text, key text, renewed_at timestamptz, cancel_until date)
language plpgsql set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  insert into notice_missed (subscription_id, kind, renewed_at, noted_at, arrived_at, cancel_until)
  select r.sub, k.kind, r.renewed_at, at, n.delivered_at,
    case when (kwn_contract_made(r.sub) at time zone 'Europe/London')::date >= date '2027-01-01' then kwn_missed_right_ends(r.renewed_at) end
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
  ) k cross join lateral kwn_reminder_days(k.kind, r.renewed_at) w
    left join notice_sends n on n.kind = k.kind and n.key = kwn_renewal_key(r.sub, r.renewed_at)
  where (n.delivered_at at time zone 'Europe/London')::date between w.first_day and w.last_day is not true
  on conflict do nothing;
  return query select m.kind, kwn_renewal_key(m.subscription_id, m.renewed_at), m.renewed_at, m.cancel_until
    from notice_missed m where m.settled_at is null order by m.alerted_at nulls first, m.renewed_at, m.kind limit 200;
end $$;

-- As in kwn_reminder_rules.sql, but it keeps the last time support was told, and only while the case is open.
create or replace function kwn_missed_alerted(at timestamptz, keys text[]) returns integer
language plpgsql set search_path = public, pg_temp as $$
declare changed integer;
begin
  update notice_missed m set alerted_at = at where m.settled_at is null
    and m.kind || ' ' || kwn_renewal_key(m.subscription_id, m.renewed_at) = any(keys);
  get diagnostics changed = row_count;
  return changed;
end $$;

-- Is this renewal email still true? Its list was read earlier in the run, and the member may have cancelled since. The same
-- conditions as kwn_due_renewals and kwn_due_cooling_off, for this one membership.
create function kwn_renewal_wanted(adult uuid, what text, send_key text, at timestamptz) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select exists (select 1 from billing_subscriptions s
    where s.user_id = adult and s.id::text = split_part(send_key, ':', 1) and s.status in ('active','trialing','past_due','unpaid')
      and case when what = 'cooling_off' then (s.ended_at is null or s.ended_at > at)
          -- The renewal payment has gone back to them.
          and not exists (select 1 from billing_payments p where p.subscription_id = s.id and p.renewal and p.refunded
            and p.period_end = (select min(e) from kwn_period_edges(s.id) e
              where e > (to_timestamp(split_part(send_key, ':', 2), 'YYYYMMDD"T"HH24MISS')::timestamp at time zone 'UTC')))
        else not s.cancel_at_period_end and s.ended_at is null and s.current_period_end > at
          and (what = 'renewal_monthly') = (s.plan = 'family-month')
          and kwn_renewal_key(s.id, s.current_period_end) = send_key
          and not exists (select 1 from notice_acknowledgements a where a.subscription_id = s.id and a.resumed_at is null) end);
$$;

-- As in kwn_r80_emails.sql, with that question. kwn_yearly_recheck.sql replaces this function to add its own kind.
create or replace function kwn_still_wanted(adult uuid, what text, send_key text, at timestamptz) returns boolean
language plpgsql set search_path = public, pg_temp as $$
begin
  if what in ('checkin', 'radar') then
    -- Opted in before its period began, as the list asks (kwn_due_optin). Off and on again in between starts afresh.
    -- The lock makes an unsubscribe under way finish first.
    perform 1 from notice_choices c join users u on u.id = c.user_id
      where c.user_id = adult and u.email is not null and kwn_member_open(adult, at)
        and case what when 'checkin' then c.checkin_since else c.radar_since end <= least(at, kwn_period_start(send_key))
      for share of c;
    return found;
  elsif what in ('renewal_early', 'renewal_late', 'renewal_monthly', 'cooling_off') then
    return kwn_renewal_wanted(adult, what, send_key, at);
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

-- As in kws_gift_fixes.sql, but the buyer may say so on a later UK day than the file's. The file is one answer from our server, so
-- it may have finished arriving after midnight but not days later: its dates are then the next day's (late_release, from the app).
-- They never move earlier. The kept copy says so (late_note) when they moved.
drop function kws_gift_confirmation_saved(uuid,uuid,text,date);
create function kws_gift_confirmation_saved(buyer uuid, intent uuid, mode text, day date,
  late_release timestamptz default null, late_note text default null) returns boolean
language plpgsql set search_path = public, pg_temp as $$
#variable_conflict use_variable
declare i billing_intents; least_release timestamptz := '-infinity';
begin
  select * into strict i from billing_intents b where b.id = intent and b.user_id = buyer and b.tier = 'gift'
    and starts_with(b.session_id, 'cs_' || mode || '_') and b.paid_at is not null and b.retired_at is null for update;
  if (clock_timestamp() at time zone 'Europe/London')::date > day then
    least_release := greatest(late_release, (day + 16)::timestamp at time zone 'Europe/London');
    if not isfinite(least_release) then raise exception 'gift_unavailable'; end if;
  end if;
  update kws_gifts g set confirmed_at = c.saved_at, refund_until = greatest(c.saved_at, c.release_at, least_release),
      confirmation = c.copy || case when least_release > c.release_at then coalesce(E'\n\n' || late_note, '') else '' end
    from kws_gift_copies c where g.intent_id = intent and c.intent_id = g.intent_id and c.day = day
      and g.confirmed_at is null and not i.refunded and g.refund_requested_at is null and g.redeemed_at is null;
  if found then delete from kws_gift_copies c where c.intent_id = intent; return true; end if;
  return exists (select 1 from kws_gifts g where g.intent_id = intent and g.confirmed_at is not null);
end $$;

revoke all on function kwn_note_missed(timestamptz,integer), kwn_missed_alerted(timestamptz,text[]), kwn_renewal_wanted(uuid,text,text,timestamptz),
  kwn_still_wanted(uuid,text,text,timestamptz), kws_gift_confirmation_saved(uuid,uuid,text,date,timestamptz,text) from public, anon, authenticated;
grant execute on function kwn_note_missed(timestamptz,integer), kwn_missed_alerted(timestamptz,text[]), kwn_renewal_wanted(uuid,text,text,timestamptz),
  kwn_still_wanted(uuid,text,text,timestamptz), kws_gift_confirmation_saved(uuid,uuid,text,date,timestamptz,text) to service_role;

commit;
