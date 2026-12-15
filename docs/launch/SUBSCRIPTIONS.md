# Auto-renewing memberships: design (wave 1, team 2)

**Status (Tier 2).** Founding subscription code is in place. Each PR needs a separate Codex review. Live charging stays off until the launch checks below pass.
Owner: team 2 (money, account, legal).
Decided by Ben, 6 Dec 2026 (plan of record, "Membership + Decisions").

## What Ben decided

| Item | Decision |
|---|---|
| Founding membership | £79 for the first year. Access starts at payment and the year runs 365 days from then (Ben, 11 Dec 2026: "Charge on the day access starts"; sales open only when the ready gate passes). |
| Renewal | Subscriptions renew automatically. Prepaid gifts are excluded. Founding renews at £99/yr unless Ben sets a founding renewal price, so the renewal price is a setting. |
| Standard price | £9.99/month or £99/year. Not shown during the founding sale. |
| Refund | In full within 14 days of **payment**, for any reason, plus statutory rights. This applies to every payment, renewals included. |
| Seller | The limited company named by `NEXT_PUBLIC_LEGAL_NAME`. The site cannot go live until the ICO registration is in the company's name. |
| Wording | "Does not renew by itself" is removed everywhere. |
| Legal review of the 1 Jan 2027 subscription rules | AI review until revenue; solicitor review after revenue (Ben, 13 Dec) |

## Standalone gift membership (Ben, 13 December)

A gift costs £99 once and never auto-renews. Use a one-time GBP Stripe price matching `offer.giftPence` in `lib/pricing.ts` for `STRIPE_PRICE_GIFT`. The founding coupon never applies. Apply `kws_gift.sql` after `kws_retention_followup.sql`. Both `/gift` and its POST stay closed while `SUBSCRIPTION_BILLING_READY` is false, including in test mode. Checkout remains on hold for the 8 January readiness review.

The buyer acknowledges the lock before payment, and Stripe repeats it beside the payment button. For this one-off purchase the cancellation terms are shown before capture, so the server uses the on-time deadline from `cancelDeadlines({ paidAt, cancelInfoAt: paidAt }).promised`. It records the deadline once from verified capture. The window runs to the end of the 14th UK day after payment, extended to the next working day for weekends and UK bank holidays. Until then the database denies issue, replacement and redemption.

A full refund request during the window cancels the unused gift before contacting Stripe. A pending request stays locked and can be retried with the same key after the deadline. Only a verified refund event marks the payment refunded. At the deadline, a gift with no refund or pending request becomes available for download on `/gift`. Only the code hash is stored. Replacement invalidates the previous code.

Redemption starts 365 days of household access without creating or changing a subscription. **A later provider refund records the financial reversal but cannot revoke a redeemed gift or shorten the recipient’s year.** An unused code is cancelled on refund. Erasure detaches the buyer or recipient without reopening a spent code or ending another household’s gift.

## The law we build to from day one

The DMCC Act 2024 subscription contract rules (Part 4, Chapter 2) are expected to commence in 2027; sources differ between January and spring. We build to them now:

1. **Before payment**, the checkout shows clearly:
   - that the membership renews automatically
   - the renewal price and date
   - how often it renews
   - how to cancel
2. **Renewal reminders** on a durable medium (email), with the date, the price and how to cancel.
   - Yearly plans get **two** separately timed reminders (s259(6)–(8)): an earlier additional notice, and a second one shortly before renewal. The schedule below applies to both founding cohorts.
   - Monthly plans get a reminder every six months.
3. **One-step online cancel**, at any time, from the account page. No call and no retention maze.
4. **Fresh cooling-off after a yearly renewal (s264–266).**
   - **Deadline.** The period runs to the end of the 14th day beginning with the day after renewal, counted on the UK calendar (Europe/London). It is modelled separately from our commercial "14 days from payment" refund, and a request is accepted if either one applies.
   - **Effect.** A cooling-off cancellation ends the contract **immediately**: the subscription is cancelled now, not at period end, and access closes. The refund is tracked separately until Stripe confirms it, so a slow refund never leaves an active contract or a further renewal charge.
   - **Notice (s266).** On the first day of the period, or as soon as practicable, a separate cooling-off notice is sent. It explains the right, the dates, how to cancel and what is refunded. Stripe's receipt or renewal email does not count as this notice.
5. **Refunds paid within 14 days** of the request.

