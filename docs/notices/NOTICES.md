# KeepWise notices and email (Team 2)

What KeepWise emails, why, and how to switch it on. Code: `lib/notices/**`, routes under `app/api/notices/**`,
`app/api/ops/notices`, pages `/library/emails` and `/emails/unsubscribe`, tables in `supabase/migrations/kwn_notices.sql` and `kwn_confirmation.sql`. Apply `kwn_renewal_support.sql` after both for the daily support report.

## What we send

| Email | Who gets it | Can they turn it off? | Why |
| --- | --- | --- | --- |
| Sign-in code | Anyone signing in | No (they asked for it) | Sent by the sign-in provider from its own template (`sign-in-email.html` here) |
| Cancellation acknowledgement | The paying adult on cancelling renewal, ending immediately or requesting a refund, and a gift buyer on cancelling an unused gift | No | A record of the end date and what happens to payments. A refund of a Plus upgrade gets a second one once it is settled whether Family carries on, key `<request>:outcome` (CCR reg 32(4), DMCC s261) |
| Purchase confirmation | Every buyer, straight after the first payment (the webhook asks for it; a 15-minute run retries; it stays due until sent, even after a refund) | No | CCR 2013 reg 16: what the membership is (terms s2), prices, the request to start straight away in the words the buyer ticked, the 14-day cancellation period with its last day, how to cancel, the model cancellation form, limits and complaints. The membership opens only once it has been delivered, or the buyer has downloaded the copy the library shows and pressed "open your library" (the download alone opens nothing, because it can break off) (reg 16(4)(b)). Without it the cancellation period can run for up to 12 months |
| Gift confirmation | Every gift buyer, straight after payment (`kwn_due_gift_confirmations`; the same retries; only gifts paid for in the mode this site uses, and real ones if billing is off), unless they have said on the gift page that they have the file, or the gift is refunded or used | No | CCR 2013 reg 16. It never carries the code, and changes no lock, refund or release date |
| Renewal reminder, early | Yearly members, on the first reminder day below (or the next eligible run) | No, while the membership renews | DMCC Act 2024 s259 (extra notice for 12-month contracts) |
| Renewal reminder, second | Yearly members, on the second reminder day below (or the next eligible run) | No, while the membership renews | DMCC Act 2024 s259 |
| Renewal reminder, monthly | Monthly members, between 7 and 3 days before the last renewal in each six months | No, while the membership renews | DMCC Act 2024 s258 (the last payment in each six months from the contract) |
| Renewal cooling-off notice | Anyone whose membership has just renewed, from the renewal date (paid yet or not) until the notice is sent; never once the renewal is refunded or the membership has ended | No | DMCC Act 2024 s266 for yearly contracts made from 1 Jan 2027 (a separate notice on the first day of the cooling-off period); our own promise for earlier contracts and monthly renewals, and the email says so |
| Declined renewal payment | Anyone whose renewal payment Stripe says is past due, once, within 14 days of the renewal. Not sent until its wording is approved (`lib/notices/wording.ts`) | No | Not required. Kept apart from the cooling-off notice, which must be given separately from other information (s266) |
| Family check-in reminder | Members who ticked it, once a quarter | Yes: `/library/emails` or the link in each email (RFC 8058 one-click) | Opt-in |
| Weekly scam radar | Sign-up closed. Existing choices are retained. The job requires a valid issue for the current UK week. | Yes, as above | Opt-in |
| Yearly re-check reminder (dark, [KW-RECHECK](../YEARLY-RECHECK.md)) | Members who ticked it on the household page, once a year from opting in. Never queried while `KEEPWISE_YEARLY_RECHECK` is off, and off in production | Yes: the card on the household page or the link in each email (RFC 8058 one-click) | Opt-in |

Keep radar off the choices form and reject radar submissions until Team 12 confirms a named editor,
cover and a valid issue for the next UK week. The first eligible week starts after sign-up.
Adding an issue to `RADAR_ISSUES` alone does not reopen sign-up.

