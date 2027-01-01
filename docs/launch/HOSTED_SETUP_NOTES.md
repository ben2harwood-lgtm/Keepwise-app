# KW-A8: what the hosted service needs at switch-on

Facts for the lane to turn into Ben's steps. Nothing here has been done on a hosted service. Proven on this Mac only, against
real PostgreSQL 18.6 and a stand-in for the hosted sign-in and data service (`scripts/local-stack/`, `npm run test:db`).
"Provider docs" means the hosted service's own documentation, read on 11 Nov 2026 and not yet tried.

## 1. SQL files, in this order, once each
1. `supabase/schema.sql`
2. `supabase/migrations/kw002_core_contracts.sql`
3. `supabase/migrations/kw005_billing_events.sql`
4. `supabase/migrations/kwa8_intent_amount.sql` (KW-A8)
5. `supabase/migrations/kwa8b_billing_mode.sql` (KW-A8B)
6. `supabase/migrations/kwa8d_membership_renewal.sql` (KW-A8D: abandoned renewals can be retired; renewal before the end)
7. `supabase/migrations/kwa8e_account_data_api_grants.sql` (explicit server-account and billing table access for fresh projects)
8. `supabase/migrations/kwe_account_erasure.sql` (account deletion)
9. `supabase/migrations/kws_subscriptions.sql` (auto-renewing memberships; apply before the code that reads `kws_access_window`)
10. `supabase/migrations/kws_erasure.sql` (deletion refused while a membership can renew)
11. `supabase/migrations/kws_retention.sql` (24-month deletion job; off until its secret is set)
12. `supabase/migrations/kwn_notices.sql` (renewal reminders and email choices)
13. `supabase/migrations/kwsync_household.sql` (encrypted household sync)
14. `supabase/migrations/kws_household_access.sql` (household members share the membership)
15. `supabase/migrations/kws_household_leave.sql` (leave every shared household from the account page, live or paused)
16. `supabase/migrations/kws_inactive_retention.sql` (retention: last sign-in rule, never while household cover is open)
17. `supabase/migrations/kws_retention_cover.sql` (retention: household cover remembered for 24 months; erasure locks sign-ins and co-members). Must be applied before `/api/sync` is ever served. Household sharing stays switched off until the holds in `SUBSCRIPTIONS.md` ("Household sharing holds") are cleared.
18. `supabase/migrations/kws_start_now.sql` (the buyer's tick to start straight away, recorded with each checkout; apply before the code that calls `kws_note_start_now`)
19. `supabase/migrations/kwn_confirmation.sql` (purchase confirmation email and delivery events; a membership opens only once its confirmation is delivered or saved, so apply before the code that calls `kwn_due_confirmations`, and with the sender on before the sale)
20. `supabase/migrations/kwn_ack.sql` (cancellation, end-now and refund acknowledgements, before deploying the membership route and notices job)
21. `supabase/migrations/kwsync_leave_everywhere.sql` (sync: "Leave on all my browsers" works even after this browser was removed; apply after file 13 and before file 23)
22. `supabase/migrations/kwn_renewal_support.sql` (unresolved reminder counts for support, before running the daily notices job)
23. `supabase/migrations/kws_retention_followup.sql` (apply after files 15, 17 and 21 to lock households, cover and devices in order when leaving. Each real retention run records `MEMBERSHIP_ACCESS_DAYS` for legacy cover and deletes abandoned sign-ups. File 40 sets that to 30 days)
24. `supabase/migrations/kwn_cancellation.sql` (after file 20, before deploying the membership and notices routes). Rehearse the [cancellation job and support procedure](../notices/NOTICES.md#cancellations) before live charging.
25. `supabase/migrations/kwn_cancellation_dates.sql` (apply before the G3 checkout webhook, account and notices code. Include `email.sent` in the signed webhook events.)
26. `supabase/migrations/kws_gift.sql` (after the retention and cancellation changes, before the final plan binding. Gift checkout stays closed.)
27. `supabase/migrations/kws_family_plans.sql` (plan binding, entitlement tiers, paid periods and reminder schedule)
28. `supabase/migrations/kws_plus_upgrade.sql` (apply after file 27 for Family upgrades and refund reinstatement)
29. `supabase/migrations/kws_gift_confirmation.sql` (apply before the gift page and POST, with charging closed)
30. `supabase/migrations/kw_funnel.sql` (aggregate counters only, [privacy review and release holds](../funnel-counts.md))
31. `supabase/migrations/kw_plus_interest.sql` (independent adult notification requests. Leave `PLUS_IN_DEVELOPMENT` and `PLUS_ON_SALE` unset.)
32. `supabase/migrations/kwe_deletion_queue.sql` (after file 31, before deploying account deletion or running retention with the new code).
33. `supabase/migrations/kws_reviewer_lock.sql` (lockout for the store-review sign-in: five wrong codes lock it for six hours. Apply before deploying the code that uses `REVIEWER_EMAIL`; the sign-in stays off while the settings are unset.)
34. `supabase/migrations/kw_founding_families.sql` (after file 33. Free, invited 12-month Family access by single-use code. No payment rows. Leave `FOUNDING_FAMILIES` unset until Ben invites people.)
35. `supabase/migrations/kwn_reminder_rules.sql` (after file 28, together with the notices code: monthly reminders before every sixth renewal, and a kept record of any missed reminder)
36. `supabase/migrations/kws_renewal_grace.sql` (after file 35, before deploying the code with the new checkout tick: access stays open for up to three days while a renewal payment is taken, and the renewal note waits for the first payment attempt)
37. `supabase/migrations/kws_rejoin.sql` (after file 36, before deploying the code that calls `kws_can_rejoin`: an adult whose membership is over can buy again with the same account)
38. `supabase/migrations/kws_gift_email.sql` (after file 37, before deploying the code that calls `kwn_due_gift_confirmations`: gift buyers get their confirmation by email)
39. `supabase/migrations/kws_gift_refund.sql` (after file 38, before deploying the code that calls `kws_gift_refund_work` and `kws_retire_unstarted`: a cancelled gift gets an emailed record, a failed gift refund is retried, and a checkout that never reached Stripe can be started again)
40. `supabase/migrations/kwe_delete_by_email.sql` (after file 39, before using `scripts/delete-account.mjs`: finds one address, and stops anyone joining with a sign-in that has just been deleted. It refuses a database built from an older file 32)
41. `supabase/migrations/kws_short_retention.sql` (after file 40, before sign-in opens. The retention job, four times a day, then removes unused sign-in records within 30 days, finished deletion receipts after 24 hours, unused invitation codes 30 days after they expire, and free-year records within 24 months of the year ending)
42. `supabase/migrations/kwn_claim_token.sql` (after file 41, before deploying the notices code that calls the five-argument `kwn_finish`: a send is finished only by the claim that took it)
43. `supabase/migrations/kwn_late_receipts.sql` (after file 42. Turn the notices timer off and let any run finish, apply it, deploy the notices code, then turn the timer on: the old way to finish a send without its claim is gone, and an email accepted too late is recorded for 30 days)
44. `supabase/migrations/kwe_delete_requests.sql` (after file 43, before using `scripts/delete-account.mjs`: each deletion needs a stored approval that names the account, the sign-in and each form record, and exactly those are deleted in one step)
45. `supabase/migrations/kws_buying_fixes.sql` (after file 44, before buying opens: a cancellation still being checked blocks buying again, and a renewal still being paid for can be ended from the account)
46. `supabase/migrations/kwn_sending_fixes.sql` (after file 45, before buying opens and together with the notices code. It replaces the `kwn_finish` from file 43 with one that takes the claim’s own id: monthly reminders by calendar six months, each notice matched to its own renewal, a daily sending limit runs can't overshoot (`notice_places`), the only live `kwn_due_acks`, and a confirmation copy that counts only once the buyer says it arrived. Apply it and file 47 in one go, with no notices run between them. Read any “Renewals … cannot be worked out” warning it prints and settle each from Stripe before the notices job runs. If `kwn_yearly_recheck.sql` is used, apply it after this one)
47. `supabase/migrations/kws_gift_fixes.sql` (after file 46, before gift buying opens and together with the gift page and the notices code: a gift’s dates count only once the buyer says which file arrived, a request counts from when it reached us, an old page can’t replace a newer code, a deleted buyer’s undownloaded gift is refunded, and a test gift is never treated as a real one)
48. `supabase/migrations/kwa_apple.sql` (after file 47, before deploying the code that calls `kwa_export`, which every account download does: what Apple has been paid for, one membership per household, and web checkout closed to anyone who pays Apple. Safe to apply before then: without Apple’s keys nothing writes to it)
49. `supabase/migrations/kws_reviewer_lock_per_account.sql` (after file 33, before deploying the code with the three store-review accounts: wrong codes are counted per account, and the single counter of file 33 is removed. Review sign-in stays off until `REVIEWER_SIGN_IN=1`.)
50. `supabase/migrations/kwsync_set_recovery.sql` (after file 13: household sharing can make a new printed recovery code after a key change. It can be applied before sharing opens: nothing calls it while sharing is held)
51. `supabase/migrations/kwsync_recovery_revision.sql` (after file 50, with the code that sends `recoveryRev`: a new recovery code replaces only the one the browser last read, so two adults can't both be told theirs works. It can be applied before sharing opens: nothing calls it while sharing is held)
52. `supabase/migrations/kws_r80_payments.sql` (after file 46, before Family Plus upgrades open: the upgrade’s own tick from 1 January 2027, and closing a failed refund by hand now names the amount support looked at)
53. `supabase/migrations/kwn_r80_emails.sql` (after file 50, before buying opens and together with the notices code and `scripts/delete-account`: a delivery the provider reports late counts for the email it was about, our own support emails never use a member’s place in the day, an opt-in email needs a choice made before its quarter or week began, a deletion list counts the whole second the request came in, and clean-up goes on past records it can’t clear)
54. `supabase/migrations/kws_r80_gifts.sql` (after file 47, before gift buying opens and together with the gift page: a gift file saved again late in the evening keeps its later dates, every file gives at least 14 days, and a refund request sent in time still counts if we process it slowly).
55. `supabase/migrations/kwa_r85_fixes.sql` (after file 48, together with the Apple code that calls it: one Apple purchase at a time for each sign-in, web checkout closed while Apple retries a co-member's payment, a replaced payment stays replaced in any order, a purchase with no account goes to support, and an alert when a reviewer account is charged)
56. `supabase/migrations/kws_reviewer_lock_deletion.sql` (after file 49, before deploying the code with the fourth store-review account, the one that shows account deletion: it gets its own count of wrong codes)
57. `supabase/migrations/kwa_r106_fixes.sql` (after file 55, together with the Apple code that calls it: one purchase attempt at a time, an older report never changes whose a purchase is, reviewer accounts are remembered by account and never pay, who may have a purchase is judged in the database, overlapping payments count whether or not they renew, and a purchase that can’t be recorded in seven days goes to support and is tried daily)
58. `supabase/migrations/kws_r106_fixes.sql` (after file 57, before buying or gifts open and together with the gift page, the account deletion page and the deletion job: closing a failed refund by hand names every refund support looked at, a gift file never replaces an earlier one, a gift code counts as received only once the buyer says so, and a deletion the timer finishes late is confirmed by email)
59. `supabase/migrations/kwa_r113_fixes.sql` (after file 57, together with the Apple code that calls it: a purchase waiting for approval keeps every other way to buy closed for 26 hours and then until the hourly Apple check has read what Apple could not deliver, time Apple takes away is always recorded, a purchase of a deleted account that is over no longer blocks the phone, and support cases are listed every day until `kwa_close_alert` closes them)
60. `supabase/migrations/kwe_r113_fixes.sql` (after file 58, before `RETENTION_ERASE=1` and before gifts or invitation codes open, together with the site and the timer: support can keep the clean-up away from an account while a case is open, no gift or invitation code is used up on an account that is set to be deleted, support hears about each deletion nobody could be told about, and ending a membership to delete the account now also refunds every payment still in its time to cancel)
61. `supabase/migrations/kwl_r113_signin.sql` (after file 60 and before sign-in opens, together with the site: one count for the whole site of sign-in codes tried and sign-in emails asked for. Without it nobody can sign in)
62. `supabase/migrations/kws_r113_buying.sql` (after file 60, before buying opens and together with the site and the timer: the App Store and a web payment page can never both be let through at once, renewal can’t be turned back on once a reminder was missed or while a bank asks about a payment, and the timer finds a paid checkout Stripe’s message never told us about)
63. `supabase/migrations/kwn_r113_notices.sql` (after file 60, before buying or gifts open, together with the notices job and the gift page: a missed reminder is listed for support every day until it is settled, a renewal email is not sent to someone who cancelled or was refunded while the job ran, and a gift file confirmed on a later day has the next day's dates)

- Set a separate random server-only `ERASURE_RECEIPT_SECRET` of at least 32 characters for the site. Never reuse the service role key. Missing or short values prevent new self-service deletion requests. Scheduled retention generates a random receipt per job and retries provider deletion by stored hash, independently of the site's signing key.
- Set a separate random server-only `PLAN_KEPT_SECRET` of at least 32 characters before plan reminders are switched on (lib/household/reminders-switch.ts). It keys the `kw_plan_kept` cookie's MAC. Never reuse another key. Without it, reminders set no cookie, and changing it makes every existing reminder cookie unreadable, so the next check removes it.
- Before offering scheduled deletion, rehearse the notices and retention jobs with test data, including cancellation recovery, a late terminal webhook and withdrawal. The existing retention run consumes due requests only after provider cancellation. Run it frequently enough for period-end requests. A dry run only lists candidates. R0 middleware blocks operations routes. Arrange a separate authorised job host for rollback, or reconcile outstanding requests before rollback and resume the jobs before reopening. Confirm that no provider checkout can complete before using explicit `BILLING_MODE=off` to retire unpaid intents on erasure.
- Obtain Ben’s approval of CLM-1000 and CLM-1001 before release. The public privacy notice includes each disclosure once its register entry is approved.
- Build the site and run `mobile/scripts/configure.mjs` with the same `KEEPWISE_RELEASE`. Unset and R0 hide account links. For a rollback after accounts have opened, rebuild R0 with `KEEPWISE_DELETION_ROLLBACK=1` to retain the public support request at `/account/delete`. Verify the support mailbox before rollback. Sign-in, creation and self-service POST remain closed.

- **If the installation is interrupted, don’t start again from file 1.** Many files can’t be run twice, not only files 2 to 6. Write each number down as its file finishes.
  Every file but `supabase/schema.sql` and `supabase/migrations/kwn_claim_token.sql` is one transaction (`begin` … `commit`), so one that stops with an error has changed nothing. Put the cause right and run that same file again, then carry on in order.
  Not sure whether the last one finished? Look for something it adds, such as a table (`select to_regclass('public.kwl_signin_counts')`) or a function
  (`select proname from pg_proc where pronamespace = 'public'::regnamespace`). If it is there, go on to the next file. If you still can’t tell and the project holds no real data yet, start with a new empty project. Never delete a project with real data in it.
- Files 3 to 5 name the hosted service's roles `anon`, `authenticated` and `service_role`. They exist on the hosted service.
  Plain PostgreSQL does not have them (the local stack creates them first).
- File 4 removes the July rule that fixed the amounts at 4900 and 2900 pence. `kw005_create_intent` now takes the amount from
  the app as a fourth argument, and the database only checks it is between 100 and 100000 pence. The price lives in
  `lib/pricing.ts` and nowhere else; a price change needs no database change. Later events are still compared with the
  amount stored on the purchase's own row.
- The same list, for code: `SQL_FILES` in `scripts/local-stack/config.mjs`.

## 2. The email link the callback needs

New Supabase Free projects require custom SMTP before these templates can be edited. The default template's
`ConfirmationURL` cannot exercise the KeepWise link or code. See [Supabase's Free plan template policy](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier).

The app asks for a link with a return address of `<APP_URL>/auth/callback?state=<64 hex characters>&next=<path>`.
The email must link to that address with two things added, exactly:

```html
<p><a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email">Sign in</a></p>
<p>Or type this code on the sign-in page where you asked: <strong>{{ .Token }}</strong></p>
<p>The link and the code work once, within ten minutes. If you did not ask to sign in, ignore this email.</p>
```

- KW-SIGNIN-CODE (20 Nov): the code line is required. A parent who asks on one device and reads the email on another, or
  in a mail app's own browser, types the code on the page where they asked (`/auth/code`, checked against this browser's
  cookies). The link and the code are the same one-use sign-in. The app accepts 6 to 10 digits. The private Supabase sandbox
  uses 8 digits and a 600-second expiry to match the app's ten minutes. Use that expiry for the rehearsal and
  watch its verify rate limit in the hosted rehearsal (Worker traffic may share one address).

- The callback accepts only `type=email` with `token_hash`, and only in the browser that asked (it checks a cookie against
  `state` before it contacts the provider). The provider's default link (`{{ .ConfirmationURL }}`) does not work with this app.
- Put the same link in the "Magic link" template and in the "Confirm sign up" template. As far as I know the provider sends
  a first-time address the confirm-sign-up email, not the magic-link one. The provider docs do not say; a hosted run must show it.
- The link text should use the product name from the name setting (`NEXT_PUBLIC_BRAND_NAME`), not a typed name.
- The link works for ten minutes in practice: the provider's default is one hour (provider docs), the app's browser cookie
  lasts ten minutes. One request per address per 60 seconds by default (provider docs).

## 3. Return addresses to allow
- Site URL: the app's address, the same value as `APP_URL`.
- Allowed return address: `<APP_URL>/auth/callback`, and it must be accepted with `?state=…&next=…` attached. Provider docs
  describe patterns (`*`, `**`) and do not say whether the part after `?` is ignored, so by the documented rules the entry
  that covers it is `<APP_URL>/auth/callback**`. Only a hosted run can prove which form is needed.
- If the return address is not accepted, the link is built from the Site URL instead, has no `state`, and the callback refuses it.

## 4. Every setting the app reads
| Setting | What it is for |
|---|---|
| `SUPABASE_URL` | Address of the hosted sign-in and data service. Must be https in production. |
| `SUPABASE_ANON_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`) | Project publishable key (`sb_publishable_…`), or legacy `anon` key. Used for sign-in and session checks. |
| `SUPABASE_SERVICE_ROLE_KEY` | Project secret key (`sb_secret_…`), or legacy `service_role` key. Use the server-only setting for database access and sign-out. |
| `APP_URL` (or `NEXT_PUBLIC_APP_URL`) | The app's own address: origin only, https in production. Used to build links and to check form posts. |
| `NEXT_PUBLIC_BRAND_NAME`, `NEXT_PUBLIC_BRAND_DESCRIPTOR`, `NEXT_PUBLIC_CURRENCY_STAMP` | Name, strapline and date stamp shown on pages. |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Set to `hello@keepwise.uk` at build time. The public R1 deletion page uses `brand.supportEmail`, which falls back to this inbox. Seller readiness checks the explicit setting separately. Checkout stays closed if the address is missing, blank, padded with whitespace or a placeholder such as `hello@example.com`. |
| `NEXT_PUBLIC_LEGAL_NAME` | Full registered name of the limited company. Missing required seller settings keep the legal pages in draft and checkout closed. |
| `NEXT_PUBLIC_COMPANY_NUMBER` | Required company registration number, including any leading zeros. |
| `NEXT_PUBLIC_REGISTERED_IN` | Place of registration. Defaults to England and Wales only for a company number with no letters. Any other company must set it, or checkout stays closed. |
| `NEXT_PUBLIC_REGISTERED_OFFICE` | Required registered office address, even when the trading address is the same. |
| `NEXT_PUBLIC_LEGAL_ADDRESS` | Required trading address for correspondence and cancellations. |
| `NEXT_PUBLIC_ICO_NUMBER` | Leave unset, or the same reference as `lib/company.ts`. A different one hides the ICO line and keeps the notice in draft. |
| `NEXT_PUBLIC_VAT_LINE` | Optional VAT wording; omitted when empty. |
| `NEXT_PUBLIC_HOSTING_PROVIDER` | Privacy notice hosting name; defaults to Cloudflare (Ben's choice); set it only to override. |
| `NEXT_PUBLIC_DATA_PROVIDER` | Privacy notice database/sign-in name. Must be `Supabase`, the company checked in `lib/privacy-verification.ts`, or the notice stays in draft. |
| `NEXT_PUBLIC_EMAIL_SENDER` | Privacy notice sender name. Must be `Resend`, for the same reason. |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | Page-count analytics; disabled while /api/events is outside the launch list. |
| `LAUNCH_ALL` | `1` switches the off-list pages back on. Leave unset. |
| `LIBRARY_PREVIEW` | `1` opens the members' pages without payment, outside production only (never on a hosted build). Leave unset. |
| `BILLING_MODE` | `off` (also the default when unset), `test`, or `live`. The only payment mode setting; production alone does not disable it. See section 8 and the separate KW-D2P sale gate. |
| `STRIPE_SECRET_KEY` | Server-only provider API key from the selected mode: `sk_test_…` for test; `sk_live_…` or `rk_live_…` for live. |
| `STRIPE_WEBHOOK_SECRET` | Server-only `whsec_…` signing secret for this endpoint in the selected mode. |
| `STRIPE_PRICE_SYSTEM` | `price_…` ID of the recurring annual Family price. |
| `STRIPE_PRICE_MONTH` | Recurring monthly Family price ID. |
| `STRIPE_PRICE_PLUS_YEAR` | Recurring annual Family Plus price ID. |
| `STRIPE_PRICE_MEMBERSHIP` | One-off renewal price, for old one-off memberships only; leave unset for launch. It must be a one-time Stripe price of its own, never `STRIPE_PRICE_SYSTEM`, which repeats. While it is unset no renewal is offered. |
| `MEMBERSHIP_ACCESS_DAYS` | KW-A8D. Unset (the default): membership access never ends and there is nothing to renew. A whole number from 1 to 9999: access ends that many days after payment, the end date shows to members, and from 30 days before the end a member can renew with one more one-off payment that runs on from the later of the payment day or the current end. Any other value counts as unset. Applies to existing purchases from their payment time. **Launch value: `365`** (Ben, 15 Nov: a year). Set it before the build, as the page filter reads it. |
| `PLAN_GENERATION_PAUSED`, `ADMIN_LOCAL` | July admin and plan tools, not on the launch list. Leave unset. |

Without the first four, sign-in shows "not available at the moment" and every member page stays locked.
Find or create the modern keys in Supabase **Settings → API Keys**. Enter the project secret only in the
sandbox Worker's server-side secret setting. See [Supabase's key migration guide](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys).

## 5. Sign-in settings on the hosted service
- Email sign-in on, with email confirmation on. The app refuses a user whose email is not confirmed.
- **Email is the only sign-in method.** Keep the Phone provider off (Authentication, Sign In / Providers), and every other provider and
  anonymous sign-ins too. A code sent to a phone looks the same in the sign-in token as an emailed one, so it could pass
  for the fresh email check that deleting and paying need. As a second guard the app refuses any account that has a phone
  number. Check this before opening sign-in, and again after any change to the sign-in settings.
- The provider's built-in email sender delivers only to the project team's own addresses, at 2 messages an hour, and is
  "not meant for production use" (provider docs). Real customers need a separate email sender connected to it. That is a
  new outside service and a decision for Ben.
- Session length: one hour. If the adult ticks "Keep me signed in", `middleware.ts` renews it for up to 30 days from their last
  emailed link or code (`lib/auth/renewal.ts`). Set these on the hosted service: access token expiry 3600 seconds; refresh token
  rotation on, reuse interval 10 seconds; time-box user sessions 720 hours (Pro plan); no inactivity timeout.
- Check on the hosted project before opening sign-in: (a) a sign-in token carries `amr` with the sign-in time, and a renewed token
  still carries that first time, not the renewal's; (b) after "Sign out everywhere", another browser is refused on its next
  page, not at the end of its hour; (c) two tabs renewing at once both stay signed in.

## 6. Only a hosted run can prove
1. The ordered SQL files apply on the hosted PostgreSQL version (proven here on 18.6 only).
2. The server key can use the account and billing tables through the Data API with the explicit grants in file 7.
   Leave automatic exposure of new tables off and verify the public key cannot read account or billing data.
3. The hosted data API sees `kw005_create_intent` with its four arguments straight after file 4 is applied.
4. The return address survives the allow list and the email template with `state` and `next` intact (section 3).
5. Which template a first-time address receives (section 2).
6. Real delivery: the email arrives, is not marked as junk, and the link opens in the same browser. A mail app that opens
   links in its own built-in browser cannot use the link (by design); the code from the same email, typed on the page where
   the parent asked, must then sign them in. Try both: link on the same browser, code from a phone's mail app.
7. Sign-out ends the session at the provider, and an hour-old session is refused.
8. On the production build, a member page reflects a new purchase or refund on the next reload (seen here in development mode only).
9. Speed and limits: every page a signed-in adult opens asks the provider to confirm the session and reads two tables.
10. The paid unlock itself: KW-A8B enables explicitly configured hosted modes, but fixtures and the local database cannot prove hosted checkout or fulfilment. Section 8 lists the remaining rehearsal gates.

## 7. Price changes and recovery
- KW-A8B compares paid/refunded events with the amount and price on their own bound intent, so an old-price payment still unlocks and an old-price full refund still locks access after today's price changes.
- A new checkout always uses `lib/pricing.ts` and the matching configured provider price ID. The old row is never repriced or deleted.
- Before replacing an old-price unpaid opportunity, the app requires an existing local session binding and retrieves its current provider session and terms using GET only, then requires `expired` + `unpaid` and either no payment intent or a canceled payment intent with zero received. An open session, a payment still able to collect, or late-paid state holds replacement. The original event can then reconcile payment.
- Ordinary current-price checkout creation retries may repeat the original request with the original intent UUID as idempotency key, only within 23 hours and with the same recorded request context, and bind before redirect. Old-price terminal verification never creates or replays a provider session and never re-binds one. An old-price intent without a local session binding is held for manual reconciliation before any provider request, even with current request context; it cannot retire or allocate a replacement.
- The additive migration retains retired intents, their session binding and all event records. A partial unique index allows only one actionable base intent per adult; user-row locks serialize allocation, retirement and financial reconciliation. Refunded accounts still cannot buy again.
- The database stores an opaque request digest on new runtime intents before provider creation. It never interprets payment modes. Legacy unbound intents without this context, expired idempotency retention, ambiguous network results and mismatching mode/origin remain held for reconciliation; no second opportunity is created on that evidence.

## 8. Payments — settings and outstanding hosted steps

Nothing in KW-A8B calls a real payment provider, configures real credentials, publishes or deploys. The code and fixtures do not authorize sale. The combined checkout needs the exact **KW-D2P page and server sale gate**, coordinated and independently reviewed before acceptance/integration. If that leaf has landed, the coordinator must re-pin this base before its files are touched. No placeholder sale gate is provided here.

In the provider account, Ben will need:
- Use the three recurring GBP test prices and lookup keys in [SUBSCRIPTIONS.md](SUBSCRIPTIONS.md). No discounts, tax or shipping additions. Live checkout remains closed pending the 8 January review.
- One webhook endpoint at `<APP_URL>/api/billing/webhook`, configured for these handled events: `charge.dispute.created`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted`, `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`, `refund.created`, `refund.updated`, `refund.failed`. Unsupported events are held with 503. A partial or pending refund is also held; only verified full refunds lock access through this path.
- Use a Snapshot webhook destination and select the API version pinned in `lib/billing/stripe-api-version.mjs`. The app and hosted rehearsal send that version on their outbound Stripe API requests. The webhook destination has its own version setting.
- Checkout requires a card-eligible Stripe setup and sends `allowed_payment_method_types` with only `card`. Older unbound intents from the previous request format require reconciliation. Already-bound sessions can still be read. The two `async_payment` events stay handled for any older session. The checkout route also refuses on the server when seller details are missing (`canSell()`).
- The server API key, the price ID, and this endpoint's signing secret from the **same selected mode**. Test and live use distinct objects and secrets. Stripe's [published Refund object](https://docs.stripe.com/api/refunds/object) has no `livemode`: its absence is accepted on refund notifications, fetched Refunds and listed Refunds; an explicit contradictory field is rejected. The signed outer event and linked Charge, PaymentIntent and Checkout Session must still match the configured mode, with all ID, status, amount and currency bindings intact. A restricted live key must permit the session creation and all price/session/line-item/payment/charge/refund/dispute retrieval operations; a hosted rehearsal must establish its actual permissions.

Settings to enter in the host's server environment (never public/browser variables): `BILLING_MODE`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_SYSTEM`, `STRIPE_PRICE_MONTH`, `STRIPE_PRICE_PLUS_YEAR`, plus the sign-in/database settings and `APP_URL` from section 4. Empty, invalid or mismatched billing settings mean off: no continue button, checkout 503 and webhook 503. Legacy `STRIPE_PAYMENT_LINK_*` and `NEXT_PUBLIC_PRICE_*` settings do not enable payment or set charged amounts.

Rehearsal and switch-on order:
1. Keep `BILLING_MODE=off`. Apply the ordered SQL files in section 1, confirm the new RPCs appear in the hosted data API, and verify that only the service role can call them. Retain the protected SQL and local helper's production block.
2. Resolve KW-D2P and all founder/release gates. Use an **isolated test data and auth environment** for the separately authorized hosted test rehearsal. Never copy synthetic accounts, purchases or entitlements into the environment serving real customers. In that isolated environment, select `BILLING_MODE=test` and the matching test key, price and endpoint secret. Production builds must display “Test mode. No real money is taken.” Use only the provider's test payment fixtures.
3. Prove sign-in return to `/checkout/system`, checkout handoff, raw signature verification, event retries, delayed payment and full refund. The return address is `/library?checkout=returned`; that marker changes locked-view wording only. Membership opens only after the paid event is stored, never because of the return marker.
4. Before changing modes or origins, close/reconcile outstanding opportunities and drain pending deliveries in their original mode. A bound opposite-mode ID is refused, and an unbound recorded context cannot be replayed in another mode/origin. Legacy ambiguous unbound rows need deliberate provider reconciliation; this piece does not invent a recovery or migration policy for them.
5. Only after Ben authorizes live sale, keep billing off while replacing **all** settings with the matching live account values, then select `BILLING_MODE=live`. Confirm the page's price, renewal terms, refund line, NSPCC/CEOP links, terms/privacy and the KW-D2P sale gate. An authorized real purchase and full refund remain launch gates.

Only a real hosted rehearsal can establish the deployed provider API version/object shapes, restricted-key permissions, endpoint accessibility (including launch middleware), delivery/signature retries, success return in the signed-in browser, hosted RPC permissions and schema-cache refresh, production reload after paid/refund, operational limits, and real payment/refund handling. Fixtures cannot establish these. Do not switch mode while unresolved old-mode events remain; their authentic mode mismatch deliberately holds reconciliation.


Combined browser acceptance waits for KW-D2P and A3/A4 integration: a checkout return marker alone must leave access locked; a verified synthetic payment must unlock only the exact signed-in adult. First Phone choices stay browser-local. In a fresh browser that adult can restore the same plan from their downloaded choices file through the existing import; an unrelated adult in their own fresh browser must start without those choices or the other adult's member access. The choices file is transferable, not account-bound. No cross-browser server sync is part of this leaf. Run this acceptance only with isolated synthetic data/auth, separate from customers.

Hosted TEST rehearsal (after Ben's switch-on steps; environment settings only, no `.env` file):
- `REHEARSAL_APP_URL`: HTTPS test origin only, without path, query or hash.
- `REHEARSAL_EMAIL`: an adult mailbox Ben can open; `REHEARSAL_STRIPE_TEST_KEY`: a secret test key beginning `sk_test_`.
- Optional `REHEARSAL_CHROME`: Chrome executable path; otherwise Playwright's installed Chromium headless shell is used. Never run a browser install.
- Follow the [subscription rehearsal](SUBSCRIPTIONS.md#hosted-subscription-rehearsal-b3-tier-2) for the isolated ledger settings and start-request checks. Run `npm run rehearse:hosted` with a disposable account. The runner performs a test payment, refund and account deletion.
- The runner checks that the return URL alone leaves access closed. After payment it checks the signed-in adult's receipt and access to First Phone. After refund it checks Stripe's confirmation, the updated receipt and that First Phone requires membership again. The membership end display is reported separately.
- For an access-protected sandbox, set `REHEARSAL_CHROME` to an installed Chrome executable unless headed Playwright Chromium is available, then run `REHEARSAL_ACCESS_SIGN_IN=1 npm run rehearse:hosted`. Complete the hosting access prompt in the browser the runner opens. It waits for the sandbox app’s own sign-in page before entering the test email. The later terminal prompt is for the app sign-in link from the test inbox.
- For a payment rehearsal, use a sandbox account with no recorded purchase or refund and a test inbox approved for
  the configured sender.

For Supabase delivery before payment setup, keep sandbox billing off and run `npm run rehearse:hosted -- --auth-only=code`
or `npm run rehearse:hosted -- --auth-only=link`. Use the same browser access setting if required. These runs require the
sandbox origin and a test inbox, verify that checkout is closed before requesting mail, and stop after confirming the signed-in
account. Enter the one-time code or app link from the inbox only at the private terminal prompt.
The two sign-in-only runs can use the same approved inbox. With the stock templates, Supabase's built-in sender can
only prove provider delivery for an organisation team address, at two messages per hour per project.
See [Supabase's hosted email testing notes](https://supabase.com/docs/guides/auth/testing-auth-flows).

## 14 November full local candidate: additional holds

`LOCAL_BILLING` is a development-only loopback stand-in switch; leave it unset on every hosted environment. `.env.example` keeps `BILLING_MODE=off` and all live provider/seller values unset. Local start prints made-up seller settings solely to exercise the existing `canSell` gate. The account refund POST checks same-origin, freshly authenticated adult identity, and owned billing intent; it never accepts a browser user ID. Synthetic pending markers are local rehearsal evidence, not a hosted refund ledger.

Account/receipt/export pages render per request, with account export explicitly private/no-store. Receipt uses the bound original purchase amount and date, including refunds of old-price purchases. Account data export is intentionally scoped to account email and purchases, not a claim to export all legacy diagnostics/audit data.

Production remains held on annual access expiry and manual renewal semantics, safe erasure preserving financial/audit records, actual provider refund-request persistence and reconciliation, approved seller/retention/processor details, email delivery, all existing release/content gates and the previously listed hosted rehearsal. See the exact source-contract blockers in `LOCAL_RUN.md`. No schema, migrations, grants, RLS, access policy, production environment or provider account was changed by KW-FULL-LOCAL-A.