**Subscription access starts at payment** (Ben, 11 Dec 2026, replacing the 6 Dec 18 Jan 2027 start). The standalone gift follows the lock rule above. Checkout shows the whole bargain beside the buy button (`foundingKeyInfo`): today's total, start today, first renewal date and £99, yearly frequency, reminders, how to cancel, refunds (our promise for every payment, on top of statutory rights; no statutory renewal right is claimed for contracts made before 1 Jan 2027), and who the household is. Below it, an unticked, required box records the buyer's express request to start straight away (`START_NOW_LABEL`, stored in `kws_start_requests`). The 14 days to cancel any payment end at the end of the 14th UK day after the day of payment (`commercialRefundEnds`); the first renewal is 365 UK days after the payment day at the same clock time (`foundingFirstRenewal`), so the date shown at checkout is the date charged.

## Approach: Stripe Billing subscriptions (generally available features only)

Stripe's "trial offers" feature, which charges a different price for the first period, is in private preview, so we don't use it. We use stable features instead.

- **Prices (test mode first):**
  - `STRIPE_PRICE_YEAR` (£99/yr)
  - `STRIPE_PRICE_MONTH` (£9.99/mo)
  - `STRIPE_PRICE_FOUNDING_RENEWAL` (optional; defaults to the yearly price)
- **Founding first year.**
  - Checkout uses `mode=subscription` on the yearly renewal price, with a once-only coupon (`STRIPE_COUPON_FOUNDING`, duration `once`) that brings the first invoice to £79.
  - After the first invoice is paid, the server moves the first renewal to *access start + 365 days*. It does this with `trial_end` and `proration_behavior=none`, which charges nothing.
  - Access start is the payment time.
  - The amounts and dates are fixed in config (`lib/pricing.ts`) and checked against Stripe before the redirect, just as the current one-off checkout checks amount and currency.
- **Standard plans.** Checkout uses `mode=subscription` on the monthly or yearly price, with no coupon.
- **Access.**
  - Access comes from our own records, not from the browser.
  - A paid, unrefunded invoice grants access to the end of its period, and access stays open while the subscription is `active` or `trialing`.
  - Founding access opens at payment. (The account page still says "Your membership opens on …" for any window that starts in the future, which no founding checkout now creates.)
- **Cancel.**
  - `POST /api/account/cancel` (same-origin, signed in) sets `cancel_at_period_end=true` and shows the end date.
  - Undo is allowed until that date.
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

  The event store keeps its present rules: verified signature, events applied once and in order, provider objects re-fetched, and no metadata trusted for ownership.
- **Database.** A new migration adds `subscriptions` (provider ids, plan, status, period end, cancel flag), and `billing_intents` gets an `invoice_id` per paid period. The old fixed £49/£29 amount checks are replaced by the configured plan amounts. This needs its own careful migration and is run on disposable PostgreSQL first.

## Renewal reminder emails

KeepWise sends both reminders via the daily notices job. We email you about 30 days and again about 7 days before each yearly renewal, with the date, the price and how to cancel.
This is the only reminder schedule. Keep Stripe’s upcoming-renewal and trial-ending emails off. Leave payment receipts on.
The founding payment starts a paid year even though Stripe uses `trial_end` to set the first renewal date.

Use the UK payment day, never a common start date. These examples follow `foundingFirstRenewal` (365 UK days)
and `DEFAULT_WINDOWS` in `lib/notices/schedule.ts`. The schedule test checks the dates and wording against the job.

| Paid and started | First renewal | Early email | Second email |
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

## Wording changes (need Ben's approval)

- **Terms section 5:** auto-renewal, the renewal price and date, the reminder, cancel any time from the account page, and the cooling-off period after renewal.
- **Terms section 4:** founding price and standard prices.
- **Checkout:** the pre-payment summary above.
- **Offer, pricing and standing copy:** remove "does not renew by itself".

## Order of work (separate PRs, each Tier 2)

1. Config and wording: pricing config (founding, year and month, renewal price setting, founding start date) and all copy, with the checkout summary. Checkout stays off.
2. Migration and webhook projection for subscriptions, on a local PostgreSQL stand-in with tests.
3. Checkout in subscription mode (founding and standard), with the first-renewal date move.
4. One-step cancel and undo on the account page, refunds for each payment (invoice-bound refund adapter), and immediate cooling-off cancellation with the calendar-day deadline.
5. Rehearse KeepWise confirmations, reminders and post-renewal notices before sales open.

### As built: steps 2 and 3 (founding only)

