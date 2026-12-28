-- Use the deployment functions and a real confirmation, without a provider or a network connection.
do $$
declare subject uuid; adult uuid; i billing_intents; s billing_subscriptions; family text; plus text;
  starts timestamptz; stops timestamptz; changed timestamptz; refunded timestamptz;
  paid jsonb; refund jsonb; cancel jsonb; ends timestamptz; restore boolean; wording text;
  prepared jsonb; duplicate jsonb; attempt text; unrelated bigint;
  cancel_key text; claim uuid;
begin
  foreach restore in array array[true,false] loop
    subject := gen_random_uuid();
    family := 'in_' || replace(subject::text, '-', '');
    plus := family || 'plus';
    starts := now() - (case when restore then interval '5 days' else interval '30 days' end);
    stops := starts + interval '365 days';
    changed := date_trunc('second', now()) - interval '2 seconds';
    refunded := changed + interval '10 seconds';
    insert into users(email, auth_subject) values (subject::text || '@example.test', subject) returning id into adult;
    i := kws_create_intent(subject, 'family-year', 'price_family', 9900, repeat('a',64));
    perform kw005_bind_session(i.id, 'cs_test_' || family);
    s := kws_bind_subscription(i.id, 'sub_' || substr(family, 4), i.plan, starts, stops, starts, starts, 'active');
    paid := jsonb_build_object('version',1,'id','evt_' || family,'kind','invoice_paid','subscription',s.provider_subscription,
      'invoice',family,'paymentId','pi_' || family,'amountPence',9900,'currency','GBP','renewal',false,
      'paidAt',starts,'occurredAt',starts,'periodEnd',stops);
    perform kws_apply_event(paid, repeat('a',64));
    insert into kws_start_requests(intent_id, requested_at, wording) values (i.id, starts - interval '1 minute',
      case when kwn_start_wording_fits('2026-12-11.2', starts) then '2026-12-11.2' else '2027-01-01.1' end);
    perform kwn_confirmation_downloaded(adult, family, starts);
    perform kwn_confirmation_saved(adult, family, starts);
    wording := case when kwn_start_wording_fits('2026-12-11.2', now()) then '2026-12-11.2' else '2027-01-01.1' end;
    set local role service_role;
    update billing_subscriptions set status = 'past_due' where id = s.id;
    begin
      perform kws_prepare_upgrade(s.id, family, (now() at time zone 'Europe/London')::date, 11000, 'price_plus', wording);
      raise exception 'accepted past_due';
    exception when raise_exception then
      if sqlerrm <> 'upgrade_unavailable' then raise; end if;
    end;
    -- A paid first year aligned to 365 UK days can still be trialing at collection.
    update billing_subscriptions set status = 'trialing' where id = s.id;
    -- The request is accepted before Stripe or the subscription flag has changed.
    select a.key into strict cancel_key from kwn_request_cancellation(adult, s.id, 'cancel', 'account', now(), null, null, true) a;
    begin
      perform kws_prepare_upgrade(s.id, family, (now() at time zone 'Europe/London')::date, 11000, 'price_plus', wording);
      raise exception 'accepted upgrade during pending cancellation';
    exception when raise_exception then
      if sqlerrm <> 'upgrade_unavailable' then raise; end if;
    end;
    claim := gen_random_uuid();
    if kwn_complete_cancellation(cancel_key, stops, false) is not true then raise exception 'cancellation failed'; end if;
    if kwn_resume(adult, s.id, claim) is not true then raise exception 'resume failed'; end if;
    if kwn_release_renewal(s.id, claim) is not true then raise exception 'release failed'; end if;
    prepared := kws_prepare_upgrade(s.id, family, (now() at time zone 'Europe/London')::date, 11000, 'price_plus', wording);
    if not exists(select 1 from billing_subscriptions where id = s.id and family_invoice = family
      and upgrade_request_id::text = prepared->>'attempt' and prepared->'retry' = 'false'::jsonb
      and plan = 'family-year' and upgrade_invoice is null and status = 'trialing') then
      raise exception 'wrong alignment trial preparation';
    end if;
    update billing_subscriptions set status = 'active' where id = s.id;
    if not restore then
      -- An unpaid attempt can be replaced after expiry, including a failed collection.
      reset role;
      update kws_start_requests set requested_at = now() - interval '31 minutes' where id::text = prepared->>'attempt';
      set local role service_role;
      duplicate := kws_prepare_upgrade(s.id, family, (now() at time zone 'Europe/London')::date, 11000, 'price_plus', wording);
      if duplicate->>'attempt' is not distinct from prepared->>'attempt' or duplicate->'retry' is distinct from 'true'::jsonb then
        raise exception 'expired attempt not replaced';
      end if;
      prepared := duplicate;
    end if;
    attempt := prepared->>'attempt';
    -- Fix the preparation time within Stripe's invoice second, then add a later, unrelated tick.
    reset role;
    update kws_start_requests set requested_at = changed + interval '250 milliseconds'
      where id = (select upgrade_request_id from billing_subscriptions where id = s.id) and intent_id = i.id;
    if not found then raise exception 'upgrade request not saved'; end if;
    -- Make the last tick before the whole-second payment visibly different from the upgrade.
    insert into kws_start_requests(intent_id, requested_at, wording) values (i.id, changed - interval '1 second', '2026-12-13.1');
    insert into kws_start_requests(intent_id, requested_at, wording) values (i.id, changed + interval '500 milliseconds', wording)
      returning id into unrelated;
    set local role service_role;
    -- The second preparation lands after invoice creation, before its webhook.
    duplicate := kws_prepare_upgrade(s.id, family, (now() at time zone 'Europe/London')::date, 11000, 'price_plus', wording);
    if duplicate is distinct from prepared or exists(select 1 from kws_start_requests where intent_id = i.id and id > unrelated) then
      raise exception 'duplicate replaced the first attempt';
    end if;
    begin
      update billing_intents set refunded = true where id = i.id;
      perform kws_prepare_upgrade(s.id, family, (now() at time zone 'Europe/London')::date, 11000, 'price_plus', wording);
      raise exception 'reused attempt after checkout refund';
    exception when raise_exception then
      if sqlerrm <> 'upgrade_unavailable' then raise; end if;
    end;
    begin
      perform kws_prepare_upgrade(s.id, family, (now() at time zone 'Europe/London')::date, 11100, 'price_plus', wording);
      raise exception 'changed amount under the existing attempt';
    exception when raise_exception then
      if sqlerrm <> 'upgrade_unavailable' then raise; end if;
    end;
    if not exists(select 1 from kws_upgrade_request(i.id, attempt, changed) r
        where r.requested_at = changed + interval '250 milliseconds')
      or exists(select 1 from kws_upgrade_request(i.id, unrelated::text, changed))
      or exists(select 1 from kws_upgrade_request(i.id, attempt, changed - interval '1 second'))
      or exists(select 1 from kws_upgrade_request(i.id, attempt, changed + interval '3601 seconds'))
      or not exists(select 1 from kws_upgrade_request(i.id, attempt, changed + interval '1 second') r
        where r.requested_at = changed + interval '250 milliseconds') then
      raise exception 'upgrade lookup lost the saved request or crossed the invoice second';
    end if;
    select access_ends into ends from kws_access_window(adult);
    if ends is distinct from stops then raise exception 'gap while collecting'; end if;
    paid := paid || jsonb_build_object('id','evt_' || plus,'invoice',plus,'paymentId','pi_' || plus,'renewal',true,
      'paidAt',changed,'occurredAt',changed,'periodEnd',changed + interval '1 year','familyInvoice',family,'amountPence',11000,
      'upgradeAttempt',attempt);
    begin
      perform kws_apply_event(paid || jsonb_build_object('upgradeAttempt',unrelated::text), repeat('b',64));
      raise exception 'accepted unrelated attempt';
    exception when raise_exception then
      if sqlerrm <> 'upgrade_binding' then raise; end if;
    end;
    perform kws_apply_event(paid, repeat('b',64));
    perform kws_apply_event(paid, repeat('b',64));
    select * into strict s from billing_subscriptions where intent_id = i.id;
    select access_ends into ends from kws_access_window(adult);
    if ends is distinct from changed + interval '1 year' or s.entitlement_tier <> 'plus' or s.checkout_plan <> 'family-year'
      or (select count(*) from billing_payments where subscription_id = s.id) <> 2 then raise exception 'wrong Plus term'; end if;

    -- Redelivering the Family checkout must return the existing Plus row unchanged.
    if kws_bind_subscription(i.id, s.provider_subscription, i.plan, starts, stops, starts, starts, 'active') is distinct from s then
      raise exception 'checkout replay returned wrong subscription';
    end if;
    if (select b from billing_subscriptions b where b.id = s.id) is distinct from s then
      raise exception 'checkout replay changed Plus subscription';
    end if;
    begin
      perform kws_bind_subscription(i.id, s.provider_subscription, 'plus-year', starts, stops, starts, starts, 'active');
      raise exception 'accepted current plan as checkout plan';
    exception when raise_exception then
      if sqlerrm <> 'subscription_conflict' then raise; end if;
    end;

    if not exists(select 1 from kwn_due_confirmations(changed) where invoice_id = plus and plan = 'plus-year' and amount_pence = 11000
        and start_wording = wording and start_requested_at = changed + interval '250 milliseconds')
      or not exists(select 1 from kwn_purchase_copy(adult, family) where plan = 'family-year')
      or exists(select 1 from kwn_due_cooling_off(stops, 7) where subscription_id = s.id)
      or not exists(select 1 from kwn_due_renewals(ends - interval '4 days')
        where subscription_id = s.id and plan = 'plus-year' and anchor_at = ends) then
      raise exception 'wrong notice or receipt';
    end if;

    if not exists(select 1 from kwn_due_confirmations(changed) c
      join kwn_payment_dates p on p.invoice_id = c.invoice_id
      join kwn_due_renewals(ends - interval '4 days') r on r.subscription_id = c.subscription_id
      where c.invoice_id = plus and c.contract_made = starts and c.contract_made = p.contract_made
        and c.contract_made = r.contract_made and p.renewal and p.renewed_at is null and r.previous_renewed_at is null and r.price_pence is null and c.paid_at = changed) then
      raise exception 'Plus confirmation must share the Family cohort and use the upgrade payment for its own window';
    end if;
    if not exists(select 1 from kwn_due_confirmations(changed) c where c.invoice_id = plus
      and not c.refunded and c.membership = 'renews' and c.membership_until = ends and c.upgrade_family_end = stops) then
      raise exception 'Plus confirmation lost the original Family end date before refund';
    end if;

    -- The refund record: undecided until the refund is confirmed, then whichever way Family went.
    select a.key into strict cancel_key from kwn_request_cancellation(adult, s.id, 'refund', 'account', changed, plus, null, true) a;
    if not exists(select 1 from kwn_due_acks(now(), cancel_key) a where a.upgrade and a.family_kept is null
        and a.family_end = stops and a.ended_on = changed and not a.later_payments) then
      raise exception 'wrong upgrade refund record before the refund';
    end if;
    -- The first record goes out now, so it can only say what depends on the refund.
    if kwn_note_outcome(cancel_key, true) is not true then raise exception 'outcome not noted'; end if;
    insert into notice_sends(user_id, kind, key, state, claimed_at, first_claimed_at, basis_at, sent_at, provider_id)
      values (adult, 'acknowledgement', cancel_key, 'sent', now(), now(), now(), now(), 'em_' || cancel_key);
    if exists(select 1 from kwn_due_acks(now(), null) a where starts_with(a.key, cancel_key)) then raise exception 'second refund record before the refund'; end if;
    refund := jsonb_build_object('version',1,'id','evt_refund' || plus,'kind','invoice_refunded','subscription',s.provider_subscription,
      'invoice',plus,'paymentId','pi_' || plus,'occurredAt',refunded,
      'family',jsonb_build_object('invoice',family,'cancelInfoAt',starts,'restore',restore));
    cancel := jsonb_build_object('version',1,'id','evt_cancel' || plus,'kind','subscription_state','subscription',s.provider_subscription,
      'status','canceled','endedAt',refunded,'occurredAt',refunded,'periodEnd',s.current_period_end,'cancelAtPeriodEnd',false);
    if restore then perform kws_apply_event(cancel, repeat('c',64)); end if;
    perform kws_apply_event(refund, repeat('d',64));
    perform kws_apply_event(cancel, repeat('c',64));
    perform kws_apply_event(paid || jsonb_build_object('id','evt_late' || plus), repeat('e',64));
    select * into strict s from billing_subscriptions where intent_id = i.id;
    select access_ends into ends from kws_access_window(adult);
    if ends is distinct from (case when restore then stops else refunded end) or s.entitlement_tier <> 'family'
      or s.status <> 'canceled' or not s.cancel_at_period_end then raise exception 'wrong refund outcome'; end if;
    if not exists(select 1 from kwn_due_confirmations(refunded) c
      where c.invoice_id = plus and c.plan = 'plus-year' and c.refunded
        and c.membership = case when restore then 'family_restored' else 'ended' end
        and (not restore or c.membership_until = stops)) then
      raise exception 'Plus refund confirmation lost the Family outcome';
    end if;
    -- The second says which way it went, with its own day to go out in. Not sent when the first already knew, or once it has gone.
    if (select count(*) from kwn_due_acks(now(), null) a where starts_with(a.key, cancel_key)) <> 1
      or not exists(select 1 from kwn_due_acks(now(), cancel_key || ':outcome') a where a.upgrade and a.family_kept = restore
        and a.family_end = stops and a.ended_on = changed and a.channel = 'account' and a.notified_at = refunded) then
      raise exception 'wrong upgrade refund record after the refund';
    end if;
    perform kwn_note_outcome(cancel_key, false);
    if exists(select 1 from kwn_due_acks(now(), null) a where starts_with(a.key, cancel_key)) then raise exception 'second refund record not needed'; end if;
    perform kwn_note_outcome(cancel_key, true);
    insert into notice_sends(user_id, kind, key, state, claimed_at, first_claimed_at, basis_at, sent_at, delivered_at, provider_id)
      values (adult, 'acknowledgement', cancel_key || ':outcome', 'sent', now(), now(), now(), now(), now(), 'em_o' || cancel_key);
    if exists(select 1 from kwn_due_acks(now(), null) a where starts_with(a.key, cancel_key)) then raise exception 'second refund record sent twice'; end if;
    reset role;
    delete from notice_acknowledgements where key = cancel_key;
    delete from notice_sends where key in (cancel_key, cancel_key || ':outcome');
    set local role service_role;
    if restore then
      if not exists(select 1 from kwn_purchase_copy(adult, family) c
        where c.plan = 'family-year' and not c.refunded and c.membership = 'ending' and c.membership_until = ends) then
        raise exception 'Family confirmation must show access through the restored term';
      end if;
      -- Its end is still to come, but Stripe has already cancelled it, so the account can be deleted. Undone at once.
      begin
        perform kwe_erase_account(subject, repeat('b',64));
        raise exception 'erased';
      exception when raise_exception then
        if sqlerrm <> 'erased' then raise; end if;
      end;
      -- The same date without the Plus refund behind it is unexplained, so it is held.
      begin
        update billing_payments set refunded = false, refunded_at = null where invoice_id = plus;
        perform kwe_erase_account(subject, repeat('b',64));
        raise exception 'erased';
      exception when raise_exception then
        if sqlerrm <> 'subscription_live' then raise; end if;
      end;
      perform kws_apply_event(refund || jsonb_build_object('id','evt_refund' || family,'invoice',family,'paymentId','pi_' || family), repeat('f',64));
      if exists(select 1 from kws_access_window(adult)) then raise exception 'refunded Family still open'; end if;
      if not exists(select 1 from kwn_due_confirmations(refunded) c
        where c.invoice_id = plus and c.refunded and c.membership = 'ended') then
        raise exception 'Plus confirmation still shows refunded Family time';
      end if;
    end if;
    reset role;
  end loop;
end $$;
