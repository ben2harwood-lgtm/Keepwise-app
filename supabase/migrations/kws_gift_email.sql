-- Apply after kws_rejoin.sql and before the code that calls kwn_due_gift_confirmations. A gift buyer gets their
-- contract by email straight after paying (Consumer Contracts Regulations 2013 reg 16). It changes no money or
-- access rule: the gift still unlocks, and its refund window still ends, only from the copy saved on the gift page.
begin;

-- The list includes 'recheck' and 'circle_drill', so installing this never refuses a kind another file has already added.
alter table notice_sends drop constraint notice_sends_kind_check;
alter table notice_sends add constraint notice_sends_kind_check
  check (kind in ('renewal_early','renewal_late','renewal_monthly','cooling_off','checkin','radar',
    'purchase_confirmation','purchase_confirmation_copy','acknowledgement','recheck','gift_confirmation','circle_drill'));

-- Paid gifts whose buyer has neither the email nor a saved copy. A refunded, cancelled or used gift has nothing left
-- to confirm here: the gift page gives its record. An erased buyer has no users row, so never appears.
create function kwn_due_gift_confirmations(at timestamptz)
returns table (user_id uuid, email text, key text, amount_pence integer, paid_at timestamptz, payment_until timestamptz)
language sql stable set search_path = public, pg_temp as $$
  select u.id, u.email, i.id::text, i.amount_pence, i.paid_at, g.payment_until
  from billing_intents i join kws_gifts g on g.intent_id = i.id join users u on u.id = i.user_id
  where i.tier = 'gift' and i.paid_at <= at and i.retired_at is null and not i.refunded and u.email is not null
    and g.confirmed_at is null and g.refund_requested_at is null and g.redeemed_at is null
    and not kwn_notice_done('gift_confirmation', i.id::text, at)
  order by i.paid_at, i.id;
$$;
revoke all on function kwn_due_gift_confirmations(timestamptz) from public, anon, authenticated;
grant execute on function kwn_due_gift_confirmations(timestamptz) to service_role;

commit;