Rules: no marketing; no household content in any email (the plan stays on the family's device); no tracking
pixels or tracked links; statutory facts (date, price, how often, how to cancel) come first and stand out.
The subscription rules apply to contracts made on or after 1 January 2027 (DBT draft guidance). For a
membership bought before then (December 2026 founders) the renewal reminders and the 14 days after a renewal
are our own promise (terms s6), and their emails say so instead of "the law requires it"
(`underDmcc` in `lib/billing/subscription.ts`, contract date from `kwn_contract_made`).

Use `kwn_payment_dates` to check the original order, renewal liability, capture, dispatch and delivery.
`info_duty_met` is what a person found when they checked the information given for a payment, and `info_corrected_at` when the first
compliant correction went. Record both with `select kwn_note_info_duty(:invoice, false, :corrected_at)`, or `true` and null if the duty was met.
They take precedence over timing. While they are empty the calculation gives the longest period the law could allow, and the emails say
only that we count it that way, never that we broke or met a duty. Never record a notice that quotes the longest
date as the correction: the account would then close the right earlier than that email promised. Investigate missing
dispatch events, bounces and corrections sent on a different UK date from the dated notice. An on-screen
copy counts once it has been downloaded and the buyer says so. A later delivery can extend the commercial promise within the correction window.

Yearly members are emailed between 30 and 8 days before each yearly renewal, and again between 7 and 3 days before it, with the date, the price and how to cancel.
Both emails come from KeepWise. The days are UK calendar days, set in `REMINDER_DAYS` in `lib/billing/subscription.ts` and `kwn_reminder_days` in
`kwn_sending_fixes.sql`. Every reminder, renewal, cancellation and refund date is worked out in those two files, and both are tested against
`tests/fixtures/renewal-dates.json`. Change all three together. The public words are in `lib/notices/schedule.ts`.
Until Ben approves CLM-400-215 and 216 the site keeps the earlier line, which is still true:
We email you between 30 and 8 days before each yearly renewal, and again in the 7 days before it, with the date, the price and how to cancel.
See the [December and January payment examples](../launch/SUBSCRIPTIONS.md#renewal-reminder-emails) for first renewal and reminder dates.

Before sales, check both founding cohorts against those examples. Compare the checkout summary,
account page and purchase confirmation with the dates and cancellation link in both reminder emails.
Record the UK send dates and delivery events in the restricted rehearsal record. Verify that Stripe's
upcoming-renewal and trial-ending emails are off in the target account. A payment receipt is separate.
If a reminder fails, use the recovery steps below. Do not switch on a second sender.

Standard yearly memberships use the same two windows. Monthly memberships use only the final window, and only
before the last renewal in each six months. Because the reminder keeps to the last renewal in each, two reminders can be a little over six months apart.
The first six months start the day after the contract, and each later six
months the day after the renewal the last reminder was for (s258; `kwn_last_reminder_renewal` in `kwn_sending_fixes.sql`).
Days are UK days, so it is usually every sixth renewal, but a contract made late on a winter evening can have five.
The government's example: a contract made on 1 June needs a reminder before 1 December and before 1 June
([final guidance, December 2026, section 4.4](https://www.gov.uk/government/publications/subscription-contracts)).
If that reminder never arrives, the next payment gets one instead.

Everyone whose membership will renew gets reminders, even with a payment outstanding, because they will owe the next one too. Members who have
asked to cancel, or whose membership has ended or never started, get none. Both annual plans follow the yearly schedule. Monthly Family uses the
monthly schedule. The price is the one agreed at checkout. The comparison is with the previous renewal, whether or not it was paid. A first
purchase and an upgrade are not renewals.

`kwn_sending_fixes.sql` puts back renewals nobody paid for from before it was applied (`kwn_rebuild_renewals`). It warns of any gap it can’t work
out. Settle those from the invoices in Stripe before the job runs.

## How a run works

`POST /api/ops/notices` with `Authorization: Bearer $NOTICES_JOB_SECRET` and `{"mode":"dry-run"}`
or `{"mode":"send"}`. Dry runs read the queue without claiming or sending. Purchase confirmations go first.
Then the job works by earliest last safe UK day. On a tie, cooling-off notices go before final reminders,
then early reminders. Opt-ins come last, and wait while a list of required emails can't be read.
A record that can't be read or written up is reported and skipped (`badRecord`), and so is one the ledger refuses (`ledger`).
The route then answers 503, so the timer tells support.

| Notice | First due | Last safe day used by the job |
| --- | --- | --- |
| Purchase confirmation | At payment | Immediately, flag any unsent on the payment day |
| Yearly early reminder | 30 days before renewal | 8 days before renewal, because the query switches to the final reminder the next day |
| Yearly final or eligible monthly reminder | 7 days before renewal | 3 days before renewal. A later one still goes, up to the day before, and is reported as late and recorded as missed |
| Cooling-off notice | At renewal | Renewal day. The 400-day lookback lets the job recover late notices and does not extend this deadline |

The day's places are kept in `notice_places`, 90 for each UTC day. The [free plan](https://resend.com/pricing) allows
100 emails per UTC day, and the rest is for other traffic such as sign-in codes. Resend counts received emails too, so
leave receiving off. `kwn_claim` and `kwn_reword` take a place in the same step as the claim, so runs that overlap can't
go over 90. A place belongs to one request to the provider: a retry under the same key uses the place it has, a new key
takes a new one, and a refusal gives its place back. Check-ins, radar, declined-payment and yearly re-check emails
stop at half of the 90, and wait when a required list can't be read. Support's own emails take at most 6 of their own
places a day through `kwn_support_place`, beyond the 90. The timer worker's support email isn't counted here.

One run makes at most 45 outgoing calls, database and provider together, because Cloudflare's free plan stops a request
at 50 (`lib/notices/request-budget.ts`). What is left waits for the next run. `kwn_not_ready` says once per run which
notices can't be taken yet, so they don't use the calls up. The five-minute cancellation run keeps some calls for billing,
refunds and gifts and starts further along the list each time. The job spaces Resend requests at
least 125 ms apart within a run, below the default [team limit of 10 per second](https://resend.com/docs/api-reference/rate-limit).
A 429 stops further attempts in that run.

Every send is claimed in `notice_sends` before the provider is called. The claim asks again whether a renewal email is still
true (`kwn_renewal_wanted`): not after a cancellation, a new renewal date or a refund of that renewal. The ledger id and attempt basis
form the provider's `Idempotency-Key`. Opt-in emails get up to 5 attempts:
a send the provider refused (`failed`, any 4xx except 409) is retried by any later run. A send whose outcome is unknown (409, because
the key is already in use, no answer, timeout, 5xx, or a run that crashed and left a claim older than 15 minutes) is retried only within 23
hours of the first attempt, inside Resend's 24-hour idempotency window, so a retry of an email that did go is
dropped by Resend. After that the row stays `unknown` or `claimed` for a person to check in the ledger, rather
than risk a second copy. Every notice the law requires (purchase confirmation, renewal reminders, renewal
notice `cooling_off`) is the exception: no attempt cap, and past the 23 hours it is retried under a new key, so a
timeout can be retried while the notice remains due. A second copy does no harm; a missing
one does. The purchase confirmation and renewal notice give a deadline counted from the UK day they go. A retry that day
keeps the words and key. On a later day it works them out afresh (new key), and none starts in the last 10 minutes of a UK
day. If the facts changed before a retry (a payment arrived, a Plus refund settled), the notice goes again at once with
what is true now and a new key. `notice_sends.words` holds only a SHA-256 fingerprint of each email with its sender and reply addresses, to tell. With no
fingerprint the retry gets a new key. An optional
email that would differ isn't sent again. `kwn_finish` takes the attempt number, so a slow run can't close a send that another run has since taken over. A renewal notice
stays due from the renewal date until it is sent; a late one states the later cancellation deadline. A refused
key also stops the run. Each email carries its ledger id and attempt basis as tags, and Resend's own event brings them back, so an
email that did go is recorded as accepted (`kwn_accepted`) even when our own record of it was lost.

## Cancellations

Apply `kwn_cancellation.sql` after `kwn_ack.sql`. The membership route queues the dated notice in
`notice_acknowledgements` before Stripe, then attempts billing and asks for an immediate send after the response.
A failed initial write holds the request without calling Stripe. Later failures leave the original request in the queue.
The notification time determines an immediate end. Cancelling future renewal uses the period end.

**Ben owns support at hello@keepwise.uk.** Check incoming mail and post daily, including weekends.
Accept any clear decision. No form or account visit is required. Match the sender to the paying adult and the
correct subscription and invoice. Keep the original message or postmark securely with the case. Use its sending
time with an explicit offset, even when read later. Keep just the opaque case reference in the database.
Check the refund window at that time. Resolve uncertain dates, identity or intervening charges promptly with
the customer. Preserve the earliest evidence and never restart a deadline on a retry.

From a trusted service session call the following function with bound parameters. Never expose it or the
service key to a browser. Choose `cancel` for stopping renewal, `end-now` for ending an unpaid renewal, or
`refund` for cancelling a paid period with a refund. Supply the invoice only for a refund, otherwise null.
Use `email` or `post` for the channel. An `end-now` also stores a `refund` for each payment that was still in its
cancellation period at that time, under the same case reference. The final true permits a new case after the checks above.

```sql
select * from kwn_request_cancellation(
  :adult_uuid, :subscription_uuid, :action, :channel, :sent_at, :invoice, :case_reference, true
);
```

Check the returned key and original time. For no row or conflicting evidence, investigate immediately and
acknowledge manually using the best verified date. Check for a prior record before retrying. After recording,
run the authenticated `POST /api/ops/notices` with `{"mode":"send","only":"cancellations"}` immediately.
Schedule this same run every five minutes before enabling sales. Test first with `mode` set to `dry-run`,
then use only the isolated test provider and approved inboxes. Dry runs make no billing or email changes.

- The job retries outstanding billing on the exact subscription using the original time and payment key.
  A pending refund stays open until provider success or verified refund evidence. Check Stripe for captures,
  open invoices and refunds before intervening. Never issue a duplicate refund. Return any overpayment to
  the original card. Confirm the outcome in Stripe and rerun the job.
- The job retries refused or ambiguous acknowledgements with backoff. A timeout reuses the same key inside
  23 hours, then gets a fresh key. Accepted mail waits for delivery or bounce. For missing delivery check the
  provider and promptly send a durable copy by a verified alternative if needed. Keep evidence in the case.
- Aim for immediate acknowledgement. Monitor 24 hours from account or email notification and the end of
  the third UK working day after posting. Refund without delay, tracking the end of the 14th UK day after
  notification. Alerts include failed or uncertain sends, unresolved billing, unconfirmed acknowledgements
  within six hours of the limit, and refunds within 48 hours. Identical alerts share a key for six hours.
- Use the alert key to check `notice_acknowledgements` and `notice_sends`. For `check_end`, reconcile the
  end date and any charges since notification, send a dated correction if needed and clear that flag only
  after recording the evidence. Never mark email delivered by hand.
- Monitor missed runs, non-2xx responses and `cancellation_needs_support` independently of the sender.
  Route these to Ben even if email is down. Inspect `select * from kwn_cancellation_work(now())` privately.
  No deputy is assumed. Rehearse sender failure, a lost completion write and recovery before live charging.

The notices tables store no email address. The job reads `users.email` at send time. Erasure deletes
the `users` row and cascades to the choices, action records, sends and deliveries.

## The timer

The site only answers requests, so a second small Worker, `keepwise-timer` (`workers/timer/worker.mjs`,
`wrangler.timer.jsonc`), runs the jobs. Nothing is reminded, retried or followed up until it is deployed.

| When (UK time) | Job |
| --- | --- |
| Every 5 minutes | Cancellation follow-up, then purchase confirmations still to send |
| Every 15 minutes, 8am to 8pm | Reminders, renewal notices and opt-in emails |
| Every 5 minutes, 8pm to 8am | Renewal notices only, so a late renewal still gets its notice that day, or minutes after midnight. A notice waits until the payment is taken or has failed, two hours have passed, or it is the last half hour of the renewal day |
| 5pm | The same run also emails support about failed, late or missed reminders |
| 3am, 9am, 3pm and 9pm | Automatic deletion, with its own key `RETENTION_TIMER_SECRET` (does nothing until `RETENTION_ERASE=1`) |

It uses one of the free plan's five schedules. Each run sends at most 12 emails, because the free plan allows
[50 outgoing requests per call](https://developers.cloudflare.com/workers/platform/limits/). The free plan also
allows 10 ms of processor time per call. Check that in the hosted rehearsal and move to the paid plan if runs are cut off.

Automatic deletion also emails each adult once, after their account and sign-in are gone, when its words (CLM-400-353) and the
screen's (CLM-400-368) are approved. Until then no email goes and the screen says so (`lib/billing/deletion-email.ts`). That email can't
be repeated, because the address has gone too, so it is tried twice at once. The deletion itself stores that it is owed, with no address
(`kwe_r113_fixes.sql`). If it fails, has no sender, can't go because the address is on Resend's list, or the run stops first, the note
stays and every run answers with the number in `X-Untold`. The timer emails support, then tells the site, which forgets the note.
Nobody can be written to by then: write the day in the private record, and check the email provider if it happens again. It isn't counted
in the day's 90 places. If the email provider is down, the cancellation run still does the refunds, answers 503 and says so in the
`x-emails-refused` header, like the other runs.

To deploy: `npx wrangler deploy --config wrangler.timer.jsonc`, then `npx wrangler secret put` for
`NOTICES_JOB_SECRET`, `RETENTION_TIMER_SECRET`, `RESEND_API_KEY` and `NOTICES_FROM` with `--config wrangler.timer.jsonc`.
Set all of them, with the same values as the site. A missing key is reported as a failed job. Check the first
runs in the Worker's Cron Events list. A job that fails twice is emailed to hello@keepwise.uk and shows
as a failed run. The same fault is emailed once a day, and a different one straight away. Three things are emailed though
the job itself ran: deletions nobody could be told about, safety holds whose day has come (`X-Holds-Due`, step 1 of "Someone asks by
email to delete an account" in the [support drill](../launch/SUPPORT_DRILL.md)), and notices sent after their last safe day (`X-Sent-Late`), such as one held over midnight.
For a late notice, count the member's time to cancel from the day it arrived, which is the date the notice itself gives. If email itself is down only the
failed run shows, so look at that list weekly.

### If the timer itself stops

A timer that has stopped can't send a warning, and neither can the 5pm support email, because the timer sends that too. So
something outside it has to look:

- `GET https://keepwise.uk/api/ops/retention` answers 200 when the timer has finished a deletion run without problems in the last
  13 and a half hours, and 503 when it hasn't or deletion is off. It needs no key and says nothing else.
- The [timer watch](../../.github/workflows/timer-watch.yml) on GitHub asks it four times a day. When the answer isn't 200 the
  run fails, and GitHub emails the person who last changed its schedule. A stopped timer is found within about 20 hours,
  before anything can be two days late. **It is off until someone sets the repository variable `TIMER_WATCH_URL`** to that address.
  Do that on the day `RETENTION_ERASE=1` is set, run it once by hand, and check that the email for a failed run arrives.
- Its limits: it only runs from the default branch, GitHub can start it late, and GitHub stops schedules in a public repository
  after 60 days with no activity. It watches deletion only, but every job is on the same timer, so a stopped timer shows here too.

## When a reminder fails

- A renewal that went ahead without its reminder delivered on one of its own days is kept in `notice_missed` and included in the
  5pm support email every day until its outcome is recorded with `kwn_settle_missed` (`kwn_r113_notices.sql`). The member may be able to cancel until the end of `cancel_until`, the day in that
  email: 12 months beginning the day after the renewal (SI 2026/1275 reg 24). It is empty for a contract made before 2027. `arrived_at` shows a late one.
  The account page can’t offer this right, so it is done by hand:
  1. Work through the [breach cancellation procedure](../launch/BREACH_CANCELLATION.md) for each one.
  2. When the member asks to cancel, use the day they first asked, even if we read it later.
  3. Record the outcome. Use `kept` if they were told and stayed, `cancelled` if the membership ended and they were paid back, or `no_breach`
     if the check found none. Give the time they asked for `cancelled`. The case reference is opaque, with no name or address.

  ```sql
  select kwn_settle_missed(:kind, :key, 'cancelled', :case_reference, :asked_at, now());
  -- Still to settle, soonest to run out first:
  select * from notice_missed where outcome is null order by cancel_until;
  ```

- Route the daily job’s `renewal_delivery_needs_support` error to support and alert on missing runs or non-2xx
  responses. Check `renewalSupport` in the authenticated send or dry-run response for unresolved counts by kind.
  It includes failed and unknown sends, abandoned claims, bounces, missing delivery after 24 hours and retries
  awaiting delivery. A provider acceptance alone does not clear a failure.
- Support should check the undelivered `renewal_*` rows in `notice_sends` and their `notice_deliveries` events
  privately. Check the provider, limits and address, resolve the cause and run the job again within the sending
  budget. Never copy addresses into logs. Record a missed window for follow-up, even if the second email succeeds.
- The next eligible run retries automatically. Refusals and bounces wait at least five minutes, increasing to
  six hours. An unknown outcome reuses the same key within 23 hours. Later retries use a fresh key. An accepted
  email without a delivery event becomes due again after 24 hours. The second reminder replaces the early one
  when its window opens. Never resend a reminder on the UK renewal day, even before the charge, or after
  cancellation. Unresolved failures remain visible to support even when no longer due.
- Both run modes report a reminder returned after its window closes as `expired` and exclude it from the
  send budget. If UK midnight passes during a claim, the job closes it
  as `failed` without contacting the provider and reports `expired`. Record the missed window and
  escalate it to Team 2. Check the next eligible notice separately.

## Support: staffed hours and a demonstrated deputy handover

**Accepted hold (Ben, 13 Dec 2026).** Ben alone handles replies to `hello@keepwise.uk` and delivery alerts.
There is no deputy yet. Before paid sales, publish staffed hours and time the
[six support cases](../launch/SUBSCRIPTIONS.md#support-staffed-hours-and-a-demonstrated-deputy-handover)
with Ben alone. Keep paid sales within what one person can support.

### Ben's checklist for a busy day

1. Read the protected run response. `due` counts eligible rows by kind. In a dry run, `backlog` estimates
   what will remain after the available slots, assuming successful claims and sends. In a send run it counts
   everything left unsent, including retries and rows after a provider stop. `sent` means accepted. Verify
   delivery separately in `notice_sends.delivered_at` and the provider events.
2. Route the scheduled endpoint's `notice_deadline_exceptions` error to support. It logs only the count
   on send runs, including notices capped before a ledger row exists. Save the `exceptions` from each
   run in the restricted operations record. Each entry gives `kind`, ledger
   `key`, UK `lastSafeDay` and `reason`, without an email address. Dry runs predict last-day overflow
   and flag already missed deadlines even when the job has room to catch up (`overdue`).
   Send runs list unsent items on or past the last safe day, plus late sends (`sentLate`) and expired
   reminders or corrections (`expired`). A capped item may have no ledger row yet. Preserve the list before the next
   window replaces the early reminder or the renewal removes the final one.
3. Act the same day. Check remaining provider quota, errors and delivery events. For a refusal or 429,
   fix the cause or wait for the provider retry interval. For an active claim or retry backoff, allow it to
   clear. Run the dry run again, then `{"mode":"send"}` while capacity and time remain. Use
   `{"mode":"send","only":"confirmations"}` for a purchase retry. Never reset a claim or mark mail delivered
   by hand. Check again after later renewals post, before the 23:50 UK delivery-date guard.
4. If capacity is insufficient, the sender is off, a run fails or delivery is unconfirmed at the deadline,
   escalate immediately to Team 2 for an approved alternative delivery route or extra capacity. Record the
   outcome against each key. Do not send a stale reminder after renewal. Recover still-due cooling-off
   notices through the job so the cancellation dates are recalculated. Refer expired cases to Team 2.

**300 renewals on one UK day.** Even with no competing email, at least 210 cooling-off notices need
intervention at the 90 cap. Arrange capacity before that date. In `tests/notices-capacity.test.ts` three
purchases a day compete with 300 renewals. Both yearly reminder waves clear inside their windows despite
a refusal and a 429. A separate cohort of 300 eligible monthly reminders also clears by three days before
renewal. On renewal day the dry run predicts 213 outstanding. One refused email gives its place back, so 87 cooling-off
notices are sent, with 213 named exceptions. The test matches each exception to a simulated late delivery over
the following three days. All 213 missed the renewal-day deadline. The default capacity fails this case.

**Offline handover drill.** Give the person taking over the restricted exception list and the time of
the last attempt. After the retry delay, check usage again. In this fixture 90 acceptances leave no
slot, so a rerun still leaves 213 at risk. Escalate before the deadline. With a hypothetical budget of
303 acceptances that day, a rerun can retry exactly the 213 outstanding keys. Even when the backlog is
zero, one delivery event is still pending. Reconcile each key with its delivery time before closing it.
The larger budget exists only in the test. Actual capacity and a staffed handover remain unproven.

## Deadlines that must not slip

- **Before the sale opens:** the sender must be on, because every purchase needs its confirmation email at once.
  `confirmationsOn()` in `lib/notices/after-payment.ts` is the check Team 2's ready gate can use.
- **Before 10 Nov 2027:** the daily run must be scheduled and rehearsed (dry run, then a test-mode purchase using
  a test clock). Rehearse the two cohorts before sales open, including the support alert and retry.

## Switching it on (Ben's steps, all free)

1. Create a Resend account (free plan: 3,000 emails a month, 100 a day, up to 3 domains). Add the domain
   `keepwise.uk` and put the DNS records it gives you (SPF/DKIM, and a return-path) into Cloudflare DNS.
   They sit alongside the Zoho Mail records; Resend sends from a subdomain return-path, so they don't clash.
2. Create an API key with "sending access" only, for `RESEND_API_KEY`. Create a second one with full access, for
   `RESEND_SUPPRESSIONS_KEY`. Only the site uses it, to take a deleted account's address off Resend's list of addresses it
   won't send to (`lib/suppressions.ts`). A key that can only send is refused there.
3. Set these on the live site (Cloudflare settings, secrets marked secret):
   - `NOTICES_SENDER=resend`
   - `NOTICES_FROM=KeepWise <hello@keepwise.uk>` and `NOTICES_REPLY_TO=hello@keepwise.uk`
   - `RESEND_API_KEY` (secret) and `RESEND_SUPPRESSIONS_KEY` (secret, full access). Without the second, automatic deletion
     holds each account and reports a fault. Never give it to the timer
   - `RESEND_WEBHOOK_SECRET` (secret, `whsec_...`): in Resend, add a webhook to
     `https://keepwise.uk/api/notices/events` for `email.sent`, `email.delivered`, `email.bounced`, `email.failed` and `email.suppressed`, and copy
     its signing secret here. Without the secret the sender stays off. The signed send event records
     electronic dispatch. Delivery of the purchase confirmation opens access. A bounce reopens the
     notice and an accepted required email without delivery is retried after 24 hours.
   - `NOTICES_TOKEN_SECRET` (secret, 32+ random characters; signs the unsubscribe links. Changing it breaks
     links already sent)
   - `NOTICES_JOB_SECRET` (secret, 32+ random characters)
4. Deploy the timer (next section) once paid membership opens. Run `{"mode":"dry-run"}` by hand first and check
   the backlog and exceptions. Buyers can always download their confirmation (the waiting screen,
   `/library/emails`, or the refunded view of `/library`).
5. Sign-in emails: in the sign-in provider's settings, set custom SMTP to `smtp.resend.com`, port 465, user
   `resend`, password the API key, sender `hello@keepwise.uk`, and paste `sign-in-email.html` into both the
   "Magic link" and "Confirm sign up" templates (its link format is the one `/auth/callback` needs; see
   `docs/launch/HOSTED_SETUP_NOTES.md` section 2). This moves sign-in mail off the provider's shared, rate-limited sender.
6. Keep Stripe’s upcoming-renewal and trial-ending emails off. Leave payment receipts on.
7. Team 2 updates the privacy notice: the opt-in emails, Resend as the email sender, and that we keep a record of
   which notices were sent (deleted with the account).

Until step 3, `/library/emails` shows quarterly reminders as unavailable and the job answers `sender_off`.

For development, `NOTICES_SENDER=outbox` writes each email as a JSON file in `.local-stack/notices-outbox`
(never in production).

## Bundled app fonts

Both files in `mobile/www/fonts/` use the SIL Open Font License 1.1 reproduced below.

- `newsreader-latin-var.woff2` — Copyright 2020 The Newsreader Project Authors (http://github.com/productiontype/Newsreader)
- `manrope-latin-var.woff2` — Copyright 2018 The Manrope Project Authors (https://github.com/googlefonts/manrope)

```text
This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
http://scripts.sil.org/OFL


-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
```