- **Settings.** `STRIPE_PRICE_SYSTEM` is the yearly £99 recurring GBP price. Setting `STRIPE_COUPON_FOUNDING` (a £20, duration `once` coupon) switches the first purchase to subscription mode. Without the coupon, checkout stays on the old one-off path. Standard plans and `STRIPE_PRICE_FOUNDING_RENEWAL` come later; the founding renewal amount is `offer.foundingRenewalPence`.
- **Database.** `supabase/migrations/kws_subscriptions.sql` adds `billing_subscriptions`, `billing_payments` (one row per paid invoice) and `billing_subscription_events`. It also adds three service-only functions: `kws_bind_subscription`, `kws_apply_event` and `kws_access_window`. It replaces the planned `invoice_id` column on `billing_intents`. **Deploy order:** apply the migration before deploying the code, because the session reads `kws_access_window` on every signed-in request.
- **Checkout completion.** `checkout.session.completed` for a paid subscription session works in this order:
  1. It verifies the subscription, its first invoice and the captured payment.
  2. It binds the subscription to the intent, with access from the payment time.
  3. It moves the first renewal to 365 days after that with `trial_end` and `proration_behavior=none`.
  4. It answers 204.
  Both writes are idempotent, so a retry finishes the job.
- **Webhooks.** `lib/billing/subscription-events.ts` handles four kinds of event:
  - `invoice.paid` records one paid period. Founding's first period ends at the moved renewal date. Expected amounts come from the plan, and £0 trial invoices are ignored.
  - `invoice.payment_failed` records the subscription's state.
  - `customer.subscription.updated` and `customer.subscription.deleted` record the subscription's state.
  - Refunds of subscription payments are resolved through `invoice_payments`, and only full refunds are recorded.
  Anything unexplained is held with a 503 response.
- **Access.** `lib/auth/session.ts` reads the window. `lib/access.ts` keeps the library closed until access starts.

### As built: step 4 and erasure

- **Account page and `POST /api/account/membership`.** The membership card on the account page offers three actions: one-step cancel (`cancel_at_period_end`), undo, and refund-and-end for any payment still inside a right.
  - The refund rights are the 14-day commercial right and, for a renewal, cooling-off to the end of the 14th UK day.
  - Refund-and-end first ends the subscription, recording `cancellation_details[comment]=kws-refund:<pi>` at Stripe. It then refunds the payment in full with the key `kws-refund-<pi>`.
  - A retry of an accepted request finishes after the deadline, and the card offers "Finish my refund" for that case.
  - Our records change only through the verified webhooks.
