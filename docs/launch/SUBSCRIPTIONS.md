# KeepWise Family and Family Plus subscriptions

**Team 2, Tier 2. Live checkout stays closed pending the 8 January readiness review.**
Ben approved the prices on 13 December 2026. Family Plus is annual only. Public wording awaits Ben’s approval. Keep live charging closed until the applicable fixes, independent Tier 2 review and hosted checks below pass.

**AI review until revenue; solicitor review after revenue (Ben, 13 Dec)**

The rules apply to subscription contracts made from **1 January 2027** ([SI 2026/1365](https://www.legislation.gov.uk/uksi/2026/1365/made) starts the Act's rules and [SI 2026/1275](https://www.legislation.gov.uk/uksi/2026/1275/made) adds the cancellation rules, final guidance published 10 December 2026). Keep the original contract date for renewals.

| Plan | ID | First payment and renewal | Test price setting | Stripe lookup key |
|---|---|---|---|---|
| KeepWise Family | `family-year` | £99 a year | `STRIPE_PRICE_SYSTEM` | `keepwise_yearly_9900` |
| KeepWise Family | `family-month` | £11 a month | `STRIPE_PRICE_MONTH` | `keepwise_monthly_1100` |
| KeepWise Family Plus | `plus-year` | £199 a year | `STRIPE_PRICE_PLUS_YEAR` | `keepwise_plus_yearly_19900` |

All three plans renew automatically unless cancelled. The period starts at payment, and access opens once the confirmation is delivered or saved. The first period is
365 UK days for either annual plan and one calendar month for monthly Family.
Every payment, including each renewal, carries our 14-day full refund promise alongside statutory rights.

The seller is a limited company. Its verified particulars are outstanding. Check the registered name, number, jurisdiction, registered office, trading address, applicable contact and VAT details against the [seller settings](HOSTED_SETUP_NOTES.md) and the rendered disclosures. A default jurisdiction is insufficient evidence. Confirm ICO registration in the company’s name. Ben alone covers `hello@keepwise.uk`. No deputy is in place.

## Standalone gift membership (Ben, 13 December)

A £99 gift uses a one-time GBP Stripe price (`STRIPE_PRICE_GIFT`, matching `offer.giftPence`). No founding coupon applies. Neither party enters a subscription. The recipient’s household gets 365 days from redemption. Separate subscriptions continue independently. While `SUBSCRIPTION_BILLING_READY` is false nobody can buy one with live keys. Whoever already holds a gift, or a code, keeps the page, the refund, the code and the record for as long as the payment settings (`BILLING_MODE` and its keys) are there. Without those settings the page says gifts are unavailable. So never remove the settings to stop sales: use the switches.

**Gift buying has its own switch**, `GIFT_SALES_READY` in `lib/account-release.mjs`, off by default. While it is off nobody can buy a gift, whatever is open for memberships, but gift holders can still redeem, cancel, download a code and save their record. A payment page someone opened before it was switched off can still be paid for up to a day, and that gift is honoured. For real money, the gift lines in `lib/notices/wording.ts` must be approved too.

Apply `kws_gift.sql` before the plan migrations, then `kws_gift_confirmation.sql` after `kws_plus_upgrade.sql`. Verified capture sets the minimum refund period. Until the buyer saves the plain-text confirmation on `/gift`, the unused gift stays refundable and the database blocks issue, replacement and redemption. A download alone counts for nothing (`kws_gift_fixes.sql`): the buyer then says which file arrived, by the UK day printed in it, and only that file’s copy and release date are recorded. Each UK day has one file, kept in `kws_gift_copies` until the buyer confirms one. A file already made is never changed. One asked for in the last hour of a UK day is dated and kept as the next day’s, because it may arrive after midnight (`kws_r106_fixes.sql`). If the buyer says on a later UK day that a file arrived, its dates become the next day's, never earlier ones (`kwn_r113_notices.sql`). The buyer also says when the gift code itself has arrived: if they delete their account without saying so, an unused gift is refunded and its code closed. A later download that breaks off changes nothing in an earlier file. The file’s dates allow an hour for a download that finishes after midnight. No usable code or access comes with the confirmation.

Use the one-off receipt rule for late cancellation information, including after 1 January. `giftDeadlines` uses capture as the gift purchase date. The legal period counts from the delivered email, or from the saved file if no email arrived. Our promise counts from the file. The new wording gives only that date and says when the law can give longer, because an email marked delivered doesn’t prove when the legal period began. Release follows the later of the cancellation deadline and the promised refund deadline, including UK working-day extensions. Check the purchase-date assumption, gift classification and evidence of receipt before sale.

A refund request closes the unused gift before contacting Stripe. The buyer can save a dated cancellation record and retry the same request after the deadline. A request counts from when it reached our server, so one sent before the deadline is honoured however long we take to process it. Only a verified refund event marks the payment refunded. Refunds invalidate unused codes. PR 87 preserves a year already redeemed if the provider later reverses the payment. Confirm that distinction before release. Replacement invalidates the previous code. Each code has a number and a replacement must name the one it replaces, so an old page or a request sent twice can’t cancel a newer code. Only the code hash is stored.

**A buyer who deletes their account.** If a gift is unused and the buyer has not said on the gift page that its code file arrived, the database cancels it, its code stops working and the notices job refunds it to the original card. A download alone does not count. The same happens if the account is removed after long disuse. A code the buyer said arrived still works. The gift page and `unusedGift` in `lib/billing/gift.ts` say “unknown”, never “no”, when the list can’t be read.

**Test gifts.** The live site must have a Supabase project of its own, never the preview’s. As a second guard, a gift bought with a test card gives no access once the database holds a real payment. Check before launch: `select count(*) from billing_intents where starts_with(session_id, 'cs_test_');` on the live database must be 0.

**A gift cancelled by email or post.** It counts from when the buyer sent it, however late we read it (regulation 32(5)), so go by the date on the email or the postmark.

1. Check the sender is the buyer. Find the gift: `select i.id, i.payment_id, i.amount_pence as paid_pence, i.paid_at, i.refunded, i.erased_at, g.refund_requested_at, h.closed_at, h.amount_pence, h.case_ref, g.payment_until, g.refund_until, g.confirmed_at, g.redeemed_at from kws_gifts g join billing_intents i on i.id = g.intent_id left join kws_refund_holds h on h.payment_id = i.payment_id where i.id = '<reference>';`.
2. **Check where the money is, in this order.**
   - `amount_pence` filled in and `closed_at` empty: a refund failed, even if `refunded` is true. The money is still owed. Follow "A refund that failed" below.
   - `closed_at` filled in: someone returned it another way. Look in the support case (`case_ref`) for the date and amount sent before you tell the buyer. If it was less than `paid_pence`, or you can't show it was sent, the rest is still owed.
   - `refunded` true: **stop, the money has gone back.** Tell the buyer when it went.
   - Only `refund_requested_at` filled in: the buyer has already cancelled and the refund is under way. Don't ask for a second one. Check it in Stripe.
3. Check the date. An unsaved gift shows `infinity` for `refund_until`, which means it can still be cancelled. If the buyer has deleted their account (`erased_at` filled in) and never said that the code arrived, the refund has already been queued. For any other gift, the date in the file isn't always the last day the law allows: if our confirmation arrived late or never, the law gives 14 days from the day it arrived, or up to 12 months more if it never did. If you can't show when it arrived, treat the cancellation as in time.
4. If it was sent in time, cancel it the same day, even if the gift has since unlocked: `select kws_cancel_gift_by_notice('<reference>', '<when it was sent, e.g. 2027-01-20 09:30+00>', 'email', '<support case, no personal details>');` (or `'post'`). It answers in words.
   - `refund queued`: the code is closed. The notices job sends the refund and emails the buyer their record. Check both the next day.
   - `refund queued: no account…`: the same, but write to the buyer yourself.
   - `already used…`: the recipient keeps their year and the buyer still gets the money. Refund the whole payment in Stripe the same day, then write to the buyer.
   - `already refunded`, `already cancelled` or `a refund for this one needs support first…`: go back to step 2.
5. Reply to the buyer with the date you received it, the amount, and that refunds usually take 5 to 10 working days to arrive.

## Pricing page and checkout

Free and both Family payment options appear by default. Set `PLUS_ON_SALE=1` only after the
separate household year, handover instructions and school kit pass the readiness review.
With that flag, `PRICING_VARIANT=two-tier` (the default) also offers Family Plus.
Set `PRICING_VARIANT=family-only` for the comparison. Use matching build and runtime values.
Neither setting enables live payments. Hidden plans cannot start checkout. Existing receipts and
subscriptions keep their plan. No visitor assignment, tracking or new counts are collected.

The annual Family offer reads “£99 a year, equivalent to £8.25 a month”.
The comparison with twelve monthly payments reads “Save £33 a year when you pay annually, equivalent to three months free.”
Both figures come from the plan prices. Renewal examples use the UK date of payment.
Each plan has a different start request for each side of the UK January boundary. The version
is recorded before payment and the confirmation quotes the words that were ticked.

## Upgrading Family to Family Plus (E4, Tier 2)

Live checkout remains closed. Apply `kws_plus_upgrade.sql` after `kws_family_plans.sql`.
The account offer requires Stripe test mode, seller readiness, `PLUS_ON_SALE=1` and the
two-tier pricing variant (the default). Only the payer of an active, renewing Family
subscription can upgrade. A failed collection (`past_due`), cancellation, expiry, refund or
household-only access blocks it. A payer who has stopped renewal must choose to resume first.

- Use the latest paid Family invoice. Divide the unused UK calendar days by the actual UK
  days in that paid period, including short months. Multiply by the pence captured, round
  once to the nearest penny and cap at the amount paid. The upgrade day counts towards the
  credit. Deduct this credit from the configured annual Plus price. A changed quote needs
  a new confirmation.
- Record the quote and start request before one idempotent Stripe subscription update.
  Replace the existing item, restart its annual billing cycle, disable automatic proration
  and include the credit on the same invoice. A failed collection leaves Family in place.
  Keep the existing paid window while the signed webhook verifies the change invoice, both
  amounts, the annual period and the capture. The payment and tier switch commit together.
  The original checkout and first receipt remain Family. Only the upgrade payment is reduced.
  Subsequent Plus renewals use the full annual price.
- A **full refund of the net upgrade payment** ends Plus and cancels Stripe renewal.
  At the time the final refund succeeds, check the credited Family invoice against its own
  `refundRight`, including any extension for late cancellation information. Only if that
  invoice is unrefunded, still paid through and inside its own refund window does Family
  return. Access then ends on its original date without another charge or automatic renewal.
  Otherwise no access is reinstated. Refunding the restored Family payment also ends that
  access. Partial and pending refunds are held for reconciliation.
- Before live approval, rehearse both Family plans in Stripe test mode, including a declined
  upgrade, a duplicate submission, the two refund outcomes and the first full-price renewal.
  Verify the reset anniversary over a leap day, the net invoice, confirmation and reminder emails.

### 142 holds

Rounds 1–5 closed these cases in the upgrade path.

1. Earlier Family renewals replay at their original plan and price.
2. Paid annual members can upgrade while their first renewal is aligned using `trialing`.
3. Replaying the Family checkout after upgrade leaves Plus in place.
4. Refund success time decides whether Family returns. The wording explains that a restored term ends on its original date without renewing.
5. An invoice created within an hour of preparation can start on the quoted UK day or the next. Its credit must match the quote and its annual term runs from the invoice line’s start.

Three further P2 holds need PostgreSQL verification and independent Tier 2 review.

6. The Plus confirmation, account and renewal notices use the original Family contract date. A December 2026 contract keeps its December wording after a January 2027 upgrade. The upgrade payment’s own cancellation window starts at capture.
7. While an accepted renewal cancellation is pending and has not been resumed, the subscription lock protects the check that blocks both new and repeated upgrade attempts. This keeps an upgrade invoice out of cancellation recovery.
8. Before a refund, the confirmation explains that a full refund ends Plus. If the credited Family payment still qualifies when the refund succeeds and its paid period is still running, Family continues to its original end date without renewal. Otherwise membership ends immediately. Wording awaits Ben’s approval under `CLM-079`.

## The law we build to from day one

The DMCC Act 2024 subscription contract rules (Part 4, Chapter 2) apply to contracts made from 1 January 2027. We build to them now:

1. **Before payment**, the checkout shows clearly:
   - that the membership renews automatically
   - the renewal price and date
   - how often it renews
   - how to cancel
2. **Renewal reminders** on a durable medium (email), with the date, the price and how to cancel.
   - Yearly plans get **two** separately timed reminders (s259(6)–(8)): an earlier additional notice, and a second one shortly before renewal. The schedule below applies to both annual plans.
   - Monthly plans get a reminder before the last payment in each six months from the contract (s258): usually every sixth renewal.
3. **One-step online cancel**, at any time, from the account page. No call and no retention maze.
4. **Fresh cooling-off after a yearly renewal (s264–266).**
   - **Deadline.** The period runs to the end of the 14th day beginning with the day after renewal, counted on the UK calendar (Europe/London). It is modelled separately from our commercial "14 days from payment" refund, and a request is accepted if either one applies.
   - **Effect.** A cooling-off cancellation ends the contract **immediately**: the subscription is cancelled now, not at period end, and access closes. The refund is tracked separately until Stripe confirms it, so a slow refund never leaves an active contract or a further renewal charge.
   - **Notice (s266).** On the first day of the period, or as soon as practicable, a separate cooling-off notice is sent. It explains the right, the dates, how to cancel and what is refunded. Stripe's receipt or renewal email does not count as this notice.
5. **Refunds paid within 14 days** of the request.

**Subscription access starts at payment** (Ben, 11 Dec 2026, replacing the 6 Dec 18 Jan 2027 start). In practice the paid period starts at payment, and access opens once the confirmation is delivered or saved (`kwn_confirmation.sql`). The standalone gift follows the lock rule above. Checkout shows the whole bargain beside the buy button (`keyInfo`): today's total, start today, first renewal date, amount and frequency, reminders, how to cancel, refunds (our promise for every payment, on top of statutory rights; no statutory renewal right is claimed for contracts made before 1 Jan 2027), and who the household is. Below it, an unticked, required box records the buyer's express request to start straight away (`startNowWording`, stored in `kws_start_requests`). The 14 days to cancel any payment end at the end of the 14th UK day after the day of payment (`commercialRefundEnds`); the first paid period uses `firstRenewal` in `lib/billing/subscription.ts`.

## Stripe Billing

In the isolated test environment, `node scripts/hosted-rehearsal/stripe-test-setup.mjs` reads
`STRIPE_SECRET_KEY` (test only). It reuses matching lookup keys, creates missing test prices and
prints the three price ID settings. It does not enable checkout.

Checkout uses one recurring GBP price in subscription mode. The plan in `lib/pricing.ts` determines the
price and interval. Before redirect, check the stored intent, price ID, amount, interval and line item.
No discount, tax or shipping adjustment is allowed. Checkout completion verifies the subscription and
captured first invoice. If the first annual renewal differs from the promised period, checkout aligns
Stripe’s schedule with `firstRenewal` without proration and verifies the result before binding the subscription.
A change of plan requires verified expiry of the previous unpaid session before a new checkout can open.

Apply `kws_family_plans.sql` last in the order in HOSTED_SETUP_NOTES.md. It adds the plan to
`billing_intents` and derives `entitlement_tier` (`family` or `plus`) on both the intent and subscription.
A subscription must match its intent’s plan. Only a verified paid window with the required confirmation
opens access. A pending intent alone grants nothing. Historical amounts and one-off receipts remain intact.
Install the new `kws_bind_subscription` overload from `kws_family_plans.sql` before deploying the webhook.

- **Access.**
  - Access comes from our own records, not from the browser.
  - A paid, unrefunded invoice grants access to the end of its period, and access stays open for up to three more days while the subscription is `active` or `trialing` and the renewal payment is being taken (`kws_renewal_grace.sql`). A failed payment (`past_due`) closes it until a retry succeeds.
- **Buying again.** Once Stripe has cancelled a membership and its end has passed, the same account can buy a new one (`kws_rejoin.sql`). The old checkout, payments and receipts stay. A refunded membership, or one that can still take money (`past_due`, `unpaid`, `paused`), can't be bought again.
- **Cancel.**
  - `POST /api/account/membership` with `action=cancel` (same-origin, signed in) sets `cancel_at_period_end=true` and shows the end date.
  - Undo is allowed until that date, unless a reminder the next payment needs was missed while renewal was off, or a bank is asking about a payment (`kwn_resume` in `kws_r113_buying.sql`). The membership then ends on its date, and they can buy again
  - Cancelling is never hidden behind a refund flow.
- **Refund.**
  - The commercial 14-day rule (`refundEligible`, from `paid_at`) applies to each invoice payment. A statutory renewal cooling-off check (calendar-day deadline, above) sits beside it, and either one is enough.
  - A refund of the first payment, or of a renewal within cooling-off, cancels the subscription immediately and closes access.
  - **Refund projection adapter.** Today's refund handling resolves charge → PaymentIntent → Checkout Session. Renewals have no Checkout Session, so a new adapter resolves the verified charge → invoice → subscription → our bound subscription and paid-period record. It keeps every existing capture, amount, currency and full-refund check, and refunds that can't be resolved stay held (503), as now.
- **Webhooks.** These events are added to the verified projection, and each is re-fetched from Stripe before we use it:
  - `invoice.paid`
  - `invoice.payment_failed`
  - `customer.subscription.updated`
  - `customer.subscription.deleted`
  - `charge.dispute.created` ("A payment dispute" below). Tick this one, not `charge.dispute.closed`: support closes a dispute by hand

  The event store keeps its present rules: verified signature, events applied once and in order, provider objects re-fetched, and no metadata trusted for ownership.
## Renewal reminder emails

KeepWise sends both reminders through the notices job: between 30 and 8 days before each yearly renewal, and again between 7 and 3 days before it, with the date, the price and how to cancel. Until Ben approves CLM-400-215 and 216 the site gives the second one as “in the 7 days before it”, which is also true. The law asks for reasonable time before the last day to cancel (DMCC Act 2024 s259(4)), so days 2 and 1 are too late to count.
This is the only reminder schedule. Keep Stripe’s upcoming-renewal and trial-ending emails off. Leave payment receipts on.
Monthly Family reminders use the second window, before the last renewal in each six months, counted from the contract.

Use the UK payment day, never a common start date. These examples follow `firstRenewal` (365 UK days)
and `REMINDER_DAYS` in `lib/billing/subscription.ts`. The schedule test checks the dates and wording against the job. The expected dates for
both the site and the database are in one table, `tests/fixtures/renewal-dates.json`.

| Paid and started | First renewal | Early email from | Second email from |
|---|---|---|---|
| 11 December 2026 | 11 December 2027 | 11 November 2027 | 4 December 2027 |
| 18 December 2026 | 18 December 2027 | 18 November 2027 | 11 December 2027 |
| 8 January 2027 | 8 January 2028 | 9 December 2027 | 1 January 2028 |

Before opening sales, rehearse both cohorts, including delivery failure and retry. Follow the
[notices runbook](../notices/NOTICES.md) for scheduling, delivery events and support alerts.
Each buyer also gets a purchase confirmation with cancellation details and the model form. The separate
post-renewal notice explains the 14 days to cancel for a full refund, our promise for December contracts
and the s266 notice for contracts from 1 January 2027. Delivery of cancellation details is recorded in
`billing_payments.cancel_info_at`. Late delivery can extend the deadline (`cancelEnds`).

## Payment records

- **Database.** `supabase/migrations/kws_subscriptions.sql` adds `billing_subscriptions`, `billing_payments` (one row per paid invoice) and `billing_subscription_events`. It also adds three service-only functions: `kws_bind_subscription`, `kws_apply_event` and `kws_access_window`. It replaces the planned `invoice_id` column on `billing_intents`. **Deploy order:** apply the migration before deploying the code, because the session reads `kws_access_window` on every signed-in request.
- **Webhooks.** `lib/billing/subscription-events.ts` handles four kinds of event:
  - `invoice.paid` records one paid period. The first period starts at capture. Renewals use the verified invoice period. Each payment must match the plan amount.
  - `invoice.payment_failed` records the subscription's state.
  - `customer.subscription.updated` and `customer.subscription.deleted` record the subscription's state.
  - Refunds of subscription payments are resolved through `invoice_payments`, and only full refunds are recorded.
  - A refund we owe on an ended membership counts only once Stripe reports it as succeeded. Until then the message is held. If the refund later fails, `refund.failed` or `refund.updated` brings it back and it is asked for again with a new key. After three failures, or when it is not clear the money is owed, it is held for a person (next section).
  Anything unexplained is held with a 503 response.
- **Access.** `lib/auth/session.ts` reads the window. `lib/access.ts` keeps the library closed until access starts.

### A refund that failed

The support email says how many refunds the card would not take back. It keeps saying so until each one is closed. A payment that was already refunded in part, and is now owed in full, is listed too: Stripe can still return the rest of that one. A stuck refund request also blocks account deletion.

First check the payment isn't disputed: `select dispute_id, result from kws_disputes where payment_id = '<payment id>';`. If one is open or `lost`, follow "A payment dispute" below instead and send nothing.

1. Run `select payment_id, refund_id, amount_pence, owed from kws_refund_holds where closed_at is null;` and open each payment in Stripe. While `owed` is true the job is still returning the whole payment by itself: leave it unless the support email counts it. If a refund there is pending, wait. If one for that amount has gone through, close the hold (steps 2 and 3) and stop there.
2. Several refunds of one payment can fail. `select refund_id, amount_pence, failed_at from kws_failed_refunds where payment_id = '<payment id>' and settled_at is null;` lists each one behind the total, up to the whole payment. Check in Stripe whether one was a second try at the same money. Keep the list, because closing settles them all.
3. Close the hold before sending anything: `select kws_close_refund('<payment id>', '<case reference>', <amount_pence>, '{<every refund_id from step 2, with commas between>}');` in the database. Use the amount from step 1, or the whole payment in pence where no row was listed, and `'{}'` where step 2 listed nothing. If it answers `refund_changed`, another refund has failed since: go back to step 1. The reference is letters, numbers, `-` or `_`, never a name or email. If it answers `refund_not_open`, send nothing: someone else has closed it.
4. Then return the money another way: `amount_pence`, less anything Stripe already shows as refunded when that amount is the whole payment. Note it in the support case. If you can't send it, keep the case open, because the support email no longer lists it.

A first payment can fail to go back before we recorded it, because a payment with a refund on its way opens nothing. It is listed here like any other, and the support email counts it. The family has paid and has no membership on their account page, though its subscription may still be running in Stripe. Write to them the same day and ask which they want.

- To have the money back: cancel the subscription in Stripe straight away if it is still running, so it takes no more payments. Then follow steps 1 to 4.
- To have the membership: check in Stripe that the subscription is still running and that no refund of the payment is pending or went through. Don't use `kws_close_refund`: it means the money went back another way, and would stop a later refund. Resend that payment's `invoice.paid` event from Stripe's webhook page and check that the account shows the membership. Only then run `select kws_release_refund('<payment id>');`. If Stripe no longer offers the event, or the subscription has ended, use the steps for the money, and they can buy again.

A row with no `refund_id` and no refund in Stripe can also be a renewal paid after its own month had passed. It opened nothing. Agree with the member whether to return it, refund the whole payment in Stripe if so, then close the row.

Once a refund of the whole payment is closed, we never ask Stripe for it again. Closing a smaller one settles only that one. A gift buyer can then delete their account at once. A member can after the next notices run, usually within five minutes.

### A payment dispute

A member's bank asks about a payment, or takes it back. Stripe tells us with `charge.dispute.created`. The site then puts the dispute on record (`kws_disputes`), switches that membership's renewal off and stops Stripe trying any unpaid bill. It refunds nothing and doesn't close access. The support email lists `dispute:<id>` until support closes it. If Stripe already says it ended without a loss (`won`, `warning_closed` or `prevented`) when that message arrives, the site records a new one as closed, leaves renewal as it is and lists nothing. One that was already on record stays open for the steps below.

1. Open the dispute in Stripe the same day and note the date an answer is due. **Never refund a disputed payment, there or any other way, while it is open or once it is lost: the bank returns that money itself, so a refund would pay it twice.** If the same payment is also listed under "A refund that failed" above, don't return it by hand until the dispute is over.
2. Decide what to do about access. If the card was used without its owner's permission, cancel the subscription in Stripe straight away ("Cancel immediately", with no refund). Access closes when Stripe's message arrives. For a gift, nobody new should use the code: ask a developer to close it.
3. Write to the member. Their account shows renewal as off, and they can't turn it back on for now.
4. When Stripe shows how it ended:
   - **Lost:** the member has their money back. Cancel the subscription in Stripe now, with no refund, if it is still running. If the payment is listed as a failed refund, close that hold too, with the dispute as its case. Then `select kws_close_dispute('<dispute id>', 'lost', '<case reference>');`.
   - **Won:** `select kws_close_dispute('<dispute id>', 'won', '<case reference>');`. The member can turn renewal back on. A refund they had asked for is owed again. A renewal bill left as a draft in Stripe is still held: finalise it only if the member wants to carry on.
   - **Closed without becoming a dispute** (Stripe says `warning_closed` or `prevented`): the same as won, with that word as the result: `select kws_close_dispute('<dispute id>', 'warning_closed', '<case reference>');`.

   It answers `true` once. `false` means no open dispute has that number.

### Paid, but nothing opened

Stripe stops repeating a message after three days, and only the first payment opens a membership. So the notices timer asks Stripe about each of our own payment pages that has no payment on record: an hour after it was made, then every six hours for sixty days. What was paid is recorded just as the message would have been, and the confirmation email follows. It looks at gifts and one-off payments in the same way.

The support email lists `checkout:<id>` when it was paid and could not be recorded, or when Stripe could not say for two days. It is tried again every hour.

1. Find it: `select id, user_id, tier, plan, session_id, created_at from billing_intents where id = '<id>';` and open the session in Stripe.
2. If the family has paid, write to them the same day. Ask a developer why it can't be recorded. If it can't be put right that day, offer the money back: cancel the subscription in Stripe, then refund the payment there.
3. Once it is settled by hand: `select kws_note_checkout('<id>', 'settled');`. One the timer records later settles by itself.

### As built: step 4 and erasure

- **Account page and `POST /api/account/membership`.** The membership card on the account page offers three actions: one-step cancel (`cancel_at_period_end`), undo, and refund-and-end for any payment still inside a right.
  - Check both the payment-based refund promise and the legal period for the original contract and qualifying renewal. Include late information and the [breach cancellation procedure](BREACH_CANCELLATION.md). For an unpaid renewal use **End now**. Cancelling future renewal alone leaves the current payment outstanding.
  - Refund-and-end first ends the subscription, recording `cancellation_details[comment]=kws-refund:<pi>` at Stripe. It then refunds the payment in full with the key `kws-refund-<pi>` (`kws-refund-<pi>-<n>` after n failed tries).
  - A retry of an accepted request finishes after the deadline, and the card offers "Finish my refund" for that case.
  - The account records a cancellation, immediate end or refund request before contacting Stripe. The notices job retries the acknowledgement and unfinished billing independently. Verified billing webhooks update the payment and subscription records.
- **Erasure** (`kws_erasure.sql`, apply after `kws_subscriptions.sql`). Erasure is refused while a membership can still renew (`subscription_live`). Once the membership has ended, the adult's id and subject are removed from `billing_subscriptions`, and the financial rows stay.
- **Accounts with no membership of their own, and household cover** (`kws_inactive_retention.sql`, apply after `kws_household_access.sql`, then `kws_retention_cover.sql`). `kws_account_due` decides for everyone: never while a household membership covers the adult; otherwise 24 months after the latest of their last sign-in, their own rule, and the end of any household cover that had actually started (`kws_household_cover`: every subscription of every co-member on its own, plus legacy one-off memberships, so neither a second payer nor the same payer's next subscription can hide cover that just ended). The own rule is the membership end + 24 months (`kws_membership_due`), or, for an account with no membership of its own, 24 months after it was made. Every anniversary is worked out on its own. Household cover is remembered when it ends (`kws_cover_seen`, written by triggers when a browser is removed, or a payer's subscription or payment changes or is deleted; no role can read it), so a removal, refund or the payer's deletion never makes an adult due at once. Legacy one-off purchases block automatic erasure. Gift payments alone do not. Include the recipient’s gift cover in retention dates. `kws_erase_lapsed` locks, in order, the subscriptions and then the users rows of the adult and everyone who shares a household with them, then the adult's sign-in row and sync browsers, and only then re-checks; a sign-in, a co-member's renewal or an approval in flight makes it wait and then refuse. It takes the job's read-only Stripe proofs that each abandoned unpaid checkout ended (as self-service deletion does); an account whose checkout may still be paid is held for the next run.
- **Pausing household sharing** (`SYNC_PAUSED=1` with `/api/sync` off the launch list). Nothing new is shared and no library access comes from a household (`lib/sync/switch.ts` is the one switch for the API, the session, the sharing screen and both legal pages). `/api/sync` accepts only "leave", the account page offers "Leave shared households" (`kws_leave_households`, `kws_household_leave.sql`: takes the adult's join lock, removes every browser household by household, and raises `leave_incomplete` rather than report success while any browser is still listed; the account page confirms only when its own count is zero). A browser still in a household while paused is told on the Household page that its changes would be sent if sharing resumes, and the legal pages keep describing what is held until it is gone. Never serve sharing on the preview site.
- **Household access** (`kws_household_access.sql`, apply after `kwsync_household.sql`). The membership is for the whole household. An adult with no membership or purchase of their own, whose browser is approved in a member's sync household, gets that member's access window (`kws_household_window`; the latest window if several adults pay). A pending join request opens nothing. Leaving, removal or erasure closes it at once, and it never passes through a second household. The account page says the access comes from the household and shows no billing controls. An adult who uses household access keeps `hasPaidPurchase` false, so they can still buy their own membership and are never offered someone else's renewal. If the household window and their own both exist, an open window wins; if neither is open, their own standing shows.
- **Retention** (`kws_retention.sql`, apply after `kws_erasure.sql`). The privacy notice will keep an account "until you ask us to delete it, or 24 months after your membership ends" once this job runs. Until then it says the automatic step is planned.
  - `kws_membership_due(adult)` covers only paid auto-renewing memberships. That means at least one paid invoice, and every subscription in a terminal status (canceled or incomplete_expired) with `ended_at` set. Each subscription's own anniversary is its `ended_at` + 24 months, worked out in UTC (29 Feb ends fall due on 28 Feb), and the latest anniversary is the due time.
  - **One-off members are not covered.** An adult with any one-off membership (a legacy purchase, a legacy subscription row, or a non-gift paid intent outside a subscription) is never listed. Sign-in works out their access from payment times and `MEMBERSHIP_ACCESS_DAYS`, which can be open-ended. None had been sold when this was written. If any exist when the job is switched on, a person reviews them monthly, or the notice is changed to say how they are handled, before the job runs.
  - Each membership is due on its own anniversary: `ended_at + 24 months`, inclusive. PostgreSQL clamps 29 February to 28 February, so nothing is deleted early. `kws_lapsed_members(at, …)` lists due adults in pages. `kws_erase_lapsed` re-checks under the erasure locks and then runs `kwe_erase_account`, so a membership bought, renewed or revived after listing stops it. Both refuse a missing `at`, or one later than the database's clock. The app passes its clock minus one minute.
  - `POST /api/ops/retention` with `Authorization: Bearer $RETENTION_JOB_SECRET` (32+ characters, for a run by hand. The timer has its own, `RETENTION_TIMER_SECRET`, and the two must differ) and `{"mode":"dry-run"}` or `{"mode":"erase"}`. Each run first finishes any erasure whose provider deletion did not complete, by the job's stored id. It then pages through due adults.
  - **Limit:** a run handles at most five due adults and five unfinished provider deletions, fewer when checkouts are open, Resend's list has to be asked or a deletion is confirmed by email, to stay inside the host's 50 outgoing requests. The database keeps the last one tried (`kws_retention_work`, `kws_keep_retention_place`) and the next run carries on after it, so a held adult (for example an open checkout) waits for every other one before it is tried again. Any that would be two days late within 12 hours go first, in turns of their own. An account with too many open checkouts for one run has some settled each time. The counts cover everything that is due. Any adult already more than two days late when a run starts makes it answer with a fault, and support is emailed. Only runs with the timer's own key count as proof that deletion runs. Each deletion also takes the address off Resend's list (`lib/suppressions.ts`): the entry's id is stored in the same step, and removed at Resend after it.
  - **Safety holds** (`kwe_safety_holds`, `kwe_r113_fixes.sql`). While a support case is open the clean-up doesn't delete that account or finish a deletion of it, sends no email about one and leaves the address on Resend's list. `kws_erase_lapsed` checks again under its own locks and answers `support_hold`. Support places, moves and ends a hold with `scripts/delete-account.mjs`. It never ends by itself, and from its review day `X-Holds-Due` makes the timer remind support once a day. The table keeps the case number, the sign-in's id and the day, never the address. When a hold ends after the account was due, the next run deletes it and may call it overdue. The account holder can still delete their own account.
  - **A code used while a deletion is scheduled.** `kws_redeem_gift` and `kw_redeem_founding` refuse with `deletion_scheduled` before looking at the code, and the page links to the account to cancel the deletion first (CLM-400-369). As a second guard, a gift, free year or Apple payment that began after the request holds the deletion until it ends (`kwe_requested_due`). One already running at the request doesn't.

### Hosted subscription rehearsal (B3, Tier 2)

**Hosted evidence still needed.** Check the final payment screen, seller details and durable copy against each offer. For standalone gifts use separate buyer and recipient accounts. Verify one charge, refusal before confirmation and through both deadlines, a late save, replacement, cancellation acknowledgement, refund to the original method and an unusable refunded code. On a separate purchase verify one redemption, expiry after 365 days and no new charge for either account. Record delivery and interrupted-download recovery. The subscription runner below does not cover this gift journey.

Run `npm test -- tests/hosted-rehearsal-run.test.ts` for the offline version. It uses fake Stripe, browser, session and database responses, the real membership POST handler and signed test deliveries through the webhook handler. The fake sends the same renewal twice and delivers an older subscription update after expiry. Check for one renewal and no restored access. This leaves the hosted release checks below open.

For a hosted run, use only Ben’s isolated Stripe **TEST** sandbox and approved test inboxes. Follow [HOSTED_SETUP_NOTES](HOSTED_SETUP_NOTES.md) for browser access, `REHEARSAL_APP_URL`, `REHEARSAL_EMAIL` and `REHEARSAL_STRIPE_TEST_KEY`. Use Node 24. Deploy the invoice and refund export (B1) first. Supply `REHEARSAL_SUPABASE_URL` (the sandbox project’s HTTPS origin, without a trailing slash) and `REHEARSAL_SUPABASE_KEY` in the runner environment only. The independent read needs permission to select the matching `kws_start_requests` and `billing_payments` rows and the linked `billing_subscriptions` row. Keep the key out of the browser and logs. Do not change grants or use production credentials.

1. Run `npm run rehearse:hosted` with a **fresh, disposable adult**. This run deletes the account. Sign in at the private prompt. Before card entry the runner requires an empty invoice-aware export and exactly one recorded start request matching the checkout intent and checkbox version. This single-submission check applies only to the rehearsal. Before requesting a refund it checks that the tick preceded or matched the contract time and that cancellation information was recorded at or after payment.
2. After the paid library opens, the runner checks the first invoice, ledger, membership card, receipt, export and First Phone access. It posts `action=refund` and that invoice to `/api/account/membership` using the signed-in browser. It checks the cancellation marker and one successful full refund on the matching Stripe charge, waits for the webhooks, then compares the same records and checks both library routes are closed.
3. After deletion it requires the deletion receipt, signed-out library, a 401 from the export and the unlinked financial record. A held request, missing page or disagreement fails the run. Investigate before repeating with another adult.

**Separate [Stripe test clock](https://docs.stripe.com/billing/testing/test-clocks/api-advanced-usage) runs.** Ordinary Checkout creates its own customer. Each command below needs a separate disposable adult already bound to an annual Family subscription on a dedicated clock, with one confirmed first payment at the stated time. Set `REHEARSAL_CLOCK_ID` to that clock and sign in as its owner. Use a successful renewal fixture for December and a declined renewal fixture for January. The runner verifies the binding and the initial frozen time before advancing the clock.

| Command | Start (UK time) | Required result |
|---|---|---|
| `npm run rehearse:hosted -- --clock=december` | 31 Dec 2026, 23:59 | Cross midnight with access, cancel and undo, collect one renewal, retain access on 29 Feb 2028, then cancel and expire at the end of the renewed term. |
| `npm run rehearse:hosted -- --clock=midnight` | 1 Jan 2027, 00:00 | Cancel, retain access until the last second and lose it at expiry without another payment. |
| `npm run rehearse:hosted -- --clock=january` | 2 Jan 2027, 12:00 | Fail collection, lose access, then use End now and verify the unpaid invoice is void and the subscription cancelled. |

A provider clock does not move the app or PostgreSQL clock. Hosted clock runs need a time-aligned isolated fixture. The current checkout cannot prepare those bindings itself. Keep future-event checks in force. For hosted delivery proof, resend the paid renewal event in the test dashboard and deliver a held earlier update after cancellation. Verify the same invoice is still counted once, the account remains ended and First Phone stays closed. Record these hosted delivery checks separately.

The runner writes private JSON under `.local-stack/hosted-rehearsal/` and prints the path. Share only the redacted step results. Files labelled `fake` or `sign-in` cannot establish hosted payment, webhook delivery or email delivery.

### Support: staffed hours and a demonstrated deputy handover

**Accepted hold (Ben, 13 Dec 2026).** Ben is the sole support owner for `hello@keepwise.uk`. There is no deputy yet and no handover has been demonstrated. Limit paid sales to what Ben can support alone.

- [ ] Before paid sales, publish the hours Ben staffs the inbox.
- [ ] Before paid sales, time all six cases with Ben alone using made-up data. Cover a paying member locked out, a refund, lost browser data, incorrect advice, safeguarding misdirection and an emailed request to delete an account. Track the oldest unresolved case, escalation and recovery. Use billing references only and record no family incident details.

### Before `SUBSCRIPTION_BILLING_READY` can be switched on (live sales)

- [ ] Before applying `kws_family_plans.sql`, confirm there are no `founding` subscriptions or founding checkout intents, paid or unpaid. This includes bound checkouts awaiting their first `invoice.paid`. Intents have no plan column yet, so any £79 `system` intent also stops the migration, even without a subscription.
- [ ] Before applying `kws_family_plans.sql`, delete any paid `standard-month` or `standard-year` sandbox subscriptions and their linked intents. Recreate test data on the new plans if needed before launch. The migration stops and reports counts for `billing_subscriptions` and `billing_intents` if either still shows a payment.

Code (Team 2):
- [x] Subscription records, verified webhooks and the invoice-bound refund adapter (PR 8)
- [x] Full-price subscription checkout for Family and Family Plus
- [x] G7 offline tests cover £11 monthly Family checkout, invoice and provider checks, short months, leap years, UK clock changes, terms, account and confirmation wording, annual-only Plus and explicit interval changes. AI review until revenue; solicitor review after revenue (Ben, 13 Dec)
- [x] One-step cancel, undo and refunds with the UK cooling-off deadline (PR 11)
- [x] G5 [Support script](BREACH_CANCELLATION.md) records breach dates and 12-month limits and compares multi-invoice remedies beyond the ordinary refund window (`tests/breach-cancellation.test.ts`). AI review until revenue; solicitor review after revenue (Ben, 13 Dec)
- [x] Erasure for subscribers
- [x] Retention: remove accounts 24 months after an auto-renewing membership ends (`kws_retention.sql`, `/api/ops/retention`), switched off until the secret and schedule are set
- [ ] A hosted test-mode rehearsal against real Stripe test objects: buy, webhook, renewal (test clock), cancel, refund

Settings and accounts (Ben):
- [ ] Stripe test keys and webhook secret for the rehearsal, then live ones
- [ ] Stripe: all three test prices above, email receipts on. Keep Stripe’s upcoming-renewal and trial-ending emails off.
- [ ] Stripe, when a renewal payment keeps failing: choose “cancel the subscription”, never “mark as unpaid” or “leave past due”. An unpaid membership stays closed until the member ends it with “End now”, and can’t be bought again meanwhile. Leave the unpaid bill as it is and don’t have Stripe mark it uncollectible. Keep the retries under one month, so a monthly member never has two unpaid bills at once.
- [ ] Stripe invoice settings, for “Pay with another card”: hosted invoice page on, card payments only, adaptive pricing and partial payments off. In test mode, fail a renewal, pay with another card, and check that the membership opens again and the new card becomes the subscription’s default (CLM-400-058 depends on it). Also let one end with its bill unpaid, and check that Stripe’s payment page no longer takes the money. A renewal paid after the end is given back at once and never enters our own payment records, so do the accounts from Stripe, and watch Stripe for a refund that fails.
- [ ] Sign off CLM-400-003, 007, 008 and 009 together before sales open. Until then a member coming back without a payment is told we are confirming it.
- [ ] Check the [seller settings](HOSTED_SETUP_NOTES.md) and set `NEXT_PUBLIC_SUPPORT_EMAIL=hello@keepwise.uk` before building. Confirm the company name, number, place of registration, registered office, trading address, support email and any VAT wording on checkout, terms, privacy, receipts and notice emails. Check the company's ICO number on the privacy notice.
- [ ] Apply `kws_subscriptions.sql`, then `kws_erasure.sql`, then `kws_retention.sql`, then (after the sync migrations) `kws_household_access.sql`, `kws_household_leave.sql`, `kws_inactive_retention.sql` and `kws_retention_cover.sql`, before deploying the code. The full order is in `HOSTED_SETUP_NOTES.md`.
- [ ] Apply `kws_retention_cover.sql` before `/api/sync` is ever served: cover lost before it is applied cannot be known (on install it notes everyone's current cover).
- [x] Legacy one-off memberships (a paid checkout with no subscription, or a paid purchase) count as open household cover in `kws_household_cover` until refunded or deleted (their end depends on `MEMBERSHIP_ACCESS_DAYS`, which the database can't see; unset means access never ends), and refunds or deletions of them note cover first (triggers on `billing_intents` and `purchases`), so their joiners are kept like any other. No sync household can predate `kws_retention_cover.sql` if the item above is followed.
- [ ] Before setting `RETENTION_JOB_SECRET` or `RETENTION_TIMER_SECRET`, or serving `/api/sync`: the privacy notice states the full retention rule (never while a membership, own or household, covers the adult; 24 months after the later of the membership's end and the last sign-in; for an account with no membership of its own, the later of when it was made and the last sign-in). That wording is in the privacy household-sharing PR. The notice says the job is not running until erasing is switched on: `RETENTION_JOB_SECRET` (32+ characters) for dry runs, plus `RETENTION_TIMER_SECRET` (32+ characters, different, the timer's alone) and `RETENTION_ERASE=1`, which the route needs for `mode: erase` and which lets the notice leave draft. Set `RETENTION_ERASE=1` only once the daily timer (`wrangler.timer.jsonc`) is deployed. All of this comes before sign-in opens, because unused sign-in records go after 30 days. If sharing is ever switched off after families have used it, set `SYNC_PAUSED=1` rather than just removing `/api/sync`, so people can still leave.
- [ ] Set `RETENTION_JOB_SECRET`, `RETENTION_TIMER_SECRET` and `RESEND_SUPPRESSIONS_KEY`, deploy the timer, which calls `POST /api/ops/retention` four times a day, and set the repository variable `TIMER_WATCH_URL`: a dry run first, then `erase` (before sign-in opens, Ben)
- [ ] Privacy notice checks, recorded in `lib/privacy-verification.ts` by a reviewed PR (no setting can skip it; a test refuses a part-filled record). Until then the notice says it is a draft, and its retention and transfer lines say "provisional":
  - Cloudflare: request logging, Logpush and other exports are off in the live dashboard, and Cloudflare's retention terms for request data match the notice
  - for Cloudflare, Stripe, and the database and sign-in provider: where data goes outside the UK, and which safeguard applies to each (UK adequacy, including the UK Extension to the Data Privacy Framework, or the UK Addendum)
  - account retention: the retention job is live and scheduled. Payment records: a plan to remove them after six years.

- [ ] Before charging, reconcile Stripe test-clock renewal dates with the paid window across leap days, UK clock changes and short months. A calendar year can differ from 365 days.

Live-charging holds (Astra, PRs 78 and 79). Ticks show what is built. Hosted proof is still required before live charging.

- [x] "End now" for a `past_due` membership cancels immediately and voids every open invoice for that subscription. The account confirms nothing more will be taken only once Stripe shows none open. An interrupted void can be finished from the account. "Cancel renewal" still stops future renewals only, as the unpaid-renewal notice explains. End now also shows while a renewal is still being paid for, and gives back a payment taken for it. “Refund this payment” inside the legal cancellation period also returns every payment made since under the same contract (`refundedTogether`).
- [x] G1 tests compare checkout, membership terms and both confirmation formats for all three plans in December 2026 and January 2027, including refunded records (`tests/subscription-disclosures.test.tsx`). AI review until revenue; solicitor review after revenue (Ben, 13 Dec)
- [x] G2 cooling-off email matches the account controls in tests with mocked Stripe. “End now” clears the unpaid renewal and automatically refunds a payment taken during cancellation. “Cancel renewal” alone leaves it due. Paid renewals use “Refund this payment”. AI review until revenue; solicitor review after revenue (Ben, 13 Dec)
- [x] A full refund in the Stripe dashboard also ends the subscription (`endRefundedSubscription`). PR 85 is included in `ultimate` (`aade58f`). In either webhook order, `refundPaymentsAfterRefund` leaves earlier payments alone and refunds payments captured at or after the first full refund. A partial refund on one of those payments still needs manual review (503). See [webhook tests](../../tests/billing-subscription-webhook.test.ts).
- [x] G6 tests cover recording cancellation before Stripe, independent acknowledgement retries, refund recovery and deadline alerts to Ben. See the [email and postal procedure](../notices/NOTICES.md#cancellations). Hosted rehearsal remains open. AI review until revenue; solicitor review after revenue (Ben, 13 Dec)
- [x] The notices job schedules both yearly reminders from 30 and 7 days before renewal, with the date, price and cancellation instructions (PR 104).
- [x] G3 local tests cover the original order across midnight, renewal liability, delayed capture, dispatch and delivery, separate statutory and promised dates, and the leap-year correction cutoff. AI review until revenue; solicitor review after revenue (Ben, 13 Dec)
- [x] G8 local tests cover the buyer’s downloadable confirmation, late one-off cancellation dates, the longer working-day promise, cancellation record and one-off checkout (`tests/gift.test.tsx`, `tests/checkout.test.ts`). PostgreSQL and hosted verification remain open.
- [x] After the correction window closes, purchase confirmations and renewal notices give fixed cancellation deadlines (PR 109). The confirmation instructions now omit the later-date clause whenever the later-arrival extension is absent.
- [x] Account tests hold pending refunds and superseded cancellations. The account checks cancellation, undo and refund results against the adult’s own membership before displaying success.
- [x] Offline tests check the fresh checkout’s recorded start request, confirmation timestamp and migration list. Signed event tests require the database to report the event applied or queued.
- [ ] Rehearse December 2026 and January 2027 contracts on hosted Stripe test clocks with approved test inboxes. Verify checkout, purchase confirmation, both reminders on the schedule above, the post-renewal notice, a failed collection, one-step cancellation, End now and refund. Confirm delivery of each acknowledgement and check delivery failure and retry against the [notices runbook](../notices/NOTICES.md).
- [ ] Team 12 and Ben must verify the sending domain and address and rehearse signed `email.sent`, `email.delivered` and `email.bounced` events at `/api/notices/events`. Check dispatch and delivery separately. Provider acceptance alone must leave access closed. Test the saved-copy path separately.
- [ ] Apply the [hosted SQL list](HOSTED_SETUP_NOTES.md) in order before deploying. Verify the hosted checkout records the buyer’s tick in `kws_start_requests` (`kws_start_now.sql`, CCR 2013 reg 36). Checkout requires `kws_note_start_now` to confirm the write.
- [ ] Check the purchase confirmation reaches the test inbox straight after payment (CCR 2013 reg 16). Verify the key information, request to start straight away, 14-day cancellation period and last day, cancellation instructions and model form (terms section 6). A Stripe receipt alone is insufficient. Without the confirmation the cancellation period can run on for up to 12 months.
- [ ] Check the delivery webhook records cancellation details for each payment. Rehearse the five-minute cancellation job and verify acknowledgement, recovery and deadline records against PostgreSQL. Route `cancellation_needs_support` and `renewal_delivery_needs_support` to support.
- [ ] Verify with a Stripe test clock that monthly reminders retain the original billing day after February (31 January, 28 February, 31 March).

Household sharing holds (Astra, PR 76 round 7: merged with sharing switched off at launch):

- [ ] BLOCKS switching sharing on (`SYNC_LIVE`): edits or backup restores while a start is pending must never be sent under "kept in this browser only" wording (a recovery-contact edit was reproduced), and a reused adult identity (a recycled person id) must never show a relative as "You". Partly fixed in PR 82 (Astra PASS WITH NOTES, but the four holds below are reproduced and still open): the starting window renews its note every minute and a start whose beats lapsed is undone (`start_interrupted`); a file restore is refused while any window is starting; each browser remembers the role and relation of the person it chose (`viewerAs`) and asks again when a synced map gives that id to someone else.
- [ ] BLOCKS serving `/api/sync` at all: `kws_retention_cover.sql` applied first (its install step notes current cover; cover lost before it cannot be known).
- [ ] BLOCKS claiming full retention coverage: abandoned auth-only sign-ups (an email kept too long) and legacy one-off cover with an end date (a joiner kept too long). Partly fixed in PR 82 (see hold 4 below): `kws_retention_followup.sql` mirrors `MEMBERSHIP_ACCESS_DAYS` (written by each real retention run) and ends legacy cover by the app's own rule; `kws_lapsed_signins` / `kws_erase_signin` delete sign-in accounts with no account row 24 months after they were made or last used, under the row's lock. The hosted rehearsal must confirm the service can delete `auth.users` rows from SQL (Supabase allows it; check before switching erase mode on).
- [ ] BLOCKS switching sharing on, Astra PR 82 review (/mnt/project-files/astra-pr82-review.md), reproduced at 51f0e98:
  1. An already-open household page can still send a private edit while a start is pending (`lib/sync/client.ts` 446-486 and 509-512; `HouseholdApp.tsx` 68).
  2. A delayed restore check can overwrite an enrolled plan.
  3. A stale "You" selection can stick to the wrong adult.
  4. Legacy cover can be worked out from a stale `kws_settings` mirror.
- [ ] Go-live: run the hosted deletion rehearsal (erase mode, including `auth.users` deletes from SQL) and apply the cover migration (`kws_retention_cover.sql`, then `kws_retention_followup.sql`) before serving `/api/sync`.
- Safe follow-ups: archived-price proofs for bound checkouts, date-dependent test fixtures.

## Production go-live blockers: Supabase project, email sender, Worker (17 Dec 2026)

Until these exist there is no sign-in and no sale. Legend: BEN = needs Ben's own sign-in, account, click or spend; SETUP = the setup thread in Ben's signed-in browser; CODE = a PR. Nothing here takes payment: `BILLING_MODE` stays `off` and `SUBSCRIPTION_BILLING_READY` stays false until the readiness review.

Company details for the Worker build settings: FRM SYSTEMS LTD, company number 17364736, 27 Ambleside Gardens, Wembley HA9 8TL. The ICO reference is in `lib/company.ts`. Leave `NEXT_PUBLIC_ICO_NUMBER` unset, or give the same reference: a different one keeps the privacy notice a draft.

1. **Production Worker in R0 (free site only).** SETUP. Deploy a production Worker, not preview or sandbox, with `KEEPWISE_RELEASE=r0`, `APP_URL=https://keepwise.uk`, `NEXT_PUBLIC_SUPPORT_EMAIL=hello@keepwise.uk`, the company settings above, `LAUNCH_ALL` unset, `BILLING_MODE=off`. Leave `KEEPWISE_HOLDING` unset so visitors see only the "opening soon" page, and follow "Quiet opening" in [CLOUDFLARE_HOSTING.md](CLOUDFLARE_HOSTING.md) before and after adding the domain. Route keepwise.uk and www.keepwise.uk to it (www forwards). Cloudflare zone: `always_use_https` on, minimum TLS 1.2 (it was off and 1.0). Keep Workers logs and Logpush off (`wrangler.jsonc` `observability.enabled=false` is a notice promise). Needs neither Supabase nor Resend, so it goes first.
2. **Resend sender.** BEN creates the account. SETUP adds the domain keepwise.uk and puts SPF, DKIM and return-path records into Cloudflare DNS; merge Resend and Zoho into one SPF record, never two. Start early: verification can take hours. Choose the EU region if offered. Create a sending-only API key. Add a webhook to `https://keepwise.uk/api/notices/events` for `email.sent`, `email.delivered`, `email.bounced`. Worker secrets: `NOTICES_SENDER=resend`, `NOTICES_FROM`, `NOTICES_REPLY_TO`, `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `NOTICES_TOKEN_SECRET`, `NOTICES_JOB_SECRET` (32+ random characters each, generated in a shell, never pasted in chat). Cron: daily `POST /api/ops/notices` about 08:00 UK (dry-run first) and `{"mode":"send","only":"confirmations"}` every 15 minutes. Stripe's upcoming-renewal and trial-ending emails stay off. Details: [NOTICES.md](../notices/NOTICES.md), "Switching it on".
3. **Production Supabase project.** BEN signs in; create `keepwise-production` in Europe (London, eu-west-2), not the sandbox. Whether to pay for the Pro plan before the first sales is Ben's call (free plan until then, given his zero-spend rule). SETUP applies the SQL files in the order in [HOSTED_SETUP_NOTES.md](HOSTED_SETUP_NOTES.md), one at a time and once each, stopping on any error; sets `SUPABASE_URL`, `SUPABASE_ANON_KEY` (publishable) and `SUPABASE_SERVICE_ROLE_KEY` (secret, Worker secret only); enables email sign-in with confirmation, Site URL `https://keepwise.uk`, redirect `https://keepwise.uk/auth/callback**`, 8-digit code, 600 second expiry, the two templates from section 2, and custom SMTP `smtp.resend.com` port 465, user `resend`, password the Resend key, sender `hello@keepwise.uk`.
4. **Rehearsal.** With sales off and a test inbox, run `npm run rehearse:hosted`; tick only what passes. One test sign-in code and one test email must reach Ben's inbox, not spam, and show as delivered in the ledger.
5. **Then CODE.** Fill `lib/privacy-verification.ts` in one reviewed PR (database region London, email sender Resend, the other provider lines in `/mnt/project-files/team-2/privacy-record-draft-2026-12-17.md`), and update the privacy notice for the opt-in emails and Resend.

Stripe live keys and the live webhook stay for the readiness review, never earlier.

Live keys, DNS, publishing, real emails and spending stay with Ben.

## Membership holds recorded with the invoice-window fix (18 Dec 2026)

PR 154 fixes the five earlier holds (R0 email transfer, unpaid terms, first-phone opt-in, renewal order, refund deadline). The renewal window now comes only from verified paid invoices. Neon's reviews of 18 Dec left these items open. Payments stay off until the 8 Jan review, and the first must be fixed before any one-off purchase is sold, and the others are safe to accept at launch:

1. **Manual purchase plus a redeemed gift year.** A one-off (non-subscription) purchase that also has gift cover takes its renewal window (`canRenew`) from the gift-extended end date. No one-off non-gift memberships are on sale, so this cannot happen at launch. Fix before any one-off purchase is sold: use the purchase's own period end, not the gift-extended end.
2. **A stale `past_due` stays shown after the renewal is paid.** We cannot tell a stale `past_due` from a fresh one from our invoice list alone, so a `past_due` subscription always shows the failed-payment state with End now until Stripe's status read clears it (the same as before PR 154). The better display needs a stored `pastDueSince` (or failing invoice id) set on `invoice.payment_failed` and cleared on leaving `past_due`, plus a schema change. Not needed for launch.
3. **Receipt text after a lagging payments read.** If the invoice list lags behind the access window, the account page can say access has ended while library access is still open. Access itself is decided separately in `lib/access.ts`.