- **Erasure** (`kws_erasure.sql`, apply after `kws_subscriptions.sql`). Erasure is refused while a membership can still renew (`subscription_live`). Once the membership has ended, the adult's id and subject are removed from `billing_subscriptions`, and the financial rows stay.
- **Accounts with no membership of their own, and household cover** (`kws_inactive_retention.sql`, apply after `kws_household_access.sql`, then `kws_retention_cover.sql`). `kws_account_due` decides for everyone: never while a household membership covers the adult; otherwise 24 months after the latest of their last sign-in, their own rule, and the end of any household cover that had actually started (`kws_household_cover`: every subscription of every co-member on its own, plus legacy one-off memberships, so neither a second payer nor the same payer's next subscription can hide cover that just ended). The own rule is the membership end + 24 months (`kws_membership_due`), or, for an account with no membership of its own, 24 months after it was made. Every anniversary is worked out on its own. Household cover is remembered when it ends (`kws_cover_seen`, written by triggers when a browser is removed, or a payer's subscription or payment changes or is deleted; no role can read it), so a removal, refund or the payer's deletion never makes an adult due at once. Adults with a one-off purchase or paid intent are never auto-erased. `kws_erase_lapsed` locks, in order, the subscriptions and then the users rows of the adult and everyone who shares a household with them, then the adult's sign-in row and sync browsers, and only then re-checks; a sign-in, a co-member's renewal or an approval in flight makes it wait and then refuse. It takes the job's read-only Stripe proofs that each abandoned unpaid checkout ended (as self-service deletion does); an account whose checkout may still be paid is held for the next run.
- **Pausing household sharing** (`SYNC_PAUSED=1` with `/api/sync` off the launch list). Nothing new is shared and no library access comes from a household (`lib/sync/switch.ts` is the one switch for the API, the session, the sharing screen and both legal pages). `/api/sync` accepts only "leave", the account page offers "Leave shared households" (`kws_leave_households`, `kws_household_leave.sql`: takes the adult's join lock, removes every browser household by household, and raises `leave_incomplete` rather than report success while any browser is still listed; the account page confirms only when its own count is zero). A browser still in a household while paused is told on the Household page that its changes would be sent if sharing resumes, and the legal pages keep describing what is held until it is gone. Never serve sharing on the preview site.
- **Household access** (`kws_household_access.sql`, apply after `kwsync_household.sql`). The membership is for the whole household. An adult with no membership or purchase of their own, whose browser is approved in a member's sync household, gets that member's access window (`kws_household_window`; the latest window if several adults pay). A pending join request opens nothing. Leaving, removal or erasure closes it at once, and it never passes through a second household. The account page says the access comes from the household and shows no billing controls. An adult who uses household access keeps `hasPaidPurchase` false, so they can still buy their own membership and are never offered someone else's renewal. If the household window and their own both exist, an open window wins; if neither is open, their own standing shows.
- **Retention** (`kws_retention.sql`, apply after `kws_erasure.sql`). The privacy notice will keep an account "until you ask us to delete it, or 24 months after your membership ends" once this job runs. Until then it says the automatic step is planned.
  - `kws_membership_due(adult)` covers only paid auto-renewing memberships. That means at least one paid invoice, and every subscription in a terminal status (canceled or incomplete_expired) with `ended_at` set. Each subscription's own anniversary is its `ended_at` + 24 months, worked out in UTC (29 Feb ends fall due on 28 Feb), and the latest anniversary is the due time.
  - **One-off members are not covered.** An adult with any one-off membership (a legacy purchase, a legacy subscription row, or a paid intent outside a subscription) is never listed. Sign-in works out their access from payment times and `MEMBERSHIP_ACCESS_DAYS`, which can be open-ended. None had been sold when this was written. If any exist when the job is switched on, a person reviews them monthly, or the notice is changed to say how they are handled, before the job runs.
  - Each membership is due on its own anniversary: `ended_at + 24 months`, inclusive. PostgreSQL clamps 29 February to 28 February, so nothing is deleted early. `kws_lapsed_members(at, …)` lists due adults in pages. `kws_erase_lapsed` re-checks under the erasure locks and then runs `kwe_erase_account`, so a membership bought, renewed or revived after listing stops it. Both refuse a missing `at`, or one later than the database's clock. The app passes its clock minus one minute.
  - `POST /api/ops/retention` with `Authorization: Bearer $RETENTION_JOB_SECRET` (32+ characters; the route is off without it) and `{"mode":"dry-run"}` or `{"mode":"erase"}`. Each run first finishes any erasure whose provider deletion did not complete, by the job's stored id. It then pages through due adults.
  - **Limit:** a run handles at most 1,000 due adults and starts from the beginning each time. Held adults (for example an open checkout) are retried every run. If 1,000 or more were ever held at once, later ones would wait. The run reports `held`, so watch that number. A cursor kept between runs is the fix if it ever matters.

### Hosted subscription rehearsal (B3, Tier 2)

Run `npm test -- tests/hosted-rehearsal-run.test.ts` for the offline version. It uses fake Stripe, browser, session and database responses, the real membership POST handler and signed test deliveries through the webhook handler. The fake sends the same renewal twice and delivers an older subscription update after expiry. Check for one renewal and no restored access. This leaves the hosted release checks below open.

For a hosted run, use only Ben’s isolated Stripe **TEST** sandbox and approved test inboxes. Follow [HOSTED_SETUP_NOTES](HOSTED_SETUP_NOTES.md) for browser access, `REHEARSAL_APP_URL`, `REHEARSAL_EMAIL` and `REHEARSAL_STRIPE_TEST_KEY`. Use Node 24. Deploy the invoice and refund export (B1) first. Supply `REHEARSAL_SUPABASE_URL` (the sandbox project’s HTTPS origin, without a trailing slash) and `REHEARSAL_SUPABASE_KEY` in the runner environment only. The independent read needs permission to select the matching `billing_payments` row and its linked `billing_subscriptions` row. Keep the key out of the browser and logs. Do not change grants or use production credentials.

1. Run `npm run rehearse:hosted` with a **fresh, disposable adult**. This run deletes the account. Sign in at the private prompt. The runner requires an empty invoice-aware export and a subscription checkout before entering test card details.
2. After the paid library opens, the runner checks the first invoice, ledger, membership card, receipt, export and First Phone access. It posts `action=refund` and that invoice to `/api/account/membership` using the signed-in browser. It checks the cancellation marker and one successful full refund on the matching Stripe charge, waits for the webhooks, then compares the same records and checks both library routes are closed.
3. After deletion it requires the deletion receipt, signed-out library, a 401 from the export and the unlinked financial record. A held request, missing page or disagreement fails the run. Investigate before repeating with another adult.

**Separate [Stripe test clock](https://docs.stripe.com/billing/testing/test-clocks/api-advanced-usage) runs.** Ordinary Checkout creates its own customer. Each command below needs a separate disposable adult already bound to a founding subscription on a dedicated clock, with one confirmed first payment at the stated time. Set `REHEARSAL_CLOCK_ID` to that clock and sign in as its owner. Use a successful renewal fixture for December and a declined renewal fixture for January. The runner verifies the binding and the initial frozen time before advancing the clock.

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
- [ ] Before paid sales, time all five cases with Ben alone using made-up data. Cover a paying member locked out, a refund, lost browser data, incorrect advice and safeguarding misdirection. Track the oldest unresolved case, escalation and recovery. Use billing references only and record no family incident details.

### Before `SUBSCRIPTION_BILLING_READY` can be switched on (live sales)

Code (Team 2):
- [x] Subscription records, verified webhooks and the invoice-bound refund adapter (PR 8)
- [x] Founding subscription checkout with the once-only coupon and the first-renewal move (PR 8)
- [x] One-step cancel, undo and refunds with the UK cooling-off deadline (PR 11)
- [x] G5 [Support script](BREACH_CANCELLATION.md) records breach dates and 12-month limits and compares multi-invoice remedies beyond the ordinary refund window (`tests/breach-cancellation.test.ts`). AI review until revenue; solicitor review after revenue (Ben, 13 Dec)
- [x] Erasure for subscribers
- [x] Retention: remove accounts 24 months after an auto-renewing membership ends (`kws_retention.sql`, `/api/ops/retention`), switched off until the secret and schedule are set
- [ ] A hosted test-mode rehearsal against real Stripe test objects: buy, webhook, renewal (test clock), cancel, refund

Settings and accounts (Ben):
- [ ] Stripe test keys and webhook secret for the rehearsal, then live ones
- [ ] Stripe: £99 yearly price, a £20 `once` coupon, email receipts on. Keep Stripe’s upcoming-renewal and trial-ending emails off.
- [ ] Check the [seller settings](HOSTED_SETUP_NOTES.md) and set `NEXT_PUBLIC_SUPPORT_EMAIL=hello@keepwise.uk` before building. Confirm the company name, number, place of registration, registered office, trading address, support email and any VAT wording on checkout, terms, privacy, receipts and notice emails. Check the company's ICO number on the privacy notice.
- [ ] Apply `kws_subscriptions.sql`, then `kws_erasure.sql`, then `kws_retention.sql`, then (after the sync migrations) `kws_household_access.sql`, `kws_household_leave.sql`, `kws_inactive_retention.sql` and `kws_retention_cover.sql`, before deploying the code. The full order is in `HOSTED_SETUP_NOTES.md`.
- [ ] Apply `kws_retention_cover.sql` before `/api/sync` is ever served: cover lost before it is applied cannot be known (on install it notes everyone's current cover).
- [x] Legacy one-off memberships (a paid checkout with no subscription, or a paid purchase) count as open household cover in `kws_household_cover` until refunded or deleted (their end depends on `MEMBERSHIP_ACCESS_DAYS`, which the database can't see; unset means access never ends), and refunds or deletions of them note cover first (triggers on `billing_intents` and `purchases`), so their joiners are kept like any other. No sync household can predate `kws_retention_cover.sql` if the item above is followed.
- [ ] Before setting `RETENTION_JOB_SECRET` or serving `/api/sync`: the privacy notice states the full retention rule (never while a membership, own or household, covers the adult; 24 months after the later of the membership's end and the last sign-in; for an account with no membership of its own, the later of when it was made and the last sign-in). That wording is in the privacy household-sharing PR. The notice says the job is not running until erasing is switched on: `RETENTION_JOB_SECRET` (32+ characters) for dry runs, plus `RETENTION_ERASE=1`, which the route needs for `mode: erase` and which makes the notice say it runs monthly. Set `RETENTION_ERASE=1` only together with the monthly erase schedule. If sharing is ever switched off after families have used it, set `SYNC_PAUSED=1` rather than just removing `/api/sync`, so people can still leave.
- [ ] Set `RETENTION_JOB_SECRET` and schedule a monthly `POST /api/ops/retention`: a dry run first, then `erase` (go-live step, Ben)
- [ ] Privacy notice checks, recorded in `lib/privacy-verification.ts` by a reviewed PR (no setting can skip it; a test refuses a part-filled record). Until then the notice says it is a draft, and its retention and transfer lines say "provisional":
  - Cloudflare: request logging, Logpush and other exports are off in the live dashboard, and Cloudflare's retention terms for request data match the notice
  - for Cloudflare, Stripe, and the database and sign-in provider: where data goes outside the UK, and which safeguard applies to each (UK adequacy, including the UK Extension to the Data Privacy Framework, or the UK Addendum)
  - account retention: the retention job is live and scheduled. Payment records: a plan to remove them after six years.

Live-charging holds (Astra, PRs 78 and 79). Ticks show what is built. Hosted proof is still required before live charging.

- [x] "End now" for a `past_due` membership cancels immediately and voids every open invoice for that subscription. The account confirms nothing more will be taken only once Stripe shows none open. An interrupted void can be finished from the account. "Cancel renewal" still stops future renewals only, as the unpaid-renewal notice explains.
- [x] G2 cooling-off email matches the account controls in tests with mocked Stripe. “End now” clears the unpaid renewal and automatically refunds a payment taken during cancellation. “Cancel renewal” alone leaves it due. Paid renewals use “Refund this payment”. AI review until revenue; solicitor review after revenue (Ben, 13 Dec)
- [x] A full refund in the Stripe dashboard also ends the subscription (`endRefundedSubscription`). In either webhook order, `refundPaymentsAfterRefund` compares capture times with the first full refund time (PR 85). It leaves earlier payments alone and refunds payments captured at or after that time. A partial refund on one of those payments still needs manual review (503).
- [x] G6 tests cover recording cancellation before Stripe, independent acknowledgement retries, refund recovery and deadline alerts to Ben. See the [email and postal procedure](../notices/NOTICES.md#cancellations). Hosted rehearsal remains open. AI review until revenue; solicitor review after revenue (Ben, 13 Dec)
- [x] The notices job schedules both yearly reminders about 30 and 7 days before renewal, with the date, price and cancellation instructions (PR 104).
- [x] G3 local tests cover the original order across midnight, renewal liability, delayed capture, dispatch and delivery, separate statutory and promised dates, and the leap-year correction cutoff. AI review until revenue; solicitor review after revenue (Ben, 13 Dec)
- [x] After the correction window closes, purchase confirmations and renewal notices give fixed cancellation deadlines and omit the later-arrival extension (PR 109).
- [ ] Rehearse December 2026 and January 2027 contracts on hosted Stripe test clocks with approved test inboxes. Verify checkout, purchase confirmation, both reminders on the schedule above, the post-renewal notice, a failed collection, one-step cancellation, End now and refund. Confirm delivery of each acknowledgement and check delivery failure and retry against the [notices runbook](../notices/NOTICES.md).
- [ ] Sender setup: the Resend domain, signed delivery webhook and sender address (Team 12), so delivery (not acceptance) opens access and starts the cancellation clock.
- [ ] Monthly plans only: the billing anchor (`lib/pricing.ts`) must give Stripe's next charge date (a 31 January start bills 31 March, not 28 March) before standard monthly memberships are offered. Founding-only sales are unaffected.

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
- Safe follow-ups: archived-price proofs for bound checkouts, founding future-window wording, date-dependent test fixtures.

Live keys, DNS, publishing, real emails and spending stay with Ben.
- [ ] Apply `kws_start_now.sql` and verify that a hosted test checkout leaves a `kws_start_requests` row for the buyer's tick to start straight away (CCR 2013 reg 36). Checkout requires `kws_note_start_now` to confirm the write.
- [ ] Check the purchase confirmation reaches the test inbox straight after payment (CCR 2013 reg 16). Verify the key information, request to start straight away, 14-day cancellation period and last day, cancellation instructions and model form (terms section 6). A Stripe receipt alone is insufficient. Without the confirmation the cancellation period can run on for up to 12 months.
- [ ] Check the delivery webhook records cancellation details for each payment. Apply the notices migrations in `HOSTED_SETUP_NOTES.md` order and route `renewal_delivery_needs_support` to support.
